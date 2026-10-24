# Known Product Defects

This document tracks frontend, backend, API, environment, and data consistency
issues discovered while building automated tests.

Use this as the source of truth for expected behavior that is not currently met
by the application.

## Status Values

- `Open`: confirmed issue, not fixed yet.
- `Needs Analysis`: suspected issue, needs product/code confirmation.
- `Fixed`: fixed in the application and covered by a passing test.
- `Won't Fix`: accepted behavior, with rationale.

## Defects

## BUG-2026-001 - Creating a gasto recurrente ignores `activo: false`

- Status: Open
- Severity: Medium
- Area: Backend API
- Found by: `tests/api/gastos-recurrentes.destructive.spec.ts`
- Related flow: `CF-SCH-001`
- Evidence: `POST /gastos-recurrentes` with `activo: false` returns a created
  definition with `activo: true`.
- Expected: The API should preserve explicit `activo: false` when creating a
  recurrent expense definition.
- Actual: The create controller forces `activo: true`, overriding the request
  body.
- Proposed test: Add a contract/destructive API test that creates a recurrent
  definition with `activo: false` and expects the persisted resource to remain
  inactive after the backend is fixed.
- Tracking: Not created yet.

## BUG-2026-002 - Creating a compra fails because staging DB schema is missing a model column

- Status: Fixed
- Severity: High
- Area: Backend API / Staging DB
- Found by: `tests/api/compras.destructive.spec.ts`
- Related flow: `CF-SCH-003`
- Evidence: `POST /compras` returns `success:false` with details
  `column "fecha_ultima_cuota_generada" does not exist`.
- Expected: A valid compra en cuotas payload should create a compra definition
  and return `201`/`success:true`.
- Actual: The API reaches persistence and fails because the current `Compra`
  model expects `fecha_ultima_cuota_generada`, but the staging database table
  does not contain that column.
- Proposed test: Covered by `CF-SCH-003` API destructive coverage.
- Fixed notes: Staging DB schema was aligned by adding
  `finanzas.compras.fecha_ultima_cuota_generada`.
- Tracking: Not created yet.

## BUG-2026-003 - Creating a debito automatico fails because staging DB schema is missing a model column

- Status: Fixed
- Severity: High
- Area: Backend API / Staging DB
- Found by: `tests/api/debitos-automaticos.destructive.spec.ts`
- Related flow: `CF-SCH-002`
- Evidence: `POST /debitos-automaticos` returns `success:false` with details
  `column "usa_vencimiento_tarjeta" of relation "debitos_automaticos" does not exist`.
- Expected: A valid debito automatico payload should create a scheduled debit
  definition and return `201`/`success:true`.
- Actual: The API reaches persistence and fails because the current
  `DebitoAutomatico` model/controller expects `usa_vencimiento_tarjeta`, but
  the staging database table does not contain that column.
- Proposed test: Covered by `CF-SCH-002` API destructive coverage.
- Fixed notes: Staging DB schema was aligned by adding
  `finanzas.debitos_automaticos.usa_vencimiento_tarjeta`.
- Tracking: Not created yet.

## BUG-2026-004 - Deleted gasto unico remains visible in UI after successful DELETE

- Status: Fixed
- Severity: High
- Area: Frontend UI / Data refresh
- Found by: `tests/ui/gastos-unicos.destructive.spec.ts`
- Related flow: `CF-EXP-001`
- Evidence: The UI flow creates a gasto unico, clicks delete, receives a
  successful `DELETE /gastos-unicos/:id` response, but the item remains visible
  in the gastos únicos list after waiting for the UI to update.
- Expected: After a successful delete, the deleted gasto should disappear from
  the visible list without requiring manual refresh.
- Actual: The deleted gasto card/row remains visible.
- Proposed test: Covered by `CF-EXP-001` UI destructive coverage.
- Fixed notes: Frontend now removes the deleted gasto from React Query cache
  and refetches related gasto queries after successful delete.
- Tracking: Not created yet.
- **Reopened 2026-10-07 — see BUG-2026-008.** `CF-EXP-001` failed again on
  staging with the same visible symptom, but the confirmed root cause this
  time is backend, not frontend — the frontend's cache handling described
  above is still correct.

## BUG-2026-008 - DELETE /gastos-unicos/:id reports success but doesn't delete, only when driven through a live browser session

