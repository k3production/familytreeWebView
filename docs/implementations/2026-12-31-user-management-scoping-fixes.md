# Implementation Record: User Management Context Scoping, Linked-Person Name & Input Binding Fixes

| Field            | Value                                                                                       |
| :--------------- | :------------------------------------------------------------------------------------------ |
| **Date**         | `2026-12-31`                                                                                |
| **Type**         | `Bug Fix` / `Guardrail`                                                                     |
| **Status**       | `Completed`                                                                                 |
| **Related Docs** | [USER_MANAGEMENT.md](../USER_MANAGEMENT.md), [CODING_STANDARD.md](../../CODING_STANDARD.md) |

---

## 1. Summary of Conversation

- **Original Request:** Address 7 issues found after the initial User Management implementation:
  1. Global Admin should be able to add any type of user; when a Global Admin switches into a family, they are treated as a Family Admin.
  2. Family Admin should not have access to Families.
  3. Additional Information as Family Admin applies only to the active family.
  4. Import applies only to an active family.
  5. Regular `USER` accounts must not see anything under Settings, with the entire Settings section omitted from the HTML (not just CSS-hidden).
  6. Remove the Full Name field in Add User because the linked person already has that information.
  7. Toggling Show Password in the login form cleared the typed username.
- **Clarifications & Feedback:** User asked to audit all other Svelte input bindings across the codebase for the same uncontrolled-binding bug, and to add the resulting rule to `CODING_STANDARD.md`.
- **Agreed Constraints:** Plan-first workflow; full audit of all `.svelte` input bindings; document in `CODING_STANDARD.md`, `docs/USER_MANAGEMENT.md`, and this implementation record.

---

## 2. Plan

1. **Context-Based Settings Scoping:**
   - Global Admin in Global Administration (`globalAdmin && activeFamilyId === null`): Families, Users (all roles), Additional Information (Global scope); no Import.
   - Family Admin or Global Admin inside a family (`activeFamilyId !== null`): Users (family-scoped), Additional Information (Family scope only), Import; no Families.
   - Regular `USER`: entire Settings section omitted via `{#if}` in `AppSidebar.svelte`, and all `/settings/*` routes return `403`.
2. **Global Admin Creating Any User Type & Derived Full Name:**
   - Add family selector in `UserFormModal.svelte` when Global Admin creates/edits `FAMILY_ADMIN` or `USER` from Global Administration, backed by `POST /settings/users/api/family-persons` (transient family-scoped token revoked immediately after search).
   - Remove the Full Name input in Add User for `USER` and `FAMILY_ADMIN`, deriving `fullName` server-side from the linked person (`getPersonById`). Keep Full Name only when adding a Global `ADMIN` (no linked person) and in Edit mode.
3. **Uncontrolled Input Binding Fixes & Coding Standard:**
   - Fix `LoginForm.svelte` (`username` / `password` state + `oninput` / `bind:value` + `update({ reset: false })`).
   - Fix `AppSidebar.svelte` (`<select name="familyId">` tracked with local `userSelectedFamily` + `onchange`).
   - Document the rule in `CODING_STANDARD.md` §1.
4. **Tests, Verification & Docs:**
   - Add tests for `LoginForm` show-password preservation, `AppSidebar` DOM omission/scoping, and `UsersState` Add User without Full Name + Global Admin family picker.

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                                                     | Decision                                                                                                                                                                | Rationale & Trade-offs                                                                                                     | Alternatives Considered                                                                          |
| :-------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| **Global Admin searching persons from Global Admin mode** | Added `POST /settings/users/api/family-persons` which exchanges for a transient `switchFamily` JWT, runs `searchPersons`, and revokes the transient token in `finally`. | Keeps the admin's session in Global Administration while respecting Spring Boot's family-scoped person search requirement. | Forcing Global Admin to switch into a family before creating non-admin users (rejected by user). |
| **Derived `fullName` on Add User**                        | Server fetches `getPersonById` for the linked person and sets `payload.fullName = person.fullName`.                                                                     | Authoritative, eliminates duplicate data entry, and prevents client tampering.                                             | Sending `personName` in a hidden form input.                                                     |
| **Preventing uncontrolled input resets**                  | Pair `value={derived}` with `oninput`/`onchange` writing to local `$state` (or `bind:value`), and add rule to `CODING_STANDARD.md`.                                     | Eliminates subtle Svelte 5 re-render resets on unrelated UI toggles (show password, sidebar accordions, submitting flags). | Uncontrolled DOM inputs with one-way `value={prop}`.                                             |

---

## 4. Business Process

- **Actors & Permissions:**
  - **Global Admin (Global Administration):** Manages Families, all Users (can create `ADMIN`, `FAMILY_ADMIN`, `USER` for any family), and Global Additional Info fields. Cannot access Import without entering a family.
  - **Family Admin / Global Admin inside a family:** Manages active-family Users (`FAMILY_ADMIN`/`USER`), Family Additional Info fields (`scope: 'FAMILY'` enforced), and Family Import. Cannot access Families (`403`).
  - **Regular `USER`:** Settings module is completely omitted from rendered HTML; all `/settings/*` routes return `403`.
