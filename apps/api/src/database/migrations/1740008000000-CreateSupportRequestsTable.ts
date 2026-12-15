import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSupportRequestsTable1740008000000 implements MigrationInterface {
  name = 'CreateSupportRequestsTable1740008000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS support_requests (
          id              uuid            PRIMARY KEY DEFAULT gen_random_uuid(),
          code            varchar(150)    NOT NULL UNIQUE,
          title           varchar(255)    NOT NULL,
          description     text            NULL,
          category        varchar(150)    NOT NULL DEFAULT 'SUPPORT',
          priority        varchar(150)    NOT NULL DEFAULT 'MEDIUM',
          status          varchar(150)    NOT NULL DEFAULT 'NEW',
          requester_id    uuid            NOT NULL REFERENCES users(id),
          department_id   uuid            NULL,
          assignee_id     uuid            NULL REFERENCES users(id),
          closed_at       timestamptz     NULL,
          close_reason    text            NULL,
          deleted_flag    boolean         NOT NULL DEFAULT false,
          created_by      varchar(50)     NOT NULL DEFAULT 'system',
          created_date    timestamptz     NOT NULL DEFAULT now(),
          modified_by     varchar(50)     NULL,
          modified_date   timestamptz     NULL
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS support_requests');
  }
}
