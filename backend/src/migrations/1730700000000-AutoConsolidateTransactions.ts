import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * FEAT-04 update: automatic grouping of repeated transactions.
 *
 * - Adds the user preference used by POST /transactions (enabled by default).
 * - Stores the dates/amounts of the movements grouped in a single row so the
 *   UI can show the history and edits can keep the total consistent.
 *
 * Purely additive and idempotent so it can run on existing databases.
 */
export class AutoConsolidateTransactions1730700000000 implements MigrationInterface {
  name = 'AutoConsolidateTransactions1730700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS auto_consolidate_transactions BOOLEAN NOT NULL DEFAULT true`,
    );
    await queryRunner.query(
      `ALTER TABLE transactions ADD COLUMN IF NOT EXISTS consolidated_dates JSONB NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE transactions DROP COLUMN IF EXISTS consolidated_dates`);
    await queryRunner.query(
      `ALTER TABLE users DROP COLUMN IF EXISTS auto_consolidate_transactions`,
    );
  }
}
