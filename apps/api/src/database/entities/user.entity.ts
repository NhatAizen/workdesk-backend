import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('users')
export class User extends BaseEntity {
  @Column({ length: 160 })
  name!: string;

  @Column({ length: 320, unique: true })
  email!: string;

  @Column({ name: 'department_id', type: 'uuid', nullable: true })
  departmentId!: string | null;

  @Column({ length: 30, default: 'active' })
  status!: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255, nullable: true })
  passwordHash!: string | null;

  @Column({ length: 30, default: 'requester' })
  role!: string;

  @Column({ name: 'can_view_finance', default: false })
  canViewFinance!: boolean;
}
