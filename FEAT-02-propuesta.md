# FEAT-02 — Propuesta de diseño: Amigos y finanzas compartidas

> **Estado:** ✅ **IMPLEMENTADO** (validado por el usuario). Ver `CONTEXT.md §7 · Fase 3 · FEAT-02` para el
> detalle de archivos, endpoints y pruebas. Las decisiones de negocio de la sección 12 se resolvieron con
> los valores recomendados; los supuestos resultantes están documentados abajo.
>
> **Notas de implementación relevantes (desvíos respecto a la propuesta original):**
> - `SharedGoal.shared_account_id` es **obligatorio**: las metas reutilizan la membresía/roles de la cuenta
>   compartida en lugar de tener su propia tabla de participantes (menos superficie de permisos).
> - El par de amistad usa índice único `(requester_id, addressee_id)` (direccional); la unicidad del par
>   inverso se garantiza en la ruta, no con un par ordenado en DB.
> - `DELETE /shared-accounts/:id` **archiva** (no borra) la cuenta; el resto de recursos usan `voided_at`.
> - Rutas de detalle devuelven un mapa `users` (`id`, `username`) para evitar joins en el cliente.
> - Frontend: pestañas en `src/features/Shared.tsx` (Amigos · Cuentas · Préstamos · Metas), todo con `fmt`.

---

## 1. Principios de diseño

1. **Privacidad por defecto.** Nada se comparte hasta que exista una relación aceptada y un recurso
   compartido explícito. Las cuentas, transacciones, deudas e inversiones actuales siguen siendo privadas.
2. **No duplicar el modelo actual.** Los recursos compartidos se modelan como entidades nuevas; **no** se
   extiende `Account`/`Transaction` con `user_id` múltiple en esta fase (evita romper balances y reglas
   actuales, ver `CONTEXT.md §4`).
3. **Autorización explícita en el backend.** Cada endpoint valida membresía + rol; nunca se confía en el
   frontend para el control de acceso.
4. **Auditoría inmutable.** Toda operación compartida (invitación, alta/baja, aporte, préstamo, pago)
   genera un registro de historial.
5. **Idempotencia y trazabilidad.** Reutilizar el patrón de idempotencia já usado en `recurring`
   (BUG-01) para pagos/aportes.

---

## 2. Modelo de datos propuesto (entidades nuevas)

Todas las entidades siguen el patrón existente: PK serial `id`, `@CreateDateColumn`/`@UpdateDateColumn`,
montos `decimal` (recordar `Number(...)`), y `userId` de auditoría cuando aplique.

### 2.1 Amistades

| Entidad | Tabla | Columnas clave |
|---|---|---|
| Friendship | `friendships` | `requester_id`, `addressee_id`, `status` (`pending/accepted/rejected/blocked`), `responded_at`. Par único `(min(user_a,user_b), max(...))` para evitar duplicados. |

- Una sola fila representa la relación; `requester_id`/`addressee_id` guardan la dirección de la invitación.
- Índice único sobre el par ordenado de usuarios.

### 2.2 Cuentas compartidas

| Entidad | Tabla | Columnas clave |
|---|---|---|
| SharedAccount | `shared_accounts` | `name`, `kind` (`savings/pool/goal`), `currency`, `owner_id`, `status`. |
| SharedAccountMember | `shared_account_members` | `shared_account_id`, `user_id`, `role` (`owner/admin/member/viewer`), `joined_at`, `left_at`. |

- **Saldo del recurso compartido:** suma de `SharedEntry` (no se mezcla con `initial_balance`).
- Permisos por rol (propuesta a validar, §12).

### 2.3 Movimientos de cuentas compartidas

| Entidad | Tabla | Columnas clave |
|---|---|---|
| SharedEntry | `shared_entries` | `shared_account_id`, `user_id` (autor), `type` (`contribution/withdrawal/expense/transfer`), `amount`, `date`, `description`, `category`, `voided_at`. |

- Los movimientos **no** tocan los balances personales ni `recalcBalance.ts`.
- Anular (no borrar) para conservar historial: `voided_at` + asiento de reverso.

### 2.4 Préstamos entre amigos

| Entidad | Tabla | Columnas clave |
|---|---|---|
| PeerLoan | `peer_loans` | `lender_id`, `borrower_id`, `original_amount`, `currency`, `description`, `start_date`, `due_date`, `status` (`open/settled/cancelled`). |
| PeerLoanPayment | `peer_loan_payments` | `peer_loan_id`, `payer_id`, `amount`, `date`, `method`, `note`, `voided_at`. |

