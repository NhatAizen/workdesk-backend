import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddShareLinkScope1740006000000 implements MigrationInterface {
  name = 'AddShareLinkScope1740006000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE share_links
        ADD COLUMN scope varchar(30) NOT NULL DEFAULT 'Xem và ký xác nhận'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE share_links
        DROP COLUMN scope
    `);
  }
}
