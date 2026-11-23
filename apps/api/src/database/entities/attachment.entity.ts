import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('attachments')
export class Attachment extends BaseEntity {
  @Column({ name: 'parent_type', length: 40 })
  parentType!: string;

  @Column({ name: 'parent_id', type: 'uuid' })
  parentId!: string;

  @Column({ name: 'storage_key', length: 500, unique: true })
  storageKey!: string;

  @Column({ name: 'file_name', length: 255 })
  fileName!: string;

  @Column({ length: 160 })
  mime!: string;

  @Column({ type: 'bigint' })
  size!: string;

  @Column({ length: 128 })
  checksum!: string;
}
