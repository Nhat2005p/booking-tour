import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { VoucherDiscountType, VoucherStatus } from '../../common/constants/enums';
import { Voucher } from '../../database/entities';
import { VouchersService } from './vouchers.service';

describe('VouchersService (QT5)', () => {
  let service: VouchersService;

  const mockQb = {
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn(),
  };

  const mockRepo = {
    findOne: jest.fn(),
    create: jest.fn((data: unknown) => data),
    save: jest.fn((entity: unknown) => Promise.resolve(entity)),
    createQueryBuilder: jest.fn(() => mockQb),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [VouchersService, { provide: getRepositoryToken(Voucher), useValue: mockRepo }],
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

  describe('create', () => {
    it('should throw BadRequestException when endAt <= startAt', async () => {
      await expect(
        service.create({
          code: 'BADDATE',
          discountType: VoucherDiscountType.FIXED,
          discountValue: 100000,
          usageLimit: 5,
          startAt: '2026-06-10T00:00:00Z',
          endAt: '2026-06-01T00:00:00Z',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException when voucher code already exists', async () => {
      mockRepo.findOne.mockResolvedValue(baseVoucher());
      await expect(
        service.create({
          code: 'summer2026',
          discountType: VoucherDiscountType.PERCENT,
          discountValue: 10,
          usageLimit: 5,
          startAt: '2026-06-01T00:00:00Z',
          endAt: '2026-06-10T00:00:00Z',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should normalize code to uppercase and create voucher', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      const res = await service.create({
        code: '  newcode ',
        discountType: VoucherDiscountType.PERCENT,
        discountValue: 15,
        maxDiscountAmount: 200000,
        minOrderAmount: 500000,
        usageLimit: 20,
        startAt: '2026-06-01T00:00:00Z',
        endAt: '2026-06-30T00:00:00Z',
      });
      expect(res.code).toBe('NEWCODE');
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should reject PERCENT voucher > 100%', async () => {
      await expect(
        service.create({
          code: 'OVER100',
          discountType: VoucherDiscountType.PERCENT,
          discountValue: 150,
          usageLimit: 10,
          startAt: '2026-06-01T00:00:00Z',
          endAt: '2026-06-30T00:00:00Z',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('update validation (Việc 3)', () => {
    it('should reject updating PERCENT voucher discountValue > 100', async () => {
      mockRepo.findOne.mockResolvedValueOnce(
        baseVoucher({ discountType: VoucherDiscountType.PERCENT, discountValue: '10' }),
      );
      await expect(service.update(1, { discountValue: 120 })).rejects.toThrow(BadRequestException);
    });

    it('should reject updating usageLimit below usedCount', async () => {
      mockRepo.findOne.mockResolvedValueOnce(baseVoucher({ usedCount: 5, usageLimit: 10 }));
      await expect(service.update(1, { usageLimit: 3 })).rejects.toThrow(BadRequestException);
    });
  });

  describe('findAll', () => {
    it('should return paginated vouchers filtered by status', async () => {
      mockQb.getManyAndCount.mockResolvedValue([[baseVoucher()], 1]);
      const res = await service.findAll({ page: 1, limit: 10, status: VoucherStatus.ACTIVE });
      expect(mockQb.andWhere).toHaveBeenCalledWith('voucher.status = :status', {
        status: VoucherStatus.ACTIVE,
      });
      expect(res.items).toHaveLength(1);
      expect(res.meta.total).toBe(1);
    });
  });

  describe('update', () => {
    it('should throw NotFoundException if voucher does not exist', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      await expect(service.update(999, { usageLimit: 50 })).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException if updated code duplicates another voucher', async () => {
      mockRepo.findOne
        .mockResolvedValueOnce(baseVoucher({ id: 1, code: 'OLD' }))
        .mockResolvedValueOnce(baseVoucher({ id: 2, code: 'TAKEN' }));
      await expect(service.update(1, { code: 'taken' })).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException if updated endAt <= startAt', async () => {
      mockRepo.findOne.mockResolvedValueOnce(baseVoucher());
      await expect(
        service.update(1, {
          startAt: '2026-07-10T00:00:00Z',
          endAt: '2026-07-01T00:00:00Z',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should update voucher fields successfully', async () => {
      mockRepo.findOne
        .mockResolvedValueOnce(baseVoucher({ id: 1, code: 'OLD' }))
        .mockResolvedValueOnce(null);
      const res = await service.update(1, {
        code: 'FRESH',
        discountType: VoucherDiscountType.FIXED,
        discountValue: 150000,
        maxDiscountAmount: null as unknown as number,
        minOrderAmount: 500000,
        usageLimit: 50,
        status: VoucherStatus.ACTIVE,
      });
      expect(res.code).toBe('FRESH');
      expect(res.usageLimit).toBe(50);
    });
  });

  describe('remove', () => {
    it('should throw NotFoundException if voucher not found', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    });

    it('should soft-deactivate voucher', async () => {
      const v = baseVoucher();
      mockRepo.findOne.mockResolvedValue(v);
      const res = await service.remove(1);
      expect(v.status).toBe(VoucherStatus.INACTIVE);
      expect(res.message).toBeDefined();
    });
  });

  describe('validateVoucher', () => {
    it('should find voucher by normalized code and return discount breakdown', async () => {
      mockRepo.findOne.mockResolvedValue(baseVoucher());
      const res = await service.validateVoucher({ code: ' summer2026 ', orderAmount: 5000000 });
      expect(res).toEqual({
        valid: true,
        code: 'SUMMER2026',
        discountAmount: 500000,
        finalAmount: 4500000,
      });
    });
  });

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
