# CONTEXT.md — Contexto de la app para futuras sesiones / regresiones

> Este archivo describe **qué es la app, qué hace y cuáles son sus reglas de negocio y riesgos de regresión**.
> Consúltalo antes de tocar balances, transacciones, MSI, intereses o cálculos del dashboard.

---

## 1. ¿Qué es la app?

**control-gastos / "XOXO Finanzas"** — aplicación de finanzas personales (MXN).

- **Frontend:** React 19 + Vite + Tailwind CSS v4. SPA con enrutado manual por `history.pushState`.
- **Backend:** Express 4 + TypeORM 0.3 + PostgreSQL, TypeScript. API REST bajo `/api/v1`.
- **Auth:** JWT Bearer (`Authorization: Bearer <token>`), sesión persistida en `localStorage`.
- **Zona horaria forzada:** `America/Mexico_City` (`backend/src/index.ts:6`, `api/cron.ts:6`).

### Estructura

- `src/App.tsx` — shell principal: sesión, navegación, dark mode, gate de términos.
- `src/features/*` — pantallas (una por módulo).
- `src/api/*` — cliente HTTP por recurso (`VITE_API_URL || http://localhost:8000/api/v1`).
- `src/utils/*` — cálculos y formato (`dashboardCalc.ts`, `accountBalance.ts`, `format.ts`).
- `backend/src/models/*` — entidades TypeORM.
- `backend/src/routes/*` — endpoints REST.
- `backend/src/services/*` — lógica de balances e intereses.
- `api/cron.ts` + `vercel.json` — único job programado (heartbeat diario 06:00, solo cuenta filas).

---

## 2. Módulos / pantallas

| Pantalla | Archivo | Qué hace |
|---|---|---|
| Dashboard | `src/features/Dashboard.tsx` | Resumen: patrimonio neto, liquidez, deudas, inversiones, recordatorios, presupuesto, gráficas, últimas transacciones, metas. |
| Presupuestos | `src/features/Budgets.tsx` | Regla 50/30/20, porcentajes editables, gasto real vs objetivo, ingreso teórico/real. |
| Cuentas | `src/features/Accounts.tsx` | CRUD de cuentas (debit/credit/cash/savings/investment), saldos, orden, ajuste de rendimiento real. |
| Transacciones | `src/features/Transactions.tsx` | Lista con filtros, búsqueda, paginación (10), export CSV, editar/eliminar. |
| Metas de ahorro | `src/features/Goals.tsx` | Metas con anillos de progreso y depósitos ligados a una cuenta. |
| Deudas | `src/features/Debts.tsx` | Tarjetas de crédito, MSI, otras deudas y cuentas por cobrar/pagar. |
| Recurrentes | `src/features/Recurring.tsx` | Pagos/suscripciones recurrentes; registrar pago avanza la próxima fecha. |
| Inversiones | `src/features/Investments.tsx` | Portafolio, P/L, refresh de precios, gráfica de evolución. |
| Compartido | `src/features/Shared.tsx` | Finanzas compartidas: amigos, cuentas comunes (pozo), préstamos entre amigos y metas compartidas. Pestañas + modales. || Configuración | `src/features/Settings.tsx` | Perfil, preferencias, privacidad/consentimiento, contraseña, export, borrar cuenta. |
| Asistente IA | `src/components/ai/AIChat.tsx` | Deshabilitado en `src/config/navigation.ts:31`. |

### Endpoints por recurso (`src/api/*.ts`)

