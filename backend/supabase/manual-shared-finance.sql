-- ============================================================
-- Tablas faltantes para producción (Supabase / Vercel)
-- Ejecutar en el SQL Editor del proyecto Supabase cuando el
-- backend no pueda aplicar las migraciones automáticamente.
--
-- Es idempotente: se puede ejecutar varias veces sin riesgo.
-- Requiere que la tabla public.users ya exista (schema.sql).
--
-- IMPORTANTE: si las tablas ya existen con columnas uuid, este script NO
-- las corrige (`CREATE TABLE IF NOT EXISTS` no altera tablas existentes).
-- En ese caso ejecuta `fix-shared-finance-uuid.sql` primero.
-- ============================================================

BEGIN;

SET search_path TO public;

-- ------------------------------------------------------------
-- Términos y restablecimiento de contraseña
-- (migración 1724812800000-TermsAndPasswordReset)
-- ------------------------------------------------------------
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS accepted_terms boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS terms_version  character varying(20),
  ADD COLUMN IF NOT EXISTS accepted_at    timestamp without time zone,
  ADD COLUMN IF NOT EXISTS ai_consent     boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
  id          SERIAL PRIMARY KEY,
  user_id     integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token       character varying(255) NOT NULL UNIQUE,
  expires_at  timestamp without time zone NOT NULL,
  used        boolean NOT NULL DEFAULT false,
  created_at  timestamp without time zone NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_prt_user_id ON public.password_reset_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_prt_token   ON public.password_reset_tokens (token);
CREATE INDEX IF NOT EXISTS idx_prt_expires ON public.password_reset_tokens (expires_at);

-- ------------------------------------------------------------
-- Finanzas compartidas
-- (migración 1730500000000-SharedFinance)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.friendships (
  id            SERIAL PRIMARY KEY,
  requester_id  integer NOT NULL,
  addressee_id  integer NOT NULL,
  status        character varying(20) NOT NULL DEFAULT 'pending',
  responded_at  timestamp without time zone,
  created_at    timestamp without time zone NOT NULL DEFAULT now(),
  updated_at    timestamp without time zone NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_friendships_pair ON public.friendships (requester_id, addressee_id);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee ON public.friendships (addressee_id);

CREATE TABLE IF NOT EXISTS public.shared_accounts (
  id          SERIAL PRIMARY KEY,
  name        character varying(100) NOT NULL,
  kind        character varying(20) NOT NULL DEFAULT 'pool',
  currency    character varying(10) NOT NULL DEFAULT 'MXN',
  owner_id    integer NOT NULL REFERENCES public.users(id),
  status      character varying(20) NOT NULL DEFAULT 'active',
  created_at  timestamp without time zone NOT NULL DEFAULT now(),
  updated_at  timestamp without time zone NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_shared_accounts_owner ON public.shared_accounts (owner_id);

CREATE TABLE IF NOT EXISTS public.shared_account_members (
  id                 SERIAL PRIMARY KEY,
  shared_account_id  integer NOT NULL,
  user_id            integer NOT NULL,
  role               character varying(20) NOT NULL DEFAULT 'member',
  joined_at          timestamp without time zone NOT NULL DEFAULT now(),
  left_at            timestamp without time zone
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_shared_account_members ON public.shared_account_members (shared_account_id, user_id);
CREATE INDEX IF NOT EXISTS idx_shared_account_members_user ON public.shared_account_members (user_id);

CREATE TABLE IF NOT EXISTS public.shared_entries (
  id                 SERIAL PRIMARY KEY,
  shared_account_id  integer NOT NULL,
  user_id            integer NOT NULL,
  type               character varying(20) NOT NULL,
  amount             numeric(12,2) NOT NULL,
  date               date NOT NULL,
  description        character varying(200),
  category           character varying(100),
  voided_at          timestamp without time zone,
  created_at         timestamp without time zone NOT NULL DEFAULT now(),
  updated_at         timestamp without time zone NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_shared_entries_account ON public.shared_entries (shared_account_id);

CREATE TABLE IF NOT EXISTS public.peer_loans (
  id               SERIAL PRIMARY KEY,
  lender_id        integer NOT NULL,
  borrower_id      integer NOT NULL,
  original_amount  numeric(12,2) NOT NULL,
  currency         character varying(10) NOT NULL DEFAULT 'MXN',
  description      character varying(200),
  start_date       date NOT NULL,
  due_date         date,
  status           character varying(20) NOT NULL DEFAULT 'open',
  created_at       timestamp without time zone NOT NULL DEFAULT now(),
  updated_at       timestamp without time zone NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_peer_loans_lender ON public.peer_loans (lender_id);
CREATE INDEX IF NOT EXISTS idx_peer_loans_borrower ON public.peer_loans (borrower_id);

CREATE TABLE IF NOT EXISTS public.peer_loan_payments (
  id            SERIAL PRIMARY KEY,
  peer_loan_id  integer NOT NULL,
  payer_id      integer NOT NULL,
  amount        numeric(12,2) NOT NULL,
  date          date NOT NULL,
  method        character varying(50),
  note          character varying(200),
  voided_at     timestamp without time zone,
  created_at    timestamp without time zone NOT NULL DEFAULT now(),
  updated_at    timestamp without time zone NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_peer_loan_payments_loan ON public.peer_loan_payments (peer_loan_id);

CREATE TABLE IF NOT EXISTS public.shared_goals (
  id                 SERIAL PRIMARY KEY,
  shared_account_id  integer NOT NULL,
  created_by         integer NOT NULL,
  name               character varying(100) NOT NULL,
  target_amount      numeric(12,2) NOT NULL,
  target_date        date,
  status             character varying(20) NOT NULL DEFAULT 'active',
  created_at         timestamp without time zone NOT NULL DEFAULT now(),
  updated_at         timestamp without time zone NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_shared_goals_account ON public.shared_goals (shared_account_id);

CREATE TABLE IF NOT EXISTS public.shared_goal_contributions (
  id              SERIAL PRIMARY KEY,
  shared_goal_id  integer NOT NULL,
  user_id         integer NOT NULL,
  amount          numeric(12,2) NOT NULL,
  date            date NOT NULL,
  note            character varying(200),
  voided_at       timestamp without time zone,
  created_at      timestamp without time zone NOT NULL DEFAULT now(),
  updated_at      timestamp without time zone NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_shared_goal_contrib_goal ON public.shared_goal_contributions (shared_goal_id);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id          SERIAL PRIMARY KEY,
  scope       character varying(30) NOT NULL,
  scope_id    integer NOT NULL,
  actor_id    integer NOT NULL,
  action      character varying(50) NOT NULL,
  payload     jsonb,
  created_at  timestamp without time zone NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_activity_logs_scope ON public.activity_logs (scope, scope_id);

COMMIT;
