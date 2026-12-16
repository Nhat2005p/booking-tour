import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VoucherDiscountType, VoucherStatus } from '../../common/constants/enums';
import { Voucher } from '../../database/entities';
import {
  CreateVoucherDto,
  QueryVoucherDto,
  UpdateVoucherDto,
  ValidateVoucherDto,
} from './dto/vouchers.dto';

@Injectable()
export class VouchersService {
  constructor(
    @InjectRepository(Voucher)
    private readonly voucherRepository: Repository<Voucher>,
  ) {}

  private validateDiscountValue(discountType: VoucherDiscountType, discountValue: number): void {
    if (discountValue <= 0) {
      throw new BadRequestException({
        errorCode: 'INVALID_VOUCHER_DISCOUNT_VALUE',
        message: 'Giá trị giảm giá phải lớn hơn 0',
      });
    }
    if (discountType === VoucherDiscountType.PERCENT && discountValue > 100) {
      throw new BadRequestException({
        errorCode: 'INVALID_VOUCHER_DISCOUNT_VALUE',
        message: 'Phần trăm giảm giá không được vượt quá 100%',
      });
    }
  }

  async create(dto: CreateVoucherDto): Promise<Voucher> {
    this.validateDiscountValue(dto.discountType, dto.discountValue);
    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);
    if (endAt <= startAt) {
      throw new BadRequestException({
        errorCode: 'INVALID_VOUCHER_DATES',
        message: 'endAt phải lớn hơn startAt',
      });
    }

    const existing = await this.voucherRepository.findOne({
      where: { code: dto.code.trim().toUpperCase() },
    });
    if (existing) {
      throw new ConflictException({
        errorCode: 'VOUCHER_CODE_EXISTS',
        message: 'Mã voucher đã tồn tại',
      });
    }

    const voucher = this.voucherRepository.create({
      code: dto.code.trim().toUpperCase(),
      discountType: dto.discountType,
      discountValue: String(dto.discountValue),
      maxDiscountAmount: dto.maxDiscountAmount != null ? String(dto.maxDiscountAmount) : null,
      minOrderAmount: String(dto.minOrderAmount ?? 0),
      usageLimit: dto.usageLimit,
      usedCount: 0,
      startAt,
      endAt,
      status: dto.status ?? VoucherStatus.ACTIVE,
    });