- `auth.ts`: `POST /auth/login`, `POST /auth/forgot-password`, `POST /auth/reset-password`.
- `accounts.ts`: `GET/POST /accounts`, `PUT/DELETE /accounts/{id}`, `POST /accounts/{id}/adjust-interest`.
- `transactions.ts`: `GET/POST /transactions`, `PUT/DELETE /transactions/{id}`.
- `budgets.ts`: `GET /budgets/summary[?month=]`, `POST /budgets`, `PUT /budgets/{id}`, `PUT /budgets/settings`.
- `goals.ts`: `GET/POST /goals`, `PUT/DELETE /goals/{id}`, `POST /goals/{id}/deposit`.
- `debts.ts`: `GET/POST /debts`, `PUT/DELETE /debts/{id}`, `POST /debts/{id}/pay`.
- `receivables.ts`: `GET/POST /receivables`, `PUT/DELETE /receivables/{id}`, `POST /receivables/{id}/collect`.
- `recurring.ts`: `GET/POST /recurring`, `PUT/DELETE /recurring/{id}`, `POST /recurring/{id}/register`.
- `installments.ts`: `GET/POST /installments`, `PUT/DELETE /installments/{id}`, `POST /installments/{id}/pay-month`, `POST /installments/{id}/mark-months`.
- `investments.ts`: `GET/POST /investments`, `PUT/DELETE /investments/{id}`, `POST /investments/{id}/refresh`, `POST /investments/refresh-all`, `GET /investments/evolution`.
- `settings.ts`: `GET/PUT /settings`, `POST /settings/accept-terms`, `PUT /settings/password`, `DELETE /settings/account`.
- `social.ts`: `GET /friends`, `GET /friends/search?q=`, `POST /friends/invitations`, `PUT /friends/{id}/accept|reject|block`, `DELETE /friends/{id}`; `GET/POST /shared-accounts`, `GET/PUT/DELETE /shared-accounts/{id}` (+`/members`, `/members/{userId}`, `/entries`, `/entries/{entryId}/void`, `/activity`); `GET/POST /peer-loans`, `GET /peer-loans/{id}`, `POST /peer-loans/{id}/payments`, `PUT /peer-loans/{id}/payments/{paymentId}/void`, `PUT /peer-loans/{id}/settle`; `GET/POST /shared-goals`, `GET/PUT /shared-goals/{id}`, `POST /shared-goals/{id}/contributions`, `PUT /shared-goals/{id}/contributions/{contributionId}/void`.

---

## 3. Modelo de datos (entidades)

Todas las entidades: PK serial `id`, `@CreateDateColumn`/`@UpdateDateColumn`, y casi todas `userId` (FK a `users`). Los montos decimales vuelven de `pg` como **strings** — el código los envuelve con `Number(...)`.

| Entidad | Tabla | Columnas clave |
|---|---|---|
| User | `users` | `username`, `email`, `password_hash` (bcrypt cost 12), `monthly_income`, `currency`, `notifications_enabled`, `accepted_terms`, `terms_version`, `accepted_at`, `ai_consent`. |
| Account | `accounts` | `type` (`debit/credit/cash/savings/investment`), **`initial_balance`**, `credit_limit`, `interest_rate`, `last_interest_at`, `cutoff_day`, `payment_due_day`, `is_active`. |
| Transaction | `transactions` | `date`, `description`, `amount` (positivo), `type` (`income/expense/transfer/debt_payment/receivable/investment/adjustment`), `category`, `budget_type` (`need/want/save`), `account_id`, `destination_account_id`, `debt_id`, `receivable_id`, `recurring_id`, `goal_id`, `consolidated_dates` (JSONB con `[{date, amount}]` de los movimientos agrupados; `null` en filas históricas). |
| Budget | `budgets` | `month`, `budget_type`, `category`, `percentage`, `target_amount`. |
| Goal | `goals` | `name`, `target_amount`, `current_amount`, `target_date`, `priority`, `account_id`. |
| Debt | `debts` | `name`, `creditor`, `type`, `original_amount`, `paid_amount`, `interest_rate`, `account_id`, `start_date`, `due_date`, `status`. |
| Receivable | `receivables` | `person`, `original_amount`, `collected_amount`, `account_id`, `due_date`, `status`. |
| Investment | `investments` | `name`, `ticker`, `broker`, `type`, `units` decimal(12,4), `average_cost`, `current_price`, `purchase_date`. |
| RecurringTransaction | `recurring_transactions` | `name`, `amount`, `frequency`, `interval_days`, `next_date`, `category`, `budget_type`, `account_id` (NOT NULL), `is_active`. |
| CreditInstallment | `credit_installments` | `account_id`, `start_date`, `description`, `monthly_amount`, `months_total`, `months_paid`, `status`. |
| PasswordResetToken | `password_reset_tokens` | `token` (SHA-256), `expiresAt` (20 min), `used`. |
| Friendship | `friendships` | `requester_id`, `addressee_id`, `status` (`pending/accepted/rejected/blocked`), `responded_at`. Índice único `(requester_id, addressee_id)`. |
| SharedAccount | `shared_accounts` | `name`, `kind` (`pool/savings/goal`), `currency`, `owner_id`, `status` (`active/archived`). |
| SharedAccountMember | `shared_account_members` | `shared_account_id`, `user_id`, `role` (`owner/admin/member/viewer`), `joined_at`, `left_at`. Índice único `(shared_account_id, user_id)`. |
| SharedEntry | `shared_entries` | `shared_account_id`, `user_id`, `type` (`contribution/withdrawal/expense/transfer`), `amount`, `date`, `description`, `category`, `voided_at`. |
| PeerLoan | `peer_loans` | `lender_id`, `borrower_id`, `original_amount`, `currency`, `description`, `start_date`, `due_date`, `status` (`open/settled/cancelled`). |
| PeerLoanPayment | `peer_loan_payments` | `peer_loan_id`, `payer_id`, `amount`, `date`, `method`, `note`, `voided_at`. |
| SharedGoal | `shared_goals` | `shared_account_id`, `created_by`, `name`, `target_amount`, `target_date`, `status` (`active/completed/archived`). |
| SharedGoalContribution | `shared_goal_contributions` | `shared_goal_id`, `user_id`, `amount`, `date`, `note`, `voided_at`. |
| ActivityLog | `activity_logs` | `scope` (`friendship/shared_account/peer_loan/shared_goal`), `scope_id`, `actor_id`, `action`, `payload` (jsonb). |

