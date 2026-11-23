import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('share_links')
export class ShareLink extends BaseEntity {
  @Column({ name: 'acceptance_id', type: 'uuid' })
  acceptanceId!: string;

  @Column({ type: 'integer' })
  version!: number;

  @Column({ name: 'recipient_email', length: 320 })
  recipientEmail!: string;

  @Column({ name: 'token_hash', length: 128, unique: true })
  tokenHash!: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'redeemed_at', type: 'timestamptz', nullable: true })
  redeemedAt!: Date | null;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  @Column({ length: 30, default: 'view_and_sign' })
  scope!: string;
}
