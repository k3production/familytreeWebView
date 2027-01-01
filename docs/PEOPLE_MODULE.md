# People Module Documentation

This document describes the frontend architecture, user flows, BFF API integration, validation rules, and test coverage for the **People** module (`Search People`, `Add Family Member`, and `Person Details / Edit`).

---

## 1. Navigation & Routes

Under the **People** section in the sidebar ([AppSidebar.svelte](<../src/routes/(app)/_components/AppSidebar.svelte>)):

| Sidebar Item      | Route            | Access Requirement                            | Purpose                                                        |
| :---------------- | :--------------- | :-------------------------------------------- | :------------------------------------------------------------- |
| Search People     | `/people/search` | Authenticated user                            | Find a person by ID, full name, or alias                       |
| Add Family Member | `/people/add`    | Authenticated user + Person write permission  | Create a new person, optional photo, and linked relationships  |
| _(Result click)_  | `/people/[id]`   | Authenticated user (Edit requires write perm) | View a person's profile and toggle Edit mode to update records |

- **Breadcrumbs** ([AppHeader.svelte](<../src/routes/(app)/_components/AppHeader.svelte>)): `people` and `tree` are non-linkable; numeric/opaque `[id]` segments display as **Details** (`breadcrumb.details`) so no PII appears in breadcrumbs or `<title>`.
- **Active Family Context:** All People operations require an active family (`activeFamilyId !== null`). If none is selected (e.g., Global Admin mode), an alert prompts the user to select an active family in the sidebar.
- **Internationalization:** All UI labels, hints, warnings, and errors are defined for both English (`en`) and Bahasa Indonesia (`id`) in [messages.ts](../src/lib/i18n/messages.ts).

---

## 2. Add Family Member (`/people/add`)

### 2.1 Personal Information (Top-Left)

- **Fields:** `fullName*` (required), `alias`, `sex` (`M` | `F` | unspecified), `dateOfBirth`, `dateOfDeath`, `placeOfBirth`, `piiVisibility` (`MASKED` default | `UNMASKED_TO_PARENTS` | `UNMASKED_TO_ALL`), `address`. `additionalFields` is deferred.
- **Date Picker (`FlexibleDateInput.svelte`):**
  - Displays and accepts **`dd/mm/yyyy`** (`DD/MM/YYYY` / `HH/BB/TTTT`) with a `48×48px` calendar button (`bi-calendar3`) backed by the native date picker, plus a **Year only** (`yyyy`) mode toggle.
  - Internally converts `dd/mm/yyyy` ↔ canonical `yyyy-MM-dd` (or `yyyy`) for validation and Spring Boot API payloads.
  - Blocks future dates and blocks `dateOfDeath < dateOfBirth`.
- **Duplicate-Name Warning:** On `fullName` blur (≥ 2 characters), searches existing persons and displays a non-blocking dismissible warning if similar names exist. Saving is still permitted.

### 2.2 Photo (Top-Right)

- Empty state uses Bootstrap `bi-person-fill` (UI-only until a file is chosen).
- Always displays the single-photo warning: _"Only one photo per person; a new upload will replace the current one."_
- Supports choose, replace, and remove before saving.
- Client-side and server-side validation enforces: JPEG, PNG, or WebP; `> 0` bytes and `≤ 1 MB`; dimensions `> 0`, `≤ 4096×4096 px`, and `≤ 16 MP`.
- Preview uses `FileReader.readAsDataURL()` (`data:` URL) to stay compatible with strict CSP (`img-src 'self' data:`).
- Uploaded on Save via `POST /persons/{personId}/photos?primary=true` (requires photo write permission).

### 2.3 Relationships (Bottom Section)

- **Tables & Default Rows:** Parents (2 rows), Children (1 row), Partnerships (1 row, default status `SPOUSE`, optional `startDate` & `endDate` using the same `dd/mm/yyyy` / `yyyy` date rules with `endDate >= startDate`). Rows are optional with no min/max; rows can be added/removed and empty rows are ignored on Save.
- **Person Search per Row:** Single debounced search input (≥ 2 chars) calls `POST /persons/search` with `{ fullName }` first, falls back to `{ alias }` if empty, merges/dedupes by `id`, shows disambiguated results (`fullName`, alias, DOB, sex), and excludes already-selected conflicting IDs.
- **Quick-Add Modal:** Clicking **Add person** opens a modal with mandatory `fullName*`, `sex*`, and optional `dateOfBirth`. Submitting calls `POST /persons` immediately, auto-selects the new person into the originating row, marks them as created by this flow, and preserves all main form state.
- **Direction & Conflict Prevention:**
  - Parent row → `POST /relationships/parent-child` `{ parentId: selected.id, childId: newPersonId }`
  - Child row → `POST /relationships/parent-child` `{ parentId: newPersonId, childId: selected.id }`
  - Partnership row → `POST /relationships/partnerships` `{ personAId: newPersonId, personBId: selected.id, status, startDate?, endDate? }`
  - Blocks duplicate picks in the same table, self-links, and selecting the same person as both parent and child before calling the API.

