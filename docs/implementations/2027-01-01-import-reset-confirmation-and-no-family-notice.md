# Implementation Record: Import Reset Confirmation & No-Family-Created Notice

| Field            | Value                          |
| :--------------- | :----------------------------- |
| **Date**         | `2027-01-01`                   |
| **Type**         | `Feature`                      |
| **Status**       | `Completed`                    |
| **Related Docs** | [docs/IMPORT.md](../IMPORT.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:**
  - Importing now supports resetting family data before import via a new query parameter in `http://localhost:8080/v3/api-docs` while keeping the same endpoint/method (`POST /imports/famtree`).
  - Confirm with the user before importing that data will be reset, clearly mentioning:
    - Back up current data first if they want to keep it.
    - Person data and photos, relationships, all additional field values, and family-level additional field definitions for the family will be removed.
    - Global additional field definitions will stay.
    - Users and their permissions will be kept, but will need to be relinked to their person manually after the import.
    - If the import fails, the backend automatically reverts the reset so all existing data remains intact (also reassure the user on failure).
  - When no family is set up yet, pages requiring a family should warn `"No family found. Please create a family first."` instead of `"select family"`.
- **Clarifications & Feedback:** The user confirmed that imports should always pass `resetBeforeImport=true` (after confirmation) and approved creating `docs/IMPORT.md`.
- **Agreed Constraints:** Bilingual `en` + `id` translations via `messages.ts`, accessible `alertdialog` modal (`≥ 48×48px` buttons, `≥ 16px` text), and full verification suite.

---

## 2. Plan

1. Update `importFamTree` in `src/lib/server/api.ts` to support `resetBeforeImport` query param and always pass `{ resetBeforeImport: true }` from `src/routes/(app)/settings/import/+page.server.ts`.
2. Add `en` and `id` i18n keys for the confirmation modal, rollback failure message, post-import relink reminder, and no-family-created warning.
3. Build `ImportConfirmModal.svelte` and wire it into `settings/import/+page.svelte` and `import-state.svelte.ts`, plus add rollback reassurance on failure and user-relink reminder in `ImportResultCard.svelte`.
4. Distinguish `availableFamilies.length === 0` vs `> 0` on pages with missing-family alerts (`SearchPersonView`, `AddMemberView`, and `settings/import`), adding a **Create Family** link for global admins when no family exists yet.
5. Add component tests for `ImportConfirmModal` and the no-family-created vs select-family notices.
6. Create `docs/IMPORT.md` and this implementation record, then run verification checks.

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                   | Decision                                                                   | Rationale & Trade-offs                                                                                  | Alternatives Considered                                        |
| :---------------------- | :------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------- |
| **Reset Parameter**     | Always pass `resetBeforeImport=true` after user confirms modal             | Matches explicit user requirement and avoids partial/duplicate merges during FamTree imports.           | Optional checkbox for merge vs reset (declined by user)        |
| **Confirmation UX**     | `Modal` (`role="alertdialog"`, `variant="danger"`) before `requestSubmit`  | Prevents accidental destructive imports, ensures keyboard/Escape accessibility, and lists all 5 points. | Native `window.confirm()` (poor readability and accessibility) |
| **No-Family Detection** | Reuse `data.availableFamilies.length === 0` from `(app)/+layout.server.ts` | Zero extra API calls; already accurately populated for both global admins and regular users.            | Adding separate `/families` count fetches per page (redundant) |

---

## 4. Business Process

- **Actors & Permissions:** Family/Global admins with `IMPORTS` access for `/settings/import`; authenticated users viewing `/people/search` or `/people/add` without an active family.
- **Trigger & Inputs:** Admin uploads `.GEN`, `.DAT`, `.NAM` files and clicks **Import**; or a user opens a family-scoped page before any family exists.
- **End-to-End Flow:**
  1. Clicking **Import** opens `ImportConfirmModal` listing backup advice, removed family data, preserved global fields, preserved users (manual relink needed), and rollback-on-failure behavior.
  2. Clicking **Cancel** closes the modal without submitting; clicking **Reset & Import** submits the multipart form to SvelteKit, which calls `POST /imports/famtree?resetBeforeImport=true`.
  3. On success, `ImportResultCard` displays import counts, warnings, and a manual user-relinking reminder. On failure, the error alert reassures the user that the backend reverted the reset and existing data remains intact.
  4. On family-scoped pages (`Search People`, `Add Family Member`, `Import`), if `activeFamilyId === null` and `availableFamilies.length === 0`, the notice reads _"No family found. Please create a family first."_ (with a **Create Family** button for global admins) rather than asking to select a family.

---

## 5. Code & Verification

### File Map

| File                                                                           | Action     | Purpose                                                                                                          |
| :----------------------------------------------------------------------------- | :--------- | :--------------------------------------------------------------------------------------------------------------- |
| `src/lib/server/api.ts`                                                        | `Modified` | Added `FamTreeImportOptions` (`resetBeforeImport`) query param support to `importFamTree`                        |
| `src/routes/(app)/settings/import/+page.server.ts`                             | `Modified` | Always passes `{ resetBeforeImport: true }` to `importFamTree`                                                   |
| `src/routes/(app)/settings/import/import-state.svelte.ts`                      | `Modified` | Added `confirmModalOpen`, `openConfirmModal`, and `closeConfirmModal` state                                      |
| `src/routes/(app)/settings/import/_components/ImportConfirmModal.svelte`       | `Created`  | Danger `alertdialog` modal detailing backup, reset scope, preserved data, relinking, and rollback                |
| `src/routes/(app)/settings/import/+page.svelte`                                | `Modified` | Wired confirmation modal before submit, added rollback note on failure, and added no-family-created alert        |
| `src/routes/(app)/settings/import/_components/ImportResultCard.svelte`         | `Modified` | Added post-import reminder to relink users manually                                                              |
| `src/routes/(app)/people/search/_components/SearchPersonView.svelte`           | `Modified` | Differentiates no-family-created notice (+ Create Family link) from select-family notice                         |
| `src/routes/(app)/people/search/+page.svelte`                                  | `Modified` | Passes `hasAnyFamily` and `canCreateFamily` to `SearchPersonView`                                                |
| `src/routes/(app)/people/add/_components/AddMemberView.svelte`                 | `Modified` | Differentiates no-family-created notice (+ Create Family link) from select-family notice                         |
| `src/routes/(app)/people/add/+page.svelte`                                     | `Modified` | Passes `hasAnyFamily` and `canCreateFamily` to `AddMemberView`                                                   |
| `src/lib/i18n/messages.ts`                                                     | `Modified` | Added `en` and `id` strings for confirmation modal, rollback note, relink reminder, and no-family-created notice |
| `src/routes/(app)/settings/import/__tests__/ImportConfirmModal.test.ts`        | `Created`  | Component tests for `ImportConfirmModal`                                                                         |
| `src/routes/(app)/settings/import/__tests__/ImportConfirmModalTestHost.svelte` | `Created`  | Test host for `ImportConfirmModal`                                                                               |
| `src/routes/(app)/people/search/__tests__/SearchPersonView.test.ts`            | `Modified` | Added test verifying create-family notice vs select-family notice                                                |
| `src/routes/(app)/people/search/__tests__/SearchPersonTestHost.svelte`         | `Modified` | Forwarded `hasAnyFamily` and `canCreateFamily` props in tests                                                    |
| `docs/IMPORT.md`                                                               | `Created`  | Module documentation for the Import feature                                                                      |

### Verification

| Command / Check | Result | Notes                                                                                        |
| :-------------- | :----- | :------------------------------------------------------------------------------------------- |
| `npm run test`  | `Pass` | 25/25 test files passed (112/112 tests), including `ImportConfirmModal` & `SearchPersonView` |
| `npm run check` | `Pass` | `svelte-check` found 0 errors and 0 warnings                                                 |
| `npm run lint`  | `Pass` | Prettier formatting and ESLint passed with 0 errors and 0 warnings                           |
| `npm run build` | `Pass` | Production SSR + client build succeeded cleanly                                              |
