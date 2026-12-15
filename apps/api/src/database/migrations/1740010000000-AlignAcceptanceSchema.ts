import { MigrationInterface, QueryRunner } from 'typeorm';

export class AlignAcceptanceSchema1740010000000 implements MigrationInterface {
  name = 'AlignAcceptanceSchema1740010000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE acceptances
        RENAME CONSTRAINT uq_acceptance_work_order_version
        TO uq_acceptances_work_order_version
    `);
    await queryRunner.query(`
      ALTER TABLE acceptances
        ALTER COLUMN code TYPE varchar(150),
        ALTER COLUMN status TYPE varchar(150),
        ALTER COLUMN title TYPE varchar(255),
        ALTER COLUMN acceptance_number TYPE varchar(150),
        ALTER COLUMN party_a TYPE varchar(255),
        ALTER COLUMN party_b TYPE varchar(255),
        ALTER COLUMN conclusion TYPE varchar(150),
        ALTER COLUMN content_hash TYPE varchar(255),
        ADD COLUMN issued_at timestamptz,
        ADD COLUMN issued_by uuid
    `);
    await queryRunner.query(`
      ALTER TABLE acceptances
        ADD CONSTRAINT fk_acceptances_issued_by
        FOREIGN KEY (issued_by) REFERENCES users(id)
    `);
    await queryRunner.query(`
      ALTER TABLE acceptance_items
        ALTER COLUMN function_name TYPE varchar(255)
    `);
    await queryRunner.query(`
      ALTER TABLE acceptance_items
        ADD CONSTRAINT fk_acceptance_items_source_task
        FOREIGN KEY (source_task_id) REFERENCES work_tasks(id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE acceptance_items
        DROP CONSTRAINT fk_acceptance_items_source_task,
        ALTER COLUMN function_name TYPE varchar(240)
    `);
    await queryRunner.query(`
      ALTER TABLE acceptances
        DROP CONSTRAINT fk_acceptances_issued_by,
        DROP COLUMN issued_by,
        DROP COLUMN issued_at,
        ALTER COLUMN content_hash TYPE varchar(128),
        ALTER COLUMN conclusion TYPE varchar(40),
        ALTER COLUMN party_b TYPE varchar(240),
        ALTER COLUMN party_a TYPE varchar(240),
        ALTER COLUMN acceptance_number TYPE varchar(60),
        ALTER COLUMN title TYPE varchar(240),
        ALTER COLUMN status TYPE varchar(30),
        ALTER COLUMN code TYPE varchar(30)
    `);
    await queryRunner.query(`
      ALTER TABLE acceptances
        RENAME CONSTRAINT uq_acceptances_work_order_version
        TO uq_acceptance_work_order_version
    `);
  }
}
