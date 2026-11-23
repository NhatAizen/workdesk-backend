import { Column, PrimaryGeneratedColumn } from 'typeorm';

export abstract class BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'created_by', length: 50 })
  createdBy!: string;

  @Column({ name: 'created_date', type: 'timestamptz' })
  createdDate!: Date;

  @Column({ name: 'modified_by', type: 'varchar', length: 50, nullable: true })
  modifiedBy!: string | null;

  @Column({ name: 'modified_date', type: 'timestamptz', nullable: true })
  modifiedDate!: Date | null;

  @Column({ name: 'deleted_flag', default: false })
  deletedFlag!: boolean;
}
