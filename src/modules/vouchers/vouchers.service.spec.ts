import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { VoucherDiscountType, VoucherStatus } from '../../common/constants/enums';
import { Voucher } from '../../database/entities';
import { VouchersService } from './vouchers.service';

describe('VouchersService (QT5)', () => {
  let service: VouchersService;

  const mockRepo = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VouchersService,
        { provide: getRepositoryToken(Voucher), useValue: mockRepo },
      ],
    }).compile();

    service = module.get<VouchersService>(VouchersService);
    jest.clearAllMocks();
  });

  const baseVoucher = (overrides: Partial<Voucher> = {}): Voucher =>
    ({
      id: 1,
      code: 'SUMMER2026',
      discountType: VoucherDiscountType.PERCENT,
      discountValue: '20',
      maxDiscountAmount: '500000',
      minOrderAmount: '1000000',
      usageLimit: 10,
      usedCount: 2,
      startAt: new Date(Date.now() - 86400000),
      endAt: new Date(Date.now() + 86400000),
      status: VoucherStatus.ACTIVE,
      ...overrides,
    }) as Voucher;

  it('should throw NotFoundException if voucher is null', () => {
    expect(() => service.validateAndCalculateDiscount(null, 2000000)).toThrow(NotFoundException);
  });

  it('should throw BadRequestException if voucher is INACTIVE', () => {
    const v = baseVoucher({ status: VoucherStatus.INACTIVE });
    expect(() => service.validateAndCalculateDiscount(v, 2000000)).toThrow(BadRequestException);
  });

  it('should throw BadRequestException if voucher is expired', () => {
    const v = baseVoucher({ endAt: new Date(Date.now() - 1000) });
    expect(() => service.validateAndCalculateDiscount(v, 2000000)).toThrow(BadRequestException);
  });

  it('should throw BadRequestException if usageLimit is reached', () => {
    const v = baseVoucher({ usedCount: 10, usageLimit: 10 });
    expect(() => service.validateAndCalculateDiscount(v, 2000000)).toThrow(BadRequestException);
  });

  it('should throw BadRequestException if orderAmount < minOrderAmount', () => {
    const v = baseVoucher({ minOrderAmount: '3000000' });
    expect(() => service.validateAndCalculateDiscount(v, 2000000)).toThrow(BadRequestException);
  });

  it('should cap PERCENT discount at maxDiscountAmount', () => {
    const v = baseVoucher({
      discountType: VoucherDiscountType.PERCENT,
      discountValue: '20',
      maxDiscountAmount: '500000',
    });
    // 20% of 5,000,000 = 1,000,000 -> capped at 500,000
    expect(service.validateAndCalculateDiscount(v, 5000000)).toBe(500000);
  });

  it('should calculate FIXED discount correctly', () => {
    const v = baseVoucher({
      discountType: VoucherDiscountType.FIXED,
      discountValue: '300000',
      maxDiscountAmount: null,
    });
    expect(service.validateAndCalculateDiscount(v, 2000000)).toBe(300000);
  });
});
