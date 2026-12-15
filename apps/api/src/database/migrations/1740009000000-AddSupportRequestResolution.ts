import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSupportRequestResolution1740009000000 implements MigrationInterface {
  name = 'AddSupportRequestResolution1740009000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE support_requests
        ADD COLUMN resolution_note text,
        ADD COLUMN resolved_at timestamptz
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE support_requests
        DROP COLUMN resolved_at,
        DROP COLUMN resolution_note
    `);
  }
}
