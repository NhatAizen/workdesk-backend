import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('acceptances')
export class Acceptance extends BaseEntity {
  @Column({ length: 30, unique: true })
  code!: string;

  @Column({ name: 'work_order_id', type: 'uuid' })
  workOrderId!: string;

  @Column({ type: 'integer' })
  version!: number;

  @Column({ length: 30, default: 'draft' })
  status!: string;

  @Column({ name: 'party_a', length: 240 })
  partyA!: string;

  @Column({ name: 'party_b', length: 240 })
  partyB!: string;

  @Column({ name: 'signed_at', type: 'timestamptz', nullable: true })
  signedAt!: Date | null;

  @Column({ name: 'content_hash', type: 'varchar', length: 128, nullable: true })
  contentHash!: string | null;

  @Column({ length: 240, default: 'Biên bản nghiệm thu công việc hoàn thành' })
  title!: string;

  @Column({ name: 'acceptance_date', type: 'date', nullable: true })
  acceptanceDate!: string | null;

  @Column({ name: 'acceptance_number', length: 60, nullable: true })
  acceptanceNumber!: string | null;

  @Column({ length: 40, default: 'Chờ xác nhận' })
  conclusion!: string;

  @Column({ type: 'text', nullable: true })
  opinion!: string | null;
}