Relaciones reales declaradas: `User→(muchos)` (dueño por `user_id`), `Account↔Transaction` y `SharedAccount.owner` (FK a `users`). El resto de vínculos (`debt_id`, `goal_id`, `shared_account_id`, `peer_loan_id`, etc.) son columnas int sueltas sin FK de TypeORM.

---

## 4. Reglas de negocio clave

### 4.1 `initial_balance` = **balance actual/total**, NO el inicial (CRÍTICO)

Aunque se llama "initial", almacena el **saldo vivo** de la cuenta.

- En el modelo expone un getter `balance` de solo lectura: `backend/src/models/Account.ts:24-30`.
- Cuentas **no-crédito:** se muestra tal cual (`src/utils/accountBalance.ts:10-15`, `src/features/Accounts.tsx:514`).
- Cuentas **crédito:** es un **ajuste manual** sumado al uso derivado de transacciones; positivo = más deuda, negativo = menos (`src/utils/accountBalance.ts:77-87`, `AccountFormModal.tsx:115-132`).
- El backend lo mantiene **incrementalmente** tras cada mutación de transacción (`backend/src/services/recalcBalance.ts:13-93`), sin recalcular todo para preservar ediciones manuales (`recalcBalance.ts:9-12`).
- La edición manual en la UI envía `initial_balance` (no `balance`): `AccountFormModal.tsx:67`. `PUT /accounts/:id` hace `Object.assign` y persiste (`backend/src/routes/accounts.ts:65-87`).

### 4.2 Convención de signos (`txnDelta`)

`backend/src/services/recalcBalance.ts:28-36`:
- `account_id === cuenta`: `+amount` si `income`, si no `-amount` (expense, transfer-origen, debt_payment…).
- `destination_account_id === cuenta`: `+amount` (destino de transferencia).

`applyCreate` / `applyUpdate` / `applyDelete` aplican deltas (`recalcBalance.ts:41-93`). `recalcAccountBalance` recalcula desde cero **sin** partir del `initial_balance` previo (`recalcBalance.ts:100-129`). **`adjustAccountBalance` omite cuentas `credit`** (BUG-03/04): no muta `initial_balance` de tarjetas; su saldo deriva de transacciones + MSI + ajuste manual.

### 4.3 Transferencias