- `pending = original_amount − Σ pagos vigentes` (pagos con `voided_at IS NULL`).
- Pagos parciales permitidos; liquidación cuando `pending ≤ 0`.

### 2.5 Objetivos en común

| Entidad | Tabla | Columnas clave |
|---|---|---|
| SharedGoal | `shared_goals` | `shared_account_id` (o propio), `name`, `target_amount`, `target_date`, `status`, `created_by`. |
| SharedGoalContribution | `shared_goal_contributions` | `shared_goal_id`, `user_id`, `amount`, `date`, `note`, `voided_at`. |

- Progreso = Σ aportes vigentes / `target_amount`.

### 2.6 Historial de actividad

| Entidad | Tabla | Columnas clave |
|---|---|---|
| ActivityLog | `activity_logs` | `scope` (`friendship/shared_account/peer_loan/shared_goal`), `scope_id`, `actor_id`, `action`, `payload` (json), `created_at`. |

---

## 3. Flujos clave

### 3.1 Gestión de amigos (a validar en §12)

1. **Invitar:** el usuario A busca por `username`/`email` (no se expone el email completo si no hay
   match exacto). Se crea `Friendship(status=pending)`.
2. **Aceptar / rechazar:** solo `addressee_id` puede responder → `accepted`/`rejected`.
3. **Eliminar:** cualquiera de los dos puede deshacer la amistad. Si hay cuentas/préstamos compartidos
   activos: **no** se borran; la amistad pasa a `blocked`/finalizada y se define política de recursos
   huérfanos (§12).
4. **Bloquear:** impide nuevas invitaciones y notificaciones.

### 3.2 Cuentas compartidas

1. El `owner` crea la cuenta y designa `admin`/`member`/`viewer`.
2. Solo `owner`/`admin` invitan a amigos **ya aceptados** a unirse.
3. Cada acción (aporte, retiro, gasto) queda en `SharedEntry` + `ActivityLog`.
4. **Salir:** un miembro puede salir; sus aportes permanecen como historial (no se le devuelve dinero
   automáticamente salvo la política que se defina, §12).

### 3.3 Préstamos entre amigos

1. El `lender` crea el préstamo indicando `borrower_id` (amigo aceptado), importe y fecha.
2. El `borrower` confirma (o se permite registrar unilateralmente, §12).
3. Ambas partes ven `original`, pagos y `pending`.
4. Cada pago lo registra quien paga; el otro puede marcarlo como recibido/disputar (§12).

### 3.4 Objetivos en común

1. Se crea con meta y fecha.
2. Cualquier miembro autorizado registra aportes.
3. Progreso visible a todos los participantes.

---

## 4. API propuesta (bajo `/api/v1`)

- Amigos: `GET /friends`, `POST /friends/invitations`, `PUT /friends/:id/accept|reject|block`,
  `DELETE /friends/:id`.
- Cuentas compartidas: `GET/POST /shared-accounts`, `GET/PUT/DELETE /shared-accounts/:id`,
  `GET/POST /shared-accounts/:id/members`, `PUT/DELETE /shared-accounts/:id/members/:userId`,
  `GET/POST /shared-accounts/:id/entries`, `PUT /shared-accounts/:id/entries/:entryId/void`.
- Préstamos: `GET/POST /peer-loans`, `GET /peer-loans/:id`, `POST /peer-loans/:id/payments`,
  `PUT /peer-loans/:id/payments/:paymentId/void`, `PUT /peer-loans/:id/settle`.
- Objetivos: `GET/POST /shared-goals`, `GET/PUT /shared-goals/:id`,
  `GET/POST /shared-goals/:id/contributions`.
- Notificaciones: reutilizar `useNotifications` (recordatorios derivados) + `ActivityLog` como feed.

**Reglas transversales:** middleware `requireFriendship`, `requireSharedMember(role?)`,
`requireLoanParticipant`. Respuestas 403 cuando no hay permiso; 404 para no filtrar existencia.

---

## 5. Interfaz (UI) propuesta

