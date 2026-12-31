# Change Requests & Admin Approval Module

Documents the standalone admin-only **Change Requests** module (`/change-requests`), pending-approval notification badge, and `202 Accepted` handling across person and relationship mutations.

---

## 1. Routes & Access Control

| Route                                    | Allowed Actors                                           | Purpose                                                                                                                               |
| :--------------------------------------- | :------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| `/change-requests`                       | `FAMILY_ADMIN`, Global `ADMIN` (inside an active family) | Filter, inspect, approve, reject (with optional comment), or cancel change requests for the active family.                            |
| `/change-requests/api/[id]/staged-photo` | `FAMILY_ADMIN`, Global `ADMIN` (inside an active family) | Streams staged photo binaries for pending `PHOTO_UPLOAD` requests with `Cache-Control: private, no-store` and same-origin validation. |

- Regular `USER` accounts and Global `ADMIN` without an active family do not see the **Change Requests** module in the sidebar (omitted from DOM/HTML) and receive `403` on direct navigation.

---

## 2. Pending Notification Badge

- `(app)/+layout.server.ts` fetches `GET /change-requests?status=PENDING&page=0&size=1` when `isFamilyAdminContext` is true and passes `pendingChangeRequestCount` (`totalElements`) to `AppSidebar.svelte`.
- When `pendingChangeRequestCount > 0`, the **Change Requests** sidebar button displays a high-contrast numeric pill (`99+` cap) paired with accessible screen-reader text (`N pending approvals`).
- Approving, rejecting, or cancelling a request triggers `use:enhance` `update()`, refreshing the layout count automatically.

---

## 3. Handling `202 Accepted` in Person & Relationship Flows

- When a regular `USER` submits an edit (`PUT /persons/{id}`, `DELETE /persons/{id}`, photo upload/delete, or parent-child/partnership mutation) that requires administrator approval, Spring Boot returns HTTP `202 Accepted` with a `ChangeRequestResponse`.
- `src/lib/server/api.ts` (`apiRequestWithStatus`) detects `202` and returns `{ applied: false, changeRequest }`, which the `/people/api/**` BFF routes forward as HTTP `202` `{ pendingApproval: true, changeRequestId, requestType }`.
- `PersonDetailState` detects `isPendingApprovalResult` so the live record is not overwritten with unapplied changes and displays a localized _"Your change has been submitted for administrator approval"_ banner.