- Una sola `Transaction` con `type:'transfer'`, `account_id`=origen, `destination_account_id`=destino.
- Validación (`backend/src/routes/transactions.ts:30-76`): requiere origen, origen≠destino, origen debe existir y **no ser `credit`**, y saldo suficiente (epsilon 0.005); al editar revierte temporalmente el efecto anterior.
- Tarjeta de crédito permitida como **destino** (pago de tarjeta), no como origen.

### 4.4 MSI (Meses Sin Intereses)

`backend/src/routes/installments.ts`:
- Crear plan (`:33-64`): cobra **la compra completa** (`monthly_amount * months_total`) como un `expense`, categoría `"Compras a meses"`, descripción `"… (MSI)"`.
- `pay-month` (`:117-161`): incrementa `months_paid`; registra `transfer` desde la cuenta pagadora → tarjeta.
- `mark-months` (`:166-197`): incrementa meses **sin** crear transacción (para pagos ya registrados desde el form de pago de tarjeta).
- Detección MSI en frontend: categoría `"Compras a meses"` o descripción contiene `"(MSI)"` (`src/utils/accountBalance.ts:31-50`).

### 4.5 Interés real / teórico

`backend/src/services/interestAccrual.ts` (`adjustRealInterest`):
- Rechaza cuentas `credit`.
- Permite rendimientos **negativos** (pérdidas); solo rechaza `0` o valores no finitos (BUG-02).
- Elimina transacciones teóricas legacy (`notes = 'Rendimiento teórico semanal'`) y **revierte** el ingreso teórico previamente acumulado.
- Crea `income` categoría `"Intereses"`, `notes = 'Rendimiento real mensual'`.
- Usa `adjustAccountBalance` (delta incremental), **no** `recalcAccountBalance`, para preservar ajustes manuales
  (BUG-02).

### 4.6 Presupuesto 50/30/20 y patrimonio

- Gasto cuenta `type IN ('expense','debt_payment')` (`backend/src/routes/budgets.ts:115,129`).
- Ingreso efectivo: `user.monthly_income` o suma de `income` del mes, fallback 15000 (`budgets.ts:56-77`).
- Patrimonio neto (`src/utils/dashboardCalc.ts:218-277`):
  `patrimonio = cashAssets + investmentValue + receivablesPending − totalDebt`.
  - `cashAssets` = saldos de cuentas no-crédito.
  - `liquidity` = solo debit + cash + savings.
  - `totalDebt` = deuda tarjetas (`cardUsed`) + otras deudas (original − paid).

---

## 5. Riesgos de regresión conocidos

1. **Rutas que crean transacciones SIN actualizar balance.** Solo `transactions.ts`, `debts.ts`, `recurring.ts` y `receivables.ts` llaman a `applyCreate`/`applyUpdate`/`applyDelete`. **No lo hacen**: `goals.ts` (depósito) e `installments.ts` (MSI). Esto desincroniza balances hasta un recálculo posterior.
2. **Divergencia incremental vs recálculo total.** `recalcAccountBalance` ignora `initial_balance` previo → puede "corregir" silenciosamente un ajuste manual. `adjustRealInterest` ya **no** lo usa (BUG-02), pero sigue expuesto vía otros llamados.
3. **Edición manual depende del frontend.** `PUT /accounts/:id` no llama a `recalcAccountBalance` (comentario obsoleto en `recalcBalance.ts:95-99`); el getter `balance` es read-only, hay que enviar `initial_balance`.
4. **Doble conteo MSI.** El plan cobra la compra completa como un `expense`; `pay-month` registra transferencias; `mark-months` no registra nada. Mezclar flujos altera totales.
5. **`backend/src/sql/init.sql` no es autoritativo y está corrupto** (sin `user_id`, entidades nuevas faltantes, texto basura tras ~línea 83). La fuente de verdad son entidades TypeORM + migraciones.
6. **Borrado de referencias.** `Account` delete → 409 si se usa como origen o destino (`accounts.ts:104-135`); otras entidades NO borran en cascada sus transacciones generadas.
7. **DB init perezoso** por request en `/api/v1`; `/health` no toca DB (`backend/src/app.ts:36-52`). `ensureDb()` idempotente/memoizado (`config/database.ts:64-75`).
8. **Cron real está en `api/cron.ts`** (heartbeat diario), no en `backend/`. `node-cron` está en dependencias pero sin uso.
9. **Montos como string** (TypeORM/pg) — siempre `Number(...)`.
10. **`fmt()` siempre MXN y quita el signo**; usa `fmtSigned()` para valores con signo (`src/utils/format.ts:1-5`).
11. **Finanzas compartidas aisladas del saldo personal.** FEAT-02 no usa `recalcBalance.ts`; el saldo de una
    cuenta compartida se calcula on-the-fly desde `shared_entries` (`computeSharedBalance`). No hay espejo
    hacia cuentas personales — no "arreglar" agregando llamadas a `applyCreate`/`recalcAccountBalance`.