- **Add User Flow:**
  - For `USER` / `FAMILY_ADMIN`: admin picks target family (if in Global Administration) → searches & links person → enters username/optional email/module access → submits. Server derives `fullName` from the linked person and generates a one-time temporary password.
  - For `ADMIN`: admin enters username, Full Name, and optional email → submits.

---

## 5. Code & Verification

### File Map

| File                                                                                          | Action                 | Purpose                                                                                                                                                                                    |
| :-------------------------------------------------------------------------------------------- | :--------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CODING_STANDARD.md`                                                                          | `Modified`             | Added guardrail banning one-way `value={prop}` on interactive inputs without `bind:value` or `oninput`/`onchange`.                                                                         |
| `src/routes/login/_components/LoginForm.svelte`                                               | `Modified`             | Preserved typed `username` and `password` across Show/Hide Password toggles and failed submits.                                                                                            |
| `src/routes/(app)/_components/AppSidebar.svelte`                                              | `Modified`             | Enforced context-based Settings visibility (omitting Settings HTML for `USER`, Families in family context, Import in Global Admin) and fixed `<select name="familyId">` binding.           |
| `src/routes/(app)/+layout.server.ts`                                                          | `Modified`             | Scoped `canAccessImport` to admin roles inside an active family.                                                                                                                           |
| `src/routes/(app)/settings/families/+page.server.ts`                                          | `Modified`             | Restricted Families management strictly to Global Administration (`globalAdmin && activeFamilyId === null`).                                                                               |
| `src/routes/(app)/settings/additional-information/+page.server.ts`                            | `Modified`             | Computed `effectiveIsGlobalAdmin` (`globalAdmin && activeFamilyId === null`) and forced `scope: 'FAMILY'` in family context.                                                               |
| `src/routes/(app)/settings/additional-information/_components/AdditionalInfoFormModal.svelte` | `Modified`             | Hidden scope selector and forced `FAMILY` scope when acting as Family Admin.                                                                                                               |
| `src/routes/(app)/settings/import/+page.server.ts`                                            | `Modified`             | Restricted Import to admins within an active family (`403` for `USER` or Global Administration).                                                                                           |
| `src/routes/(app)/settings/users/api/family-persons/+server.ts`                               | `Created`              | Transient family-scoped person search BFF endpoint for Global Admin creating family users.                                                                                                 |
| `src/routes/(app)/settings/users/+page.server.ts`                                             | `Modified`             | Treated Global Admin inside a family as Family Admin; allowed Global Admin in Global Administration to add any role with family picker; derived `fullName` from linked person on `create`. |
| `src/routes/(app)/settings/users/users-state.svelte.ts`                                       | `Modified`             | Added `isGlobalAdminContext`, `formFamilyId`, `requiresFamilyPicker`, and `requiresFullNameInput`.                                                                                         |
| `src/routes/(app)/settings/users/_components/PersonPicker.svelte`                             | `Modified`             | Supported optional `familyId` targeting `/settings/users/api/family-persons`.                                                                                                              |
| `src/routes/(app)/settings/users/_components/UserFormModal.svelte`                            | `Modified`             | Added Family dropdown for Global Admin creating non-admin users; removed Full Name input on Add for person-linked roles.                                                                   |
| `src/routes/(app)/settings/users/+page.svelte`                                                | `Modified`             | Wired `isGlobalAdminContext` and `families` to `UsersState`, `UsersTable`, and `UserFormModal`.                                                                                            |
| `src/lib/i18n/messages.ts`                                                                    | `Modified`             | Added `users.form.familyLabel` and `users.form.familyPlaceholder` (`en` and `id`).                                                                                                         |
| `src/test-mocks/app-state.ts` & `vitest.config.ts`                                            | `Created` / `Modified` | Added `$app/state` Vitest mock for sidebar tests.                                                                                                                                          |
| `src/routes/(app)/_components/__tests__/AppSidebar*.{svelte,ts}`                              | `Created`              | Component tests verifying Settings HTML omission for `USER` and context scoping.                                                                                                           |
| `src/routes/login/__tests__/LoginSteps*.{svelte,ts}`                                          | `Modified`             | Added test verifying `LoginForm` preserves username & password on Show Password toggle.                                                                                                    |
| `src/routes/(app)/settings/users/__tests__/users-state.test.ts`                               | `Modified`             | Updated tests for derived Full Name and Global Admin family picker.                                                                                                                        |
| `docs/USER_MANAGEMENT.md`                                                                     | `Modified`             | Updated role/context matrix and Add User rules.                                                                                                                                            |

### Verification

| Command / Check     | Result | Notes                                        |
| :------------------ | :----- | :------------------------------------------- |
| `npm run check`     | `Pass` | `svelte-check found 0 errors and 0 warnings` |
| `npm run lint`      | `Pass` | ESLint and Prettier passed with 0 errors     |
| `npm run build`     | `Pass` | Production build succeeded                   |
| `npm test -- --run` | `Pass` | 19/19 test files passed (88/88 tests)        |