- Status: Needs Analysis
- Severity: High
- Area: Backend API (reproduction specific to browser-driven requests)
- Found by: `tests/ui/gastos-unicos.destructive.spec.ts` (`CF-EXP-001`),
  consistently reproduced 3/3 runs against staging on 2026-10-06/07.
- Evidence:
  - UI flow: create a gasto único dated yesterday (so it's immediately
    `procesado: true`), click delete, confirm. The DELETE response is
    `200 {"success":true,"data":{"gastos_eliminados":0,...}}` and the row
    stays visible. A follow-up `GET /gastos-unicos` (via API, not just the
    UI) confirms the row still exists server-side — this is not a frontend
    caching/render issue.
  - The exact same sequence (create a gasto dated yesterday with
    `procesado:true`, delete immediately, zero delay) run as **plain API
    calls via curl, with no browser involved**, succeeded correctly 3/3
    times: `gastos_eliminados:1` and a follow-up `GET` 404s as expected.
  - The service logic itself (`GastoUnicoService.deleteWithAssociatedGasto`,
    `src/services/gastoUnico.service.js:465`) was replicated line-for-line
    against the **local** dev database outside the HTTP layer (direct
    Sequelize calls: `Gasto.destroy` then `GastoUnico.destroy`, same
    transaction) and also deleted correctly every time.
  - No Postgres triggers exist on `DELETE` for `gastos_unico`/`gastos` in the
    local schema (`information_schema.triggers` only has `BEFORE UPDATE`
    triggers for `updated_at` columns) — may still differ on staging, not
    confirmed there.
  - Ruled out: scheduler-vs-delete race (curl repro had zero delay and still
    succeeded), the frontend's delete-id targeting (the failing run's DELETE
    request was confirmed via Playwright's `waitForResponse` to carry the
    correct, just-created id), and the e2e observability headers
    (`x-e2e-test-run-id` etc. — `src/middlewares/e2eMetadata.middleware.js`
    only attaches them to `req.e2eMetadata` for logging, no behavior branch
    reads it).
- Expected: `DELETE /gastos-unicos/:id` should delete the row whenever driven
  through the real frontend, the same as it does via a direct API call.
