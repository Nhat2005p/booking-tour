import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PaymentMethod, PaymentStatus, PaymentType } from '../../common/constants/enums';
import { Booking } from './booking.entity';
import { User } from './user.entity';

@Entity('payments')
@Index('idx_payments_booking_status', ['bookingId', 'status'])
@Index('idx_payments_status_paid_at', ['status', 'paidAt'])
export class Payment {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: number;

  @Column({ name: 'booking_id', type: 'bigint', unsigned: true })
  bookingId: number;

  @Index('idx_payments_code', { unique: true })
  @Column({ name: 'payment_code', type: 'varchar', length: 40, unique: true })
  paymentCode: string;

  @Index('idx_payments_type')
  @Column({ name: 'payment_type', type: 'enum', enum: PaymentType })
  paymentType: PaymentType;

  @Column({ name: 'payment_method', type: 'enum', enum: PaymentMethod })
  paymentMethod: PaymentMethod;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  amount: string;

  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @Index('idx_payments_idempotency_key', { unique: true })
  @Column({ name: 'idempotency_key', type: 'varchar', length: 100, unique: true, nullable: true })
  idempotencyKey: string | null;

  @Column({ name: 'transaction_ref', type: 'varchar', length: 120, nullable: true })
  transactionRef: string | null;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Index('idx_payments_verified_by')
  @Column({ name: 'verified_by', type: 'bigint', unsigned: true, nullable: true })
  verifiedBy: number | null;

  @Column({ name: 'verified_at', type: 'datetime', nullable: true })
  verifiedAt: Date | null;

  @Column({ name: 'paid_at', type: 'datetime', nullable: true })
  paidAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Booking, (booking) => booking.payments, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'booking_id' })
  booking: Booking;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'verified_by' })
  verifier: User | null;
}
