# Import Module Documentation

This document summarizes the architecture, backend contract, reset-before-import confirmation workflow, security checks, and testing for the **Import Family Tree** module (`/settings/import`).

---

## 1. Access & Security Boundaries

- **Route:** `/settings/import` ([+page.server.ts](<../src/routes/(app)/settings/import/+page.server.ts>))
- **Authorization:** Enforced directly in both `load` and the `default` form action (`requireImportAccess`):
  - Requires an authenticated user, an active family context (`activeFamilyId !== null`), administrator role (`globalAdmin`, `ADMIN`, or `FAMILY_ADMIN`), and `hasImportAccess` (`IMPORTS` controller access).
  - Unauthenticated or `401` responses revoke the token, clear the auth cookie, and redirect to `/login`.
- **File Validation:** Server-side validation checks non-empty file size, expected extension (`.gen`, `.dat`, `.nam`), disallowed binary MIME types, and null-byte inspection in the first `4096` bytes before proxying to Spring Boot.
- **Response Projection:** Only whitelisted counts (`source`, `personsImported`, `parentChildRelationshipsImported`, `partnershipsImported`, `additionalFieldDefinitionsCreated`, `additionalFieldValuesImported`, and up to 100 string `warnings`) are projected to the client.

---

## 2. Backend Contract

- **Endpoint:** `POST /imports/famtree?resetBeforeImport=true` (via `importFamTree` in [src/lib/server/api.ts](../src/lib/server/api.ts))
- **Request Body:** `multipart/form-data` containing `genFile`, `datFile`, and `namFile`.
- **Reset Behavior:** The SvelteKit BFF always passes `resetBeforeImport=true` after explicit user confirmation in the UI.
  - **Removed for the active family:** All person records and photos, parent-child and partnership relationships, additional field values, and family-level additional field definitions.
  - **Preserved:** Global additional field definitions, and existing user accounts with their permissions (users must be relinked to their corresponding imported person manually in User Management).
  - **Automatic Rollback:** If the import fails, the Spring Boot backend automatically reverts the reset so existing family data remains intact.

---

## 3. User Workflow & Components

1. **Missing-Family Guard:** If no active family is selected, the form is disabled and an alert explains either:
   - _"No family found. Please create a family first."_ (with a **Create Family** link to `/settings/families` for global admins) when `availableFamilies.length === 0`, or
   - _"Please select an active family from the sidebar to continue."_ when families exist.
2. **File Selection:** User selects `.GEN`, `.DAT`, and `.NAM` files via [FamTreeFileField.svelte](<../src/routes/(app)/settings/import/_components/FamTreeFileField.svelte>).
3. **Pre-Import Confirmation Modal:** Clicking **Import** opens [ImportConfirmModal.svelte](<../src/routes/(app)/settings/import/_components/ImportConfirmModal.svelte>) (`role="alertdialog"`, `variant="danger"`), which explicitly informs the user:
   - Back up current data first if they want to keep it.
   - Person data, photos, relationships, additional field values, and family-level additional field definitions will be removed.
   - Global additional field definitions stay.
   - Users and their permissions stay, but must be relinked to persons manually after import.
   - If the import fails, the backend automatically reverts the reset so existing data remains intact.
4. **Submission & Feedback:** Confirming submits the form via `use:enhance`, showing an immediate `Importing...` pending state:
   - **On Success:** Displays [ImportResultCard.svelte](<../src/routes/(app)/settings/import/_components/ImportResultCard.svelte>) with imported counts, any backend warnings, and a reminder to relink users manually if needed.
   - **On Failure:** Displays a localized error banner along with a reassurance that the backend automatically reverted the reset and existing data remains intact.

---

## 4. File Map & Tests

- [src/lib/server/api.ts](../src/lib/server/api.ts) — `importFamTree(token, files, { resetBeforeImport })`.
- [src/routes/(app)/settings/import/+page.server.ts](<../src/routes/(app)/settings/import/+page.server.ts>) — Auth guard, file validation, `resetBeforeImport: true` call, and result projection.
- [src/routes/(app)/settings/import/+page.svelte](<../src/routes/(app)/settings/import/+page.svelte>) — Page view, no-family notice, failure rollback alert, and confirmation modal wiring.
- [src/routes/(app)/settings/import/import-state.svelte.ts](<../src/routes/(app)/settings/import/import-state.svelte.ts>) — Svelte 5 runes state for file selection, modal open/close, and `use:enhance` lifecycle.
- [src/routes/(app)/settings/import/_components/ImportConfirmModal.svelte](<../src/routes/(app)/settings/import/_components/ImportConfirmModal.svelte>) — Pre-import data-reset confirmation dialog.
- [src/routes/(app)/settings/import/_components/ImportResultCard.svelte](<../src/routes/(app)/settings/import/_components/ImportResultCard.svelte>) — Post-import summary and manual user-relinking reminder.
- [src/routes/(app)/settings/import/**tests**/ImportConfirmModal.test.ts](<../src/routes/(app)/settings/import/__tests__/ImportConfirmModal.test.ts>) — Component tests covering all confirmation notices and actions.
