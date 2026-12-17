import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, In, Repository } from 'typeorm';
import {
  BookingStatus,
  PassengerType,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  TourScheduleStatus,
} from '../../common/constants/enums';
import { RedisService } from '../../common/redis/redis.service';
import {
  Booking,
  BookingPassenger,
  Payment,
  Tour,
  TourSchedule,
  User,
  Voucher,
} from '../../database/entities';
import { MailService } from '../mail/mail.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { VouchersService } from '../vouchers/vouchers.service';
import {
  AdminQueryBookingDto,
  CancelBookingDto,
  CreateBookingDto,
  QueryBookingDto,
} from './dto/bookings.dto';

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;
const FINAL_PAYMENT_DEADLINE_DAYS = 3;
const FINAL_PAYMENT_REMINDER_WINDOW_DAYS = 5;
const REMINDER_DEDUP_TTL_SECONDS = 7 * 24 * 60 * 60;

@Injectable()
export class BookingsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Booking)
    private readonly bookingRepository: Repository<Booking>,
    private readonly vouchersService: VouchersService,
    @Optional() private readonly mailService?: MailService,
    @Optional() private readonly redisService?: RedisService,
    @Optional() private readonly notificationsGateway?: NotificationsGateway,
  ) {}

  private generateCode(prefix: string): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}-${timestamp}-${random}`;
  }

  private async releaseScheduleSeats(
    manager: DataSource['manager'],
    schedule: TourSchedule,
    numPeople: number,
    now: Date,
  ): Promise<void> {
    schedule.bookedCount = Math.max(0, schedule.bookedCount - numPeople);
    if (
      schedule.status === TourScheduleStatus.FULL &&
      schedule.bookedCount < schedule.maxParticipants &&
      schedule.startDate > now
    ) {
      schedule.status = TourScheduleStatus.OPEN;
    }
    await manager.save(TourSchedule, schedule);
  }

  private async restoreVoucherUsage(
    manager: DataSource['manager'],
    voucherId: number | null,
  ): Promise<void> {
    if (!voucherId) {
      return;
    }
    const voucher = await manager
      .createQueryBuilder(Voucher, 'voucher')
      .setLock('pessimistic_write')
      .where('voucher.id = :id', { id: voucherId })
      .getOne();

    if (voucher && voucher.usedCount > 0) {
      voucher.usedCount -= 1;
      await manager.save(Voucher, voucher);
    }
  }

  private normalizeEndDate(rawDate: string): Date {
    return rawDate.length === 10 ? new Date(`${rawDate}T23:59:59.999Z`) : new Date(rawDate);
  }

  private resolvePassengerUnitPrice(schedule: TourSchedule, type: PassengerType): number {
    const adultPrice = Number(schedule.price);
    if (type === PassengerType.CHILD) {
      return schedule.childPrice !== null && schedule.childPrice !== undefined
        ? Number(schedule.childPrice)
        : Math.round(adultPrice * 0.7);
    }
    if (type === PassengerType.INFANT) {
      return schedule.infantPrice !== null && schedule.infantPrice !== undefined
        ? Number(schedule.infantPrice)
        : 0;
    }
    return adultPrice;
  }

  async createBooking(userId: number, dto: CreateBookingDto): Promise<Booking> {
    if (dto.numPeople < 1 || dto.numPeople > 10) {
      throw new BadRequestException({
        errorCode: 'INVALID_NUM_PEOPLE',
        message: 'Số lượng khách mỗi đơn phải từ 1 đến 10 người',
      });
    }

    return this.dataSource
      .transaction(async (manager) => {
        const now = new Date();

        // QT1: Khóa dòng bi quan (SELECT ... FOR UPDATE) trên tour_schedules
        const schedule = await manager
          .createQueryBuilder(TourSchedule, 'schedule')
          .setLock('pessimistic_write')
          .where('schedule.id = :id', { id: dto.tourScheduleId })
          .getOne();

        if (!schedule) {
          throw new NotFoundException({
            errorCode: 'SCHEDULE_NOT_FOUND',
            message: 'Không tìm thấy đợt khởi hành',
          });
        }

        // QT2: Chỉ đặt đợt khởi hành OPEN và startDate cách hiện tại >= 24h
        if (schedule.status !== TourScheduleStatus.OPEN) {
          throw new BadRequestException({
            errorCode: 'SCHEDULE_NOT_OPEN',
            message: 'Đợt khởi hành hiện không mở bán',
          });
        }

        if (schedule.startDate.getTime() - now.getTime() < 24 * MS_PER_HOUR) {
          throw new BadRequestException({
            errorCode: 'BOOKING_DEADLINE_PASSED',
            message: 'Chỉ được đặt trước ngày khởi hành tối thiểu 24 giờ',
          });
        }

        // QT2 (mở rộng): Giới hạn số ngày đặt trước tối đa theo từng Tour (VD: 30, 60 ngày)
        const tour = await manager.findOne(Tour, { where: { id: schedule.tourId } });
        if (
          tour?.maxAdvanceBookingDays !== null &&
          tour?.maxAdvanceBookingDays !== undefined &&
          schedule.startDate.getTime() - now.getTime() > tour.maxAdvanceBookingDays * MS_PER_DAY
        ) {
          throw new BadRequestException({
            errorCode: 'BOOKING_ADVANCE_LIMIT_EXCEEDED',
            message: `Tour này chỉ cho phép đặt trước ngày khởi hành tối đa ${tour.maxAdvanceBookingDays} ngày`,
          });
        }

        // QT1: Chống quá tải chỗ (Anti-Overbooking)
        if (schedule.bookedCount + dto.numPeople > schedule.maxParticipants) {
          throw new ConflictException({
            errorCode: 'INSUFFICIENT_SEATS',
            message: 'Số chỗ còn lại không đủ cho số lượng khách yêu cầu',
          });
        }

        // Chặn người dùng đặt trùng cùng đợt khởi hành khi đang có đơn hoạt động
        const existingBooking = await manager.findOne(Booking, {
          where: {
            userId,
            tourScheduleId: dto.tourScheduleId,
            status: In([
              BookingStatus.PENDING_PAYMENT,
              BookingStatus.DEPOSITED,
              BookingStatus.PAID,
            ]),
          },
        });
        if (existingBooking) {
          throw new ConflictException({
            errorCode: 'BOOKING_ALREADY_EXISTS',
            message:
              'Bạn đã đăng ký đợt khởi hành này rồi. Vui lòng kiểm tra trong mục Đơn đặt tour của tôi.',
          });
        }

        const unitPrice = Number(schedule.price);
        let subtotal = unitPrice * dto.numPeople;
        let passengerPricingList: Array<{
          fullName: string;
          dateOfBirth: string | null;
          idNumber: string | null;
          passengerType: PassengerType;
          unitPrice: string;
          specialNote: string | null;
        }> = [];

        if (dto.passengers && dto.passengers.length > 0) {
          if (dto.passengers.length !== dto.numPeople) {
            throw new BadRequestException({
              errorCode: 'PASSENGERS_COUNT_MISMATCH',
              message: 'Số lượng hành khách chi tiết phải khớp với numPeople',
            });
          }

          const hasAdult = dto.passengers.some((p) => p.passengerType === PassengerType.ADULT);
          if (!hasAdult) {
            throw new BadRequestException({
              errorCode: 'ADULT_PASSENGER_REQUIRED',
              message: 'Mỗi đơn đặt tour phải có ít nhất 1 hành khách Người lớn',
            });
          }

          passengerPricingList = dto.passengers.map((p) => ({
            fullName: p.fullName.trim(),
            dateOfBirth: p.dateOfBirth ? p.dateOfBirth.slice(0, 10) : null,
            idNumber: p.idNumber?.trim() || null,
            passengerType: p.passengerType,
            unitPrice: String(this.resolvePassengerUnitPrice(schedule, p.passengerType)),
            specialNote: p.specialNote?.trim() || null,
          }));

          subtotal = passengerPricingList.reduce((sum, p) => sum + Number(p.unitPrice), 0);
        }

        let discountAmount = 0;
        let voucherId: number | null = null;

        // QT5: Khóa dòng voucher trong cùng transaction nếu có mã giảm giá
        if (dto.voucherCode) {
          const voucher = await manager
            .createQueryBuilder(Voucher, 'voucher')
            .setLock('pessimistic_write')
            .where('voucher.code = :code', { code: dto.voucherCode.trim().toUpperCase() })
            .getOne();

          discountAmount = this.vouchersService.validateAndCalculateDiscount(
            voucher,
            subtotal,
            now,
          );
          voucher!.usedCount += 1;
          await manager.save(Voucher, voucher!);
          voucherId = voucher!.id;
        }

        // QT3: Snapshot giá và tính đặt cọc 30%
        const totalAmount = Math.max(0, subtotal - discountAmount);
        const depositAmount = Math.round(totalAmount * 0.3);
        const holdExpiresAt = new Date(now.getTime() + 24 * MS_PER_HOUR);

        schedule.bookedCount += dto.numPeople;
        await manager.save(TourSchedule, schedule);

        const booking = manager.create(Booking, {
          bookingCode: this.generateCode('BK'),
          userId,
          tourScheduleId: schedule.id,
          voucherId,
          numPeople: dto.numPeople,
          unitPrice: String(unitPrice),
          discountAmount: String(discountAmount),
          totalAmount: String(totalAmount),
          depositAmount: String(depositAmount),
          paidAmount: '0',
          paymentOption: dto.paymentOption,
          status: BookingStatus.PENDING_PAYMENT,
          holdExpiresAt,
          note: dto.note ?? null,
        });

        const savedBooking = await manager.save(Booking, booking);

        if (passengerPricingList.length > 0) {
          const passengerEntities = passengerPricingList.map((p) =>
            manager.create(BookingPassenger, {
              bookingId: savedBooking.id,
              fullName: p.fullName,
              dateOfBirth: p.dateOfBirth,
              idNumber: p.idNumber,
              passengerType: p.passengerType,
              unitPrice: p.unitPrice,
              specialNote: p.specialNote,
            }),
          );
          savedBooking.passengers = await manager.save(BookingPassenger, passengerEntities);
        }

        return savedBooking;
      })
      .then((savedBooking) => {
        this.notificationsGateway?.notifyAdmins({
          type: 'BOOKING_CREATED',
          title: 'Đơn đặt tour mới',
          message: `Khách hàng vừa tạo đơn ${savedBooking.bookingCode} (${savedBooking.numPeople} khách).`,
          bookingId: Number(savedBooking.id),
          bookingCode: savedBooking.bookingCode,
        });
        this.notificationsGateway?.notifyUser(Number(userId), {
          type: 'BOOKING_CREATED',
          title: 'Đặt tour thành công',
          message: `Đơn ${savedBooking.bookingCode} đã được tạo và giữ chỗ trong 24 giờ. Vui lòng hoàn tất thanh toán đúng hạn.`,
          bookingId: Number(savedBooking.id),
          bookingCode: savedBooking.bookingCode,
        });
        return savedBooking;
      });
  }

  async findMyBookings(userId: number, query: QueryBookingDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const qb = this.bookingRepository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.tourSchedule', 'schedule')
      .leftJoinAndSelect('schedule.tour', 'tour')
      .leftJoinAndSelect('booking.payments', 'payments')
      .where('booking.userId = :userId', { userId });

    if (query.status) {
      qb.andWhere('booking.status = :status', { status: query.status });
    }
    if (query.fromDate) {
      qb.andWhere('booking.createdAt >= :fromDate', { fromDate: new Date(query.fromDate) });
    }
    if (query.toDate) {
      qb.andWhere('booking.createdAt <= :toDate', { toDate: this.normalizeEndDate(query.toDate) });
    }

    qb.orderBy('booking.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return {
      items,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOneForUser(userId: number, bookingId: number): Promise<Booking> {
    const booking = await this.bookingRepository.findOne({
      where: { id: bookingId },
      relations: ['tourSchedule', 'tourSchedule.tour', 'voucher', 'payments', 'passengers'],
    });
    if (!booking) {
      throw new NotFoundException({
        errorCode: 'BOOKING_NOT_FOUND',
        message: 'Không tìm thấy đơn đặt tour',
      });
    }
    if (Number(booking.userId) !== Number(userId)) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_BOOKING_ACCESS',
        message: 'Bạn không có quyền truy cập đơn đặt tour này',
      });
    }
    return booking;
  }

  async findAllForAdmin(query: AdminQueryBookingDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const qb = this.bookingRepository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.user', 'user')
      .leftJoinAndSelect('booking.tourSchedule', 'schedule')
      .leftJoinAndSelect('schedule.tour', 'tour')
      .leftJoinAndSelect('booking.payments', 'payments');

    if (query.status) {
      qb.andWhere('booking.status = :status', { status: query.status });
    }
    if (query.tourId) {
      qb.andWhere('schedule.tourId = :tourId', { tourId: query.tourId });
    }
    if (query.tourScheduleId) {
      qb.andWhere('booking.tourScheduleId = :tourScheduleId', {
        tourScheduleId: query.tourScheduleId,
      });
    }
    if (query.userId) {
      qb.andWhere('booking.userId = :userId', { userId: query.userId });
    }
    if (query.search?.trim()) {
      const kw = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        new Brackets((subQb) => {
          subQb
            .where('LOWER(booking.bookingCode) LIKE :kw', { kw })
            .orWhere("LOWER(COALESCE(user.fullName, '')) LIKE :kw", { kw })
            .orWhere("LOWER(COALESCE(user.email, '')) LIKE :kw", { kw })
            .orWhere("LOWER(COALESCE(tour.title, '')) LIKE :kw", { kw });
        }),
      );
    }
    if (query.fromDate) {
      qb.andWhere('booking.createdAt >= :fromDate', { fromDate: new Date(query.fromDate) });
    }
    if (query.toDate) {
      qb.andWhere('booking.createdAt <= :toDate', { toDate: this.normalizeEndDate(query.toDate) });
    }

    qb.orderBy('booking.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return {
      items,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOneForAdmin(bookingId: number): Promise<Booking> {
    const booking = await this.bookingRepository.findOne({
      where: { id: bookingId },
      relations: ['user', 'tourSchedule', 'tourSchedule.tour', 'voucher', 'payments', 'passengers'],
    });
    if (!booking) {
      throw new NotFoundException({
        errorCode: 'BOOKING_NOT_FOUND',
        message: 'Không tìm thấy đơn đặt tour',
      });
    }
    return booking;
  }

  async cancelBooking(userId: number, bookingId: number, dto: CancelBookingDto) {
    return this.dataSource
      .transaction(async (manager) => {
        const now = new Date();

        const booking = await manager
          .createQueryBuilder(Booking, 'booking')
          .setLock('pessimistic_write')
          .where('booking.id = :id', { id: bookingId })
          .getOne();

        if (!booking) {
          throw new NotFoundException({
            errorCode: 'BOOKING_NOT_FOUND',
            message: 'Không tìm thấy đơn đặt tour',
          });
        }

        if (Number(booking.userId) !== Number(userId)) {
          throw new ForbiddenException({
            errorCode: 'FORBIDDEN_BOOKING_ACCESS',
            message: 'Bạn không có quyền hủy đơn đặt tour này',
          });
        }

        if (
          booking.status === BookingStatus.COMPLETED ||
          booking.status === BookingStatus.CANCELLED ||
          booking.status === BookingStatus.EXPIRED
        ) {
          const statusLabelMap: Record<BookingStatus, string> = {
            [BookingStatus.PENDING_PAYMENT]: 'chờ thanh toán',
            [BookingStatus.DEPOSITED]: 'đã đặt cọc',
            [BookingStatus.PAID]: 'đã thanh toán đủ',
            [BookingStatus.COMPLETED]: 'đã hoàn thành',
            [BookingStatus.CANCELLED]: 'đã hủy',
            [BookingStatus.EXPIRED]: 'đã hết hạn',
          };
          throw new BadRequestException({
            errorCode: 'BOOKING_CANNOT_CANCEL',
            message: `Không thể hủy đơn vì đơn đang ở trạng thái ${statusLabelMap[booking.status]}`,
          });
        }

        const schedule = await manager
          .createQueryBuilder(TourSchedule, 'schedule')
          .setLock('pessimistic_write')
          .where('schedule.id = :id', { id: booking.tourScheduleId })
          .getOne();

        if (!schedule) {
          throw new NotFoundException({
            errorCode: 'SCHEDULE_NOT_FOUND',
            message: 'Không tìm thấy đợt khởi hành',
          });
        }

        // QT4: Chỉ được hủy trước ngày khởi hành
        if (now >= schedule.startDate) {
          throw new BadRequestException({
            errorCode: 'BOOKING_CANNOT_CANCEL_AFTER_START',
            message: 'Không thể hủy đơn sau khi chuyến đi đã khởi hành',
          });
        }

        // Hoàn trả số chỗ về TourSchedule và mở lại FULL -> OPEN nếu còn chỗ
        await this.releaseScheduleSeats(manager, schedule, booking.numPeople, now);

        const wasPendingPayment = booking.status === BookingStatus.PENDING_PAYMENT;

        // QT4: Tính số tiền hoàn theo mốc ngày
        const paidAmount = Number(booking.paidAmount);
        let refundAmount = 0;

        if (!wasPendingPayment && paidAmount > 0) {
          const daysBeforeDeparture = (schedule.startDate.getTime() - now.getTime()) / MS_PER_DAY;
          if (daysBeforeDeparture >= 7) {
            refundAmount = Math.round(paidAmount * 0.8);
          } else if (daysBeforeDeparture >= 3) {
            refundAmount = Math.round(paidAmount * 0.5);
          } else {
            refundAmount = 0;
          }
        }

        // Chuyển các giao dịch PENDING hiện có sang FAILED để tránh Admin duyệt nhầm
        await manager.update(
          Payment,
          { bookingId: booking.id, status: PaymentStatus.PENDING },
          { status: PaymentStatus.FAILED, note: 'Đơn đặt tour đã bị hủy bởi khách hàng' },
        );

        // Hoàn lại lượt dùng Voucher nếu đơn bị hủy khi chưa thanh toán/chưa cọc
        if (wasPendingPayment) {
          await this.restoreVoucherUsage(manager, booking.voucherId);
        }

        booking.status = BookingStatus.CANCELLED;
        booking.cancelReason = dto.cancelReason ?? null;
        booking.cancelledAt = now;
        await manager.save(Booking, booking);

        let refundPayment: Payment | null = null;
        if (refundAmount > 0) {
          refundPayment = manager.create(Payment, {
            bookingId: booking.id,
            paymentCode: this.generateCode('REF'),
            paymentType: PaymentType.REFUND,
            paymentMethod: PaymentMethod.BANK_TRANSFER,
            amount: String(refundAmount),
            status: PaymentStatus.PENDING,
          });
          refundPayment = await manager.save(Payment, refundPayment);
        }

        return {
          booking,
          refundAmount,
          refundPayment,
        };
      })
      .then((res) => {
        this.notificationsGateway?.notifyAdmins({
          type: 'BOOKING_CANCELLED',
          title: 'Khách hàng hủy đơn',
          message: `Đơn ${res.booking.bookingCode} đã bị hủy.${res.refundAmount > 0 ? ` Cần duyệt hoàn tiền ${res.refundAmount.toLocaleString('vi-VN')}đ.` : ''}`,
          bookingId: Number(res.booking.id),
          bookingCode: res.booking.bookingCode,
        });
        return res;
      });
  }

  /**
   * N03: Tự động hủy các đơn PENDING_PAYMENT quá hạn giữ chỗ 24h (EXPIRED) và hoàn chỗ.
   */
  async expireOverdueBookings(): Promise<number> {
    const now = new Date();
    const overdueBookings = await this.bookingRepository
      .createQueryBuilder('booking')
      .select(['booking.id'])
      .where('booking.status = :status', { status: BookingStatus.PENDING_PAYMENT })
      .andWhere('booking.holdExpiresAt < :now', { now })
      .getMany();

    let expiredCount = 0;
    for (const item of overdueBookings) {
      await this.dataSource.transaction(async (manager) => {
        const booking = await manager
          .createQueryBuilder(Booking, 'booking')
          .setLock('pessimistic_write')
          .where('booking.id = :id', { id: item.id })
          .getOne();

        if (!booking || booking.status !== BookingStatus.PENDING_PAYMENT) {
          return;
        }

        const schedule = await manager
          .createQueryBuilder(TourSchedule, 'schedule')
          .setLock('pessimistic_write')
          .where('schedule.id = :id', { id: booking.tourScheduleId })
          .getOne();

        if (schedule) {
          await this.releaseScheduleSeats(manager, schedule, booking.numPeople, now);
        }

        await this.restoreVoucherUsage(manager, booking.voucherId);

        booking.status = BookingStatus.EXPIRED;
        await manager.save(Booking, booking);
        expiredCount += 1;
      });
    }

    return expiredCount;
  }

  /**
   * Nhắc hạn đóng nốt 70% còn lại cho các đơn DEPOSITED trước hạn chót (3–5 ngày trước ngày khởi hành).
   * Dùng Redis chống gửi trùng lặp cho cùng một đơn.
   */
  async sendFinalPaymentReminders(): Promise<number> {
    const now = new Date();
    const minStart = new Date(now.getTime() + FINAL_PAYMENT_DEADLINE_DAYS * MS_PER_DAY);
    const maxStart = new Date(now.getTime() + FINAL_PAYMENT_REMINDER_WINDOW_DAYS * MS_PER_DAY);

    const dueBookings = await this.bookingRepository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.tourSchedule', 'schedule')
      .leftJoinAndSelect('booking.user', 'user')
      .where('booking.status = :status', { status: BookingStatus.DEPOSITED })
      .andWhere('schedule.startDate >= :minStart', { minStart })
      .andWhere('schedule.startDate <= :maxStart', { maxStart })
      .getMany();

    let remindedCount = 0;
    for (const booking of dueBookings) {
      if (!booking.user || !booking.tourSchedule) continue;
      const dedupKey = `final_pay_reminded:${booking.id}`;
      if (this.redisService) {
        const alreadySent = await this.redisService.exists(dedupKey);
        if (alreadySent) continue;
      }

      const remainingAmount = Math.max(0, Number(booking.totalAmount) - Number(booking.paidAmount));
      if (remainingAmount <= 0) continue;

      const deadlineDate = new Date(
        booking.tourSchedule.startDate.getTime() - FINAL_PAYMENT_DEADLINE_DAYS * MS_PER_DAY,
      );

      if (this.mailService) {
        await this.mailService.sendFinalPaymentReminderEmail(
          booking.user.email,
          booking.user.fullName,
          booking.bookingCode,
          remainingAmount,
          deadlineDate,
          booking.tourSchedule.startDate,
        );
      }

      if (this.redisService) {
        await this.redisService.setWithTtl(dedupKey, '1', REMINDER_DEDUP_TTL_SECONDS);
      }
      remindedCount += 1;
    }

    return remindedCount;
  }

  /**
   * Tự động hủy các đơn DEPOSITED đã quá hạn đóng nốt 70% (< 3 ngày trước ngày khởi hành),
   * hoàn lại chỗ về TourSchedule và gửi email thông báo (mất cọc theo QT4).
   */
  async cancelOverdueDepositedBookings(): Promise<number> {
    const now = new Date();
    const deadlineCutoff = new Date(now.getTime() + FINAL_PAYMENT_DEADLINE_DAYS * MS_PER_DAY);

    const overdueDeposited = await this.bookingRepository
      .createQueryBuilder('booking')
      .innerJoin('booking.tourSchedule', 'schedule')
      .select(['booking.id'])
      .where('booking.status = :status', { status: BookingStatus.DEPOSITED })
      .andWhere('schedule.startDate < :deadlineCutoff', { deadlineCutoff })
      .getMany();

    let cancelledCount = 0;
    for (const item of overdueDeposited) {
      const cancelledInfo = await this.dataSource.transaction(async (manager) => {
        const booking = await manager
          .createQueryBuilder(Booking, 'booking')
          .setLock('pessimistic_write')
          .where('booking.id = :id', { id: item.id })
          .getOne();

        if (!booking || booking.status !== BookingStatus.DEPOSITED) {
          return null;
        }

        const schedule = await manager
          .createQueryBuilder(TourSchedule, 'schedule')
          .setLock('pessimistic_write')
          .where('schedule.id = :id', { id: booking.tourScheduleId })
          .getOne();

        if (!schedule) {
          return null;
        }

        schedule.bookedCount = Math.max(0, schedule.bookedCount - booking.numPeople);
        if (
          schedule.status === TourScheduleStatus.FULL &&
          schedule.bookedCount < schedule.maxParticipants
        ) {
          schedule.status = TourScheduleStatus.OPEN;
        }
        await manager.save(TourSchedule, schedule);

        booking.status = BookingStatus.CANCELLED;
        booking.cancelledAt = now;
        booking.cancelReason =
          'Tự động hủy do quá hạn thanh toán 70% còn lại trước ngày khởi hành 3 ngày';
        await manager.save(Booking, booking);

        const user = await manager.findOne(User, { where: { id: booking.userId } });
        return { booking, schedule, user };
      });

      if (cancelledInfo) {
        cancelledCount += 1;
        if (cancelledInfo.user && this.mailService) {
          await this.mailService.sendDepositOverdueCancelledEmail(
            cancelledInfo.user.email,
            cancelledInfo.user.fullName,
            cancelledInfo.booking.bookingCode,
            cancelledInfo.schedule.startDate,
          );
        }
      }
    }

    return cancelledCount;
  }

  async processFinalPaymentDeadlines(): Promise<{
    remindedCount: number;
    cancelledCount: number;
  }> {
    const remindedCount = await this.sendFinalPaymentReminders();
    const cancelledCount = await this.cancelOverdueDepositedBookings();
    return { remindedCount, cancelledCount };
  }
}
