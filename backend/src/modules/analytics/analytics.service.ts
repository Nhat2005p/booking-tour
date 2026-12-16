import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository, SelectQueryBuilder } from 'typeorm';
import {
  BookingStatus,
  PaymentStatus,
  PaymentType,
  ReviewStatus,
  UserRole,
  UserStatus,
} from '../../common/constants/enums';
import { Booking, Payment, Review, TourSchedule, User } from '../../database/entities';
import { OccupancyAnalyticsQueryDto, RevenueAnalyticsQueryDto } from './dto/analytics.dto';

const EFFECTIVE_PAYMENT_DATE_EXPR =
  'COALESCE(payment.paidAt, payment.verifiedAt, payment.createdAt)';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,
    @InjectRepository(Booking)
    private readonly bookingRepo: Repository<Booking>,
    @InjectRepository(TourSchedule)
    private readonly scheduleRepo: Repository<TourSchedule>,
    @Optional()
    @InjectRepository(Review)
    private readonly reviewRepo?: Repository<Review>,
    @Optional()
    @InjectRepository(User)
    private readonly userRepo?: Repository<User>,
  ) {}

  private roundCurrency(value: number): number {
    return Number(value.toFixed(2));
  }

  private applyPaymentDateFilters(
    qb: SelectQueryBuilder<Payment>,
    query: RevenueAnalyticsQueryDto,
  ): void {
    if (query.year !== undefined) {
      qb.andWhere(`YEAR(${EFFECTIVE_PAYMENT_DATE_EXPR}) = :year`, { year: query.year });
    }
    if (query.fromDate !== undefined) {
      qb.andWhere(`${EFFECTIVE_PAYMENT_DATE_EXPR} >= :fromDate`, {
        fromDate: new Date(query.fromDate),
      });
    }
    if (query.toDate !== undefined) {
      const endDate =
        query.toDate.length === 10
          ? new Date(`${query.toDate}T23:59:59.999Z`)
          : new Date(query.toDate);
      qb.andWhere(`${EFFECTIVE_PAYMENT_DATE_EXPR} <= :toDate`, { toDate: endDate });
    }
  }

  /**
   * N06 (API-042): Net revenue = SUM(PAID) - SUM(REFUNDED) grouped by month & category
   * using pure SQL aggregation (no N+1 queries).
   */
  async getRevenueAnalytics(query: RevenueAnalyticsQueryDto) {
    if (
      query.fromDate !== undefined &&
      query.toDate !== undefined &&
      new Date(query.fromDate) > new Date(query.toDate)
    ) {
      throw new BadRequestException({
        errorCode: 'INVALID_DATE_RANGE',
        message: 'fromDate cannot be after toDate',
      });
    }

    const summaryQb = this.paymentRepo
      .createQueryBuilder('payment')
      .select(
        `COALESCE(SUM(CASE WHEN payment.status = :paidStatus THEN payment.amount ELSE 0 END), 0)`,
        'grossPaid',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN payment.status = :refundedStatus THEN payment.amount ELSE 0 END), 0)`,
        'totalRefunded',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN payment.status = :paidStatus THEN 1 ELSE 0 END), 0)`,
        'paidCount',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN payment.status = :refundedStatus THEN 1 ELSE 0 END), 0)`,
        'refundedCount',
      )
      .where('payment.status IN (:...statuses)', {
        statuses: [PaymentStatus.PAID, PaymentStatus.REFUNDED],
      })
      .setParameters({
        paidStatus: PaymentStatus.PAID,
        refundedStatus: PaymentStatus.REFUNDED,
      });
    this.applyPaymentDateFilters(summaryQb, query);

    const byMonthQb = this.paymentRepo
      .createQueryBuilder('payment')
      .select(`DATE_FORMAT(${EFFECTIVE_PAYMENT_DATE_EXPR}, '%Y-%m')`, 'month')
      .addSelect(
        `COALESCE(SUM(CASE WHEN payment.status = :paidStatus THEN payment.amount ELSE 0 END), 0)`,
        'grossPaid',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN payment.status = :refundedStatus THEN payment.amount ELSE 0 END), 0)`,
        'totalRefunded',
      )
      .where('payment.status IN (:...statuses)', {
        statuses: [PaymentStatus.PAID, PaymentStatus.REFUNDED],
      })
      .setParameters({
        paidStatus: PaymentStatus.PAID,
        refundedStatus: PaymentStatus.REFUNDED,
      })
      .groupBy(`DATE_FORMAT(${EFFECTIVE_PAYMENT_DATE_EXPR}, '%Y-%m')`)
      .orderBy('month', 'ASC');
    this.applyPaymentDateFilters(byMonthQb, query);

    const byCategoryQb = this.paymentRepo
      .createQueryBuilder('payment')
      .innerJoin('payment.booking', 'booking')
      .innerJoin('booking.tourSchedule', 'schedule')
      .innerJoin('schedule.tour', 'tour')
      .innerJoin('tour.category', 'category')
      .select('category.id', 'categoryId')
      .addSelect('category.name', 'categoryName')
      .addSelect(
        `COALESCE(SUM(CASE WHEN payment.status = :paidStatus THEN payment.amount ELSE 0 END), 0)`,
        'grossPaid',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN payment.status = :refundedStatus THEN payment.amount ELSE 0 END), 0)`,
        'totalRefunded',
      )
      .where('payment.status IN (:...statuses)', {
        statuses: [PaymentStatus.PAID, PaymentStatus.REFUNDED],
      })
      .setParameters({
        paidStatus: PaymentStatus.PAID,
        refundedStatus: PaymentStatus.REFUNDED,
      })
      .groupBy('category.id')
      .addGroupBy('category.name');
    this.applyPaymentDateFilters(byCategoryQb, query);

    const [summaryRaw, byMonthRaw, byCategoryRaw] = await Promise.all([
      summaryQb.getRawOne<{
        grossPaid: string;
        totalRefunded: string;
        paidCount: string;
        refundedCount: string;
      }>(),
      byMonthQb.getRawMany<{ month: string; grossPaid: string; totalRefunded: string }>(),
      byCategoryQb.getRawMany<{
        categoryId: string;
        categoryName: string;
        grossPaid: string;
        totalRefunded: string;
      }>(),
    ]);

    const grossPaid = this.roundCurrency(Number(summaryRaw?.grossPaid ?? 0));
    const totalRefunded = this.roundCurrency(Number(summaryRaw?.totalRefunded ?? 0));

    const byMonth = byMonthRaw.map((row) => {
      const paid = this.roundCurrency(Number(row.grossPaid ?? 0));
      const refunded = this.roundCurrency(Number(row.totalRefunded ?? 0));
      return {
        month: row.month,
        grossPaid: paid,
        totalRefunded: refunded,
        netRevenue: this.roundCurrency(paid - refunded),
      };
    });

    const byCategory = byCategoryRaw
      .map((row) => {
        const paid = this.roundCurrency(Number(row.grossPaid ?? 0));
        const refunded = this.roundCurrency(Number(row.totalRefunded ?? 0));
        return {
          categoryId: Number(row.categoryId),
          categoryName: row.categoryName,
          grossPaid: paid,
          totalRefunded: refunded,
          netRevenue: this.roundCurrency(paid - refunded),
        };
      })
      .sort((a, b) => b.netRevenue - a.netRevenue);

    return {
      summary: {
        grossPaid,
        totalRefunded,
        netRevenue: this.roundCurrency(grossPaid - totalRefunded),
        paidTransactionsCount: Number(summaryRaw?.paidCount ?? 0),
        refundedTransactionsCount: Number(summaryRaw?.refundedCount ?? 0),
      },
      byMonth,
      byCategory,
    };
  }

  /**
   * N06 (API-043): Outstanding 70% deposit receivables from DEPOSITED bookings.
   */
  async getDepositReceivables() {
    const [summaryRaw, byTourRaw] = await Promise.all([
      this.bookingRepo
        .createQueryBuilder('booking')
        .select('COUNT(booking.id)', 'depositedBookingsCount')
        .addSelect('COALESCE(SUM(booking.totalAmount), 0)', 'totalOrderAmount')
        .addSelect('COALESCE(SUM(booking.paidAmount), 0)', 'totalDepositedAmount')
        .addSelect(
          'COALESCE(SUM(booking.totalAmount - booking.paidAmount), 0)',
          'totalRemainingAmount',
        )
        .where('booking.status = :status', { status: BookingStatus.DEPOSITED })
        .getRawOne<{
          depositedBookingsCount: string;
          totalOrderAmount: string;
          totalDepositedAmount: string;
          totalRemainingAmount: string;
        }>(),
      this.bookingRepo
        .createQueryBuilder('booking')
        .innerJoin('booking.tourSchedule', 'schedule')
        .innerJoin('schedule.tour', 'tour')
        .select('tour.id', 'tourId')
        .addSelect('tour.title', 'tourTitle')
        .addSelect('COUNT(booking.id)', 'bookingsCount')
        .addSelect('COALESCE(SUM(booking.paidAmount), 0)', 'paidAmount')
        .addSelect('COALESCE(SUM(booking.totalAmount - booking.paidAmount), 0)', 'remainingAmount')
        .where('booking.status = :status', { status: BookingStatus.DEPOSITED })
        .groupBy('tour.id')
        .addGroupBy('tour.title')
        .orderBy('remainingAmount', 'DESC')
        .getRawMany<{
          tourId: string;
          tourTitle: string;
          bookingsCount: string;
          paidAmount: string;
          remainingAmount: string;
        }>(),
    ]);

    return {
      summary: {
        depositedBookingsCount: Number(summaryRaw?.depositedBookingsCount ?? 0),
        totalOrderAmount: this.roundCurrency(Number(summaryRaw?.totalOrderAmount ?? 0)),
        totalDepositedAmount: this.roundCurrency(Number(summaryRaw?.totalDepositedAmount ?? 0)),
        totalRemainingAmount: this.roundCurrency(Number(summaryRaw?.totalRemainingAmount ?? 0)),
      },
      byTour: byTourRaw.map((row) => ({
        tourId: Number(row.tourId),
        tourTitle: row.tourTitle,
        bookingsCount: Number(row.bookingsCount),
        paidAmount: this.roundCurrency(Number(row.paidAmount)),
        remainingAmount: this.roundCurrency(Number(row.remainingAmount)),
      })),
    };
  }

  /**
   * N06 (API-044): Schedule occupancy rate = bookedCount / maxParticipants.
   */
  async getOccupancyAnalytics(query: OccupancyAnalyticsQueryDto) {
    const qb = this.scheduleRepo
      .createQueryBuilder('schedule')
      .innerJoin('schedule.tour', 'tour')
      .select('schedule.id', 'scheduleId')
      .addSelect('tour.id', 'tourId')
      .addSelect('tour.title', 'tourTitle')
      .addSelect('schedule.startDate', 'startDate')
      .addSelect('schedule.endDate', 'endDate')
      .addSelect('schedule.status', 'status')
      .addSelect('schedule.bookedCount', 'bookedCount')
      .addSelect('schedule.maxParticipants', 'maxParticipants')
      .orderBy('schedule.startDate', 'ASC');

    if (query.tourId !== undefined) {
      qb.andWhere('schedule.tourId = :tourId', { tourId: query.tourId });
    }
    if (query.status !== undefined) {
      qb.andWhere('schedule.status = :status', { status: query.status });
    }

    const rows = await qb.getRawMany<{
      scheduleId: string;
      tourId: string;
      tourTitle: string;
      startDate: Date;
      endDate: Date;
      status: string;
      bookedCount: string;
      maxParticipants: string;
    }>();

    let totalBooked = 0;
    let totalCapacity = 0;

    const schedules = rows.map((row) => {
      const bookedCount = Number(row.bookedCount ?? 0);
      const maxParticipants = Number(row.maxParticipants ?? 0);
      totalBooked += bookedCount;
      totalCapacity += maxParticipants;

      const occupancyRate =
        maxParticipants > 0 ? Number(((bookedCount / maxParticipants) * 100).toFixed(2)) : 0;

      return {
        scheduleId: Number(row.scheduleId),
        tourId: Number(row.tourId),
        tourTitle: row.tourTitle,
        startDate: row.startDate,
        endDate: row.endDate,
        status: row.status,
        bookedCount,
        maxParticipants,
        availableSlots: Math.max(0, maxParticipants - bookedCount),
        occupancyRate,
      };
    });

    const overallOccupancyRate =
      totalCapacity > 0 ? Number(((totalBooked / totalCapacity) * 100).toFixed(2)) : 0;

    return {
      summary: {
        totalSchedules: schedules.length,
        totalBooked,
        totalCapacity,
        overallOccupancyRate,
      },
      schedules,
    };
  }

  /**
   * Dashboard KPI overview using pure SQL COUNT queries (avoids loading bookings/payments in memory).
   */
  async getOverviewKpis() {
    const [pendingPaymentsCount, pendingRefundsCount, pendingReviewsCount, activeCustomersCount] =
      await Promise.all([
        this.paymentRepo.count({
          where: {
            status: PaymentStatus.PENDING,
            paymentType: Not(PaymentType.REFUND),
          },
        }),
        this.paymentRepo.count({
          where: {
            status: PaymentStatus.PENDING,
            paymentType: PaymentType.REFUND,
          },
        }),
        this.reviewRepo
          ? this.reviewRepo.count({
              where: { status: ReviewStatus.PENDING },
            })
          : Promise.resolve(0),
        this.userRepo
          ? this.userRepo.count({
              where: {
                role: UserRole.USER,
                status: UserStatus.ACTIVE,
              },
            })
          : Promise.resolve(0),
      ]);

    return {
      pendingPaymentsCount,
      pendingRefundsCount,
      pendingReviewsCount,
      activeCustomersCount,
    };
  }
}