- Nuevo módulo **"Compartido"** en la navegación con pestañas: Amigos · Cuentas · Préstamos · Objetivos.
- Estado vacío explicativo con CTA "Invitar amigo".
- Badges de rol y de estado (`pendiente`, `abierto`, `liquidado`, `finalizado`).
- Todo importe pasa por `fmt` para respetar el **modo oculto** (FEAT-01).
- Confirmaciones destructivas + toasts, siguiendo el patrón actual.

---

## 6. Seguridad y privacidad

- Autorización 100% en backend por membresía/rol.
- Búsqueda de usuarios: no revelar datos salvo coincidencia exacta de `username`; limitar tasa.
- Nunca exponer `password_hash`, tokens ni cuentas personales ajenas.
- Sanitizar `payload` de auditoría (sin datos sensibles innecesarios).
- Registro de consentimiento al aceptar compartir (trazable en `ActivityLog`).

---

## 7. Historial y consistencia

- Nada se borra físicamente en recursos compartidos: se marca `voided_at` y se reversa con asiento.
- `ActivityLog` para cambios de estado y edición de importes.
- Recomendación futura: migrar a **soft-delete + versionado** si el volumen crece.

---

## 8. Integración con lo existente

- **No** modifica `recalcBalance.ts`, `interestAccrual.ts` ni los balances personales.
- Se puede ofrecer, opcionalmente y en fase posterior, un "asiento espejo" en las finanzas personales
  (p. ej. exportar una aportación como `expense`), pero **solo** con confirmación explícita y
  referencia cruzada para evitar doble conteo (ver riesgo MSI, `CONTEXT.md §4.4`).

---

## 9. Atributos comunes a reutilizar

- `ShowToast`, `Toast`, modales `glass`, botones `btn-primary`, paginación con elipsis (BUG-06).
- Utilidades de fecha/`toDay` y formateo (`fmt`/`fmtSigned`).

---

## 10. Pruebas mínimas antes de producción

- Autorización por rol (acceso denegado/​permitido).
- Cálculo de `pending` de préstamos con pagos parciales, anulaciones y sobrepago.
- Progreso de objetivos con aportes anulados.
- Idempotencia de pagos/aportes (repetir petición no duplica).
- Aislamiento: un usuario no ve recursos de otro sin membresía.
- Historial consistente tras eliminar/salir/bloquear.

---

## 11. Estimación de fases sugerida

1. **Fase A — Amigos:** entidad `Friendship` + endpoints + UI básica.
2. **Fase B — Préstamos:** `PeerLoan`/`PeerLoanPayment` + saldos + UI.
3. **Fase C — Cuentas compartidas:** miembros + `SharedEntry` + permisos + UI.
4. **Fase D — Objetivos en común + auditoría/feed.**

---

## 12. Decisiones de negocio a validar (BLOQUEANTES)

1. **Invitaciones:** ¿por `username`, `email`, enlace, o código? ¿Expiran? ¿Requieren aceptación mutua?
2. **Permisos por rol:** matriz exacta de lectura/edición/administración para `owner/admin/member/viewer`.
3. **Préstamos:** ¿el `borrower` debe confirmar o basta registro unilateral? ¿Cómo se "liquida"?
   ¿Se permiten sobrepagos? ¿Moneda distinta entre usuarios?
4. **Pagos de préstamos:** ¿confirmación de recepción por el `lender` o auto-aceptado? ¿Disputas?
5. **Cuentas compartidas:** ¿el saldo puede ser negativo? ¿Retiros requieren aprobación?
6. **Salida de un miembro:** ¿qué pasa con sus aportes? ¿Se le reembolsa? ¿Se congela la cuenta?
7. **Amistad finalizada con recursos activos:** ¿bloquear nuevas operaciones, mantener lectura, archivar?
8. **Aislamiento vs espejo:** ¿las aportaciones compartidas deben reflejarse en las finanzas personales?
   (recomendado: **no** en fase inicial).
9. **Moderación/abuso:** reporte, bloqueo, límites de invitación.
10. **Alcance de "cuentas compartidas":** ¿es un pozo común, o cada quien conserva su saldo y solo se
    reparten gastos (split)? Recomendado iniciar con **pozo común simple**.

---

## 13. Riesgos identificados

- Doble conteo si se espejan movimientos compartidos en balances personales (evitar en fase inicial).
- Recursos huérfanos al romper amistades (definir política, §12).
- Complejidad de permisos: empezar con matriz mínima (`owner`/`member`/`viewer`).
- Crecimiento de `ActivityLog`: planear paginación e índices por `scope`+`scope_id`.