    return this.voucherRepository.save(voucher);
  }

  async findAll(query: QueryVoucherDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const qb = this.voucherRepository.createQueryBuilder('voucher');

    if (query.status) {
      qb.andWhere('voucher.status = :status', { status: query.status });
    }

    qb.orderBy('voucher.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async update(id: number, dto: UpdateVoucherDto): Promise<Voucher> {
    const voucher = await this.voucherRepository.findOne({ where: { id } });
    if (!voucher) {
      throw new NotFoundException({
        errorCode: 'VOUCHER_NOT_FOUND',
        message: 'Không tìm thấy mã giảm giá',
      });
    }

    if (dto.code) {
      const normalizedCode = dto.code.trim().toUpperCase();
      if (normalizedCode !== voucher.code) {
        const dup = await this.voucherRepository.findOne({ where: { code: normalizedCode } });
        if (dup) {
          throw new ConflictException({
            errorCode: 'VOUCHER_CODE_EXISTS',
            message: 'Mã voucher đã tồn tại',
          });
        }
        voucher.code = normalizedCode;
      }
    }

    if (dto.discountType !== undefined) voucher.discountType = dto.discountType;
    if (dto.discountValue !== undefined) voucher.discountValue = String(dto.discountValue);
    if (dto.maxDiscountAmount !== undefined) {
      voucher.maxDiscountAmount =
        dto.maxDiscountAmount != null ? String(dto.maxDiscountAmount) : null;
    }
    if (dto.minOrderAmount !== undefined) voucher.minOrderAmount = String(dto.minOrderAmount);
    if (dto.usageLimit !== undefined) {
      if (dto.usageLimit < voucher.usedCount) {
        throw new BadRequestException({
          errorCode: 'USAGE_LIMIT_BELOW_USED_COUNT',
          message: `Giới hạn lượt dùng (${dto.usageLimit}) không được nhỏ hơn số lượt đã sử dụng (${voucher.usedCount})`,
        });
      }
      voucher.usageLimit = dto.usageLimit;
    }
    if (dto.startAt !== undefined) voucher.startAt = new Date(dto.startAt);
    if (dto.endAt !== undefined) voucher.endAt = new Date(dto.endAt);
    if (dto.status !== undefined) voucher.status = dto.status;

    this.validateDiscountValue(voucher.discountType, Number(voucher.discountValue));

    if (voucher.endAt <= voucher.startAt) {
      throw new BadRequestException({
        errorCode: 'INVALID_VOUCHER_DATES',
        message: 'endAt phải lớn hơn startAt',
      });
    }

    return this.voucherRepository.save(voucher);
  }

  async remove(id: number): Promise<{ message: string }> {
    const voucher = await this.voucherRepository.findOne({ where: { id } });
    if (!voucher) {
      throw new NotFoundException({
        errorCode: 'VOUCHER_NOT_FOUND',
        message: 'Không tìm thấy mã giảm giá',
      });
    }

    voucher.status = VoucherStatus.INACTIVE;
    await this.voucherRepository.save(voucher);
    return { message: 'Đã vô hiệu hóa mã giảm giá' };
  }

  /**
   * Kiểm tra hợp lệ và tính số tiền được giảm theo QT5.
   */
  validateAndCalculateDiscount(
    voucher: Voucher | null,
    orderAmount: number,
    now = new Date(),
  ): number {
    if (!voucher) {
      throw new NotFoundException({
        errorCode: 'VOUCHER_NOT_FOUND',
        message: 'Mã giảm giá không tồn tại',
      });
    }

    if (voucher.status !== VoucherStatus.ACTIVE) {
      throw new BadRequestException({
        errorCode: 'VOUCHER_INACTIVE',
        message: 'Mã giảm giá hiện không hoạt động',
      });
    }

    if (now < voucher.startAt || now > voucher.endAt) {
      throw new BadRequestException({
        errorCode: 'VOUCHER_EXPIRED',
        message: 'Mã giảm giá chưa đến hạn hoặc đã hết hạn',
      });
    }

    if (voucher.usedCount >= voucher.usageLimit) {
      throw new BadRequestException({
        errorCode: 'VOUCHER_USAGE_EXCEEDED',
        message: 'Mã giảm giá đã hết lượt sử dụng',
      });
    }

    const minOrder = Number(voucher.minOrderAmount);
    if (orderAmount < minOrder) {
      throw new BadRequestException({
        errorCode: 'VOUCHER_MIN_ORDER_NOT_MET',
        message: `Đơn hàng tối thiểu phải đạt ${minOrder.toLocaleString('vi-VN')} VNĐ để áp dụng mã này`,
      });
    }

    const discountValue = Number(voucher.discountValue);
    let discountAmount = 0;

    if (voucher.discountType === VoucherDiscountType.PERCENT) {
      discountAmount = Math.round((orderAmount * discountValue) / 100);
      if (voucher.maxDiscountAmount != null) {
        const maxDiscount = Number(voucher.maxDiscountAmount);
        discountAmount = Math.min(discountAmount, maxDiscount);
      }
    } else {
      discountAmount = discountValue;
    }

    return Math.min(discountAmount, orderAmount);
  }

  async validateVoucher(dto: ValidateVoucherDto) {
    const voucher = await this.voucherRepository.findOne({
      where: { code: dto.code.trim().toUpperCase() },
    });
    const discountAmount = this.validateAndCalculateDiscount(voucher, dto.orderAmount);
    return {
      valid: true,
      code: voucher!.code,
      discountAmount,
      finalAmount: Math.max(0, dto.orderAmount - discountAmount),
    };
  }
}
