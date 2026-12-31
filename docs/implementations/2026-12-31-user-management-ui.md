# Implementation Record: User Management UI & First-Login Password Change Flow

| Field            | Value                                       |
| :--------------- | :------------------------------------------ |
| **Date**         | `2026-12-31`                                |
| **Type**         | `Feature`                                   |
| **Status**       | `Completed`                                 |
| **Related Docs** | [USER_MANAGEMENT.md](../USER_MANAGEMENT.md) |

---

## 1. Summary of Conversation

- **Original Request:** Add a standard CRUD UI for managing non-admin and admin users against the Spring Boot backend (`/v3/api-docs`), including:
  1. Standard CRUD layout per `UI_UX_STANDARD.md` §4.
  2. Each non-admin user linked to a `Person` with an `Add Person -> Add User` flow, server-generated random temporary password, and forced password change on first login.
  3. Password reset capability for administrators.
  4. Three roles (`ADMIN`, `FAMILY_ADMIN`, `USER`), with per-module access configuration for `USER` (defaulting to adding/searching people, managing relationships, and viewing the tree chart within the family).
  5. Ability for administrators to disable users so they immediately lose access.
- **Clarifications & Feedback:**
  1. Initial OpenAPI inspection found no `mustChangePassword` flag or self-service change-password endpoint. The user added `mustChangePassword` (on `AuthTokenResponse` and `UserResponse`) and `POST /auth/change-password` to the backend, which were verified in the refreshed OpenAPI spec.
  2. Confirmed that global admins must switch into a family before creating `FAMILY_ADMIN` or `USER` accounts (while `ADMIN` accounts can be created from Global Administration).
  3. Requested that login prompt multi-family users **and** global admins (whenever at least 1 family exists, including a single family) to choose a family, with global admins given a **"Global Administration"** (no family) option. Single-family non-admin users continue auto-selecting their only family.
  4. Confirmed default `USER` module access includes `PERSON` (`READ_WRITE`), `RELATIONSHIP` (`READ_WRITE`), and `TREE` (`READ`), scoped to the active family.
  5. Confirmed **Delete** is restricted to global `ADMIN` only; `FAMILY_ADMIN` uses **Disable/Enable**, **Reset password**, and **Unlock**.
- **Agreed Constraints:** Plan-first workflow; follow `CODING_STANDARD.md`, `UI_UX_STANDARD.md`, and `SECURITY_STANDARD.md`; full English (`en`) and Bahasa Indonesia (`id`) i18n; document implementation and module behavior.

---

## 2. Plan

1. **Types & API Client:** Add `ControllerModule`, `AccessLevel`, `ControllerAccessMap`, `ChangePasswordRequest`, `CreateUserRequest`, `UpdateUserRequest`, `UpdatePasswordRequest`, and extended `UserResponse`/`AuthTokenResponse` fields in `src/lib/types/api.ts`; add user and change-password API wrappers in `src/lib/server/api.ts`.
2. **Login Flow (`src/routes/login/` & `(app)/+layout.server.ts`):**
   - Handle `mustChangePassword` via a pending-token change-password step (`ChangePasswordForm.svelte` + `changePassword` action) before issuing the app auth cookie.
   - Extend family selection (`FamilySelectionForm.svelte` + `selectFamily` action) so global admins with ≥ 1 family choose between Global Administration or any family, while multi-family non-admins choose among their memberships.
   - Guard `(app)/+layout.server.ts` so any existing session whose user has `mustChangePassword === true` is logged out to `/login`.
3. **Users CRUD (`src/routes/(app)/settings/users/`):**
   - Paged BFF loader and server actions (`create`, `update`, `toggleEnabled`, `resetPassword`, `unlock`, `delete`) with strict role checks, opaque person tokens (`encodePersonId`/`decodePersonId`), and server-side CSPRNG temporary password generation (`src/lib/server/password-generator.ts`).
   - Reactive `UsersState` and components (`UsersTable`, `UserFormModal`, `PersonPicker`, `ModuleAccessEditor`, `TemporaryPasswordModal`, plus disable/reset/delete confirmation modals).
4. **Add Person → Add User & Navigation:**
   - Expose a "Create user account for this person" action in the `/people/add` success banner for admins, linking to `/settings/users?new=1&personId=<opaque-token>`.
   - Add **Users** (`bi-person-gear`) under Settings in `AppSidebar.svelte` for `ADMIN`/`FAMILY_ADMIN`.
5. **i18n, Tests & Documentation:**
   - Add all `en` and `id` strings to `src/lib/i18n/messages.ts`.
   - Add Vitest unit/component tests and run `npm run format`, `npm run check`, `npm test`, `npm run lint`, and `npm run build`.
   - Write implementation record and `docs/USER_MANAGEMENT.md`.

