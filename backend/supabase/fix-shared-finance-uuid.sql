-- ============================================================
-- FIX BUG-04 (producción): tablas de finanzas compartidas
-- creadas con columnas UUID en vez de INTEGER.
--
-- Síntoma en logs:
--   [500] invalid input syntax for type uuid: "1"
--   GET /api/v1/friends
--   GET /api/v1/shared-accounts
--   GET /api/v1/peer-loans
--   GET /api/v1/shared-goals
--
-- Causa:
--   `users.id` es integer (SERIAL) y el backend usa IDs enteros en todas
--   sus consultas. Sin embargo, las tablas sociales ya existentes en
--   producción tienen columnas uuid. La migración 1730500000000 usa
--   `CREATE TABLE IF NOT EXISTS`, por lo que no modificó esas tablas.
--
-- Este script:
--   1. Verifica que `users.id` sea integer.
--   2. Verifica que al menos una columna de las 9 tablas sea uuid.
--   3. Aborta si alguna de las 9 tablas tiene filas (no borra datos).
--   4. Recrea las 9 tablas con el esquema entero canónico.
--
-- Todo corre dentro de un solo bloque: si una guarda falla, no se
-- ejecuta ningún DROP/CREATE y la transacción se revierte.
--
-- Seguro de ejecutar cuando las tablas están vacías (lo esperado: la
-- sección Compartido nunca funcionó en producción, así que no pudo
-- insertar filas). Si la guarda de filas aborta, revisa los datos antes
-- de continuar: no deberías tener filas con UUIDs que no correspondan a
-- `users.id`, y este script no las inventa ni las convierte.
--
-- Ejecutar en Supabase → SQL Editor (o psql) sobre la base de producción.
-- ============================================================

SET search_path TO public;

-- Diagnóstico previo: debe devolver las columnas uuid que están sobrando.
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN (
    'friendships',
    'shared_accounts',
    'shared_account_members',
    'shared_entries',
    'peer_loans',
    'peer_loan_payments',
    'shared_goals',
    'shared_goal_contributions',
    'activity_logs'
  )
  AND udt_name = 'uuid'
ORDER BY table_name, ordinal_position;

BEGIN;

DO $fix$
DECLARE
  tbl        text;
  row_count  bigint;
  uuid_count integer;
  users_id   text;
  tables     text[] := ARRAY[
    'friendships',
    'shared_accounts',
    'shared_account_members',
    'shared_entries',
    'peer_loans',
    'peer_loan_payments',
    'shared_goals',
    'shared_goal_contributions',
    'activity_logs'
  ];
