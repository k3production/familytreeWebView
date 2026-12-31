# User Management & Login Flow Module

Documents the `/settings/users` CRUD module, temporary password lifecycle, role/module access rules, and multi-step login flow in `familytreeWebView`.

---

## 1. Routes & Access Control

| Route             | Allowed Actors                 | Purpose                                                                                                                               |
| :---------------- | :----------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| `/settings/users` | `ADMIN`, `FAMILY_ADMIN`        | Paged user list, Add/Edit user, Reset password, Disable/Enable, Unlock, and Delete (`ADMIN` only).                                    |
| `/login`          | Unauthenticated / pending auth | Sign in → Forced password change (if `mustChangePassword`) → Family selection (multi-family users and global admins with ≥ 1 family). |

Every `+page.server.ts` `load` and form `action` verifies the caller's role server-side and proxies requests to Spring Boot via `src/lib/server/api.ts`.

---

## 2. Roles, Family Scope & Safeguards

- **Context-based effective role:**
  - **Global Admin in Global Administration (`globalAdmin && activeFamilyId === null`):** Access to **Families**, **Users** (can add `ADMIN`, `FAMILY_ADMIN`, or `USER` for any family, and delete users), and **Additional Information** (Global scope). No **Import**.
  - **Family Admin (`role === 'FAMILY_ADMIN'`) or Global Admin inside a family (`globalAdmin && activeFamilyId !== null`):** Acts as **Family Admin** for the active family — access to **Users** (`FAMILY_ADMIN`/`USER` in active family, disable/enable/reset/unlock, no delete), **Additional Information** (`FAMILY` scope only), and **Import**. No **Families** (`403`).
  - **Regular `USER`:** Entire Settings module is omitted from rendered HTML (`{#if}`), and all `/settings/*` routes return `403`.

| Role                   | Can Be Created By                                               | Linked Person                                 | Full Name on Add                       | Module Access                            |
| :--------------------- | :-------------------------------------------------------------- | :-------------------------------------------- | :------------------------------------- | :--------------------------------------- |
| `ADMIN` (Global Admin) | Global Admin (Global Administration)                            | Not allowed (omitted)                         | Entered manually                       | Full access (automatic)                  |
| `FAMILY_ADMIN`         | Global Admin (with family picker) or Family Admin (active fam.) | Required (opaque `urlId` decoded server-side) | Derived server-side from linked person | Full access in active family (automatic) |
| `USER`                 | Global Admin (with family picker) or Family Admin (active fam.) | Required (opaque `urlId` decoded server-side) | Derived server-side from linked person | Configurable per module                  |

- **Delete vs. Disable:** Only Global Admin in Global Administration can permanently delete users (`DELETE /users/{id}`). Family Admin context uses **Disable / Enable** (`PUT /users/{id}` with `enabled` toggled).
- **Read-only accounts for Family Admin:** Global admins and multi-family accounts are displayed read-only to Family Admins (backend returns `403`).
- **Last active admin guard:** Disabling, demoting, or deleting the last active Global `ADMIN` returns `400` and is surfaced with a localized error message.

---

## 3. Default Module Access for `USER`

When creating a `USER`, the form defaults to:

| Module             | Default Level | Capability                                         |
| :----------------- | :------------ | :------------------------------------------------- |
| `PERSON`           | `READ_WRITE`  | Search, view, add, and edit people in the family   |
| `RELATIONSHIP`     | `READ_WRITE`  | Manage parent-child and spouse links in the family |
| `TREE`             | `READ`        | View the family tree chart                         |
| `PERSON_PII`       | `NONE`        | Unmasked living PII read/write                     |
| `PHOTO`            | `NONE`        | View/upload/delete photos                          |
| `ADDITIONAL_FIELD` | `NONE`        | View/manage custom field definitions               |

Modules set to `NONE` are omitted from `controllerAccess` when sent to Spring Boot.

---

## 4. Add Person → Add User Flow

1. After an admin creates a person on `/people/add`, the success banner displays a **Create user account for this person** link pointing to `/settings/users?new=1&personId=<opaque-urlId>`.
2. `/settings/users` decodes `personId` for the active family, fetches the person's full name server-side, and opens the **Add User** modal pre-linked to that person.
3. Admins can also link any existing person in the active family directly from the **Add User** or **Edit User** modal using the debounced `PersonPicker` (`/people/api/search`).

---

## 5. Temporary Passwords & First-Login Flow

1. **Creation / Reset:** The BFF generates a 16-character random password via `src/lib/server/password-generator.ts` (`node:crypto` `randomInt`) and returns it once in the form action response. `TemporaryPasswordModal` displays it with a Copy button and a one-time warning.
2. **First Login:** When `POST /auth/login` returns `mustChangePassword: true`, the BFF stores the token in `pending_auth_token` (HttpOnly, path `/login`) and renders `ChangePasswordForm.svelte` instead of setting the app session cookie.
3. **Password Update:** Submitting the form calls `POST /auth/change-password`, re-authenticates with the new password to obtain a fresh JWT, and proceeds to family selection (if needed) or `/`.
4. **Family Selection at Login:**
   - **Global `ADMIN` with ≥ 1 family:** Always sees the family selector with **Global Administration** (no family) as the default option alongside all families.
   - **Global `ADMIN` with 0 families:** Enters Global Administration directly.
   - **Multi-family non-admin user:** Must pick one of their families.
   - **Single-family non-admin user:** Auto-selects their only family.
