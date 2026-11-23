import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1740000000000 implements MigrationInterface {
  name = 'InitialSchema1740000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
    await queryRunner.query(`
      CREATE TABLE users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name varchar(160) NOT NULL,
        email varchar(320) NOT NULL UNIQUE,
        department_id uuid,
        status varchar(30) NOT NULL DEFAULT 'active'
      )
    `);
    await queryRunner.query(`
      CREATE TABLE support_requests (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code varchar(30) NOT NULL UNIQUE,
        title varchar(240) NOT NULL,
        requester_id uuid NOT NULL REFERENCES users(id),
        department_id uuid,
        priority varchar(30) NOT NULL DEFAULT 'medium',
        description text NOT NULL,
        status varchar(30) NOT NULL DEFAULT 'new',
        created_at timestamptz NOT NULL DEFAULT now(),
        closed_at timestamptz
      )
    `);
    await queryRunner.query(`
      CREATE TABLE work_orders (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code varchar(30) NOT NULL UNIQUE,
        request_id uuid REFERENCES support_requests(id) ON DELETE SET NULL,
        title varchar(240) NOT NULL,
        owner_id uuid REFERENCES users(id) ON DELETE SET NULL,
        daily_rate numeric(14,2) NOT NULL DEFAULT 0,
        status varchar(30) NOT NULL DEFAULT 'draft',
        revision integer NOT NULL DEFAULT 1
      )
    `);
    await queryRunner.query(`
      CREATE TABLE work_groups (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        work_order_id uuid NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
        name varchar(200) NOT NULL,
        sort_order integer NOT NULL DEFAULT 0
      )
    `);
    await queryRunner.query(`
      CREATE TABLE work_tasks (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        work_group_id uuid NOT NULL REFERENCES work_groups(id) ON DELETE CASCADE,
        title varchar(500) NOT NULL,
        category varchar(40) NOT NULL,
        priority varchar(30) NOT NULL DEFAULT 'medium',
        start_date date,
        end_date date,
        estimated_days numeric(8,2) NOT NULL DEFAULT 0,
        status varchar(30) NOT NULL DEFAULT 'not_started',
        sort_order integer NOT NULL DEFAULT 0
      )
    `);
    await queryRunner.query(`
      CREATE TABLE acceptances (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        code varchar(30) NOT NULL UNIQUE,
        work_order_id uuid NOT NULL REFERENCES work_orders(id),
        version integer NOT NULL,
        status varchar(30) NOT NULL DEFAULT 'draft',
        party_a varchar(240) NOT NULL,
        party_b varchar(240) NOT NULL,
        signed_at timestamptz,
        content_hash varchar(128),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_acceptance_work_order_version UNIQUE (work_order_id, version)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE acceptance_items (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        acceptance_id uuid NOT NULL REFERENCES acceptances(id) ON DELETE CASCADE,
        source_task_id uuid NOT NULL,
        function_name varchar(240) NOT NULL,
        description text NOT NULL,
        source_task_snapshot jsonb NOT NULL
      )
    `);
    await queryRunner.query(`
      CREATE TABLE share_links (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        acceptance_id uuid NOT NULL REFERENCES acceptances(id),
        version integer NOT NULL,
        recipient_email varchar(320) NOT NULL,
        token_hash varchar(128) NOT NULL UNIQUE,
        expires_at timestamptz NOT NULL,
        redeemed_at timestamptz,
        revoked_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE TABLE share_sessions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        share_link_id uuid NOT NULL REFERENCES share_links(id) ON DELETE CASCADE,
        session_hash varchar(128) NOT NULL UNIQUE,
        expires_at timestamptz NOT NULL,
        used_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE TABLE acceptance_decisions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        acceptance_id uuid NOT NULL REFERENCES acceptances(id),
        share_link_id uuid NOT NULL UNIQUE REFERENCES share_links(id),
        name varchar(160) NOT NULL,
        decision varchar(30) NOT NULL,
        comment text,
        signature_file_id uuid,
        decided_at timestamptz NOT NULL
      )
    `);
    await queryRunner.query(`
      CREATE TABLE attachments (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        parent_type varchar(40) NOT NULL,
        parent_id uuid NOT NULL,
        storage_key varchar(500) NOT NULL UNIQUE,
        file_name varchar(255) NOT NULL,
        mime varchar(160) NOT NULL,
        size bigint NOT NULL,
        checksum varchar(128) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE TABLE audit_logs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        actor_type varchar(30) NOT NULL,
        actor_id uuid,
        event varchar(80) NOT NULL,
        resource_id uuid,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const auditedTables = [
      'users',
      'support_requests',
      'work_orders',
      'work_groups',
      'work_tasks',
      'acceptances',
      'acceptance_items',
      'share_links',
      'share_sessions',
      'acceptance_decisions',
      'attachments',
      'audit_logs',
    ];
    for (const table of auditedTables) {
      await queryRunner.query(`
        ALTER TABLE ${table}
          ADD COLUMN created_by varchar(50) NOT NULL DEFAULT 'system',
          ADD COLUMN created_date timestamptz NOT NULL DEFAULT now(),
          ADD COLUMN modified_by varchar(50),
          ADD COLUMN modified_date timestamptz,
          ADD COLUMN deleted_flag boolean NOT NULL DEFAULT false
      `);
    }

    await queryRunner.query('CREATE INDEX idx_support_requests_status ON support_requests(status)');
    await queryRunner.query('CREATE INDEX idx_support_requests_requester ON support_requests(requester_id)');
    await queryRunner.query('CREATE INDEX idx_work_orders_request ON work_orders(request_id)');
    await queryRunner.query('CREATE INDEX idx_work_tasks_group ON work_tasks(work_group_id)');
    await queryRunner.query('CREATE INDEX idx_acceptances_work_order ON acceptances(work_order_id)');
    await queryRunner.query('CREATE INDEX idx_share_links_expiry ON share_links(expires_at)');
    await queryRunner.query('CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_id)');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE audit_logs');
    await queryRunner.query('DROP TABLE attachments');
    await queryRunner.query('DROP TABLE acceptance_decisions');
    await queryRunner.query('DROP TABLE share_sessions');
    await queryRunner.query('DROP TABLE share_links');
    await queryRunner.query('DROP TABLE acceptance_items');
    await queryRunner.query('DROP TABLE acceptances');
    await queryRunner.query('DROP TABLE work_tasks');
    await queryRunner.query('DROP TABLE work_groups');
    await queryRunner.query('DROP TABLE work_orders');
    await queryRunner.query('DROP TABLE support_requests');
    await queryRunner.query('DROP TABLE users');
  }
}
