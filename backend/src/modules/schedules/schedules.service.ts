import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { BookingStatus, TourScheduleStatus } from '../../common/constants/enums';
import { RedisService } from '../../common/redis/redis.service';
import { Booking, Tour, TourSchedule } from '../../database/entities';
import { TOUR_LIST_CACHE_PATTERN } from '../tours/tour-cache.constants';
import { AdminSchedulesQueryDto, CreateScheduleDto, UpdateScheduleDto } from './dto/schedule.dto';

const ACTIVE_BOOKING_STATUSES: BookingStatus[] = [
  BookingStatus.PENDING_PAYMENT,
  BookingStatus.DEPOSITED,
  BookingStatus.PAID,
];

@Injectable()
export class SchedulesService {
  private readonly logger = new Logger(SchedulesService.name);

  constructor(
    @InjectRepository(TourSchedule)
    private readonly scheduleRepo: Repository<TourSchedule>,
    @InjectRepository(Tour)
    private readonly tourRepo: Repository<Tour>,
    @InjectRepository(Booking)
    private readonly bookingRepo: Repository<Booking>,
    private readonly redisService: RedisService,
  ) {}

  private async invalidateTourListCache(): Promise<void> {
    try {
      await this.redisService.delByPattern(TOUR_LIST_CACHE_PATTERN);
    } catch (error) {
      this.logger.warn(`Failed to invalidate tour list cache: ${(error as Error).message}`);
    }
  }