- **Deviations from Plan:** None. (Minor implementation detail: reused existing `login.family.globalDescription` i18n key and opaque `urlId` tokens from `ProjectedPersonSummary` so raw numeric person IDs are never exposed in URLs.)

---

## 3. Decisions & Reasons

| Topic                                | Decision                                                                                                                                                                                                     | Rationale & Trade-offs                                                                                                                | Alternatives Considered                                                                                                               |
| :----------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------ |
| **First-login password enforcement** | Keep the user on the `pending_auth_token` cookie (scoped to `/login`) until `POST /auth/change-password` succeeds and a fresh token is issued, plus check `mustChangePassword` in `(app)/+layout.server.ts`. | Prevents access to any `(app)` route even if a user navigates directly to `/` mid-flow, without storing server-side session state.    | Issuing the app cookie and redirecting via `hooks.server.ts` (would require decoding a custom JWT claim not guaranteed in the token). |
| **Temporary password generation**    | Generate 16-character passwords server-side with `node:crypto` `randomInt` (all 4 character classes, unambiguous symbols) and return once in the form action payload.                                        | Cryptographically strong, never placed in URLs, storage, or logs, and displayed once in `TemporaryPasswordModal` with one-click copy. | Client-side generation (weaker separation, plaintext sent in request body from browser).                                              |
| **Person link identifiers**          | Pass opaque `urlId` tokens (`encodePersonId` / `decodePersonId`) in `?new=1&personId=...`, `PersonPicker`, and form submissions.                                                                             | Preserves `SECURITY_STANDARD.md` anti-enumeration and family-scoped person ID protection.                                             | Passing raw numeric `personId` in query strings and forms.                                                                            |
| **Role-scoped deletion**             | Render Delete only for global `ADMIN` and enforce `403` in the `delete` server action for non-global admins.                                                                                                 | Matches user policy: family admins disable accounts rather than permanently deleting global `AppUser` records.                        | Allowing `FAMILY_ADMIN` to call `DELETE /users/{id}`.                                                                                 |

---

## 4. Business Process

- **Actors & Permissions:**
  - **Global `ADMIN`:** Full user CRUD across all families or in Global Administration; can create `ADMIN` globally or `FAMILY_ADMIN`/`USER` inside an active family; can delete users (subject to backend last-active-admin guard).
  - **`FAMILY_ADMIN`:** Scoped to active family; can create/edit/disable/enable/reset-password/unlock single-family non-admin users; cannot delete users or manage global admins / multi-family accounts.
  - **Any User (`mustChangePassword = true`):** Must complete the change-password step at `/login` before entering the app.
- **Trigger & Inputs:**
  - Direct navigation to **Settings → Users** (`/settings/users`), or via the **Create user account for this person** button after saving a member on `/people/add`.
  - Form inputs: `username` (create only, 3–100 chars `[A-Za-z0-9._-]`), `fullName` (required), optional `email`, `role`, `enabled`, linked `personToken` (required for `FAMILY_ADMIN` and `USER`), and 6-module `controllerAccess` levels (`NONE`, `READ`, `READ_WRITE`) for `USER`.
- **End-to-End Flow:**

```mermaid
flowchart LR
    A["Add Person (/people/add)"] -->|"Create user account link"| B["Users CRUD (/settings/users)"]
    B -->|"POST ?/create (server generates temp password)"| C["One-Time Password Modal"]
    C -->|"Admin shares temp password"| D["User signs in (/login)"]
    D -->|"mustChangePassword = true"| E["Change Password Step"]
    E -->|"POST /auth/change-password + re-login"| F{"Family Selection Needed?"}
    F -->|"Multi-family user or Global Admin (>=1 family)"| G["Choose Family / Global Admin"]
    F -->|"Single-family user or Global Admin (0 families)"| H["Enter App (/)"]
    G --> H
```

- **Outputs & Side Effects:**
  - Persists user, membership, person link, and `controllerAccess` in Spring Boot.
  - Disabling a user takes effect immediately on their next API request (`401`).
  - Resetting a password generates a new temporary password, clears any login lockout, and sets `mustChangePassword = true`.

---

## 5. Code & Verification

### File Map

