import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  TourScheduleStatus,
} from '../../common/constants/enums';
import { Booking, Payment, TourSchedule, Voucher } from '../../database/entities';
import { VouchersService } from '../vouchers/vouchers.service';
import {
  AdminQueryBookingDto,
  CancelBookingDto,
  CreateBookingDto,
  QueryBookingDto,
} from './dto/bookings.dto';

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

@Injectable()
export class BookingsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Booking)
    private readonly bookingRepository: Repository<Booking>,
    private readonly vouchersService: VouchersService,
  ) {}

  private generateCode(prefix: string): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}-${timestamp}-${random}`;
  }

  private normalizeEndDate(rawDate: string): Date {
    return rawDate.length === 10 ? new Date(`${rawDate}T23:59:59.999Z`) : new Date(rawDate);
  }

  async createBooking(userId: number, dto: CreateBookingDto): Promise<Booking> {
    if (dto.numPeople < 1 || dto.numPeople > 10) {
      throw new BadRequestException({
        errorCode: 'INVALID_NUM_PEOPLE',
        message: 'Số lượng khách mỗi đơn phải từ 1 đến 10 người',
      });
    }

    return this.dataSource.transaction(async (manager) => {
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

      // QT1: Chống quá tải chỗ (Anti-Overbooking)
      if (schedule.bookedCount + dto.numPeople > schedule.maxParticipants) {
        throw new ConflictException({
          errorCode: 'INSUFFICIENT_SEATS',
          message: 'Số chỗ còn lại không đủ cho số lượng khách yêu cầu',
        });
      }

      const unitPrice = Number(schedule.price);
      const subtotal = unitPrice * dto.numPeople;
      let discountAmount = 0;
      let voucherId: number | null = null;

      // QT5: Khóa dòng voucher trong cùng transaction nếu có mã giảm giá
      if (dto.voucherCode) {
        const voucher = await manager
          .createQueryBuilder(Voucher, 'voucher')
          .setLock('pessimistic_write')
          .where('voucher.code = :code', { code: dto.voucherCode.trim().toUpperCase() })
          .getOne();

        discountAmount = this.vouchersService.validateAndCalculateDiscount(voucher, subtotal, now);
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

      return manager.save(Booking, booking);
    });
  }

  async findMyBookings(userId: number, query: QueryBookingDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const qb = this.bookingRepository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.tourSchedule', 'schedule')
      .leftJoinAndSelect('schedule.tour', 'tour')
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
      relations: ['tourSchedule', 'tourSchedule.tour', 'voucher', 'payments'],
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
      relations: ['user', 'tourSchedule', 'tourSchedule.tour', 'voucher', 'payments'],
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
    return this.dataSource.transaction(async (manager) => {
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
        throw new BadRequestException({
          errorCode: 'BOOKING_CANNOT_CANCEL',
          message: `Không thể hủy đơn ở trạng thái ${booking.status}`,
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

      // Hoàn trả số chỗ về TourSchedule
      schedule.bookedCount = Math.max(0, schedule.bookedCount - booking.numPeople);
      await manager.save(TourSchedule, schedule);

      // QT4: Tính số tiền hoàn theo mốc ngày
      const paidAmount = Number(booking.paidAmount);
      let refundAmount = 0;

      if (booking.status !== BookingStatus.PENDING_PAYMENT && paidAmount > 0) {
        const daysBeforeDeparture = (schedule.startDate.getTime() - now.getTime()) / MS_PER_DAY;
        if (daysBeforeDeparture >= 7) {
          refundAmount = Math.round(paidAmount * 0.8);
        } else if (daysBeforeDeparture >= 3) {
          refundAmount = Math.round(paidAmount * 0.5);
        } else {
          refundAmount = 0;
        }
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
          schedule.bookedCount = Math.max(0, schedule.bookedCount - booking.numPeople);
          await manager.save(TourSchedule, schedule);
        }

        booking.status = BookingStatus.EXPIRED;
        await manager.save(Booking, booking);
        expiredCount += 1;
      });
    }

    return expiredCount;
  }
}
