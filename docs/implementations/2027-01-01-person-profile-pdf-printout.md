# Implementation Record: Person Profile PDF Printout

| Field            | Value                                        |
| :--------------- | :------------------------------------------- |
| **Date**         | `2027-01-01`                                 |
| **Type**         | `Feature`                                    |
| **Status**       | `Completed`                                  |
| **Related Docs** | [docs/PEOPLE_MODULE.md](../PEOPLE_MODULE.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:** Add a Print button on the person profile page that calls the backend print method (`GET /persons/{personId}/printout`) and produces a PDF file.
- **Clarifications & Feedback:** User confirmed direct PDF download (`download directly, please proceed`).
- **Agreed Constraints:** Follow BFF security boundaries (opaque person IDs, `assertSameOrigin`, auth & active-family checks, `Cache-Control: private, no-store`, non-PII filename), immediate loading/pending feedback, bilingual `en` + `id` translations, and full verification.

---

## 2. Plan

1. Add `fetchPersonPrintoutPdf` to `src/lib/server/api.ts` calling `GET /persons/{personId}/printout` (`Accept: application/pdf`, `30s` timeout).
2. Create authenticated BFF proxy `src/routes/(app)/people/[id]/printout/+server.ts` decoding opaque `params.id`, validating same-origin/auth/active-family, clamping optional `up`/`down` depths, and streaming `application/pdf` with `attachment; filename="family-tree-printout.pdf"` and `Cache-Control: private, no-store`.
3. Add **Print PDF** (`bi-printer`) button with pending state and error alert to `PersonDetailView.svelte`, wired to a direct Blob download handler in `people/[id]/+page.svelte`.
4. Add `en` and `id` i18n keys, add component tests in `PersonDetailView.test.ts`, and run verification (`format`, `test`, `check`, `lint`, `build`).

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                      | Decision                                                           | Rationale & Trade-offs                                                                                                                       | Alternatives Considered                                                       |
| :------------------------- | :----------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------- |
| **Download Delivery**      | `fetch` Blob + temporary `<a download="family-tree-printout.pdf">` | Works reliably across desktop & mobile without popup blockers, supports pending spinner & error banner, and handles `401` redirects cleanly. | Opening `window.open` to `/printout` (blocked on mobile, no loading/error UI) |
| **URL & Filename Privacy** | Opaque `[id]` route + generic `family-tree-printout.pdf` filename  | Complies with `SECURITY_STANDARD.md` §3 (no numeric IDs or person PII in URLs or response headers).                                          | Person name in filename (leaks PII into browser download history/headers)     |

---

## 4. Business Process

- **Actors & Permissions:** Authenticated users with an active family context viewing `/people/[id]`.
- **End-to-End Flow:**
  1. User clicks **Print PDF** in the profile header.
  2. Button enters a disabled pending state (`Generating PDF...`) while fetching `/people/[opaqueId]/printout?download=true`.
  3. SvelteKit BFF validates same-origin, auth, active family, and opaque token, proxies `GET /persons/{personId}/printout?download=true` to Spring Boot, and streams the PDF with `Cache-Control: private, no-store`.
  4. Browser downloads `family-tree-printout.pdf` and revokes the temporary object URL; on `401`, user is redirected to `/login`; on other errors, a localized dismissible error alert is shown.

---

## 5. Code & Verification

### File Map

| File                                                                 | Action     | Purpose                                                                                             |
| :------------------------------------------------------------------- | :--------- | :-------------------------------------------------------------------------------------------------- |
| `src/lib/server/api.ts`                                              | `Modified` | Added `fetchPersonPrintoutPdf` (`GET /persons/{personId}/printout`, `30s` timeout)                  |
| `src/routes/(app)/people/[id]/printout/+server.ts`                   | `Created`  | Authenticated, same-origin BFF PDF proxy using opaque person IDs and hardened headers               |
| `src/routes/(app)/people/[id]/_components/PersonDetailView.svelte`   | `Modified` | Added **Print PDF** header button with pending spinner and dismissible error alert                  |
| `src/routes/(app)/people/[id]/+page.svelte`                          | `Modified` | Implemented `handlePrint` direct PDF Blob download and `401` redirect handling                      |
| `src/lib/i18n/messages.ts`                                           | `Modified` | Added `people.detail.print`, `people.detail.printing`, and `people.detail.printError` (`en` + `id`) |
| `src/routes/(app)/people/[id]/__tests__/PersonDetailTestHost.svelte` | `Modified` | Forwarded `onOpenTree` and `onPrint` props                                                          |
| `src/routes/(app)/people/[id]/__tests__/PersonDetailView.test.ts`    | `Modified` | Added component test for Print PDF pending state and error handling                                 |

### Verification

| Command / Check | Result | Notes                                                                           |
| :-------------- | :----- | :------------------------------------------------------------------------------ |
| `npm run test`  | `Pass` | 28/28 test files passed (129/129 tests), including Print PDF pending/error test |
| `npm run check` | `Pass` | `svelte-check` found 0 errors and 0 warnings                                    |
| `npm run lint`  | `Pass` | Prettier formatting and ESLint passed with 0 errors and 0 warnings              |
| `npm run build` | `Pass` | Production SSR + client build succeeded cleanly                                 |