  private validateDateRange(startDate: Date, endDate: Date): void {
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      throw new BadRequestException({
        errorCode: 'INVALID_SCHEDULE_DATES',
        message: 'Invalid startDate or endDate',
      });
    }
    if (endDate <= startDate) {
      throw new BadRequestException({
        errorCode: 'INVALID_SCHEDULE_DATES',
        message: 'endDate must be after startDate',
      });
    }
  }

  private formatSchedule(schedule: TourSchedule) {
    const adultPrice = Number(schedule.price);
    const effectiveChildPrice =
      schedule.childPrice !== null && schedule.childPrice !== undefined
        ? Number(schedule.childPrice)
        : Math.round(adultPrice * 0.7);
    const effectiveInfantPrice =
      schedule.infantPrice !== null && schedule.infantPrice !== undefined
        ? Number(schedule.infantPrice)
        : 0;

    return {
      ...schedule,
      effectiveChildPrice,
      effectiveInfantPrice,
      availableSlots: Math.max(0, schedule.maxParticipants - schedule.bookedCount),
    };
  }

  async findAllForAdmin(query: AdminSchedulesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    if (query.fromDate && query.toDate) {
      const from = new Date(query.fromDate);
      const to =
        query.toDate.length === 10
          ? new Date(`${query.toDate}T23:59:59.999Z`)
          : new Date(query.toDate);
      if (from > to) {
        throw new BadRequestException({
          errorCode: 'INVALID_DATE_RANGE',
          message: 'fromDate cannot be after toDate',
        });
      }
    }

    const qb = this.scheduleRepo
      .createQueryBuilder('schedule')
      .leftJoinAndSelect('schedule.tour', 'tour')
      .orderBy('schedule.startDate', 'ASC');

    if (query.tourId !== undefined) {
      qb.andWhere('schedule.tourId = :tourId', { tourId: query.tourId });
    }

    if (query.status !== undefined) {
      qb.andWhere('schedule.status = :status', { status: query.status });
    }

    if (query.search?.trim()) {
      const keyword = `%${query.search.trim()}%`;
      qb.andWhere('(tour.title LIKE :keyword OR tour.destination LIKE :keyword)', { keyword });
    }

    if (query.fromDate) {
      qb.andWhere('schedule.startDate >= :fromDate', { fromDate: new Date(query.fromDate) });
    }

    if (query.toDate) {
      const toDate =
        query.toDate.length === 10
          ? new Date(`${query.toDate}T23:59:59.999Z`)
          : new Date(query.toDate);
      qb.andWhere('schedule.startDate <= :toDate', { toDate });
    }

    const [rows, totalItems] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

    return {
      data: rows.map((row) => this.formatSchedule(row)),
      meta: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1 && totalPages > 0,
      },
    };
  }

  async findOneForAdmin(id: number) {
    const schedule = await this.scheduleRepo.findOne({
      where: { id },
      relations: ['tour'],
    });
    if (!schedule) {
      throw new NotFoundException({
        errorCode: 'SCHEDULE_NOT_FOUND',
        message: 'Tour schedule not found',
      });
    }
    return this.formatSchedule(schedule);
  }

  async create(dto: CreateScheduleDto) {
    const tour = await this.tourRepo.findOne({ where: { id: dto.tourId } });
    if (!tour) {
      throw new NotFoundException({
        errorCode: 'TOUR_NOT_FOUND',
        message: 'Tour not found',
      });
    }

    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    this.validateDateRange(startDate, endDate);
    if (startDate.getTime() <= Date.now()) {
      throw new BadRequestException({
        errorCode: 'INVALID_SCHEDULE_DATES',
        message: 'startDate must be in the future',
      });
    }

    const schedule = this.scheduleRepo.create({
      tourId: dto.tourId,
      startDate,
      endDate,
      price: dto.price.toFixed(2),
      childPrice:
        dto.childPrice !== undefined && dto.childPrice !== null ? dto.childPrice.toFixed(2) : null,
      infantPrice:
        dto.infantPrice !== undefined && dto.infantPrice !== null
          ? dto.infantPrice.toFixed(2)
          : null,
      maxParticipants: dto.maxParticipants,
      bookedCount: 0,
      status: dto.status ?? TourScheduleStatus.OPEN,
    });

    const saved = await this.scheduleRepo.save(schedule);
    await this.invalidateTourListCache();
    return this.formatSchedule(saved);
  }

  async update(id: number, dto: UpdateScheduleDto) {
    const schedule = await this.scheduleRepo.findOne({ where: { id } });
    if (!schedule) {
      throw new NotFoundException({
        errorCode: 'SCHEDULE_NOT_FOUND',
        message: 'Tour schedule not found',
      });
    }

    const nextStart = dto.startDate !== undefined ? new Date(dto.startDate) : schedule.startDate;
    const nextEnd = dto.endDate !== undefined ? new Date(dto.endDate) : schedule.endDate;
    this.validateDateRange(nextStart, nextEnd);

    if (dto.maxParticipants !== undefined && dto.maxParticipants < schedule.bookedCount) {
      throw new BadRequestException({
        errorCode: 'MAX_PARTICIPANTS_BELOW_BOOKED',
        message: 'maxParticipants cannot be less than bookedCount',
      });
    }

    schedule.startDate = nextStart;
    schedule.endDate = nextEnd;
    if (dto.price !== undefined) {
      schedule.price = dto.price.toFixed(2);
    }
    if (dto.childPrice !== undefined) {
      schedule.childPrice = dto.childPrice === null ? null : dto.childPrice.toFixed(2);
    }
    if (dto.infantPrice !== undefined) {
      schedule.infantPrice = dto.infantPrice === null ? null : dto.infantPrice.toFixed(2);
    }
    if (dto.maxParticipants !== undefined) {
      schedule.maxParticipants = dto.maxParticipants;
    }
    if (dto.status !== undefined) {
      schedule.status = dto.status;
    } else if (dto.maxParticipants !== undefined) {
      if (
        schedule.status === TourScheduleStatus.FULL &&
        schedule.maxParticipants > schedule.bookedCount
      ) {
        schedule.status = TourScheduleStatus.OPEN;
      } else if (
        schedule.status === TourScheduleStatus.OPEN &&
        schedule.maxParticipants === schedule.bookedCount
      ) {
        schedule.status = TourScheduleStatus.FULL;
      }
    }

    const saved = await this.scheduleRepo.save(schedule);
    await this.invalidateTourListCache();
    return this.formatSchedule(saved);
  }

  /**
   * QT7: Block schedule deletion while any active booking references it.
   */
  async remove(id: number): Promise<{ deleted: true; id: number }> {
    const schedule = await this.scheduleRepo.findOne({ where: { id } });
    if (!schedule) {
      throw new NotFoundException({
        errorCode: 'SCHEDULE_NOT_FOUND',
        message: 'Tour schedule not found',
      });
    }

    const activeBookingCount = await this.bookingRepo.count({
      where: {
        tourScheduleId: id,
        status: In(ACTIVE_BOOKING_STATUSES),
      },
    });

    if (activeBookingCount > 0) {
      throw new ConflictException({
        errorCode: 'SCHEDULE_HAS_ACTIVE_BOOKINGS',
        message: 'Cannot delete schedule that still has active bookings',
      });
    }

    await this.scheduleRepo.delete(id);
    await this.invalidateTourListCache();
    return { deleted: true, id };
  }

  /**
   * Export passenger manifest for a departure schedule (insurance & group roster).
   */
  async getPassengersManifest(scheduleId: number) {
    const schedule = await this.scheduleRepo.findOne({
      where: { id: scheduleId },
      relations: ['tour'],
    });
    if (!schedule) {
      throw new NotFoundException({
        errorCode: 'SCHEDULE_NOT_FOUND',
        message: 'Tour schedule not found',
      });
    }

    const bookings = await this.bookingRepo.find({
      where: {
        tourScheduleId: schedule.id,
        status: In([...ACTIVE_BOOKING_STATUSES, BookingStatus.COMPLETED]),
      },
      relations: ['passengers', 'user'],
      order: { createdAt: 'ASC' },
    });

    const passengers = bookings.flatMap((booking) =>
      (booking.passengers ?? []).map((p) => ({
        passengerId: Number(p.id),
        bookingId: Number(booking.id),
        bookingCode: booking.bookingCode,
        bookingStatus: booking.status,
        bookedBy: booking.user
          ? {
              id: Number(booking.user.id),
              fullName: booking.user.fullName,
              phone: booking.user.phone,
            }
          : null,
        fullName: p.fullName,
        dateOfBirth: p.dateOfBirth,
        idNumber: p.idNumber,
        passengerType: p.passengerType,
        unitPrice: Number(p.unitPrice),
        specialNote: p.specialNote,
      })),
    );

    return {
      schedule: this.formatSchedule(schedule),
      totalPassengers: passengers.length,
      passengers,
    };
  }
}
