import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as crypto from 'crypto';
import { DataSource } from 'typeorm';
import {
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
} from '../../common/constants/enums';
import { Booking, Payment, TourSchedule } from '../../database/entities';
import { MailService } from '../mail/mail.service';
import { PaymentsService } from './payments.service';
import { buildVnpayPaymentUrl } from './vnpay.helper';

describe('PaymentsService (QT3 & Webhook)', () => {
  let service: PaymentsService;

  const mockQb = {
    setLock: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
  };

  const mockManager = {
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(() => mockQb),
    create: jest.fn((_entity, data) => data),
    save: jest.fn(async (_entity, data) => ({ id: 1, ...data })),
  };

  const mockDataSource = {
    transaction: jest.fn((cb) => cb(mockManager)),
  };

  const mockMailService = {
    sendDepositConfirmedEmail: jest.fn(),
    sendPaymentCompletedEmail: jest.fn(),
    sendRefundConfirmedEmail: jest.fn(),
  };

  const mockPaymentRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: DataSource, useValue: mockDataSource },
        {
          provide: ConfigService,
          useValue: { get: jest.fn((_k, def) => def) },
        },
        { provide: MailService, useValue: mockMailService },
        { provide: getRepositoryToken(Payment), useValue: mockPaymentRepo },
        { provide: getRepositoryToken(Booking), useValue: { findOne: jest.fn() } },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
    jest.clearAllMocks();
    mockPaymentRepo.findOne.mockResolvedValue(null);
  });

  it('QT3: should reject DEPOSIT if amount != 30% depositAmount', async () => {
    mockManager.findOne
      .mockResolvedValueOnce({
        id: 1,
        userId: 1,
        tourScheduleId: 1,
        status: BookingStatus.PENDING_PAYMENT,
        totalAmount: '1000000',
        depositAmount: '300000',
        paidAmount: '0',
      } as Booking)
      .mockResolvedValueOnce({
        id: 1,
        startDate: new Date(Date.now() + 10 * 86400000),
      } as TourSchedule);

    await expect(
      service.createPayment(1, 1, {
        paymentType: PaymentType.DEPOSIT,
        paymentMethod: PaymentMethod.BANK_TRANSFER,
        amount: 200000,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('QT3: should reject FINAL_PAYMENT if < 3 days before startDate', async () => {
    mockManager.findOne
      .mockResolvedValueOnce({
        id: 1,
        userId: 1,
        tourScheduleId: 1,
        status: BookingStatus.DEPOSITED,
        totalAmount: '1000000',
        depositAmount: '300000',
        paidAmount: '300000',
      } as Booking)
      .mockResolvedValueOnce({
        id: 1,
        startDate: new Date(Date.now() + 2 * 86400000),
      } as TourSchedule);

    await expect(
      service.createPayment(1, 1, {
        paymentType: PaymentType.FINAL_PAYMENT,
        paymentMethod: PaymentMethod.BANK_TRANSFER,
        amount: 700000,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('Webhook: should reject invalid HMAC signature with 401', async () => {
    await expect(
      service.handleMockWebhook('invalid-sig', {
        bookingCode: 'BK-1',
        paymentType: PaymentType.DEPOSIT,
        amount: 300000,
        idempotencyKey: 'key-1',
        transactionRef: 'tx-1',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('Webhook: should reject duplicate idempotencyKey with 409', async () => {
    const dto = {
      bookingCode: 'BK-1',
      paymentType: PaymentType.DEPOSIT,
      amount: 300000,
      idempotencyKey: 'key-dup',
      transactionRef: 'tx-1',
    };
    const sig = crypto
      .createHmac('sha256', 'change_me_hmac_webhook_secret')
      .update(JSON.stringify(dto))
      .digest('hex');

    mockManager.findOne.mockResolvedValueOnce({ id: 99, status: PaymentStatus.PAID } as Payment);

    await expect(service.handleMockWebhook(sig, dto)).rejects.toThrow(ConflictException);
  });

  it('createPayment: should reject when booking already has a PENDING payment', async () => {
    mockManager.findOne
      .mockResolvedValueOnce({
        id: 1,
        userId: 1,
        tourScheduleId: 1,
        status: BookingStatus.PENDING_PAYMENT,
        totalAmount: '1000000',
        depositAmount: '300000',
        paidAmount: '0',
      } as Booking)
      .mockResolvedValueOnce({
        id: 1,
        startDate: new Date(Date.now() + 10 * 86400000),
      } as TourSchedule);
    mockPaymentRepo.findOne.mockResolvedValueOnce({ id: 5, status: PaymentStatus.PENDING });

    await expect(
      service.createPayment(1, 1, {
        paymentType: PaymentType.DEPOSIT,
        paymentMethod: PaymentMethod.BANK_TRANSFER,
        amount: 300000,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('verifyPayment: should reject verifying a duplicate DEPOSIT on an already DEPOSITED booking', async () => {
    mockQb.getOne
      .mockResolvedValueOnce({
        id: 2,
        bookingId: 1,
        paymentType: PaymentType.DEPOSIT,
        amount: '300000',
        status: PaymentStatus.PENDING,
      } as Payment)
      .mockResolvedValueOnce({
        id: 1,
        tourScheduleId: 1,
        status: BookingStatus.DEPOSITED,
        totalAmount: '1000000',
        depositAmount: '300000',
        paidAmount: '300000',
      } as Booking);
    mockManager.findOne.mockResolvedValueOnce({
      id: 1,
      startDate: new Date(Date.now() + 10 * 86400000),
    } as TourSchedule);

    await expect(service.verifyPayment(99, 2)).rejects.toThrow(BadRequestException);
  });

  it('findAllForAdmin: should filter, search, paginate, and return global pending summary', async () => {
    const listQb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[{ id: 10, paymentCode: 'PAY-001' }], 1]),
    };
    const summaryQb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      setParameters: jest.fn().mockReturnThis(),
      getRawOne: jest
        .fn()
        .mockResolvedValue({ pendingPaymentsCount: '4', pendingRefundsCount: '2' }),
    };
    mockPaymentRepo.createQueryBuilder.mockReturnValueOnce(listQb).mockReturnValueOnce(summaryQb);

    const res = await service.findAllForAdmin({
      page: 1,
      limit: 10,
      sortOrder: 'DESC',
      skip: 0,
      status: PaymentStatus.PENDING,
      paymentType: PaymentType.DEPOSIT,
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      search: 'PAY-001',
    });

    expect(listQb.andWhere).toHaveBeenCalledTimes(4);
    expect(res.items).toHaveLength(1);
    expect(res.meta).toEqual({ total: 1, page: 1, limit: 10, totalPages: 1 });
    expect(res.summary).toEqual({ pendingPaymentsCount: 4, pendingRefundsCount: 2 });
  });

  describe('VNPay Sandbox', () => {
    it('should throw BadRequestException if VNP_TMN_CODE or VNP_HASH_SECRET is missing', async () => {
      await expect(
        service.createVnpayUrl(1, 1, '127.0.0.1', {
          paymentType: PaymentType.DEPOSIT,
          amount: 300000,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should build valid signed VNPay Sandbox URL and verify return callback', async () => {
      const configSvc = (service as unknown as { configService: { get: jest.Mock } }).configService;
      configSvc.get.mockImplementation((key: string, def?: string) => {
        if (key === 'VNP_TMN_CODE') return 'TESTCODE';
        if (key === 'VNP_HASH_SECRET') return 'TESTSECRET123456';
        return def;
      });

      mockManager.findOne
        .mockResolvedValueOnce({
          id: 1,
          userId: 1,
          tourScheduleId: 1,
          status: BookingStatus.PENDING_PAYMENT,
          totalAmount: '1000000',
          depositAmount: '300000',
          paidAmount: '0',
        } as Booking)
        .mockResolvedValueOnce({
          id: 1,
          startDate: new Date(Date.now() + 10 * 86400000),
        } as TourSchedule);

      const urlRes = await service.createVnpayUrl(1, 1, '::1', {
        paymentType: PaymentType.DEPOSIT,
        amount: 300000,
        bankCode: 'NCB',
      });

      expect(urlRes.paymentUrl).toContain('https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?');
      expect(urlRes.paymentUrl).toContain('vnp_TmnCode=TESTCODE');
      expect(urlRes.paymentUrl).toContain('vnp_Amount=30000000');
      expect(urlRes.paymentUrl).toContain('vnp_SecureHash=');

      // Verify invalid signature throws 401
      await expect(
        service.handleVnpayReturn({
          vnp_TxnRef: urlRes.paymentCode,
          vnp_Amount: '30000000',
          vnp_ResponseCode: '00',
          vnp_SecureHash: 'bad-hash',
        }),
      ).rejects.toThrow(UnauthorizedException);

      // Verify valid signed callback updates booking & payment
      const signedUrl = buildVnpayPaymentUrl(
        'http://localhost/cb',
        {
          vnp_TxnRef: urlRes.paymentCode,
          vnp_Amount: '30000000',
          vnp_ResponseCode: '00',
          vnp_TransactionNo: '14001234',
        },
        'TESTSECRET123456',
      );
      const queryObj = Object.fromEntries(new URL(signedUrl).searchParams.entries());

      mockQb.getOne
        .mockResolvedValueOnce({
          id: 10,
          bookingId: 1,
          paymentCode: urlRes.paymentCode,
          amount: '300000',
          status: PaymentStatus.PENDING,
        } as Payment)
        .mockResolvedValueOnce({
          id: 1,
          userId: 1,
          bookingCode: 'BK-VNP-1',
          totalAmount: '1000000',
          depositAmount: '300000',
          paidAmount: '0',
          status: BookingStatus.PENDING_PAYMENT,
        } as Booking);
      mockManager.findOne.mockResolvedValueOnce({
        id: 1,
        email: 'user@test.com',
        fullName: 'User',
      });

      const returnRes = await service.handleVnpayReturn(queryObj);
      expect(returnRes.success).toBe(true);
      expect(returnRes.bookingStatus).toBe(BookingStatus.DEPOSITED);
      expect(returnRes.transactionRef).toBe('14001234');
    });
  });
});