12. **Nada se borra en FEAT-02.** Movimientos/pagos/aportaciones se anulan (`voided_at`) y las cuentas se
    archivan. Cambiar a hard-delete rompería la auditoría (`activity_logs`) y los cálculos de pendiente.
13. **Columnas TypeORM con unión de tipos requieren `type` explícito.** Con `emitDecoratorMetadata`, una
    propiedad declarada como `string | null` (o cualquier unión) se refleja como `Object`; sin `type` el ORM
    lanza `Data type "Object" ... is not supported by "postgres"` y **falla la inicialización del
    `DataSource` completo** (todos los endpoints devuelven 500, incl. login). Regla: siempre poner
    `type: 'varchar'`/`'int'`/etc. en columnas con `| null`. Ya era la convención del proyecto; se corrigió
    en las entidades de FEAT-02 (`SharedEntry.description/category`, `PeerLoan.description`,
    `PeerLoanPayment.method/note`, `SharedGoalContribution.note`).
14. **Tablas sociales preexistentes con columnas `uuid` en producción.** El backend y las migraciones usan IDs
    enteros (`users.id` es `SERIAL`), pero si las tablas de FEAT-02 ya existían con columnas `uuid`, la migración
    `SharedFinance1730500000000` no las corrige (`CREATE TABLE IF NOT EXISTS`) y los endpoints de Compartido
    devuelven `[500] invalid input syntax for type uuid: "1"`. Solución manual:
    `backend/supabase/fix-shared-finance-uuid.sql` (recrea las 9 tablas con IDs enteros y aborta si tienen filas).
15. **Expiración de sesión.** El JWT incluye `exp`. `src/App.tsx` programa el logout exacto con un `setTimeout`
    basado en ese `exp` y `src/api/auth.ts` expira la sesión al detectar un token vencido o un `401`
    (`handleUnauthorized`). Al expirar se limpia `financeai.session`, se vuelve al login y se muestra un aviso.
    No volver a leer `localStorage` directamente en `App.tsx` sin validar el token: una sesión vencida debe
    limpiarse y no renderizar las pantallas privadas.
16. **Recordatorios de tarjetas con MSI.** `creditReminders` no debe usar el cargo MSI original para fijar el
    corte: cada plan se cobra mensualmente. La fecha se calcula por plan con `start_date` + `months_paid`
    (`msiPaymentDueDates`) y las transacciones MSI se excluyen de `oldestOutstandingDate`. Si se vuelve a
    mezclar el cargo MSI con los gastos normales, la tarjeta queda anclada a un corte viejo y el recordatorio
    mensual desaparece aunque el plan siga activo.

---

## 6. Cómo correr / verificar

- Dev frontend: `pnpm dev` (o `pnpm dev:frontend`).
- Dev backend: `pnpm dev:backend`.
- Build: `pnpm build` / `pnpm build:backend`.
- Tests: `pnpm test` (`test:frontend` = vitest, `test:backend` = vitest root backend), `pnpm test:coverage`.
- Typecheck: `pnpm typecheck`.
- Formato: `pnpm format` (oxfmt).
- Seed: `pnpm seed`. Migraciones: `pnpm migration:run`, `pnpm migration:generate`.

> El servidor Vite de desarrollo ya corre (`$PORT`, default 8443); los cambios se reflejan en caliente.

---