### 2.4 Save Orchestration, Failure Recovery & Cleanup

- **Double-submit guard:** Concurrent Save triggers are ignored while `saving` is true.
- **Sequential Save order:**
  1. Validate main form, photo, and non-empty relationship rows.
  2. `POST /persons` → store `createdMainPersonId` (**never** recreated on retry).
  3. If photo selected → `POST /persons/{newPersonId}/photos?primary=true` → store `uploadedPhotoId`.
  4. Create pending parent rows, then child rows, then partnership rows (skipping empty and already-saved rows).
- **Full Success:** Displays a dismissible `<Alert variant="success">` banner with the newly created person's name and resets the form for adding another member.
- **Partial-Failure Recovery:** Retains all form inputs, marks succeeded vs. failed steps/rows (mapping `400` field errors, `401` redirect to `/login`, `403` permission, `409` conflict, `5xx`/network retryable), and offers:
  - **(A) Retry Pending Steps:** Re-runs only unfinished steps without duplicating already-created records.
  - **(B) Discard Created Records:** After explicit confirmation, performs best-effort deletion in reverse-safe order (partnerships → parent-child relationships → uploaded photo → main person → quick-added persons created by this flow). Never deletes pre-existing linked persons, reports any delete failures, and keeps form inputs intact.
- **Cancel Cleanup:** Canceling after quick-added persons (or partial saves) prompts to either delete created records before leaving, keep them and leave, or stay on the page.

---

## 3. Search People (`/people/search`)

- **Lookup Order** ([search-person-state.svelte.ts](<../src/routes/(app)/people/search/search-person-state.svelte.ts>)):
  1. If the query is a positive integer, tries **ID** first (`GET /people/api/persons/{id}`).
  2. If not found (or non-numeric), searches by **`fullName`** (`POST /people/api/search`).
  3. If no results, falls back to **`alias`** (`POST /people/api/search`).
  4. Merges and deduplicates results by `id`.
- **When Found:** Renders a zebra-striped list showing `fullName`, `#id`, alias, DOB, and sex. Clicking any person navigates to `/people/{id}`.
- **When Not Found:** Displays a prompt suggesting to add the person, with an **Add Family Member** button routing to `/people/add` (no PII passed in the URL).

---

## 4. Person Details & Edit (`/people/[id]`)

- **Server Load** ([+page.server.ts](<../src/routes/(app)/people/[id]/+page.server.ts>)): Fetches `GET /persons/{id}`, `GET /persons/{id}/parents`, `GET /persons/{id}/children`, and `GET /persons/{id}/partnerships` in parallel, resolves related person summaries, derives read-only siblings (including half-sibling other parents), resolves child co-parents (reused by relationship suggestions), and projects only required view fields.
- **Relationships Order:** Displayed in the order **Parents**, **Siblings** (`Saudara` in Bahasa Indonesia), **Partnerships**, and **Children**.
  - **Siblings:** Displays a type badge on every sibling (`Sibling` / `Saudara kandung`, `Paternal Half Sibling` / `Saudara seayah`, `Maternal Half Sibling` / `Saudara seibu`, or `Half-sibling` / `Saudara seayah/seibu` when shared parent sex is unspecified). When half-siblings are present, groups full siblings together and groups half-siblings by the shared parent and their partner (or `Other parent unknown`) inside soft-tinted header bands (`Parents:` prefix, clickable parent chips, count pill, and indented nested rows).
  - **Children:** When a person has multiple partnerships or children with multiple distinct co-parents, groups children by spouse (ordered by the partnerships list, followed by `Other parent unknown`, and `New children (unsaved)` for newly added rows in edit mode) using the same tinted/muted group header bands, partner chips, count pills, and indented nested rows.
