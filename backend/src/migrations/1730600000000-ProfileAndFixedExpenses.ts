import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * FEAT-03 (profile avatar) and FEAT-05 (dashboard fixed-expense buttons).
 * Purely additive so it can run on existing production databases.
 */
export class ProfileAndFixedExpenses1730600000000 implements MigrationInterface {
  name = 'ProfileAndFixedExpenses1730600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // FEAT-03: profile picture stored as a small data URL (or external URL).
    await queryRunner.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT NULL`);

    // FEAT-05: configurable quick-expense buttons for the dashboard.
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fixed_expenses (
        id           SERIAL        PRIMARY KEY,
        user_id      INTEGER       NOT NULL REFERENCES users(id),
        label        VARCHAR(60)   NOT NULL,
        icon         VARCHAR(40)   NULL,
        color        VARCHAR(20)   NULL,
        description  VARCHAR(200)  NOT NULL,
        amount       DECIMAL(12,2) NOT NULL,
        type         VARCHAR(20)   NOT NULL DEFAULT 'expense',
        category     VARCHAR(50)   NULL,
        budget_type  VARCHAR(10)   NULL,
        account_id   INTEGER       NULL,
        position     INTEGER       NOT NULL DEFAULT 0,
        is_active    BOOLEAN       NOT NULL DEFAULT true,
        created_at   TIMESTAMP     NOT NULL DEFAULT now(),
        updated_at   TIMESTAMP     NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_fixed_expenses_user ON fixed_expenses (user_id, position)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fixed_expenses`);
    await queryRunner.query(`ALTER TABLE users DROP COLUMN IF EXISTS avatar_url`);
  }
}
