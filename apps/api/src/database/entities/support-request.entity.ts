import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('support_requests')
export class SupportRequest extends BaseEntity {
  @Column({ length: 30, unique: true })
  code!: string;

  @Column({ length: 240 })
  title!: string;

  @Column({ name: 'requester_id', type: 'uuid' })
  requesterId!: string;

  @Column({ name: 'department_id', type: 'uuid', nullable: true })
  departmentId!: string | null;

  @Column({ length: 30, default: 'medium' })
  priority!: string;

  @Column({ length: 40, default: 'Hỗ trợ' })
  category!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ length: 30, default: 'new' })
  status!: string;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt!: Date | null;

  @Column({ name: 'assignee_id', type: 'uuid', nullable: true })
  assigneeId!: string | null;

  @Column({ name: 'close_reason', type: 'text', nullable: true })
  closeReason!: string | null;
}
