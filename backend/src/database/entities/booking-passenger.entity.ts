import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PassengerType } from '../../common/constants/enums';
import { Booking } from './booking.entity';

@Entity('booking_passengers')
@Index('idx_booking_passengers_booking_id', ['bookingId'])
export class BookingPassenger {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: number;

  @Column({ name: 'booking_id', type: 'bigint', unsigned: true })
  bookingId: number;

  @Column({ name: 'full_name', type: 'varchar', length: 150 })
  fullName: string;

  @Column({ name: 'date_of_birth', type: 'date', nullable: true })
  dateOfBirth: string | null;

  @Column({ name: 'id_number', type: 'varchar', length: 50, nullable: true })
  idNumber: string | null;

  @Column({
    name: 'passenger_type',
    type: 'enum',
    enum: PassengerType,
    default: PassengerType.ADULT,
  })
  passengerType: PassengerType;

  @Column({ name: 'unit_price', type: 'decimal', precision: 12, scale: 2 })
  unitPrice: string;

  @Column({ name: 'special_note', type: 'varchar', length: 255, nullable: true })
  specialNote: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Booking, (booking) => booking.passengers, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'booking_id' })
  booking: Booking;
}