- **Header Actions & Navigation:** Top-right header actions follow a consistent left-to-right order across Profile and Tree views (`Back to Search` → `View Family Tree` with `?from=profile` → `Print PDF` → `Edit / Cancel Edit`), using `≥ 48×48px` responsive controls (`sr-only sm:not-sr-only` + `title` on `< sm`).
- **View Mode (Default):** All fields and relationship controls are read-only; linked related persons are clickable to navigate to their profiles; existing photos load through the authenticated BFF proxy (`GET /people/api/persons/{id}/photos/{photoId}`).
- **Edit Mode Toggle:** A top-right **Edit / Cancel Edit** button (shown when the user has write permission) toggles edit mode.
  - In Edit mode, all personal fields, photo controls (choose/replace/remove), and relationship tables (add/remove/search/quick-add/partnership edits) are enabled.
  - **Dirty-State Guard:** The **Save** button is **only enabled when at least one change exists** across person fields, photo, or relationships, and disables again if edits are reverted.
  - Saving executes only the changed operations (`PUT /persons/{id}`, photo upload/delete, parent-child create/delete, partnership create/update/delete), updates the local snapshot, exits edit mode, and shows a success banner.
  - Clicking **Cancel** or **Cancel Edit** reverts all unsaved changes and returns to view mode.

---

## 5. BFF Endpoints & Security

All browser requests go through authenticated SvelteKit `+server.ts` endpoints under `src/routes/(app)/people/api/` (never directly to Spring Boot):

| SvelteKit BFF Endpoint                        | Methods            | Backend Spring Boot Endpoint                       |
| :-------------------------------------------- | :----------------- | :------------------------------------------------- |
| `/people/api/search`                          | `POST`             | `POST /persons/search`                             |
| `/people/api/persons`                         | `POST`             | `POST /persons`                                    |
| `/people/api/persons/[id]`                    | `GET, PUT, DELETE` | `GET, PUT, DELETE /persons/{id}`                   |
| `/people/api/persons/[id]/photos`             | `POST`             | `POST /persons/{personId}/photos?primary=true`     |
| `/people/api/persons/[id]/photos/[photoId]`   | `GET, DELETE`      | `GET, DELETE /persons/{personId}/photos/{photoId}` |
| `/people/api/relationships/parent-child`      | `POST`             | `POST /relationships/parent-child`                 |
| `/people/api/relationships/parent-child/[id]` | `DELETE`           | `DELETE /relationships/parent-child/{id}`          |
| `/people/api/relationships/partnerships`      | `POST`             | `POST /relationships/partnerships`                 |
| `/people/api/relationships/partnerships/[id]` | `PUT, DELETE`      | `PUT, DELETE /relationships/partnerships/{id}`     |

Security controls enforced in [bff.ts](../src/lib/server/bff.ts):

- `Origin` and `Sec-Fetch-Site: same-origin` validation on all endpoints.
- Authentication (`401` revokes token & clears auth cookies), active family context check, and write permission checks (`hasPersonWriteAccess`, `hasPhotoWriteAccess`, `hasRelationshipWriteAccess`).
- Strict BFF projection of response DTOs; binary photos served with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.

---

## 6. Test Suite & Verification

Component-level and unit tests use **Vitest** + **@testing-library/svelte** + **jsdom** ([vitest.config.ts](../vitest.config.ts)):

- [validation.test.ts](<../src/routes/(app)/people/add/__tests__/validation.test.ts>) — Flexible date validation, `dd/mm/yyyy` ↔ `yyyy-MM-dd` conversion, date ranges, photo constraints, search merge/dedupe.
- [AddMemberView.test.ts](<../src/routes/(app)/people/add/__tests__/AddMemberView.test.ts>) — Happy path (person + photo + parent + child + partnership), existing-person search & exclusion, quick-add preserves main form, non-blocking duplicate-name warning, conflict/date prevention, partial-failure retry without duplicate person, reverse-safe discard-created flow, cancel-cleanup for quick-added persons, double-submit guard.
- [SearchPersonView.test.ts](<../src/routes/(app)/people/search/__tests__/SearchPersonView.test.ts>) — ID-first lookup, `ID -> fullName -> alias` fallback order, click-through to `/people/[id]`, not-found suggestion to `/people/add`.
- [PersonDetailView.test.ts](<../src/routes/(app)/people/[id]/__tests__/PersonDetailView.test.ts>) — Read-only view mode with `dd/mm/yyyy` display, top-right Edit toggle, Save enabled only when dirty (and disabled if reverted), saving person & relationship updates, Cancel Edit rollback.

Run all checks:

```sh
npm run test
npm run check
npm run lint
npm run build
```
