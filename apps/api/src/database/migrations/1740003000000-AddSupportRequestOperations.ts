import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSupportRequestOperations1740003000000 implements MigrationInterface {
  name = 'AddSupportRequestOperations1740003000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE support_requests
        ADD COLUMN assignee_id uuid REFERENCES users(id),
        ADD COLUMN close_reason text
    `);
    await queryRunner.query(`
      UPDATE support_requests
      SET priority = CASE priority
        WHEN 'low' THEN 'Thấp'
        WHEN 'medium' THEN 'Trung bình'
        WHEN 'high' THEN 'Cao'
        ELSE priority
      END,
      status = CASE status
        WHEN 'new' THEN 'Mới'
        WHEN 'received' THEN 'Tiếp nhận'
        WHEN 'in_progress' THEN 'Đang xử lý'
        WHEN 'completed' THEN 'Hoàn thành'
        WHEN 'closed' THEN 'Đóng'
        ELSE status
      END
    `);
    await queryRunner.query(`
      ALTER TABLE support_requests
        ALTER COLUMN priority SET DEFAULT 'Trung bình',
        ALTER COLUMN status SET DEFAULT 'Mới'
    `);
    await queryRunner.query(`
      CREATE INDEX idx_support_requests_assignee
      ON support_requests(assignee_id)
    `);
    await queryRunner.query(`
      CREATE SEQUENCE support_request_code_seq
    `);
    await queryRunner.query(`
      SELECT setval(
        'support_request_code_seq',
        GREATEST(
          COALESCE(
            (SELECT MAX((regexp_replace(code, '[^0-9]', '', 'g'))::integer)
             FROM support_requests
             WHERE code ~ '[0-9]+'),
            0
          ),
          0
        )
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP SEQUENCE IF EXISTS support_request_code_seq');
    await queryRunner.query('DROP INDEX IF EXISTS idx_support_requests_assignee');
    await queryRunner.query(`
      ALTER TABLE support_requests
        ALTER COLUMN priority SET DEFAULT 'medium',
        ALTER COLUMN status SET DEFAULT 'new'
    `);
    await queryRunner.query(`
      ALTER TABLE support_requests
        DROP COLUMN close_reason,
        DROP COLUMN assignee_id
    `);
  }
}