## 7. Estado de `new_requirements.txt`

### Fase 1 — Integridad financiera (completada)

- **BUG-01** `backend/src/routes/recurring.ts`: registrar un recurrente llama a `applyCreate`, usa la fecha
  efectiva y evita doble registro del mismo día (409). Prueba: `backend/src/routes/recurring.test.ts`.
- **BUG-02** `backend/src/services/interestAccrual.ts`: `adjustRealInterest` usa `adjustAccountBalance`
  (delta) y permite rendimientos negativos; revierte el teórico previo. Prueba en `interestAccrual.test.ts`.
- **BUG-03/04** `backend/src/services/recalcBalance.ts`: `adjustAccountBalance` omite cuentas `credit`.
  Prueba: `backend/src/services/recalcBalance.test.ts`.

### Fase 2 — Visualización / UX (completada)

- **BUG-05** `src/utils/dashboardCalc.ts` (`creditReminders`): el pendiente usa `cardUsed` (incluye MSI y
  ajuste manual) en vez de `creditUsed`; recibe `installments`. Caller: `src/features/Dashboard.tsx`.
- **BUG-06** `src/features/Transactions.tsx`: paginación adaptable con elipsis, `flex-wrap`, botones
  compactos en móvil (prev/next conservan acción vía `aria-label`).
- **BUG-07** `src/utils/dashboardCalc.ts` (`interestChartByAccount`) + `TheoreticalInterestChart.tsx`:
  barras apiladas por cuenta con leyenda y total (tooltip). `Dashboard.tsx` usa `theoInterest`.
- **BUG-08** `src/features/Dashboard.tsx` (`budgetRows`): agrega fila "Sin categoría" con el gasto sin
  `budget_type` del periodo, sin duplicar (el backend los excluye de `rule`).

### Fase 3 — Nuevas funcionalidades

- **FEAT-01** modo oculto de importes: **completado**. `fmt`/`fmtSigned` (`src/utils/format.ts`) devuelven
  `HIDDEN_AMOUNT` (`••••••`) cuando el flag global está activo (`setAmountsHidden`). Estado en `App.tsx`
  persistido en `localStorage` (`financeai.hideAmounts`), botón de ojo accesible en
  `src/components/layout/Header.tsx`. No altera datos ni cálculos (export CSV sigue usando números reales).
  Pruebas en `src/utils/format.test.ts`.
- **FEAT-02** amigos y finanzas compartidas: **completado** (propuesta en `FEAT-02-propuesta.md`).
  - **Backend:** 9 modelos nuevos (`Friendship`, `SharedAccount`, `SharedAccountMember`, `SharedEntry`,
    `PeerLoan`, `PeerLoanPayment`, `SharedGoal`, `SharedGoalContribution`, `ActivityLog`) registrados en
    `backend/src/config/database.ts`. Rutas `friends.ts`, `sharedAccounts.ts`, `peerLoans.ts`,
    `sharedGoals.ts` montadas en `backend/src/routes/index.ts`. Autorización por amistad / membresía / rol
    en `backend/src/services/social.ts` (`areFriends`, `requireMembership`, `isManagementRole`, `canWrite`).
    Regla de saldo de pozo: `computeSharedBalance` = aportaciones − (retiros + gastos + transferencias),
    ignorando movimientos anulados. Pendiente de préstamo = `original − Σ pagos vigentes` (`computePending`,
    puede quedar negativo si hay sobrepago → se marca `settled`). Nada se borra físicamente: se usa
    `voided_at`; las cuentas se **archivan** (`status='archived'`). La auditoría (`logActivity`) es
    best-effort y nunca rompe la petición. **Las finanzas compartidas NO tocan**
    `recalcBalance.ts` ni los balances personales (pozo común simple, sin espejo).
  - **Frontend:** `src/api/social.ts`, pantalla `src/features/Shared.tsx` (pestañas Amigos · Cuentas ·
    Préstamos · Metas) y entrada `shared` en `src/config/navigation.ts` + `SCREEN_PATH`/`renderScreen`
    en `src/App.tsx`. Todos los importes se muestran con `fmt` (respeta FEAT-01).
  - **Pruebas:** `backend/src/services/social.test.ts` (saldo/deltas),
    `backend/src/routes/peerLoans.test.ts` (pendiente, sobrepago, autorización, liquidación automática),
    `backend/src/routes/sharedAccounts.test.ts` (403 sin membresía / viewer / no-amigo),
    `backend/src/routes/friends.test.ts` (auto-invitación, 404, creación, aceptación solo del destinatario).
  - **Supuestos validados:** `SharedGoal.shared_account_id` es obligatorio (reutiliza la membresía/roles de
    la cuenta); `SharedGoalContribution` y `SharedEntry` son intencionalmente independientes del ahorro
    personal.

