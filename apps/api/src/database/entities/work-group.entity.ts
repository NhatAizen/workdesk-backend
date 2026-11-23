import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('work_groups')
export class WorkGroup extends BaseEntity {
  @Column({ name: 'work_order_id', type: 'uuid' })
  workOrderId!: string;

  @Column({ length: 200 })
  name!: string;

  @Column({ name: 'sort_order', type: 'integer', default: 0 })
  sortOrder!: number;
}
