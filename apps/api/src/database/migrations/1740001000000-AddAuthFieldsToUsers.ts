import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAuthFieldsToUsers1740001000000 implements MigrationInterface {
  name = 'AddAuthFieldsToUsers1740001000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        ADD COLUMN password_hash varchar(255),
        ADD COLUMN role varchar(30) NOT NULL DEFAULT 'requester'
    `);
    await queryRunner.query(
      `CREATE INDEX idx_users_role_status ON users(role, status)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX idx_users_role_status`);
    await queryRunner.query(`
      ALTER TABLE users
        DROP COLUMN role,
        DROP COLUMN password_hash
    `);
  }
}
