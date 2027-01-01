# Backup & Restore Module

Provides a dedicated top-level **Backup & Restore** module (`/backup-restore`) outside `Settings` and `People` for exporting portable ZIP backups and safely restoring family or full-system snapshots via the stateless SvelteKit BFF.

## Access Control & Role Scoping

| Role / Context                                           | Sidebar Visibility | Single-Family Backup & Restore       | Full-System Backup & Restore |
| -------------------------------------------------------- | ------------------ | ------------------------------------ | ---------------------------- |
| `USER`                                                   | Hidden             | Denied (`403`)                       | Denied (`403`)               |
| `FAMILY_ADMIN`                                           | Shown              | Allowed (active family)              | Hidden / Denied (`403`)      |
| `ADMIN` (Global Administration, `activeFamilyId = null`) | Shown              | Notice shown (select a family first) | Allowed                      |
| `ADMIN` (Active Family, `activeFamilyId != null`)        | Shown              | Allowed (active family)              | Allowed                      |

- Authorization is enforced in `+page.server.ts` and in every BFF endpoint under `src/routes/(app)/backup-restore/api/**`.
- Regular `USER` accounts switching families from `/backup-restore` are redirected to `/`; `ADMIN` and `FAMILY_ADMIN` remain on `/backup-restore`.

## BFF Endpoints

All endpoints enforce `assertSameOrigin`, `requireAuthBff`, role checks, `Cache-Control: private, no-store`, and strict DTO projection:

| BFF Route                                 | Backend Endpoint                          | Notes                                                                                                                                                |
| ----------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /backup-restore/api/download/family` | `GET /backups/family`                     | Streams `application/zip` directly via `ReadableStream` (15 min timeout) with sanitized filename.                                                    |
| `GET /backup-restore/api/download/system` | `GET /backups/system`                     | `ADMIN`-only streaming `application/zip` export (15 min timeout).                                                                                    |
| `POST /backup-restore/api/inspect`        | `POST /backups/inspect`                   | Validates `.zip` filename & magic bytes (`PK\x03\x04` / `PK\x05\x06` / `PK\x07\x08`) before dry-run inspection.                                      |
| `POST /backup-restore/api/restore/family` | `POST /backups/family/restore?async=true` | Passes optional `updateFamilyMetadata` (default `false`); returns `202` with `BackupJobResponse` (or `200` defensively).                             |
| `POST /backup-restore/api/restore/system` | `POST /backups/system/restore?async=true` | `ADMIN`-only async full-system restore.                                                                                                              |
| `GET /backup-restore/api/jobs/[jobId]`    | `GET /backups/jobs/{jobId}`               | Validates `jobId` format (`[A-Za-z0-9_-]{1,128}`) and polls job status/progress. Revokes & clears auth cookie when `reauthenticationRequired: true`. |

## Restore Workflow & Safety Guardrails

1. **Dry-Run Inspection First:** Users must select a `.zip` file and run **Inspect Backup** before the Restore action is enabled. Inspection displays archive scope, source family name, export timestamp, schema version/migration status, compatibility badge, record counts, and warnings.
2. **Scope Mismatch & Compatibility Gating:** Restoring is blocked if `compatible === false` or if the archive scope (`SINGLE_FAMILY` vs `ALL_FAMILIES`) does not match the selected tab.
3. **Destructive Confirmation Modal:** Both Single-Family and Full-System restores require confirmation in a `danger` `alertdialog`. Full-System restore additionally requires an explicit acknowledgement checkbox.
4. **Async Job Progress & Polling:** Restores run asynchronously (`?async=true`) to avoid HTTP/proxy timeouts on large photo archives. `BackupRestoreState` polls `GET /backup-restore/api/jobs/[jobId]` every 1.5s while status is `QUEUED`, `VALIDATING`, or `RESTORING`, handles `409 Conflict` (concurrent restore semaphore), supports manual retry on transient network drops, and cleans up timers on unmount (`onDestroy`).
5. **Post-System-Restore Re-authentication:** When a Full-System restore completes with `reauthenticationRequired: true` (or returns `401` after users/sessions are replaced), the BFF clears the session cookie and the UI displays a clear **Sign In Again** action linking to `/login`.
