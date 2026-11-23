import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAcceptanceFields1740005000000 implements MigrationInterface {
  name = 'AddAcceptanceFields1740005000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE acceptances
        ADD COLUMN title varchar(240) NOT NULL DEFAULT 'Biên bản nghiệm thu công việc hoàn thành',
        ADD COLUMN acceptance_date date,
        ADD COLUMN acceptance_number varchar(60),
        ADD COLUMN conclusion varchar(40) NOT NULL DEFAULT 'Chờ xác nhận',
        ADD COLUMN opinion text
    `);
    await queryRunner.query(`
      CREATE SEQUENCE acceptance_code_seq
    `);
    await queryRunner.query(`
      SELECT setval(
        'acceptance_code_seq',
        GREATEST(
          COALESCE(
            (SELECT MAX((regexp_replace(code, '[^0-9]', '', 'g'))::integer)
             FROM acceptances
             WHERE code ~ '[0-9]+'),
            0
          ),
          0
        )
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP SEQUENCE IF EXISTS acceptance_code_seq');
    await queryRunner.query(`
      ALTER TABLE acceptances
        DROP COLUMN opinion,
        DROP COLUMN conclusion,
        DROP COLUMN acceptance_number,
        DROP COLUMN acceptance_date,
        DROP COLUMN title
    `);
  }
}
