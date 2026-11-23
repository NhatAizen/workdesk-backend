import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('work_orders')
export class WorkOrder extends BaseEntity {
  @Column({ length: 30, unique: true })
  code!: string;

  @Column({ name: 'request_id', type: 'uuid', nullable: true })
  requestId!: string | null;

  @Column({ length: 240 })
  title!: string;

  @Column({ name: 'owner_id', type: 'uuid', nullable: true })
  ownerId!: string | null;

  @Column({ name: 'daily_rate', type: 'numeric', precision: 14, scale: 2, default: 0 })
  dailyRate!: string;

  @Column({ length: 30, default: 'draft' })
  status!: string;

  @Column({ default: 1 })
  revision!: number;
}
