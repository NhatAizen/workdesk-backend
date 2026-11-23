import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('acceptance_decisions')
export class AcceptanceDecision extends BaseEntity {
  @Column({ name: 'acceptance_id', type: 'uuid' })
  acceptanceId!: string;

  @Column({ name: 'share_link_id', type: 'uuid', unique: true })
  shareLinkId!: string;

  @Column({ length: 160 })
  name!: string;

  @Column({ length: 30 })
  decision!: string;

  @Column({ type: 'text', nullable: true })
  comment!: string | null;

  @Column({ name: 'signature_file_id', type: 'uuid', nullable: true })
  signatureFileId!: string | null;

  @Column({ name: 'decided_at', type: 'timestamptz' })
  decidedAt!: Date;
}
