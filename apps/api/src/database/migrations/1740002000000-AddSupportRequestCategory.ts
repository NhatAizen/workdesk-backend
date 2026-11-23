import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSupportRequestCategory1740002000000 implements MigrationInterface {
  name = 'AddSupportRequestCategory1740002000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE support_requests
        ADD COLUMN category varchar(40) NOT NULL DEFAULT 'Hỗ trợ'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE support_requests DROP COLUMN category',
    );
  }
}