BEGIN
  -- ── Guardas ──────────────────────────────────────────────────────────
  SELECT data_type INTO users_id
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'id';

  IF users_id IS NULL THEN
    RAISE EXCEPTION 'No existe public.users.id. Ejecuta primero schema.sql.';
  END IF;

  IF users_id <> 'integer' THEN
    RAISE EXCEPTION
      'public.users.id es %, no integer. Este script asume IDs enteros (schema.sql).',
      users_id;
  END IF;

  SELECT count(*) INTO uuid_count
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = ANY (tables)
    AND udt_name = 'uuid';

  IF uuid_count = 0 THEN
    RAISE EXCEPTION
      'No hay columnas uuid en las tablas sociales; el esquema ya es integer. No se modificó nada.';
  END IF;

  FOREACH tbl IN ARRAY tables LOOP
    IF to_regclass(format('public.%I', tbl)) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', tbl) INTO row_count;
      IF row_count > 0 THEN
        RAISE EXCEPTION
          'La tabla % tiene % filas. Abortado para no borrar datos; revísala manualmente.',
          tbl, row_count;
      END IF;
    END IF;
  END LOOP;

  -- ── Recrear en orden inverso de dependencias ──────────────────────────
  -- Mismo DDL que backend/src/migrations/1730500000000-SharedFinance.ts
  -- y backend/supabase/schema.sql (IDs enteros).
  DROP TABLE IF EXISTS public.activity_logs;
  DROP TABLE IF EXISTS public.shared_goal_contributions;
  DROP TABLE IF EXISTS public.shared_goals;
  DROP TABLE IF EXISTS public.peer_loan_payments;
  DROP TABLE IF EXISTS public.peer_loans;
  DROP TABLE IF EXISTS public.shared_entries;
  DROP TABLE IF EXISTS public.shared_account_members;
  DROP TABLE IF EXISTS public.shared_accounts;
  DROP TABLE IF EXISTS public.friendships;

  CREATE TABLE public.friendships (
    id            SERIAL      PRIMARY KEY,
    requester_id  INTEGER     NOT NULL,
    addressee_id  INTEGER     NOT NULL,
    status        VARCHAR(20) NOT NULL DEFAULT 'pending',
    responded_at  TIMESTAMP   NULL,
    created_at    TIMESTAMP   NOT NULL DEFAULT now(),
    updated_at    TIMESTAMP   NOT NULL DEFAULT now()
  );
  CREATE UNIQUE INDEX uq_friendships_pair
    ON public.friendships (requester_id, addressee_id);
  CREATE INDEX idx_friendships_addressee ON public.friendships (addressee_id);

  CREATE TABLE public.shared_accounts (
    id          SERIAL       PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    kind        VARCHAR(20)  NOT NULL DEFAULT 'pool',
    currency    VARCHAR(10)  NOT NULL DEFAULT 'MXN',
    owner_id    INTEGER      NOT NULL REFERENCES public.users(id),
    status      VARCHAR(20)  NOT NULL DEFAULT 'active',
    created_at  TIMESTAMP    NOT NULL DEFAULT now(),
    updated_at  TIMESTAMP    NOT NULL DEFAULT now()
  );
  CREATE INDEX idx_shared_accounts_owner ON public.shared_accounts (owner_id);

  CREATE TABLE public.shared_account_members (
    id                 SERIAL      PRIMARY KEY,
    shared_account_id  INTEGER     NOT NULL,
    user_id            INTEGER     NOT NULL,
    role               VARCHAR(20) NOT NULL DEFAULT 'member',
    joined_at          TIMESTAMP   NOT NULL DEFAULT now(),
    left_at            TIMESTAMP   NULL
  );
  CREATE UNIQUE INDEX uq_shared_account_members
    ON public.shared_account_members (shared_account_id, user_id);
  CREATE INDEX idx_shared_account_members_user
    ON public.shared_account_members (user_id);

  CREATE TABLE public.shared_entries (
    id                 SERIAL        PRIMARY KEY,
    shared_account_id  INTEGER       NOT NULL,
    user_id            INTEGER       NOT NULL,
    type               VARCHAR(20)   NOT NULL,
    amount             DECIMAL(12,2) NOT NULL,
    date               DATE          NOT NULL,
    description        VARCHAR(200)  NULL,
    category           VARCHAR(100)  NULL,
    voided_at          TIMESTAMP     NULL,
    created_at         TIMESTAMP     NOT NULL DEFAULT now(),
    updated_at         TIMESTAMP     NOT NULL DEFAULT now()
  );
  CREATE INDEX idx_shared_entries_account ON public.shared_entries (shared_account_id);

  CREATE TABLE public.peer_loans (
    id               SERIAL        PRIMARY KEY,
    lender_id        INTEGER       NOT NULL,
    borrower_id      INTEGER       NOT NULL,
    original_amount  DECIMAL(12,2) NOT NULL,
    currency         VARCHAR(10)   NOT NULL DEFAULT 'MXN',
    description      VARCHAR(200)  NULL,
    start_date       DATE          NOT NULL,
    due_date         DATE          NULL,
    status           VARCHAR(20)   NOT NULL DEFAULT 'open',
    created_at       TIMESTAMP     NOT NULL DEFAULT now(),
    updated_at       TIMESTAMP     NOT NULL DEFAULT now()
  );
  CREATE INDEX idx_peer_loans_lender ON public.peer_loans (lender_id);
  CREATE INDEX idx_peer_loans_borrower ON public.peer_loans (borrower_id);

  CREATE TABLE public.peer_loan_payments (
    id            SERIAL        PRIMARY KEY,
    peer_loan_id  INTEGER       NOT NULL,
    payer_id      INTEGER       NOT NULL,
    amount        DECIMAL(12,2) NOT NULL,
    date          DATE          NOT NULL,
    method        VARCHAR(50)   NULL,
    note          VARCHAR(200)  NULL,
    voided_at     TIMESTAMP     NULL,
    created_at    TIMESTAMP     NOT NULL DEFAULT now(),
    updated_at    TIMESTAMP     NOT NULL DEFAULT now()
  );
  CREATE INDEX idx_peer_loan_payments_loan
    ON public.peer_loan_payments (peer_loan_id);

  CREATE TABLE public.shared_goals (
    id                 SERIAL        PRIMARY KEY,
    shared_account_id  INTEGER       NOT NULL,
    created_by         INTEGER       NOT NULL,
    name               VARCHAR(100)  NOT NULL,
    target_amount      DECIMAL(12,2) NOT NULL,
    target_date        DATE          NULL,
    status             VARCHAR(20)   NOT NULL DEFAULT 'active',
    created_at         TIMESTAMP     NOT NULL DEFAULT now(),
    updated_at         TIMESTAMP     NOT NULL DEFAULT now()
  );
  CREATE INDEX idx_shared_goals_account ON public.shared_goals (shared_account_id);

  CREATE TABLE public.shared_goal_contributions (
    id              SERIAL        PRIMARY KEY,
    shared_goal_id  INTEGER       NOT NULL,
    user_id         INTEGER       NOT NULL,
    amount          DECIMAL(12,2) NOT NULL,
    date            DATE          NOT NULL,
    note            VARCHAR(200)  NULL,
    voided_at       TIMESTAMP     NULL,
    created_at      TIMESTAMP     NOT NULL DEFAULT now(),
    updated_at      TIMESTAMP     NOT NULL DEFAULT now()
  );
  CREATE INDEX idx_shared_goal_contrib_goal
    ON public.shared_goal_contributions (shared_goal_id);

  CREATE TABLE public.activity_logs (
    id          SERIAL      PRIMARY KEY,
    scope       VARCHAR(30) NOT NULL,
    scope_id    INTEGER     NOT NULL,
    actor_id    INTEGER     NOT NULL,
    action      VARCHAR(50) NOT NULL,
    payload     JSONB       NULL,
    created_at  TIMESTAMP   NOT NULL DEFAULT now()
  );
  CREATE INDEX idx_activity_logs_scope ON public.activity_logs (scope, scope_id);
END
$fix$;

COMMIT;

-- Verificación final: no debe devolver filas.
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN (
    'friendships',
    'shared_accounts',
    'shared_account_members',
    'shared_entries',
    'peer_loans',
    'peer_loan_payments',
    'shared_goals',
    'shared_goal_contributions',
    'activity_logs'
  )
  AND udt_name = 'uuid';
