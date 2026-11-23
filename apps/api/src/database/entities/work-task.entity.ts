import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('work_tasks')
export class WorkTask extends BaseEntity {
  @Column({ name: 'work_group_id', type: 'uuid' })
  workGroupId!: string;

  @Column({ length: 500 })
  title!: string;

  @Column({ length: 40 })
  category!: string;

  @Column({ length: 30, default: 'medium' })
  priority!: string;

  @Column({ name: 'start_date', type: 'date', nullable: true })
  startDate!: string | null;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  endDate!: string | null;

  @Column({ name: 'estimated_days', type: 'numeric', precision: 8, scale: 2, default: 0 })
  estimatedDays!: string;

  @Column({ length: 30, default: 'not_started' })
  status!: string;

  @Column({ name: 'sort_order', type: 'integer', default: 0 })
  sortOrder!: number;
}