### Fase 4 — Aviso de novedades y gate de términos

- **Modal de novedades al iniciar sesión:** `src/data/changelog.ts` define `CHANGELOG` +
  `CHANGELOG_VERSION`. `src/components/updates/UpdateNotesModal.tsx` (resumen) y
  `src/components/updates/ChangelogList.tsx` (lista reutilizable) se muestran al entrar. En `App.tsx` el
  aviso aparece cuando el usuario ya aceptó términos y `localStorage['financeai.updateNotesSeen']` ≠
  `CHANGELOG_VERSION`; "Descartar" marca la versión como vista y "Ver detalles" navega a la sección
  "Novedades y actualizaciones" dentro de `src/features/Settings.tsx` (scroll vía `focusSection`/
  `onFocusConsumed`). Al subir `CHANGELOG_VERSION` la modal reaparece.
- **Gate de términos corregido (BUG):** `backend/src/routes/auth.ts` `toSafeUser` ahora devuelve
  `accepted_terms`, `terms_version` y `accepted_at`. Antes no los incluía, por lo que tras cada login el
  frontend veía `accepted_terms: undefined` y **volvía a pedir aceptar términos**. Además, `App.tsx`
  reconcilia sesiones antiguas guardadas en `localStorage` (sin `accepted_terms`) consultando
  `GET /settings` una vez al montar.

### Fase 5 — Correcciones de saldos, producción y móvil (completada)

- **Préstamos por cobrar (`backend/src/routes/receivables.ts`):** crear un préstamo descuenta la cuenta de
  origen (`applyCreate`); cobrar suma a la cuenta (`applyCreate`) y rechaza montos mayores a lo pendiente o
  cobros sobre préstamos ya pagados; editar sincroniza la transacción vinculada (`applyUpdate`) o la crea si
  es legacy; borrar elimina y revierte los movimientos vinculados. Pruebas en `receivables.test.ts`.
- **Compartido en producción (BUG-04):** `backend/src/config/database.ts` registra las migraciones como
  clases explícitas y usa `migrationsRun: true`, de modo que una BD creada con un `schema.sql` viejo recibe
  las tablas de finanzas compartidas al iniciar (Vercel no resuelve globs de `src/migrations/*.ts`).
  `backend/supabase/schema.sql` ahora incluye las 9 tablas y las columnas de términos/password reset.
  **Diagnóstico posterior (14 dic 2026):** las tablas preexistentes en producción tenían columnas `uuid`;
  como `CREATE TABLE IF NOT EXISTS` no altera tablas existentes, los 4 GET seguían devolviendo
  `invalid input syntax for type uuid: "1"`. Remediación manual:
  `backend/supabase/fix-shared-finance-uuid.sql` (valida `users.id` integer, aborta si hay filas y recrea las
  9 tablas con IDs enteros).
- **Móvil (BUG-05):** el header crece con `env(safe-area-inset-top)` en vez de solo rellenar dentro de una
  altura fija; el menú y la nav inferior respetan las áreas seguras; el sidebar arranca colapsado en móvil
  para evitar el desplazamiento lateral inicial.
- **Modo claro (BUG-06):** `PayModal` (modal de cobro) usa tokens `--note-*` y `--danger-*` definidos en
  `src/index.css` para ambos temas.
