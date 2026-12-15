import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('acceptance_items')
export class AcceptanceItem extends BaseEntity {
  @Column({ name: 'acceptance_id', type: 'uuid' })
  acceptanceId!: string;

  @Column({ name: 'source_task_id', type: 'uuid' })
  sourceTaskId!: string;

  @Column({ name: 'function_name', type: 'varchar', length: 255 })
  functionName!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ name: 'source_task_snapshot', type: 'jsonb' })
  sourceTaskSnapshot!: Record<string, unknown>;
}
