-- ============================================================
-- Control de Gastos - Esquema para Supabase (PostgreSQL)
-- Ejecutar en el SQL Editor del proyecto Supabase.
-- ============================================================

SET search_path TO public;

-- ------------------------------------------------------------
-- users
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id integer NOT NULL,
  username character varying(100) NOT NULL,
  email character varying(255) NOT NULL,
  password_hash character varying(255) NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  monthly_income numeric(12,2),
  currency character varying(10) DEFAULT 'MXN'::character varying NOT NULL,
  notifications_enabled boolean DEFAULT true NOT NULL
);

CREATE SEQUENCE IF NOT EXISTS public.users_id_seq
  AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;
ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);

ALTER TABLE ONLY public.users ADD CONSTRAINT users_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.users ADD CONSTRAINT users_email_key UNIQUE (email);
ALTER TABLE ONLY public.users ADD CONSTRAINT users_username_key UNIQUE (username);

-- ------------------------------------------------------------
-- accounts
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.accounts (
  id integer NOT NULL,
  name character varying(100) NOT NULL,
  type character varying(20) NOT NULL,
  initial_balance numeric(12,2) DEFAULT '0'::numeric NOT NULL,
  credit_limit numeric(12,2),
  interest_rate numeric(5,2),
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  user_id integer NOT NULL,
  cutoff_day integer,
  payment_due_day integer,
  last_interest_at date
);

CREATE SEQUENCE IF NOT EXISTS public.accounts_id_seq
  AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
ALTER SEQUENCE public.accounts_id_seq OWNED BY public.accounts.id;
ALTER TABLE ONLY public.accounts ALTER COLUMN id SET DEFAULT nextval('public.accounts_id_seq'::regclass);

ALTER TABLE ONLY public.accounts ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.accounts
  ADD CONSTRAINT accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

-- ------------------------------------------------------------
-- transactions
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transactions (
  id integer NOT NULL,
  date date NOT NULL,
  description character varying(200) NOT NULL,
  amount numeric(12,2) NOT NULL,
  type character varying(20) NOT NULL,
  category character varying(50),
  budget_type character varying(10),
  notes character varying(200),
  account_id integer,
  destination_account_id integer,
  debt_id integer,
  receivable_id integer,
  recurring_id integer,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  user_id integer NOT NULL,
  goal_id integer
);

CREATE SEQUENCE IF NOT EXISTS public.transactions_id_seq
  AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
ALTER SEQUENCE public.transactions_id_seq OWNED BY public.transactions.id;
ALTER TABLE ONLY public.transactions ALTER COLUMN id SET DEFAULT nextval('public.transactions_id_seq'::regclass);

ALTER TABLE ONLY public.transactions ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.transactions
  ADD CONSTRAINT transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);
ALTER TABLE ONLY public.transactions
  ADD CONSTRAINT transactions_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id);

-- ------------------------------------------------------------
-- budgets
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.budgets (
  id integer NOT NULL,
  month date NOT NULL,
  budget_type character varying(10),
  percentage numeric(5,2) NOT NULL,
  target_amount numeric(12,2) NOT NULL,
  notes character varying,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  user_id integer NOT NULL,
  category character varying(50)
);

CREATE SEQUENCE IF NOT EXISTS public.budgets_id_seq
  AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
ALTER SEQUENCE public.budgets_id_seq OWNED BY public.budgets.id;
ALTER TABLE ONLY public.budgets ALTER COLUMN id SET DEFAULT nextval('public.budgets_id_seq'::regclass);

ALTER TABLE ONLY public.budgets ADD CONSTRAINT budgets_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.budgets
  ADD CONSTRAINT budgets_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

-- ------------------------------------------------------------
-- credit_installments
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.credit_installments (
  id integer NOT NULL,
  user_id integer NOT NULL,
  account_id integer,
  description character varying(200) NOT NULL,
  monthly_amount numeric(12,2) NOT NULL,
  months_total integer NOT NULL,
  months_paid integer DEFAULT 0 NOT NULL,
  status character varying(20) DEFAULT 'active'::character varying NOT NULL,
  notes character varying,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  start_date date
);

CREATE SEQUENCE IF NOT EXISTS public.credit_installments_id_seq
  AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
ALTER SEQUENCE public.credit_installments_id_seq OWNED BY public.credit_installments.id;
ALTER TABLE ONLY public.credit_installments ALTER COLUMN id SET DEFAULT nextval('public.credit_installments_id_seq'::regclass);

ALTER TABLE ONLY public.credit_installments ADD CONSTRAINT credit_installments_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.credit_installments
  ADD CONSTRAINT credit_installments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);
ALTER TABLE ONLY public.credit_installments
  ADD CONSTRAINT credit_installments_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id);

-- ------------------------------------------------------------
-- debts
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.debts (
  id integer NOT NULL,
  name character varying(100) NOT NULL,
  creditor character varying(100) NOT NULL,
  type character varying(20) NOT NULL,
  original_amount numeric(12,2) NOT NULL,
  interest_rate numeric(5,2),
  start_date date NOT NULL,
  due_date date,
  status character varying(20) DEFAULT 'active'::character varying NOT NULL,
  notes character varying,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  user_id integer NOT NULL,
  paid_amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
  account_id integer
);

CREATE SEQUENCE IF NOT EXISTS public.debts_id_seq
  AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
