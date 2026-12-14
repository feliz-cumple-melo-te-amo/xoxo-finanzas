import { DataSource } from 'typeorm';
import { Account } from '../models/Account';
import { Transaction } from '../models/Transaction';
import { User } from '../models/User';
import { Debt } from '../models/Debt';
import { Receivable } from '../models/Receivable';
import { CreditInstallment } from '../models/CreditInstallment';
import { Budget } from '../models/Budget';
import { Goal } from '../models/Goal';
import { Investment } from '../models/Investment';
import { RecurringTransaction } from '../models/RecurringTransaction';
import { PasswordResetToken } from '../models/PasswordResetToken';
import { Friendship } from '../models/Friendship';
import { SharedAccount } from '../models/SharedAccount';
import { SharedAccountMember } from '../models/SharedAccountMember';
import { SharedEntry } from '../models/SharedEntry';
import { PeerLoan } from '../models/PeerLoan';
import { PeerLoanPayment } from '../models/PeerLoanPayment';
import { SharedGoal } from '../models/SharedGoal';
import { SharedGoalContribution } from '../models/SharedGoalContribution';
import { ActivityLog } from '../models/ActivityLog';
import { FixedExpense } from '../models/FixedExpense';
import { TermsAndPasswordReset1724812800000 } from '../migrations/1724812800000-TermsAndPasswordReset';
import { SharedFinance1730500000000 } from '../migrations/1730500000000-SharedFinance';
import { ProfileAndFixedExpenses1730600000000 } from '../migrations/1730600000000-ProfileAndFixedExpenses';
import { AutoConsolidateTransactions1730700000000 } from '../migrations/1730700000000-AutoConsolidateTransactions';

const entities = [
  Account,
  Transaction,
  User,
  Debt,
  Receivable,
  CreditInstallment,
  Budget,
  Goal,
  Investment,
  RecurringTransaction,
  PasswordResetToken,
  Friendship,
  SharedAccount,
  SharedAccountMember,
  SharedEntry,
  PeerLoan,
  PeerLoanPayment,
  SharedGoal,
  SharedGoalContribution,
  ActivityLog,
  FixedExpense,
];

// Imported explicitly instead of using a glob so they are also registered in
// Vercel's bundled serverless function, where `src/migrations/*.ts` does not
// exist at runtime. All migrations are idempotent (`IF NOT EXISTS`) and are
// executed automatically on the first connection so production schemas created
// from an older `supabase/schema.sql` get the shared-finance tables (BUG-04),
// the profile avatar, the fixed-expense buttons and the automatic grouping
// columns.
const migrations = [
  TermsAndPasswordReset1724812800000,
  SharedFinance1730500000000,
  ProfileAndFixedExpenses1730600000000,
  AutoConsolidateTransactions1730700000000,
];

const databaseUrl = process.env.DATABASE_URL;
const isSupabase = databaseUrl?.includes('supabase.co') ?? false;
const sslEnabled =
  process.env.DATABASE_SSL === 'true' ||
  (isSupabase && process.env.DATABASE_SSL !== 'false');

export const AppDataSource = new DataSource(
  databaseUrl
    ? {
        type: 'postgres',
        url: databaseUrl,
        ssl: sslEnabled ? { rejectUnauthorized: false } : false,
        synchronize: process.env.NODE_ENV === 'development',
        logging:
          process.env.NODE_ENV === 'development' ||
          process.env.TYPEORM_LOGGING === 'true',
        entities,
        migrations,
        migrationsRun: true,
      }
    : {
        type: 'postgres',
        host: process.env.DB_HOST || 'postgres',
        port: parseInt(process.env.DB_PORT || '5432', 10),
        username: process.env.POSTGRES_USER || 'finance_user',
        password: process.env.POSTGRES_PASSWORD || 'finance_password',
        database: process.env.POSTGRES_DB || 'finance_db',
        synchronize: process.env.NODE_ENV === 'development',
        logging: process.env.NODE_ENV === 'development',
        entities,
        migrations,
        migrationsRun: true,
        subscribers: ['src/subscribers/*.ts'],
      },
);

let initPromise: Promise<DataSource> | null = null;

export function ensureDb(): Promise<DataSource> {
  if (AppDataSource.isInitialized) {
    return Promise.resolve(AppDataSource);
  }
  if (!initPromise) {
    initPromise = AppDataSource.initialize().catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}
