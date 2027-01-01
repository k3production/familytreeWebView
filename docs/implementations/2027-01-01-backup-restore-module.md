# Implementation Record: Backup & Restore Module

| Field            | Value                                          |
| :--------------- | :--------------------------------------------- |
| **Date**         | `2027-01-01`                                   |
| **Type**         | `Feature`                                      |
| **Status**       | `Completed`                                    |
| **Related Docs** | [docs/BACKUP_RESTORE.md](../BACKUP_RESTORE.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:** Add a Backup & Restore function as a new top-level module outside `Settings` and `People`, following the attached backend documentation (`BACKUP_RESTORE.md`, `USERS_AND_ROLES.md`) and the OpenAPI specification at `http://localhost:8080/v3/api-docs`.
- **Clarifications & Feedback:** The user confirmed whether the plan accounted for the backend's asynchronous restore jobs and streaming exports before approving implementation.
- **Agreed Constraints:**
  - Place `/backup-restore` as a top-level sidebar module outside `Settings` and `People`.
  - Enforce strict role scoping (`USER` denied, `FAMILY_ADMIN` single-family only, Global `ADMIN` full-system and active-family single-family).
  - Use async restores (`?async=true`) with job polling (`GET /backups/jobs/{jobId}`), streaming ZIP downloads (`ReadableStream`), and dry-run inspection (`POST /backups/inspect`) before restore.

---

## 2. Plan

1. Add Backup & Restore DTO types to `src/lib/types/api.ts` and stateless API client methods to `src/lib/server/api.ts`.
2. Create `backup-helpers.ts`, `backup-bff.server.ts`, and six BFF `+server.ts` endpoints under `src/routes/(app)/backup-restore/api/` for streaming exports, ZIP inspection, async restore submission, and job polling.
3. Build `/backup-restore` page (`+page.server.ts`, `+page.svelte`), Svelte 5 reactive state class (`backup-restore-state.svelte.ts`), and modular UI sub-components (`BackupDownloadCard`, `BackupRestoreCard`, `RestoreConfirmModal`, `RestoreProgressCard`, `RestoreResultCard`).
4. Wire top-level sidebar link (`AppSidebar.svelte`), breadcrumb label (`AppHeader.svelte`), family-switch redirect rule (`redirect-target.ts`), and `en`/`id` i18n strings (`messages.ts`).
5. Add unit and async-state tests (`backup-helpers.test.ts`, `backup-restore-state.test.ts`) and extend `AppSidebar.test.ts` and `redirect-target.test.ts`.
6. Create module documentation (`docs/BACKUP_RESTORE.md`), write this implementation record, and verify with `format`, `check`, `lint`, `test`, and `build`.

- **Deviations from Plan:** Refactored `BackupRestoreState` to derive the effective scope reactively from `data.isGlobalAdmin` and `data.activeFamilyId` rather than capturing `initialScope` in `$state` to satisfy Svelte 5 `state_referenced_locally` checks and keep scope reactive across family switches.

---

## 3. Decisions & Reasons

| Topic                       | Decision                                                                                                                                        | Rationale & Trade-offs                                                                                                                                                                                                        | Alternatives Considered                                                                                               |
| :-------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| Restore execution mode      | Always pass `?async=true` and poll `GET /backups/jobs/{jobId}` every 1.5s                                                                       | Prevents HTTP/proxy timeouts on large ZIP archives with photos and provides live progress feedback (`QUEUED` → `VALIDATING` → `RESTORING` → `COMPLETED`/`FAILED`). Defensive handling for synchronous `200` is also retained. | Synchronous restore (`async=false`), rejected because large archives can exceed proxy timeouts.                       |
| Backup download delivery    | Stream `Response.body` (`ReadableStream`) directly via `GET /backup-restore/api/download/*` with `download` link                                | Avoids buffering up to 2 GB ZIP archives in SvelteKit Node memory or browser `Blob` RAM, while preserving `assertSameOrigin`, auth, role checks, and `no-store` headers.                                                      | Buffering `arrayBuffer()` / client `fetch` + `URL.createObjectURL`, rejected due to memory pressure on large backups. |
| Pre-restore safety          | Require dry-run `/backups/inspect` before enabling Restore + danger confirmation modal (plus explicit acknowledgement checkbox for Full-System) | Prevents accidental scope mismatches (`SINGLE_FAMILY` vs `ALL_FAMILIES`), incompatible schema versions, and unintended system-wide data wipes.                                                                                | Direct upload-and-restore without inspection, rejected as too risky for destructive restores.                         |
| Post-system-restore session | Clear/revoke auth cookie on `reauthenticationRequired: true` (and handle `401` during system job polling gracefully)                            | Full-system restore replaces `app_user` records and invalidates existing sessions; clearing the cookie while displaying the summary lets the admin review results and click **Sign In Again**.                                | Silent redirect to `/login`, rejected because it hides the restore summary and warnings.                              |

---

## 4. Business Process

- **Actors & Permissions:**
  - `USER`: Cannot view the sidebar entry or access `/backup-restore` or its BFF APIs (`403`).
  - `FAMILY_ADMIN`: Can download/inspect/restore `SINGLE_FAMILY` backups for their active family and poll their own jobs; `ALL_FAMILIES` actions are hidden and rejected (`403`).
  - `ADMIN` (`globalAdmin=true`): Can download/inspect/restore `ALL_FAMILIES` backups in any context, and `SINGLE_FAMILY` backups whenever an active family is selected.
- **Trigger & Inputs:**
  - **Download:** Clicks Download Family Backup or Download Full-System Backup.
  - **Restore:** Selects a `.zip` file → clicks **Inspect Backup** → reviews compatibility, scope, schema version, and record counts → optionally toggles `updateFamilyMetadata` (Single-Family only) → confirms in danger modal (with acknowledgement checkbox for Full-System).
- **End-to-End Flow:**
  1. BFF validates origin, session token, role/family context, and `.zip` filename + magic bytes.
  2. Dry-run `/backups/inspect` validates and migrates in memory without modifying DB.
  3. On confirmation, BFF submits `POST /backups/{family|system}/restore?async=true` and receives `202 Accepted` with `jobId` (or `409 Conflict` if another restore is running).
  4. UI polls `GET /backup-restore/api/jobs/{jobId}` until `COMPLETED` or `FAILED`, displaying live progress and offering manual retry on transient network loss.
  5. On `COMPLETED`, UI displays restored counts, re-linked memberships (Single-Family), schema migration info, warnings, and a **Sign In Again** prompt if `reauthenticationRequired` is `true`.

```mermaid
flowchart LR
    A["Select .zip Archive"] --> B["POST /api/inspect (Dry Run)"]
    B --> C{"Compatible & Scope Matches?"}
    C -- No --> D["Block Restore & Show Reason"]
    C -- Yes --> E["Danger Confirmation Modal"]
    E --> F["POST /api/restore/* (?async=true)"]
    F --> G["Poll GET /api/jobs/{jobId}"]
    G --> H{"Terminal Status"}
    H -- COMPLETED --> I["Show Summary (+ Re-auth if System)"]
    H -- FAILED --> J["Show Rollback Error"]
```

---

## 5. Code & Verification

### File Map

| File                                                             | Action     | Purpose                                                                                                                                                             |
| :--------------------------------------------------------------- | :--------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/lib/types/api.ts`                                           | `Modified` | Added Backup & Restore OpenAPI DTOs (`BackupScope`, `BackupCounts`, `BackupInspectResponse`, `BackupRestoreResponse`, `BackupJobResponse`, `BackupRestoreOutcome`). |
| `src/lib/server/api.ts`                                          | `Modified` | Added `exportFamilyBackupStream`, `exportSystemBackupStream`, `inspectBackupArchive`, `restoreFamilyBackup`, `restoreSystemBackup`, and `getBackupJob`.             |
| `src/routes/(app)/backup-restore/backup-helpers.ts`              | `Created`  | Projected types, ZIP filename & magic-byte validation, `jobId` validation, filename sanitization, progress calculation, and byte formatting.                        |
| `src/routes/(app)/backup-restore/backup-bff.server.ts`           | `Created`  | Shared BFF role guards, multipart ZIP validation, and DTO projection helpers.                                                                                       |
| `src/routes/(app)/backup-restore/api/download/family/+server.ts` | `Created`  | Streaming Single-Family ZIP download BFF endpoint.                                                                                                                  |
| `src/routes/(app)/backup-restore/api/download/system/+server.ts` | `Created`  | `ADMIN`-only streaming Full-System ZIP download BFF endpoint.                                                                                                       |
| `src/routes/(app)/backup-restore/api/inspect/+server.ts`         | `Created`  | Dry-run ZIP inspection BFF endpoint.                                                                                                                                |
| `src/routes/(app)/backup-restore/api/restore/family/+server.ts`  | `Created`  | Async Single-Family restore BFF endpoint (`?async=true`).                                                                                                           |
| `src/routes/(app)/backup-restore/api/restore/system/+server.ts`  | `Created`  | `ADMIN`-only async Full-System restore BFF endpoint (`?async=true`).                                                                                                |
| `src/routes/(app)/backup-restore/api/jobs/[jobId]/+server.ts`    | `Created`  | Async restore job status polling BFF endpoint with cookie cleanup on `reauthenticationRequired`.                                                                    |
| `src/routes/(app)/backup-restore/+page.server.ts`                | `Created`  | Route-level `ADMIN`/`FAMILY_ADMIN` authorization guard and scoped page data loader.                                                                                 |
| `src/routes/(app)/backup-restore/+page.svelte`                   | `Created`  | Backup & Restore page layout with Global Admin scope tabs and status regions.                                                                                       |
| `src/routes/(app)/backup-restore/backup-restore-state.svelte.ts` | `Created`  | Svelte 5 runes state class managing inspection, restore confirmation, and async job polling with cleanup.                                                           |
| `src/routes/(app)/backup-restore/_components/*.svelte`           | `Created`  | `BackupDownloadCard`, `BackupRestoreCard`, `RestoreConfirmModal`, `RestoreProgressCard`, and `RestoreResultCard`.                                                   |
| `src/routes/(app)/_components/AppSidebar.svelte`                 | `Modified` | Added top-level Backup & Restore module link outside Settings and People for `ADMIN` and `FAMILY_ADMIN`.                                                            |
| `src/routes/(app)/_components/AppHeader.svelte`                  | `Modified` | Added `backup-restore` (and `change-requests`) breadcrumb label mappings.                                                                                           |
| `src/routes/switch-family/redirect-target.ts`                    | `Modified` | Preserved `/backup-restore` across family switches for `ADMIN`/`FAMILY_ADMIN` and redirected `USER` to `/`.                                                         |
| `src/lib/i18n/messages.ts`                                       | `Modified` | Added localized English (`en`) and Indonesian (`id`) strings for Backup & Restore.                                                                                  |
| `src/routes/(app)/backup-restore/__tests__/*.test.ts`            | `Created`  | Unit tests for helpers and async restore polling lifecycle.                                                                                                         |
| `src/routes/(app)/_components/__tests__/AppSidebar.test.ts`      | `Modified` | Added assertions for Backup & Restore sidebar visibility across roles/contexts.                                                                                     |
| `src/routes/switch-family/__tests__/redirect-target.test.ts`     | `Modified` | Added assertions for `/backup-restore` post-switch redirect behavior.                                                                                               |
| `docs/BACKUP_RESTORE.md`                                         | `Created`  | Module documentation for Backup & Restore.                                                                                                                          |

### Key Implementation Notes

- All BFF routes enforce `assertSameOrigin`, `requireAuthBff`, role checks, and `Cache-Control: private, no-store`.
- All UI controls meet reading-first typography (`≥ 16px` labels, `≥ 48×48px` touch targets), WCAG contrast, non-color-only status indicators, and `motion-reduce` support.

### Verification

| Command / Check | Result | Notes                                             |
| :-------------- | :----- | :------------------------------------------------ |
| `npm run check` | `Pass` | `svelte-check found 0 errors and 0 warnings`      |
| `npm run lint`  | `Pass` | Prettier and ESLint passed with 0 errors/warnings |
| `npm test`      | `Pass` | 34 test files, 160 tests passed                   |
| `npm run build` | `Pass` | Production SvelteKit build succeeded              |