ALTER SEQUENCE public.debts_id_seq OWNED BY public.debts.id;
ALTER TABLE ONLY public.debts ALTER COLUMN id SET DEFAULT nextval('public.debts_id_seq'::regclass);

ALTER TABLE ONLY public.debts ADD CONSTRAINT debts_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.debts
  ADD CONSTRAINT debts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

-- ------------------------------------------------------------
-- goals
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.goals (
  id integer NOT NULL,
  name character varying(100) NOT NULL,
  target_amount numeric(12,2) NOT NULL,
  current_amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
  target_date date,
  priority integer DEFAULT 1 NOT NULL,
  notes character varying,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  user_id integer NOT NULL,
  account_id integer
);

CREATE SEQUENCE IF NOT EXISTS public.goals_id_seq
  AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
ALTER SEQUENCE public.goals_id_seq OWNED BY public.goals.id;
ALTER TABLE ONLY public.goals ALTER COLUMN id SET DEFAULT nextval('public.goals_id_seq'::regclass);

ALTER TABLE ONLY public.goals ADD CONSTRAINT goals_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.goals
  ADD CONSTRAINT goals_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

-- ------------------------------------------------------------
-- investments
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.investments (
  id integer NOT NULL,
  name character varying(100) NOT NULL,
  ticker character varying(10),
  broker character varying(50),
  type character varying(20) NOT NULL,
  units numeric(12,4) NOT NULL,
  average_cost numeric(12,2) NOT NULL,
  current_price numeric(12,2),
  last_updated date,
  notes character varying,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  user_id integer NOT NULL,
  purchase_date date
);

CREATE SEQUENCE IF NOT EXISTS public.investments_id_seq
  AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
ALTER SEQUENCE public.investments_id_seq OWNED BY public.investments.id;
ALTER TABLE ONLY public.investments ALTER COLUMN id SET DEFAULT nextval('public.investments_id_seq'::regclass);

ALTER TABLE ONLY public.investments ADD CONSTRAINT investments_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.investments
  ADD CONSTRAINT investments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

-- ------------------------------------------------------------
-- receivables
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.receivables (
  id integer NOT NULL,
  person character varying(100) NOT NULL,
  description character varying(200),
  original_amount numeric(12,2) NOT NULL,
  due_date date,
  status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
  notes character varying,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  user_id integer NOT NULL,
  collected_amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
  account_id integer
);

CREATE SEQUENCE IF NOT EXISTS public.receivables_id_seq
  AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
ALTER SEQUENCE public.receivables_id_seq OWNED BY public.receivables.id;
ALTER TABLE ONLY public.receivables ALTER COLUMN id SET DEFAULT nextval('public.receivables_id_seq'::regclass);

ALTER TABLE ONLY public.receivables ADD CONSTRAINT receivables_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.receivables
  ADD CONSTRAINT receivables_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

-- ------------------------------------------------------------
-- recurring_transactions
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recurring_transactions (
  id integer NOT NULL,
  name character varying(100) NOT NULL,
  amount numeric(12,2) NOT NULL,
  frequency character varying(20) NOT NULL,
  next_date date NOT NULL,
  category character varying(50),
  budget_type character varying(10),
  account_id integer NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  notes character varying,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL,
  user_id integer NOT NULL,
  interval_days integer
);

CREATE SEQUENCE IF NOT EXISTS public.recurring_transactions_id_seq
  AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
ALTER SEQUENCE public.recurring_transactions_id_seq OWNED BY public.recurring_transactions.id;
ALTER TABLE ONLY public.recurring_transactions ALTER COLUMN id SET DEFAULT nextval('public.recurring_transactions_id_seq'::regclass);

ALTER TABLE ONLY public.recurring_transactions ADD CONSTRAINT recurring_transactions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.recurring_transactions
  ADD CONSTRAINT recurring_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

-- ------------------------------------------------------------
-- Términos y restablecimiento de contraseña
-- (migración 1724812800000-TermsAndPasswordReset)
-- ------------------------------------------------------------
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS accepted_terms boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS terms_version  character varying(20),
  ADD COLUMN IF NOT EXISTS accepted_at    timestamp without time zone,
  ADD COLUMN IF NOT EXISTS ai_consent     boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS avatar_url     text;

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

-- ------------------------------------------------------------
-- Perfil (FEAT-03) y botones de Gastos Fijos (FEAT-05)
-- (migración 1730600000000-ProfileAndFixedExpenses)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fixed_expenses (
  id           SERIAL PRIMARY KEY,
  user_id      integer NOT NULL REFERENCES public.users(id),
  label        character varying(60) NOT NULL,
  icon         character varying(40),
  color        character varying(20),
  description  character varying(200) NOT NULL,
  amount       numeric(12,2) NOT NULL,
  type         character varying(20) NOT NULL DEFAULT 'expense',
  category     character varying(50),
  budget_type  character varying(10),
  account_id   integer,
  position     integer NOT NULL DEFAULT 0,
  is_active    boolean NOT NULL DEFAULT true,
  created_at   timestamp without time zone NOT NULL DEFAULT now(),
  updated_at   timestamp without time zone NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_fixed_expenses_user ON public.fixed_expenses (user_id, position);

-- ------------------------------------------------------------
-- Agrupación automática de movimientos (FEAT-04)
-- (migración 1730700000000-AutoConsolidateTransactions)
-- ------------------------------------------------------------
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS auto_consolidate_transactions boolean NOT NULL DEFAULT true;

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS consolidated_dates jsonb;