| File                                                                        | Action                 | Purpose                                                                                                                                    |
| :-------------------------------------------------------------------------- | :--------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/types/api.ts`                                                      | `Modified`             | Added user management DTOs, `ControllerModule`, `AccessLevel`, `ChangePasswordRequest`, and `mustChangePassword`/lockout fields.           |
| `src/lib/server/api.ts`                                                     | `Modified`             | Added `changeOwnPassword`, `getUsers`, `getUserById`, `createUser`, `updateUser`, `deleteUser`, `resetUserPassword`, `unlockUser`.         |
| `src/lib/server/password-generator.ts`                                      | `Created`              | Server-side CSPRNG temporary password generator (`node:crypto`).                                                                           |
| `src/routes/login/+page.server.ts`                                          | `Modified`             | Added `changePassword` action, `mustChangePassword` handling, `423` lockout mapping, and global admin family selection with Global option. |
| `src/routes/login/+page.svelte`                                             | `Modified`             | Wired `ChangePasswordForm` step ahead of `FamilySelectionForm` and `LoginForm`.                                                            |
| `src/routes/login/_components/ChangePasswordForm.svelte`                    | `Created`              | Accessible first-login password change form with live validation hints and visibility toggles.                                             |
| `src/routes/login/_components/FamilySelectionForm.svelte`                   | `Modified`             | Added Global Administration radio option and subtitle for global admins.                                                                   |
| `src/routes/(app)/+layout.server.ts`                                        | `Modified`             | Checks `getCurrentUser` for all roles and redirects to `/login` if `mustChangePassword` is true.                                           |
| `src/routes/(app)/settings/users/user-access.ts`                            | `Created`              | Module access defaults, API serialization/hydration, equality check, and validation constants.                                             |
| `src/routes/(app)/settings/users/+page.server.ts`                           | `Created`              | Paged users loader, prefilled person resolver, and `create`/`update`/`toggleEnabled`/`resetPassword`/`unlock`/`delete` actions.            |
| `src/routes/(app)/settings/users/users-state.svelte.ts`                     | `Created`              | Svelte 5 rune state class for modals, form validation, dirty tracking, and enhance handlers.                                               |
| `src/routes/(app)/settings/users/+page.svelte`                              | `Created`              | Users CRUD page with Add/Edit, Temporary Password, Disable, Reset, and Delete modals.                                                      |
| `src/routes/(app)/settings/users/_components/UsersTable.svelte`             | `Created`              | Responsive zebra-striped user table/cards with role/status badges, role-gated actions, and pagination.                                     |
| `src/routes/(app)/settings/users/_components/UserFormModal.svelte`          | `Created`              | Standard CRUD Add/Edit user form modal.                                                                                                    |
| `src/routes/(app)/settings/users/_components/PersonPicker.svelte`           | `Created`              | Debounced family-scoped person search picker using `/people/api/search`.                                                                   |
| `src/routes/(app)/settings/users/_components/ModuleAccessEditor.svelte`     | `Created`              | 6-module access radio editor (`No access` / `Read` / `Read & write`) for `USER` role.                                                      |
| `src/routes/(app)/settings/users/_components/TemporaryPasswordModal.svelte` | `Created`              | One-time temporary password display modal with copy-to-clipboard button.                                                                   |
| `src/routes/(app)/people/add/+page.server.ts`                               | `Modified`             | Exposed `canManageUsers` flag for admins.                                                                                                  |
| `src/routes/(app)/people/add/+page.svelte`                                  | `Modified`             | Passed `canManageUsers` to `AddMemberView`.                                                                                                |
| `src/routes/(app)/people/add/add-member-state.svelte.ts`                    | `Modified`             | Preserved created person's opaque `urlId` in success banner state.                                                                         |
| `src/routes/(app)/people/add/_components/AddMemberView.svelte`              | `Modified`             | Added "Create user account for this person" CTA link in success banner for admins.                                                         |
| `src/routes/(app)/_components/AppSidebar.svelte`                            | `Modified`             | Added Settings → Users navigation item for admins.                                                                                         |
| `src/lib/i18n/messages.ts`                                                  | `Modified`             | Added complete `en` and `id` translations for users, first-login password change, and lockout errors.                                      |
| `src/test-mocks/app-forms.ts` & `vitest.config.ts`                          | `Created` / `Modified` | Added `$app/forms` mock alias for Vitest component tests.                                                                                  |
| `src/lib/server/__tests__/password-generator.test.ts`                       | `Created`              | Unit tests for temporary password generation.                                                                                              |
| `src/routes/(app)/settings/users/__tests__/*`                               | `Created`              | Unit & component tests for `user-access`, `UsersState`, and `UsersTable`.                                                                  |
| `src/routes/login/__tests__/*`                                              | `Created`              | Component tests for `ChangePasswordForm` and `FamilySelectionForm` (global admin + multi-family).                                          |
| `docs/USER_MANAGEMENT.md`                                                   | `Created`              | Module documentation for Users CRUD and login flow.                                                                                        |

### Verification

| Command / Check     | Result | Notes                                          |
| :------------------ | :----- | :--------------------------------------------- |
| `npm run check`     | `Pass` | `svelte-check found 0 errors and 0 warnings`   |
| `npm run lint`      | `Pass` | ESLint and Prettier check passed with 0 errors |
| `npm run build`     | `Pass` | Vite + SvelteKit production build succeeded    |
| `npm test -- --run` | `Pass` | 18/18 test files passed (83/83 tests)          |
