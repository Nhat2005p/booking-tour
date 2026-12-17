import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as crypto from 'crypto';
import { Brackets, DataSource, Repository } from 'typeorm';
import {
  AttachableType,
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
} from '../../common/constants/enums';
import { Attachment, Booking, Payment, TourSchedule, User } from '../../database/entities';
import { MailService } from '../mail/mail.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import {
  AdminQueryPaymentDto,
  ConfirmRefundDto,
  CreatePaymentDto,
  CreateVnpayPaymentDto,
  MockWebhookDto,
  RejectPaymentDto,
} from './dto/payments.dto';
import { buildVnpayPaymentUrl, formatVnpayDate, verifyVnpaySignature } from './vnpay.helper';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class PaymentsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly mailService: MailService,
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    @InjectRepository(Booking)
    private readonly bookingRepository: Repository<Booking>,
    @Optional() private readonly notificationsGateway?: NotificationsGateway,
  ) {}

  private generatePaymentCode(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `PAY-${timestamp}-${random}`;
  }

  private async notifyPaymentSuccess(booking: Booking, user: User | null): Promise<void> {
    if (!user) return;
    if (booking.status === BookingStatus.PAID) {
      await this.mailService.sendPaymentCompletedEmail(
        user.email,
        user.fullName,
        booking.bookingCode,
        Number(booking.totalAmount),
      );
    } else if (booking.status === BookingStatus.DEPOSITED) {
      const remaining = Number(booking.totalAmount) - Number(booking.paidAmount);
      await this.mailService.sendDepositConfirmedEmail(
        user.email,
        user.fullName,
        booking.bookingCode,
        Number(booking.paidAmount),
        remaining,
      );
    }
  }

  private validatePaymentRule(
    booking: Booking,
    schedule: TourSchedule,
    paymentType: PaymentType,
    amount: number,
    now: Date,
  ): void {
    const totalAmount = Number(booking.totalAmount);
    const depositAmount = Number(booking.depositAmount);
    const paidAmount = Number(booking.paidAmount);

    if (paymentType === PaymentType.REFUND) {
      throw new BadRequestException({
        errorCode: 'INVALID_PAYMENT_TYPE',
        message: 'Khách hàng không thể tự tạo giao dịch hoàn tiền',
      });
    }

    if (paymentType === PaymentType.DEPOSIT) {
      if (booking.status !== BookingStatus.PENDING_PAYMENT) {
        throw new BadRequestException({
          errorCode: 'INVALID_BOOKING_STATUS',
          message: 'Chỉ có thể đặt cọc cho đơn đang chờ thanh toán',
        });
      }
      if (Math.round(amount) !== Math.round(depositAmount)) {
        throw new BadRequestException({
          errorCode: 'INVALID_DEPOSIT_AMOUNT',
          message: `Số tiền đặt cọc bắt buộc phải bằng đúng 30% (${depositAmount})`,
        });
      }
    } else if (paymentType === PaymentType.FULL_PAYMENT) {
      if (booking.status !== BookingStatus.PENDING_PAYMENT) {
        throw new BadRequestException({
          errorCode: 'INVALID_BOOKING_STATUS',
          message: 'Chỉ có thể thanh toán toàn bộ cho đơn đang chờ thanh toán',
        });
      }
      if (Math.round(amount) !== Math.round(totalAmount)) {
        throw new BadRequestException({
          errorCode: 'INVALID_PAYMENT_AMOUNT',
          message: `Số tiền thanh toán toàn bộ phải bằng ${totalAmount}`,
        });
      }
    } else if (paymentType === PaymentType.FINAL_PAYMENT) {
      if (booking.status !== BookingStatus.DEPOSITED) {
        throw new BadRequestException({
          errorCode: 'INVALID_BOOKING_STATUS',
          message: 'Chỉ có thể thanh toán phần còn lại cho đơn đã đặt cọc',
        });
      }
      // QT3: Thanh toán 70% còn lại trước ngày khởi hành ít nhất 3 ngày
      if (schedule.startDate.getTime() - now.getTime() < 3 * MS_PER_DAY) {
        throw new BadRequestException({
          errorCode: 'FINAL_PAYMENT_DEADLINE_PASSED',
          message: 'Đã quá hạn thanh toán phần còn lại (trước ngày khởi hành tối thiểu 3 ngày)',
        });
      }
      const remaining = totalAmount - paidAmount;
      if (Math.round(amount) !== Math.round(remaining)) {
        throw new BadRequestException({
          errorCode: 'INVALID_PAYMENT_AMOUNT',
          message: `Số tiền thanh toán phần còn lại phải bằng ${remaining}`,
        });
      }
    }

    if (paidAmount + amount > totalAmount) {
      throw new BadRequestException({
        errorCode: 'PAYMENT_EXCEEDS_TOTAL',
        message: 'Tổng số tiền thanh toán không được vượt quá tổng giá trị đơn',
      });
    }
  }

  async createPayment(userId: number, bookingId: number, dto: CreatePaymentDto): Promise<Payment> {
    return this.dataSource
      .transaction(async (manager) => {
        const now = new Date();
        const booking = await manager.findOne(Booking, { where: { id: bookingId } });
        if (!booking) {
          throw new NotFoundException({
            errorCode: 'BOOKING_NOT_FOUND',
            message: 'Không tìm thấy đơn đặt tour',
          });
        }
        if (Number(booking.userId) !== Number(userId)) {
          throw new ForbiddenException({
            errorCode: 'FORBIDDEN_BOOKING_ACCESS',
            message: 'Bạn không có quyền thanh toán cho đơn đặt tour này',
          });
        }

        const schedule = await manager.findOne(TourSchedule, {
          where: { id: booking.tourScheduleId },
        });
        if (!schedule) {
          throw new NotFoundException({
            errorCode: 'SCHEDULE_NOT_FOUND',
            message: 'Không tìm thấy đợt khởi hành',
          });
        }

        if (
          booking.status === BookingStatus.PENDING_PAYMENT &&
          booking.holdExpiresAt &&
          booking.holdExpiresAt.getTime() < now.getTime()
        ) {
          throw new BadRequestException({
            errorCode: 'BOOKING_HOLD_EXPIRED',
            message: 'Đơn đặt tour đã quá hạn giữ chỗ 24 giờ',
          });
        }

        const existingPending = await this.paymentRepository.findOne({
          where: { bookingId: booking.id, status: PaymentStatus.PENDING },
        });
        if (existingPending) {
          throw new ConflictException({
            errorCode: 'PAYMENT_PENDING_EXISTS',
            message: 'Đơn đặt tour đang có một giao dịch chờ xác nhận',
          });
        }

        this.validatePaymentRule(booking, schedule, dto.paymentType, dto.amount, now);

        const payment = manager.create(Payment, {
          bookingId: booking.id,
          paymentCode: this.generatePaymentCode(),
          paymentType: dto.paymentType,
          paymentMethod: dto.paymentMethod,
          amount: String(dto.amount),
          status: PaymentStatus.PENDING,
          transactionRef: dto.transactionRef ?? null,
          note: dto.note ?? null,
        });

        const savedPayment = await manager.save(Payment, payment);

        if (dto.proofUrl) {
          const attachment = manager.create(Attachment, {
            attachableType: AttachableType.PAYMENT,
            attachableId: savedPayment.id,
            url: dto.proofUrl,
            fileName: dto.proofUrl.split('/').pop() || 'proof.png',
            fileType: 'image/png',
            fileSize: 0,
          });
          await manager.save(Attachment, attachment);
        }

        return savedPayment;
      })
      .then((savedPayment) => {
        this.notificationsGateway?.notifyAdmins({
          type: 'PAYMENT_CREATED',
          title: 'Yêu cầu thanh toán mới',
          message: `Giao dịch ${savedPayment.paymentCode} (${Number(savedPayment.amount).toLocaleString('vi-VN')}đ) đang chờ xác nhận.`,
          bookingId: Number(savedPayment.bookingId),
        });
        return savedPayment;
      });
  }

  async findByBookingForUser(userId: number, bookingId: number): Promise<Payment[]> {
    const booking = await this.bookingRepository.findOne({ where: { id: bookingId } });
    if (!booking) {
      throw new NotFoundException({
        errorCode: 'BOOKING_NOT_FOUND',
        message: 'Không tìm thấy đơn đặt tour',
      });
    }
    if (Number(booking.userId) !== Number(userId)) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_BOOKING_ACCESS',
        message: 'Bạn không có quyền xem lịch sử thanh toán của đơn này',
      });
    }

    return this.paymentRepository.find({
      where: { bookingId },
      order: { createdAt: 'DESC' },
    });
  }

  async findAllForAdmin(query: AdminQueryPaymentDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortOrder = query.sortOrder ?? 'DESC';

    const qb = this.paymentRepository
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.booking', 'booking')
      .leftJoinAndSelect('booking.user', 'user')
      .leftJoinAndSelect('booking.tourSchedule', 'schedule')
      .leftJoinAndSelect('schedule.tour', 'tour');

    if (query.status) {
      qb.andWhere('payment.status = :status', { status: query.status });
    }
    if (query.paymentType) {
      qb.andWhere('payment.paymentType = :paymentType', { paymentType: query.paymentType });
    }
    if (query.paymentMethod) {
      qb.andWhere('payment.paymentMethod = :paymentMethod', { paymentMethod: query.paymentMethod });
    }
    if (query.search?.trim()) {
      const kw = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        new Brackets((subQb) => {
          subQb
            .where('LOWER(payment.paymentCode) LIKE :kw', { kw })
            .orWhere("LOWER(COALESCE(payment.transactionRef, '')) LIKE :kw", { kw })
            .orWhere('LOWER(booking.bookingCode) LIKE :kw', { kw })
            .orWhere('CAST(booking.id AS CHAR) LIKE :kw', { kw })
            .orWhere("LOWER(COALESCE(user.fullName, '')) LIKE :kw", { kw })
            .orWhere("LOWER(COALESCE(user.email, '')) LIKE :kw", { kw })
            .orWhere("LOWER(COALESCE(tour.title, '')) LIKE :kw", { kw });
        }),
      );
    }

    qb.orderBy('payment.createdAt', sortOrder)
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();

    const summaryRaw = await this.paymentRepository
      .createQueryBuilder('p')
      .select(
        'SUM(CASE WHEN p.status = :pendingStatus AND p.paymentType != :refundType THEN 1 ELSE 0 END)',
        'pendingPaymentsCount',
      )
      .addSelect(
        'SUM(CASE WHEN p.status = :pendingStatus AND p.paymentType = :refundType THEN 1 ELSE 0 END)',
        'pendingRefundsCount',
      )
      .setParameters({
        pendingStatus: PaymentStatus.PENDING,
        refundType: PaymentType.REFUND,
      })
      .getRawOne<{ pendingPaymentsCount?: string; pendingRefundsCount?: string }>();

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      summary: {
        pendingPaymentsCount: Number(summaryRaw?.pendingPaymentsCount ?? 0),
        pendingRefundsCount: Number(summaryRaw?.pendingRefundsCount ?? 0),
      },
    };
  }

  async verifyPayment(adminId: number, paymentId: number) {
    const result = await this.dataSource.transaction(async (manager) => {
      const now = new Date();
      const payment = await manager
        .createQueryBuilder(Payment, 'payment')
        .setLock('pessimistic_write')
        .where('payment.id = :id', { id: paymentId })
        .getOne();

      if (!payment) {
        throw new NotFoundException({
          errorCode: 'PAYMENT_NOT_FOUND',
          message: 'Không tìm thấy giao dịch',
        });
      }
      if (payment.status !== PaymentStatus.PENDING) {
        throw new BadRequestException({
          errorCode: 'PAYMENT_ALREADY_PROCESSED',
          message: 'Giao dịch này đã được xử lý trước đó',
        });
      }
      if (payment.paymentType === PaymentType.REFUND) {
        throw new BadRequestException({
          errorCode: 'INVALID_PAYMENT_TYPE',
          message: 'Vui lòng dùng API xác nhận hoàn tiền cho giao dịch REFUND',
        });
      }

      const booking = await manager
        .createQueryBuilder(Booking, 'booking')
        .setLock('pessimistic_write')
        .where('booking.id = :id', { id: payment.bookingId })
        .getOne();

      if (!booking) {
        throw new NotFoundException({
          errorCode: 'BOOKING_NOT_FOUND',
          message: 'Không tìm thấy đơn đặt tour',
        });
      }

      const schedule = await manager.findOne(TourSchedule, {
        where: { id: booking.tourScheduleId },
      });
      if (!schedule) {
        throw new NotFoundException({
          errorCode: 'SCHEDULE_NOT_FOUND',
          message: 'Không tìm thấy đợt khởi hành',
        });
      }

      this.validatePaymentRule(booking, schedule, payment.paymentType, Number(payment.amount), now);

      const newPaidAmount = Number(booking.paidAmount) + Number(payment.amount);
      const totalAmount = Number(booking.totalAmount);
      const depositAmount = Number(booking.depositAmount);

      if (newPaidAmount > totalAmount) {
        throw new BadRequestException({
          errorCode: 'PAYMENT_EXCEEDS_TOTAL',
          message: 'Tổng tiền đã xác nhận vượt quá tổng giá trị đơn',
        });
      }

      booking.paidAmount = String(newPaidAmount);
      if (newPaidAmount >= totalAmount) {
        booking.status = BookingStatus.PAID;
      } else if (newPaidAmount >= depositAmount) {
        booking.status = BookingStatus.DEPOSITED;
      }
      await manager.save(Booking, booking);

      payment.status = PaymentStatus.PAID;
      payment.verifiedBy = adminId;
      payment.verifiedAt = now;
      payment.paidAt = now;
      await manager.save(Payment, payment);

      const user = await manager.findOne(User, { where: { id: booking.userId } });
      return { payment, booking, user };
    });

    await this.notifyPaymentSuccess(result.booking, result.user);
    this.notificationsGateway?.notifyUser(Number(result.booking.userId), {
      type: 'PAYMENT_VERIFIED',
      title: 'Thanh toán đã được xác nhận',
      message: `Giao dịch ${result.payment.paymentCode} cho đơn ${result.booking.bookingCode} đã được duyệt.`,
      bookingId: Number(result.booking.id),
      bookingCode: result.booking.bookingCode,
    });

    return { payment: result.payment, booking: result.booking };
  }

  async rejectPayment(adminId: number, paymentId: number, dto: RejectPaymentDto): Promise<Payment> {
    const payment = await this.paymentRepository.findOne({ where: { id: paymentId } });
    if (!payment) {
      throw new NotFoundException({
        errorCode: 'PAYMENT_NOT_FOUND',
        message: 'Không tìm thấy giao dịch',
      });
    }
    if (payment.status !== PaymentStatus.PENDING) {
      throw new BadRequestException({
        errorCode: 'PAYMENT_ALREADY_PROCESSED',
        message: 'Giao dịch này đã được xử lý trước đó',
      });
    }

    payment.status = PaymentStatus.FAILED;
    payment.note = dto.note;
    payment.verifiedBy = adminId;
    payment.verifiedAt = new Date();
    const saved = await this.paymentRepository.save(payment);
    const booking = await this.bookingRepository.findOne({ where: { id: payment.bookingId } });
    if (booking) {
      this.notificationsGateway?.notifyUser(Number(booking.userId), {
        type: 'PAYMENT_REJECTED',
        title: 'Giao dịch thanh toán bị từ chối',
        message: `Giao dịch ${saved.paymentCode} cho đơn ${booking.bookingCode} bị từ chối: ${dto.note}`,
        bookingId: Number(booking.id),
        bookingCode: booking.bookingCode,
      });
    }
    return saved;
  }

  async confirmRefund(adminId: number, paymentId: number, dto: ConfirmRefundDto) {
    const result = await this.dataSource.transaction(async (manager) => {
      const now = new Date();
      const payment = await manager
        .createQueryBuilder(Payment, 'payment')
        .setLock('pessimistic_write')
        .where('payment.id = :id', { id: paymentId })
        .getOne();

      if (!payment) {
        throw new NotFoundException({
          errorCode: 'PAYMENT_NOT_FOUND',
          message: 'Không tìm thấy giao dịch',
        });
      }
      if (payment.paymentType !== PaymentType.REFUND) {
        throw new BadRequestException({
          errorCode: 'INVALID_PAYMENT_TYPE',
          message: 'Giao dịch này không phải giao dịch hoàn tiền (REFUND)',
        });
      }
      if (payment.status !== PaymentStatus.PENDING) {
        throw new BadRequestException({
          errorCode: 'PAYMENT_ALREADY_PROCESSED',
          message: 'Giao dịch hoàn tiền đã được xử lý trước đó',
        });
      }

      payment.status = PaymentStatus.REFUNDED;
      payment.transactionRef = dto.transactionRef;
      if (dto.note) payment.note = dto.note;
      payment.verifiedBy = adminId;
      payment.verifiedAt = now;
      payment.paidAt = now;
      await manager.save(Payment, payment);

      const booking = await manager.findOne(Booking, { where: { id: payment.bookingId } });
      const user = booking ? await manager.findOne(User, { where: { id: booking.userId } }) : null;

      return { payment, booking, user };
    });

    if (result.user && result.booking) {
      await this.mailService.sendRefundConfirmedEmail(
        result.user.email,
        result.user.fullName,
        result.booking.bookingCode,
        Number(result.payment.amount),
        dto.transactionRef,
      );
      this.notificationsGateway?.notifyUser(Number(result.booking.userId), {
        type: 'PAYMENT_REFUNDED',
        title: 'Hoàn tiền thành công',
        message: `Đã hoàn ${Number(result.payment.amount).toLocaleString('vi-VN')}đ cho đơn ${result.booking.bookingCode} (Mã GD: ${dto.transactionRef}).`,
        bookingId: Number(result.booking.id),
        bookingCode: result.booking.bookingCode,
      });
    }

    return result.payment;
  }

  async handleMockWebhook(signature: string | undefined, dto: MockWebhookDto) {
    const secret = this.configService.get<string>(
      'PAYMENT_WEBHOOK_SECRET',
      'change_me_hmac_webhook_secret',
    );
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(dto))
      .digest('hex');

    if (
      !signature ||
      signature.length !== expectedSignature.length ||
      !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))
    ) {
      throw new UnauthorizedException({
        errorCode: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Chữ ký HMAC webhook không hợp lệ',
      });
    }

    const result = await this.dataSource.transaction(async (manager) => {
      const existing = await manager.findOne(Payment, {
        where: { idempotencyKey: dto.idempotencyKey },
      });
      if (existing) {
        throw new ConflictException({
          errorCode: 'DUPLICATE_IDEMPOTENCY_KEY',
          message: 'Giao dịch với Idempotency Key này đã được xử lý',
        });
      }

      const booking = await manager
        .createQueryBuilder(Booking, 'booking')
        .setLock('pessimistic_write')
        .where('booking.bookingCode = :code', { code: dto.bookingCode })
        .getOne();

      if (!booking) {
        throw new NotFoundException({
          errorCode: 'BOOKING_NOT_FOUND',
          message: 'Không tìm thấy đơn đặt tour',
        });
      }

      const schedule = await manager.findOne(TourSchedule, {
        where: { id: booking.tourScheduleId },
      });
      if (!schedule) {
        throw new NotFoundException({
          errorCode: 'SCHEDULE_NOT_FOUND',
          message: 'Không tìm thấy đợt khởi hành',
        });
      }

      const now = new Date();
      if (
        booking.status === BookingStatus.PENDING_PAYMENT &&
        booking.holdExpiresAt &&
        booking.holdExpiresAt.getTime() < now.getTime()
      ) {
        throw new BadRequestException({
          errorCode: 'BOOKING_HOLD_EXPIRED',
          message: 'Đơn đặt tour đã quá hạn giữ chỗ 24 giờ',
        });
      }

      this.validatePaymentRule(booking, schedule, dto.paymentType, dto.amount, now);

      const newPaidAmount = Number(booking.paidAmount) + dto.amount;
      booking.paidAmount = String(newPaidAmount);
      if (newPaidAmount >= Number(booking.totalAmount)) {
        booking.status = BookingStatus.PAID;
      } else if (newPaidAmount >= Number(booking.depositAmount)) {
        booking.status = BookingStatus.DEPOSITED;
      }
      await manager.save(Booking, booking);

      const payment = manager.create(Payment, {
        bookingId: booking.id,
        paymentCode: this.generatePaymentCode(),
        paymentType: dto.paymentType,
        paymentMethod: PaymentMethod.MOCK_GATEWAY,
        amount: String(dto.amount),
        status: PaymentStatus.PAID,
        idempotencyKey: dto.idempotencyKey,
        transactionRef: dto.transactionRef,
        paidAt: now,
      });

      const savedPayment = await manager.save(Payment, payment);
      const user = await manager.findOne(User, { where: { id: booking.userId } });
      return { payment: savedPayment, booking, user };
    });

    await this.notifyPaymentSuccess(result.booking, result.user);
    this.notificationsGateway?.notifyUser(Number(result.booking.userId), {
      type: 'PAYMENT_VERIFIED',
      title: 'Thanh toán qua cổng thành công',
      message: `Giao dịch ${result.payment.paymentCode} (${Number(result.payment.amount).toLocaleString('vi-VN')}đ) cho đơn ${result.booking.bookingCode} đã được xác nhận tự động.`,
      bookingId: Number(result.booking.id),
      bookingCode: result.booking.bookingCode,
    });
    this.notificationsGateway?.notifyAdmins({
      type: 'PAYMENT_VERIFIED',
      title: 'Thanh toán trực tuyến thành công',
      message: `Đơn ${result.booking.bookingCode} vừa thanh toán ${Number(result.payment.amount).toLocaleString('vi-VN')}đ qua cổng thanh toán (Mã GD: ${result.payment.transactionRef}).`,
      bookingId: Number(result.booking.id),
      bookingCode: result.booking.bookingCode,
    });
    return { payment: result.payment, booking: result.booking };
  }

  async simulateGatewayPayment(
    userId: number,
    bookingId: number,
    payload: {
      paymentType: PaymentType;
      amount: number;
      provider?: string;
      idempotencyKey?: string;
    },
  ) {
    const booking = await this.bookingRepository.findOne({ where: { id: bookingId } });
    if (!booking) {
      throw new NotFoundException({
        errorCode: 'BOOKING_NOT_FOUND',
        message: 'Không tìm thấy đơn đặt tour',
      });
    }
    if (Number(booking.userId) !== Number(userId)) {
      throw new ForbiddenException({
        errorCode: 'FORBIDDEN_BOOKING_ACCESS',
        message: 'Bạn không có quyền thanh toán cho đơn đặt tour này',
      });
    }

    const providerPrefix = (payload.provider || 'VNPAY').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const webhookDto: MockWebhookDto = {
      bookingCode: booking.bookingCode,
      paymentType: payload.paymentType,
      amount: payload.amount,
      idempotencyKey:
        payload.idempotencyKey || `GW-${booking.bookingCode}-${payload.paymentType}-${Date.now()}`,
      transactionRef: `${providerPrefix}-${Date.now().toString(36).toUpperCase()}`,
    };

    const secret = this.configService.get<string>(
      'PAYMENT_WEBHOOK_SECRET',
      'change_me_hmac_webhook_secret',
    );
    const signature = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(webhookDto))
      .digest('hex');

    return this.handleMockWebhook(signature, webhookDto);
  }

  private getVnpayConfig() {
    const tmnCode = this.configService.get<string>('VNP_TMN_CODE', '').trim();
    const hashSecret = this.configService.get<string>('VNP_HASH_SECRET', '').trim();
    const vnpUrl = this.configService.get<string>(
      'VNP_URL',
      'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
    );
    const returnUrl = this.configService.get<string>(
      'VNP_RETURN_URL',
      'http://localhost:5173/payment/vnpay-return',
    );

    if (!tmnCode || !hashSecret) {
      throw new BadRequestException({
        errorCode: 'VNPAY_NOT_CONFIGURED',
        message: 'Chưa cấu hình VNP_TMN_CODE hoặc VNP_HASH_SECRET trong biến môi trường',
      });
    }

    return { tmnCode, hashSecret, vnpUrl, returnUrl };
  }

  async createVnpayUrl(
    userId: number,
    bookingId: number,
    clientIp: string,
    dto: CreateVnpayPaymentDto,
  ) {
    const { tmnCode, hashSecret, vnpUrl, returnUrl } = this.getVnpayConfig();

    const savedPayment = await this.dataSource.transaction(async (manager) => {
      const now = new Date();
      const booking = await manager.findOne(Booking, { where: { id: bookingId } });
      if (!booking) {
        throw new NotFoundException({
          errorCode: 'BOOKING_NOT_FOUND',
          message: 'Không tìm thấy đơn đặt tour',
        });
      }
      if (Number(booking.userId) !== Number(userId)) {
        throw new ForbiddenException({
          errorCode: 'FORBIDDEN_BOOKING_ACCESS',
          message: 'Bạn không có quyền thanh toán cho đơn đặt tour này',
        });
      }

      const schedule = await manager.findOne(TourSchedule, {
        where: { id: booking.tourScheduleId },
      });
      if (!schedule) {
        throw new NotFoundException({
          errorCode: 'SCHEDULE_NOT_FOUND',
          message: 'Không tìm thấy đợt khởi hành',
        });
      }

      this.validatePaymentRule(booking, schedule, dto.paymentType, dto.amount, now);

      const payment = manager.create(Payment, {
        bookingId: booking.id,
        paymentCode: this.generatePaymentCode(),
        paymentType: dto.paymentType,
        paymentMethod: PaymentMethod.MOCK_GATEWAY,
        amount: String(dto.amount),
        status: PaymentStatus.PENDING,
        note: 'VNPAY Sandbox',
      });

      return manager.save(Payment, payment);
    });

    const now = new Date();
    const expire = new Date(now.getTime() + 15 * 60 * 1000);
    const vnpParams: Record<string, string | number> = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: tmnCode,
      vnp_Locale: 'vn',
      vnp_CurrCode: 'VND',
      vnp_TxnRef: savedPayment.paymentCode,
      vnp_OrderInfo: `Thanh toan tour ${savedPayment.paymentCode}`,
      vnp_OrderType: 'other',
      vnp_Amount: Math.round(dto.amount) * 100,
      vnp_ReturnUrl: returnUrl,
      vnp_IpAddr: clientIp === '::1' ? '127.0.0.1' : clientIp || '127.0.0.1',
      vnp_CreateDate: formatVnpayDate(now),
      vnp_ExpireDate: formatVnpayDate(expire),
    };

    if (dto.bankCode) {
      vnpParams.vnp_BankCode = dto.bankCode;
    }

    const paymentUrl = buildVnpayPaymentUrl(vnpUrl, vnpParams, hashSecret);
    return {
      paymentUrl,
      paymentCode: savedPayment.paymentCode,
    };
  }

  private async processVnpayCallback(query: Record<string, string | undefined>) {
    const { hashSecret } = this.getVnpayConfig();
    if (!verifyVnpaySignature(query, hashSecret)) {
      return { rspCode: '97', message: 'Invalid signature', success: false };
    }

    const txnRef = query.vnp_TxnRef;
    const responseCode = query.vnp_ResponseCode;
    const vnpAmount = Number(query.vnp_Amount || 0) / 100;
    const vnpTransactionNo = query.vnp_TransactionNo || `VNP-${Date.now()}`;

    if (!txnRef) {
      return { rspCode: '01', message: 'Order not found', success: false };
    }

    const outcome: {
      rspCode: string;
      message: string;
      success: boolean;
      payment?: Payment;
      booking?: Booking | null;
      user?: User | null;
      alreadyConfirmed?: boolean;
    } = await this.dataSource.transaction(async (manager) => {
      const payment = await manager
        .createQueryBuilder(Payment, 'payment')
        .setLock('pessimistic_write')
        .where('payment.paymentCode = :code', { code: txnRef })
        .getOne();

      if (!payment) {
        return { rspCode: '01', message: 'Order not found', success: false };
      }

      if (Math.round(Number(payment.amount)) !== Math.round(vnpAmount)) {
        return { rspCode: '04', message: 'Invalid amount', success: false };
      }

      if (payment.status === PaymentStatus.PAID) {
        const existingBooking = await manager.findOne(Booking, {
          where: { id: payment.bookingId },
        });
        return {
          rspCode: '02',
          message: 'Order already confirmed',
          success: true,
          payment,
          booking: existingBooking,
          alreadyConfirmed: true,
        };
      }

      const booking = await manager
        .createQueryBuilder(Booking, 'booking')
        .setLock('pessimistic_write')
        .where('booking.id = :id', { id: payment.bookingId })
        .getOne();

      if (!booking) {
        return { rspCode: '01', message: 'Booking not found', success: false };
      }

      if (responseCode !== '00') {
        payment.status = PaymentStatus.FAILED;
        payment.transactionRef = vnpTransactionNo;
        payment.note = `VNPAY Sandbox failed (code=${responseCode})`;
        await manager.save(Payment, payment);
        return {
          rspCode: '00',
          message: 'Payment failed recorded',
          success: false,
          payment,
          booking,
        };
      }

      const now = new Date();
      const newPaidAmount = Number(booking.paidAmount) + Number(payment.amount);
      booking.paidAmount = String(newPaidAmount);
      if (newPaidAmount >= Number(booking.totalAmount)) {
        booking.status = BookingStatus.PAID;
      } else if (newPaidAmount >= Number(booking.depositAmount)) {
        booking.status = BookingStatus.DEPOSITED;
      }
      await manager.save(Booking, booking);

      payment.status = PaymentStatus.PAID;
      payment.transactionRef = vnpTransactionNo;
      payment.idempotencyKey = `VNPAY-${txnRef}-${vnpTransactionNo}`;
      payment.paidAt = now;
      await manager.save(Payment, payment);

      const user = await manager.findOne(User, { where: { id: booking.userId } });
      return {
        rspCode: '00',
        message: 'Confirm Success',
        success: true,
        payment,
        booking,
        user,
        alreadyConfirmed: false,
      };
    });

    if (outcome.success && !outcome.alreadyConfirmed && outcome.booking) {
      await this.notifyPaymentSuccess(outcome.booking, outcome.user ?? null);
      this.notificationsGateway?.notifyAdmins({
        type: 'PAYMENT_VERIFIED',
        title: 'Thanh toán VNPay Sandbox thành công',
        message: `Đơn ${outcome.booking.bookingCode} đã thanh toán tự động qua VNPay (${outcome.payment?.transactionRef}).`,
        bookingId: Number(outcome.booking.id),
        bookingCode: outcome.booking.bookingCode,
      });
    }

    return outcome;
  }

  async handleVnpayReturn(query: Record<string, string | undefined>) {
    const result = await this.processVnpayCallback(query);
    if (result.rspCode === '97') {
      throw new UnauthorizedException({
        errorCode: 'INVALID_VNPAY_SIGNATURE',
        message: 'Chữ ký VNPay không hợp lệ',
      });
    }
    return {
      success: result.success,
      message: result.message,
      paymentCode: query.vnp_TxnRef,
      transactionRef: result.payment?.transactionRef ?? query.vnp_TransactionNo,
      bookingCode: result.booking?.bookingCode,
      bookingStatus: result.booking?.status,
    };
  }

  async handleVnpayIpn(query: Record<string, string | undefined>) {
    const result = await this.processVnpayCallback(query);
    return {
      RspCode: result.rspCode,
      Message: result.message,
    };
  }
}