- **Recordatorios MSI (`src/utils/dashboardCalc.ts`):** `creditReminders` calcula por separado el corte de
  los gastos normales y el próximo pago de cada plan MSI (`start_date` + `months_paid`), y muestra el
  recordatorio de la fecha más próxima. Así una tarjeta con compras a meses recuerda su pago aunque no tenga
  otros gastos en el periodo y desaparece al marcar la mensualidad como pagada. Pruebas nuevas en
  `src/utils/dashboardCalc.test.ts`.

### Fase 6 — FEAT-04 agrupación automática de movimientos (completada)

- **Preferencia:** `users.auto_consolidate_transactions` (BOOLEAN, default `true`) en `backend/src/models/User.ts`
  y migración `1730700000000-AutoConsolidateTransactions.ts`. Se expone/edita en `GET/PUT /settings` y en el
  interruptor «Agrupación automática» de `src/features/Settings.tsx`. Si está apagada, cada movimiento se
  guarda por separado y `consolidated_dates` queda en `null`.
- **Registro automático (`POST /transactions`):** con la preferencia activa y para movimientos planos
  (`expense`/`income`, con cuenta, sin cuenta destino ni vínculos a deuda/préstamo/recurrente/meta), busca
  una fila del mismo mes/año que coincida en `type`, `account_id`, `category`, `budget_type` y descripción
  normalizada (`trim` + minúsculas, helper `sameDescription`). Si existe, **no inserta otra fila**: suma el
  monto, agrega la fecha al arreglo `consolidated_dates`, actualiza `date` a la fecha más reciente y llama a
  `applyCreate` solo con el `nuevo_monto` (delta). Si no existe, crea la fila y siembra
  `consolidated_dates=[{date, amount}]`. Transfers y movimientos vinculados nunca se agrupan.
- **Datos:** `Transaction.consolidated_dates` (JSONB) guarda `[{date: 'YYYY-MM-DD', amount: number}]`, con
  fechas ordenadas y duplicados permitidos para dos movimientos el mismo día. `normalizeOccurrences` cae a
  `date`+`amount` cuando la columna es `null` (retrocompatibilidad). Editores en
  `backend/src/services/transactionOccurrences.ts` y espejo de lectura en
  `src/utils/transactionOccurrences.ts`.
- **Edición/eliminación:** `PUT /transactions/:id` reconcilia el detalle al cambiar el total (la última
  ocurrencia absorbe la diferencia; si el total es menor que el resto, colapsa el grupo) y acepta
  `consolidated_dates` explícito para desagrupar. `DELETE` revierte el total completo vía `applyDelete`.
  La UI advierte que la fila representa varios movimientos y muestra las fechas.
- **Agrupación manual:** `POST /transactions/consolidate` + `src/components/transactions/ConsolidateModal.tsx`
  siguen disponibles. Crean una fila resumen con `mergeOccurrences(rows)`, aplican su alta y luego eliminan
  y revierten cada original, conservando el saldo neto. Solo aceptan el mismo tipo/cuenta y movimientos sin
  vínculos.
- **UI:** badge con número de movimientos y tooltip de fechas en `src/features/Transactions.tsx`; aviso en
  `AddTransactionModal.tsx`; toasts distintos cuando el POST devuelve `merged` (también en
  `FixedExpenseButtons.tsx`). Los botones de Gastos Fijos usan `POST /transactions`, por lo que se agrupan
  igual que el registro manual.
- **Novedades:** `src/data/changelog.ts` versión 3.0 con agrupación automática, historial de fechas,
  gastos fijos y correcciones críticas de préstamos, cobros y Compartido; al subir `CHANGELOG_VERSION`
  reaparece la modal.
- **Pruebas:** `backend/src/services/transactionOccurrences.test.ts`,
  `backend/src/routes/transactions.autoConsolidate.test.ts`,
  `backend/src/routes/transactions.consolidate.test.ts`,
  `backend/src/routes/settings.test.ts`, `src/utils/transactionOccurrences.test.ts` y
  `src/components/transactions/AddTransactionModal.test.tsx`.
- **Regla de integridad:** al fusionar solo se aplica el delta del nuevo movimiento; nunca se vuelve a
  sumar el total previo. No cambiar `applyCreate(candidate)` por el total en el flujo de agrupación.



