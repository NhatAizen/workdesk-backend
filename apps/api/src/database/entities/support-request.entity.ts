import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

export enum SupportRequestStatus {
  NEW = 'NEW',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
}

export enum SupportRequestPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

export enum SupportRequestCategory {
  SUPPORT = 'SUPPORT',
  BUG = 'BUG',
  CHANGE = 'CHANGE',
  PROPOSAL = 'PROPOSAL',
}

@Entity('support_requests')
export class SupportRequest extends BaseEntity {
  @Column({ length: 150, unique: true })
  code!: string;

  @Column({ length: 255 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'varchar', length: 150, default: SupportRequestCategory.SUPPORT })
  category!: SupportRequestCategory;

  @Column({ type: 'varchar', length: 150, default: SupportRequestPriority.MEDIUM })
  priority!: SupportRequestPriority;

  @Column({ type: 'varchar', length: 150, default: SupportRequestStatus.NEW })
  status!: SupportRequestStatus;

  @Column({ name: 'requester_id', type: 'uuid' })
  requesterId!: string;

  @Column({ name: 'department_id', type: 'uuid', nullable: true })
  departmentId!: string | null;

  @Column({ name: 'assignee_id', type: 'uuid', nullable: true })
  assigneeId!: string | null;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt!: Date | null;

  @Column({ name: 'resolution_note', type: 'text', nullable: true })
  resolutionNote!: string | null;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt!: Date | null;

  @Column({ name: 'close_reason', type: 'text', nullable: true })
  closeReason!: string | null;
}
