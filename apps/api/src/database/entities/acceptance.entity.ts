import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('acceptances')
export class Acceptance extends BaseEntity {
  @Column({ type: 'varchar', length: 150, unique: true })
  code!: string;

  @Column({ name: 'work_order_id', type: 'uuid' })
  workOrderId!: string;

  @Column({ type: 'integer' })
  version!: number;

  @Column({ type: 'varchar', length: 150, default: 'draft' })
  status!: string;

  @Column({ name: 'party_a', type: 'varchar', length: 255 })
  partyA!: string;

  @Column({ name: 'party_b', type: 'varchar', length: 255 })
  partyB!: string;

  @Column({ name: 'signed_at', type: 'timestamptz', nullable: true })
  signedAt!: Date | null;

  @Column({ name: 'content_hash', type: 'varchar', length: 255, nullable: true })
  contentHash!: string | null;

  @Column({ type: 'varchar', length: 255, default: 'Biên bản nghiệm thu công việc hoàn thành' })
  title!: string;

  @Column({ name: 'acceptance_date', type: 'date', nullable: true })
  acceptanceDate!: string | null;

  @Column({ name: 'acceptance_number', type: 'varchar', length: 150, nullable: true })
  acceptanceNumber!: string | null;

  @Column({ type: 'varchar', length: 150, default: 'Chờ xác nhận' })
  conclusion!: string;

  @Column({ type: 'text', nullable: true })
  opinion!: string | null;

  @Column({ name: 'issued_at', type: 'timestamptz', nullable: true })
  issuedAt!: Date | null;

  @Column({ name: 'issued_by', type: 'uuid', nullable: true })
  issuedBy!: string | null;
}
