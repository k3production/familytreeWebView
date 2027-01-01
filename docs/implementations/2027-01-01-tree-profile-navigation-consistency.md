# Implementation Record: Tree & Profile Navigation Flow Consistency (Step 1)

| Field            | Value                                                                                              |
| :--------------- | :------------------------------------------------------------------------------------------------- |
| **Date**         | `2027-01-01`                                                                                       |
| **Type**         | `Feature` / `Refactor`                                                                             |
| **Status**       | `Completed`                                                                                        |
| **Related Docs** | [docs/FAMILY_TREE_CHART.md](../FAMILY_TREE_CHART.md), [docs/PEOPLE_MODULE.md](../PEOPLE_MODULE.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:** Change the Tree View navigation flow so that when navigating from a Person Profile (`/people/[id]`) to Tree View (`/tree/[id]`), users are not limited to returning only to Search—they can also navigate back to the Profile, while keeping common functions consistent across pages.
- **Clarifications & Feedback:**
  - Consistency must apply to all common functions across pages (return navigation, view switching, header button ergonomics, and breadcrumbs).
  - The user also asked about Chart-as-PDF printing options and requested splitting the full plan into **2 separate steps / 2 commits**:
    - **Step 1 (this record):** Everything except print-related changes.
    - **Step 2 (next commit):** Shared Print PDF helper and Tree View Print Options (Classic Data Printout vs. Chart as PDF).
- **Agreed Constraints:** Follow `AGENTS.md`, `UI_UX_STANDARD.md`, and `SECURITY_STANDARD.md` (no PII in URLs, opaque IDs only, localized `en`/`id` labels, `≥ 48×48px` responsive header buttons).

---

## 2. Plan

1. Add `en` and `id` i18n keys (`common.backToSearch`, `tree.backToProfile`, `tree.viewProfile`) in `src/lib/i18n/messages.ts`.
2. Update `/people/[id]` to pass `?from=profile` when opening Tree View, add **Back to Search** in the header, and align header actions to a consistent order and responsive `sr-only sm:not-sr-only` + `title` pattern.
3. Update `/tree/[id]` (`+page.server.ts`, `+page.svelte`, `tree-state.svelte.ts`, `TreeView.svelte`) to parse `from=profile`, preserve it across depth changes, Full Family view, and returning to the focused person, clear it when re-centering on another relative, and render **Back to Search** + **Back to Profile / View Profile** targeting `focusPersonId ?? rootPersonId`.
4. Localize and mark the `tree` breadcrumb segment non-linkable in `AppHeader.svelte`.
5. Add/update unit and component tests, update module documentation, and verify with `npm run test`, `npm run check`, `npm run lint`, and `npm run build`.

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                            | Decision                                                       | Rationale & Trade-offs                                                                                                                                           | Alternatives Considered                                                                                         |
| :------------------------------- | :------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------- |
| **Profile origin tracking**      | Non-PII query flag `?from=profile`                             | Stateless, bookmark/refresh-safe, requires no `sessionStorage`, and keeps URLs free of PII.                                                                      | `history.back()` (unpredictable after depth/Full Family navigation); `sessionStorage` (loses sync across tabs). |
| **Target person on Tree header** | `focusPersonId ?? tree.rootPersonId`                           | In Full Family view, returns to the original focused person rather than the top ancestor; after re-centering on another relative, opens that relative's profile. | Always `rootPersonId` (would take users to a distant ancestor after clicking Full Family).                      |
| **Responsive header buttons**    | `min-h-12 min-w-12` with `sr-only sm:not-sr-only` + `title`    | Matches `UI_UX_STANDARD.md` §3 and prevents cramped multi-row header button wrapping on smartphones.                                                             | Always showing full text labels on `< sm`.                                                                      |
| **Tree breadcrumb**              | Map `tree` → `tree.heading` and add to `NON_LINKABLE_SEGMENTS` | Prevents clicking `Tree` in breadcrumbs from navigating to a non-existent `/tree` 404 route and localizes it in both `en` and `id`.                              | Leaving `tree` unmapped (broken link + English-only).                                                           |

---

## 4. Business Process

- **Actors & Permissions:** Authenticated users with an active family context viewing Person Profiles (`/people/[id]`) or Family Trees (`/tree/[id]`).
- **Trigger & Inputs:** Clicking **View Family Tree** from Profile (`/tree/[opaqueId]?from=profile`) or **View tree** from Search (`/tree/[opaqueId]`).
- **End-to-End Flow:**
  1. From `/people/[id]`, clicking **Back to Search** navigates to `/people/search`; clicking **View Family Tree** navigates to `/tree/[id]?from=profile`.
  2. On `/tree/[id]`, the header displays **Back to Search** and **Back to Profile** (when `from=profile`) or **View Profile** (otherwise), linking to `/people/[focusPersonId ?? rootPersonId]`.
  3. Changing Up/Down depth, switching to **Full Family**, or clicking **Return to Starting Person** preserves `from=profile`. Re-centering on a different relative clears `from=profile` so the label becomes **View Profile**.
- **Outputs & Side Effects:** Consistent header actions and valid localized breadcrumbs across Profile and Tree pages; no backend state mutations.

```mermaid
flowchart LR
    Search["/people/search"] -->|"Open Profile"| Profile["/people/[id]"]
    Search -->|"View tree"| TreeSearch["/tree/[id]"]
    Profile -->|"Back to Search"| Search
    Profile -->|"View Family Tree (?from=profile)"| TreeProfile["/tree/[id]?from=profile"]
    TreeProfile -->|"Back to Profile (focus ?? root)"| Profile
    TreeProfile -->|"Back to Search"| Search
    TreeSearch -->|"View Profile (focus ?? root)"| Profile
    TreeSearch -->|"Back to Search"| Search
```

---

## 5. Code & Verification

### File Map

| File                                                               | Action     | Purpose                                                                                                    |
| :----------------------------------------------------------------- | :--------- | :--------------------------------------------------------------------------------------------------------- |
| `src/lib/i18n/messages.ts`                                         | `Modified` | Added `common.backToSearch`, `tree.backToProfile`, and `tree.viewProfile` in `en` and `id`.                |
| `src/routes/(app)/people/[id]/+page.svelte`                        | `Modified` | Appended `?from=profile` when navigating from Profile to Tree View.                                        |
| `src/routes/(app)/people/[id]/_components/PersonDetailView.svelte` | `Modified` | Added **Back to Search** and standardized header action order and responsive labels.                       |
| `src/routes/(app)/tree/[id]/+page.server.ts`                       | `Modified` | Parsed `from === 'profile'` and returned `fromProfile`.                                                    |
| `src/routes/(app)/tree/[id]/+page.svelte`                          | `Modified` | Wired `fromProfile` into `TreePageState` and preserved `?from=profile` in `onNavigateTree`.                |
| `src/routes/(app)/tree/[id]/tree-state.svelte.ts`                  | `Modified` | Added `fromProfile`, `profileTargetPersonId`, and origin preservation/reset rules across tree navigations. |
| `src/routes/(app)/tree/[id]/_components/TreeView.svelte`           | `Modified` | Added **Back to Profile / View Profile** alongside **Back to Search** with consistent header styling.      |
| `src/routes/(app)/_components/AppHeader.svelte`                    | `Modified` | Localized `tree` breadcrumb segment and marked it non-linkable.                                            |
| `src/routes/(app)/people/[id]/__tests__/PersonDetailView.test.ts`  | `Modified` | Added header order & **Back to Search** test.                                                              |
| `src/routes/(app)/tree/[id]/__tests__/TreeViewHeader.test.ts`      | `Created`  | Added tests for Tree header links and `TreePageState` `fromProfile` transitions.                           |
| `src/routes/(app)/tree/[id]/__tests__/TreeViewTestHost.svelte`     | `Created`  | Test host for `TreeView` header tests.                                                                     |
| `src/routes/(app)/_components/__tests__/AppHeader.test.ts`         | `Created`  | Added tests for localized non-linkable `/tree/[id]` breadcrumbs.                                           |
| `src/routes/(app)/_components/__tests__/AppHeaderTestHost.svelte`  | `Created`  | Test host for `AppHeader` tests.                                                                           |
| `docs/FAMILY_TREE_CHART.md`                                        | `Modified` | Documented `?from=profile`, consistent header actions, and `tree` breadcrumb behavior.                     |
| `docs/PEOPLE_MODULE.md`                                            | `Modified` | Documented consistent Profile header actions and non-linkable `tree` breadcrumb.                           |

### Key Implementation Notes

- `?from=profile` is strictly a boolean UI navigation hint containing no PII or identifiers.
- `TreeView` and `PersonDetailView` now share identical header action ordering (`Back to Search` → View Switch → Export/Print → Primary Action) and responsive `min-h-12 min-w-12` icon-button ergonomics.

### Verification

| Command / Check | Result | Notes                                                              |
| :-------------- | :----- | :----------------------------------------------------------------- |
| `npm run test`  | `Pass` | 30/30 test files passed (139/139 tests, including new unit tests). |
| `npm run check` | `Pass` | 0 errors, 0 warnings (`svelte-check`).                             |
| `npm run lint`  | `Pass` | Prettier and ESLint passed with 0 issues.                          |
| `npm run build` | `Pass` | Production build succeeded cleanly.                                |