- Actual: reproducible only when the request originates from an actual
  loaded browser session (real SPA, with its own background
  polling/queries active — dashboard refetch interval, tipo de cambio
  refresh, etc. from `CF-DASH-002`'s work), never from an isolated API call.
  Root cause is still open: most likely a concurrent request from the SPA's
  background activity interfering with this specific transaction (e.g. a
  lock wait or a second write touching the same `gastos`/`gastos_unico` rows
  around the same time), but this needs staging server-side logs at the
  exact failing timestamp to confirm — not available from this
  investigation.
- Proposed test: `CF-EXP-001` in `tests/ui/gastos-unicos.destructive.spec.ts`
  already covers and will keep failing until this is fixed; left unskipped
  on purpose so it keeps signaling the regression instead of going silently
  green.
- Tracking: Not created yet.

## BUG-2026-005 - Gastos únicos API rejects the currency filter with a 400

- Status: Open
- Severity: Medium
- Area: Backend API
- Found by: `tests/api/unique-transaction-filters.destructive.spec.ts`
- Related flow: `CF-EXP-005`
- Evidence (updated 2026-09-18, via the failure triage orchestrator on a real
  staging destructive run): `GET /gastos-unicos?moneda_origen=USD` returns
  `400` with `{"success":false,"error":"Error de validación","details":[{"field":"moneda_origen","message":"\"moneda_origen\" is not allowed","value":"USD"}]}`.
  Root cause: `gastoUnicoFiltersSchema` in
  `src/middlewares/validation.middleware.js:194-208` never listed
  `moneda_origen` as an allowed field and uses `.unknown(false)`, so Joi
  rejects the whole request instead of silently ignoring the field.
  Confirmed via `git log -L` that this schema hasn't changed since it was
  introduced (`9399edf`) — this is not a recent regression from any of the
  last 20 merged PRs on frontend or backend, the original "ignored" wording
  below just didn't match the actual behavior.
- Original evidence (superseded, kept for history): `GET
  /gastos-unicos?moneda_origen=USD` was believed to not apply a currency
  predicate in the backend controller, so ARS expenses from the same date
  range could still be returned.
- Expected: Filtering by `moneda_origen=USD` should exclude ARS expenses, and
  filtering by `moneda_origen=ARS` should exclude USD expenses.
- Actual: The request is rejected outright (`400`) because
  `gastoUnicoFiltersSchema` doesn't allow `moneda_origen` as a query field.
- Proposed test: Covered as an expected-failing API destructive test until the
  backend implements the filter. Fix is small: add `moneda_origen:
  Joi.string().valid('ARS', 'USD').optional()` to `gastoUnicoFiltersSchema`
  and implement the actual filter predicate in the controller/service.
- Tracking: Not created yet.

## BUG-2026-006 - Perfil form fields are not prefilled when restoring an existing session

- Status: Fixed
- Severity: Medium
- Area: Frontend UI / Profile
- Found by: `tests/ui/config-profile.smoke.spec.ts`
- Related flow: `CF-PROFILE-READ-002`
- Evidence: `/perfil` renders the `Nombre` and `Email` inputs empty when the
  test starts from an already-authenticated browser context with token and user
  data restored from storage.
- Expected: The profile form should display the current authenticated user's
  name and email both after an interactive login and when an existing session is
  restored from `localStorage`/cookie.
- Actual: Fixed in frontend by syncing local profile form state when the
  authenticated user becomes available.
- Proposed test: Covered by `CF-PROFILE-READ-002` as a passing read-only UI
  smoke test.
- Tracking: Not created yet.

## BUG-2026-007 - Grouping the Historial by date shows no subtotal per group

- Status: Open
- Severity: Low
- Area: Frontend UI
- Found by: `tests/ui/gastos-historial.destructive.spec.ts`
- Related flow: `CF-EXP-005`
- Evidence: In `GastosHistorial.tsx`, `groupedGastos` only computes a
  `subtotal` when `groupBy === 'category'`; the `date` branch pushes
  `{ label: group, items: [] }` with no `subtotal`, so the group header
  renders only the item count, never an amount
  (`group.subtotal !== undefined` guards the amount `<span>`).
- Expected: `docs/test-plans/dashboard-historial-test-plan.md` ("Agrupar por
  fecha muestra subtotales por día") expects every group — date or
  category — to show its subtotal, matching the sum of its items.
- Actual: Grouping by date shows `"Hoy (3)"` style headers with no amount;
  only grouping by category shows a subtotal.
- Proposed test: `tests/ui/gastos-historial.destructive.spec.ts` has a
  `test.skip('BUG-2026-007 ...')` documenting the expected behavior.
- Tracking: Not created yet.

## BUG-2026-008 - Gasto generated from a debito automatico loses `moneda_origen` and `tipo_cambio_usado`

- Status: Open
- Severity: Medium
- Area: Backend API / Expense generation
- Found by: analysis of production data (2026-10-03); reproduced by
  `tests/api/debitos-automaticos.destructive.spec.ts`
- Related flow: `CF-SCH-002`
- Evidence: In production, 57 of 57 gastos with `tipo_origen = 'debito_automatico'`
  have `tipo_cambio_usado = NULL`, while the gastos from `unico`, `recurrente`
  and `compra` always have it. Debitos defined in USD generate gastos with
  `moneda_origen = 'ARS'`. `AutomaticDebitExpenseStrategy` did not pass those
  two fields to `createGastoData`, unlike `BaseRecurringStrategy`.
- Expected: The generated gasto copies `moneda_origen` from the debito and
  stores the debito's `tipo_cambio_referencia` as `tipo_cambio_usado`.
- Actual: `moneda_origen` is always `ARS` and `tipo_cambio_usado` is `NULL`.
- Proposed test: `CF-SCH-002` "the gasto generated from a debito automatico
  keeps its moneda_origen and tipo_cambio_usado" in
  `tests/api/debitos-automaticos.destructive.spec.ts`. Fails against the
  unfixed backend with `Expected "USD", Received "ARS"`.
- Tracking: Fix in `personal-finance-api-nodeJS` branch
  `fix/debito-automatico-currency-fields`. Change to `Fixed` once it is
  deployed to staging and this test passes there. Existing gastos are not
  backfilled; see `docs/architecture/known-issues.md` in the backend repo.

## Template

```md
## BUG-YYYY-NNN - Short title

- Status:
- Severity:
- Area:
- Found by:
- Related flow:
- Evidence:
- Expected:
- Actual:
- Proposed test:
- Tracking:
```
