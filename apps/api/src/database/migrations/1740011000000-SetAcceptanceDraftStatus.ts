import { MigrationInterface, QueryRunner } from 'typeorm';

export class SetAcceptanceDraftStatus1740011000000 implements MigrationInterface {
  name = 'SetAcceptanceDraftStatus1740011000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`UPDATE "acceptances" SET "status" = 'Nháp' WHERE "status" = 'draft'`);
    await queryRunner.query(`ALTER TABLE "acceptances" ALTER COLUMN "status" SET DEFAULT 'Nháp'`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`UPDATE "acceptances" SET "status" = 'draft' WHERE "status" = 'Nháp'`);
    await queryRunner.query(`ALTER TABLE "acceptances" ALTER COLUMN "status" SET DEFAULT 'draft'`);
  }
}
