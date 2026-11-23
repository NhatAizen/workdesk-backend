import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserFinancePermission1740004000000 implements MigrationInterface {
  name = 'AddUserFinancePermission1740004000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        ADD COLUMN can_view_finance boolean NOT NULL DEFAULT false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        DROP COLUMN can_view_finance
    `);
  }
}
