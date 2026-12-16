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
import { TourStatus } from '../../common/constants/enums';
import { Category } from './category.entity';
import { Review } from './review.entity';
import { TourSchedule } from './tour-schedule.entity';
import { UserFavorite } from './user-favorite.entity';

@Entity('tours')
export class Tour {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: number;

  @Index('idx_tours_category_id')
  @Column({ name: 'category_id', type: 'bigint', unsigned: true })
  categoryId: number;

  @Index('idx_tours_title')
  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Index('idx_tours_slug', { unique: true })
  @Column({ type: 'varchar', length: 255, unique: true })
  slug: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'text' })
  itinerary: string;

  @Column({ name: 'included_services', type: 'text', nullable: true, default: null })
  includedServices: string | null;

  @Column({ name: 'excluded_services', type: 'text', nullable: true, default: null })
  excludedServices: string | null;

  @Index('idx_tours_base_price')
  @Column({ name: 'base_price', type: 'decimal', precision: 12, scale: 2 })
  basePrice: string;

  @Column({ name: 'duration_days', type: 'int', unsigned: true })
  durationDays: number;

  @Column({
    name: 'max_advance_booking_days',
    type: 'int',
    unsigned: true,
    nullable: true,
    default: null,
  })
  maxAdvanceBookingDays: number | null;

  @Index('idx_tours_departure_location')
  @Column({ name: 'departure_location', type: 'varchar', length: 150 })
  departureLocation: string;

  @Index('idx_tours_destination')
  @Column({ type: 'varchar', length: 150 })
  destination: string;

  @Index('idx_tours_status')
  @Column({ type: 'enum', enum: TourStatus, default: TourStatus.DRAFT })
  status: TourStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Category, (category) => category.tours, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'category_id' })
  category: Category;

  @OneToMany(() => TourSchedule, (schedule) => schedule.tour)
  schedules: TourSchedule[];

  @OneToMany(() => Review, (review) => review.tour)
  reviews: Review[];

  @OneToMany(() => UserFavorite, (fav) => fav.tour)
  favorites: UserFavorite[];
}
