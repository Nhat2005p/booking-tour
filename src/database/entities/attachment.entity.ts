import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { AttachableType } from '../../common/constants/enums';

@Entity('attachments')
@Index('idx_attachments_polymorphic', ['attachableType', 'attachableId'])
export class Attachment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'attachable_type', type: 'enum', enum: AttachableType })
  attachableType: AttachableType;

  @Column({ name: 'attachable_id', type: 'bigint', unsigned: true })
  attachableId: number;

  @Column({ type: 'varchar', length: 500 })
  url: string;

  @Column({ name: 'file_name', type: 'varchar', length: 255 })
  fileName: string;

  @Column({ name: 'file_type', type: 'varchar', length: 100 })
  fileType: string;

  @Column({ name: 'file_size', type: 'int', unsigned: true })
  fileSize: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
