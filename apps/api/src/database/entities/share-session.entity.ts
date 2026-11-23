import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('share_sessions')
export class ShareSession extends BaseEntity {
  @Column({ name: 'share_link_id', type: 'uuid' })
  shareLinkId!: string;

  @Column({ name: 'session_hash', length: 128, unique: true })
  sessionHash!: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt!: Date | null;
}
