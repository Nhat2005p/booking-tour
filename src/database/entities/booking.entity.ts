import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BookingStatus, PaymentOption } from '../../common/constants/enums';
import { BookingPassenger } from './booking-passenger.entity';
import { Payment } from './payment.entity';
import { TourSchedule } from './tour-schedule.entity';
import { User } from './user.entity';
import { Voucher } from './voucher.entity';

@Entity('bookings')
@Index('idx_bookings_user_status', ['userId', 'status'])
@Index('idx_bookings_schedule_status', ['tourScheduleId', 'status'])
@Index('idx_bookings_status_hold_expires', ['status', 'holdExpiresAt'])
export class Booking {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: number;

  @Index('idx_bookings_code', { unique: true })
  @Column({ name: 'booking_code', type: 'varchar', length: 30, unique: true })
  bookingCode: string;

  @Column({ name: 'user_id', type: 'bigint', unsigned: true })
  userId: number;

  @Column({ name: 'tour_schedule_id', type: 'bigint', unsigned: true })
  tourScheduleId: number;

  @Index('idx_bookings_voucher_id')
  @Column({ name: 'voucher_id', type: 'bigint', unsigned: true, nullable: true })
  voucherId: number | null;

  @Column({ name: 'num_people', type: 'int', unsigned: true })
  numPeople: number;

  @Column({ name: 'unit_price', type: 'decimal', precision: 12, scale: 2 })
  unitPrice: string;

  @Column({ name: 'discount_amount', type: 'decimal', precision: 12, scale: 2, default: 0 })
  discountAmount: string;

  @Column({ name: 'total_amount', type: 'decimal', precision: 12, scale: 2 })
  totalAmount: string;

  @Column({ name: 'deposit_amount', type: 'decimal', precision: 12, scale: 2 })
  depositAmount: string;

  @Column({ name: 'paid_amount', type: 'decimal', precision: 12, scale: 2, default: 0 })
  paidAmount: string;

  @Column({ name: 'payment_option', type: 'enum', enum: PaymentOption })
  paymentOption: PaymentOption;

  @Column({ type: 'enum', enum: BookingStatus, default: BookingStatus.PENDING_PAYMENT })
  status: BookingStatus;

  @Index('idx_bookings_hold_expires_at')
  @Column({ name: 'hold_expires_at', type: 'datetime' })
  holdExpiresAt: Date;

  @Column({ name: 'cancel_reason', type: 'text', nullable: true })
  cancelReason: string | null;

  @Column({ name: 'cancelled_at', type: 'datetime', nullable: true })
  cancelledAt: Date | null;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => User, (user) => user.bookings, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => TourSchedule, (schedule) => schedule.bookings, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'tour_schedule_id' })
  tourSchedule: TourSchedule;

  @ManyToOne(() => Voucher, (voucher) => voucher.bookings, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'voucher_id' })
  voucher: Voucher | null;

  @OneToMany(() => Payment, (payment) => payment.booking)
  payments: Payment[];

  @OneToMany(() => BookingPassenger, (passenger) => passenger.booking)
  passengers: BookingPassenger[];
}
