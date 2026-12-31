# Implementation Record: Change Requests Admin Approval Module & Pending Badge

| Field            | Value                                       |
| :--------------- | :------------------------------------------ |
| **Date**         | `2026-12-31`                                |
| **Type**         | `Feature`                                   |
| **Status**       | `Completed`                                 |
| **Related Docs** | [CHANGE_REQUESTS.md](../CHANGE_REQUESTS.md) |

---

## 1. Summary of Conversation

- **Original Request:** Integrate the newly added Spring Boot change-request approval backend (`/change-requests/**`) into the web app.
- **Clarifications & Feedback:**
  1. **Change Requests** must be a **separate top-level module** in the sidebar, shown **only for admins** (omitted from HTML for regular `USER` accounts).
  2. Include a **notification badge** on the Change Requests sidebar button showing when there are pending changes needing approval.
- **Agreed Constraints:** Plan-first workflow; strict server-side admin gating (`FAMILY_ADMIN` or Global `ADMIN` with an active family); full `en` + `id` i18n; BFF projection and `no-store` staged photo proxying.

---

## 2. Plan

1. Add `ChangeRequestResponse`, `ReviewChangeRequestRequest`, `MutationOutcome<T>`, `apiRequestWithStatus`, and change-request API methods in `src/lib/types/api.ts` and `src/lib/server/api.ts`.
2. Update `/people/api/**` BFF mutation endpoints and `person-detail-state.svelte.ts` / `PersonDetailView.svelte` to handle HTTP `202 Accepted` pending-approval responses cleanly.
3. Build `/change-requests` (`+page.server.ts`, `+page.svelte`, `change-requests-state.svelte.ts`, `change-request-helpers.ts`, `ChangeRequestsTable.svelte`, `ChangeRequestDetailModal.svelte`, `ReviewChangeRequestModal.svelte`, and `/change-requests/api/[id]/staged-photo/+server.ts`).
4. Wire the standalone **Change Requests** sidebar module with the live `pendingChangeRequestCount` badge from `(app)/+layout.server.ts`, add `en` + `id` i18n keys, add Vitest tests, verify build/lint/check, and document.

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                              | Decision                                                                                                                                 | Rationale & Trade-offs                                                                                                                                          | Alternatives Considered                  |
| :--------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------- |
| **Detecting queued edits (`202`)** | Added `apiRequestWithStatus` + `MutationOutcome<T>` in `src/lib/server/api.ts` and `pendingApprovalResponse` in `src/lib/server/bff.ts`. | Cleanly separates immediate mutations (`200`/`201`/`204`) from approval-queued edits (`202`) without breaking existing admin flows or exposing raw Spring DTOs. | Guessing from response body shape alone. |
| **Pending notification badge**     | Query `GET /change-requests?status=PENDING&page=0&size=1` in `(app)/+layout.server.ts` for family admins and read `totalElements`.       | Minimal payload (1 item), SSR-safe, zero polling, and automatically updates after Approve/Reject/Cancel via SvelteKit form `update()`.                          | Separate client-side polling endpoint.   |

---

## 4. Business Process

- **Actors & Permissions:**
  - **Regular `USER`:** Submits person/photo/relationship edits; when backend queues them (`202`), sees a pending-approval confirmation banner. Cannot see or access `/change-requests` (`403`).
  - **Family Admin / Global Admin inside a family:** Sees the **Change Requests** module in the sidebar with a live pending count badge; filters requests by status/type, inspects proposed changes & staged photos, and approves, rejects (with optional comment), or cancels pending requests.

---

## 5. Code & Verification

### File Map

| File                                                                                     | Action                 | Purpose                                                                                                                        |
| :--------------------------------------------------------------------------------------- | :--------------------- | :----------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/types/api.ts`                                                                   | `Modified`             | Added `ChangeRequestType`, `ChangeRequestStatus`, `ChangeRequestResponse`, `ReviewChangeRequestRequest`, `MutationOutcome<T>`. |
| `src/lib/server/api.ts`                                                                  | `Modified`             | Added `apiRequestWithStatus`, `202`-aware mutation helpers, and Change Request CRUD/review/staged-photo API functions.         |
| `src/lib/server/bff.ts`                                                                  | `Modified`             | Added `pendingApprovalResponse` helper returning HTTP `202`.                                                                   |
| `src/routes/(app)/people/api/**/+server.ts`                                              | `Modified`             | Forwarded `202 Accepted` pending-approval payloads on person, photo, and relationship mutations.                               |
| `src/routes/(app)/people/add/people-api.ts`                                              | `Modified`             | Added `PendingApprovalResult` and `isPendingApprovalResult`.                                                                   |
| `src/routes/(app)/people/[id]/person-detail-state.svelte.ts` & `PersonDetailView.svelte` | `Modified`             | Handled `202` outcomes without overwriting live view state and displayed pending-approval banner.                              |
| `src/routes/(app)/change-requests/**`                                                    | `Created`              | Admin-only Change Requests module, staged photo proxy, filterable table, detail & review modals.                               |
| `src/routes/(app)/+layout.server.ts`, `+layout.svelte`, `_components/AppSidebar.svelte`  | `Modified`             | Added standalone Change Requests sidebar module with live `pendingChangeRequestCount` badge.                                   |
| `src/lib/i18n/messages.ts`                                                               | `Modified`             | Added `en` and `id` translations for Change Requests and pending-approval banner.                                              |
| `src/routes/(app)/change-requests/__tests__/*` & `AppSidebar.test.ts`                    | `Created` / `Modified` | Unit & component tests for payload extraction, table action gating, and sidebar module/badge visibility.                       |
| `docs/CHANGE_REQUESTS.md`                                                                | `Created`              | Module documentation.                                                                                                          |

### Verification

| Command / Check     | Result | Notes                                        |
| :------------------ | :----- | :------------------------------------------- |
| `npm run check`     | `Pass` | `svelte-check found 0 errors and 0 warnings` |
| `npm run lint`      | `Pass` | Prettier and ESLint passed with 0 errors     |
| `npm run build`     | `Pass` | Production build succeeded                   |
| `npm test -- --run` | `Pass` | 21/21 test files passed (92/92 tests)        |
