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
import { TourScheduleStatus } from '../../common/constants/enums';
import { Booking } from './booking.entity';
import { Tour } from './tour.entity';

@Entity('tour_schedules')
@Index('idx_tour_schedules_tour_start', ['tourId', 'startDate'])
export class TourSchedule {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: number;

  @Column({ name: 'tour_id', type: 'bigint', unsigned: true })
  tourId: number;

  @Index('idx_tour_schedules_start_date')
  @Column({ name: 'start_date', type: 'datetime' })
  startDate: Date;

  @Column({ name: 'end_date', type: 'datetime' })
  endDate: Date;

  @Index('idx_tour_schedules_price')
  @Column({ type: 'decimal', precision: 12, scale: 2 })
  price: string;

  @Column({ name: 'child_price', type: 'decimal', precision: 12, scale: 2, nullable: true })
  childPrice: string | null;

  @Column({ name: 'infant_price', type: 'decimal', precision: 12, scale: 2, nullable: true })
  infantPrice: string | null;

  @Column({ name: 'max_participants', type: 'int', unsigned: true })
  maxParticipants: number;

  @Column({ name: 'booked_count', type: 'int', unsigned: true, default: 0 })
  bookedCount: number;

  @Index('idx_tour_schedules_status')
  @Column({ type: 'enum', enum: TourScheduleStatus, default: TourScheduleStatus.OPEN })
  status: TourScheduleStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Tour, (tour) => tour.schedules, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'tour_id' })
  tour: Tour;

  @OneToMany(() => Booking, (booking) => booking.tourSchedule)
  bookings: Booking[];
}
