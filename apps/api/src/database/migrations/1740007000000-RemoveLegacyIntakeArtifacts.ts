import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveLegacyIntakeArtifacts1740007000000 implements MigrationInterface {
  name = 'RemoveLegacyIntakeArtifacts1740007000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM attachments
      WHERE parent_type = 'support_request'
    `);
    await queryRunner.query(`
      DELETE FROM audit_logs
      WHERE event LIKE 'SUPPORT_REQUEST_%'
    `);
    await queryRunner.query('ALTER TABLE work_orders DROP COLUMN IF EXISTS request_id');
    await queryRunner.query('DROP TABLE IF EXISTS support_requests');
    await queryRunner.query('DROP SEQUENCE IF EXISTS support_request_code_seq');
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // Removed module data cannot be restored.
  }
}
