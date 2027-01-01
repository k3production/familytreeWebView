# Implementation Record: Person Detail Sibling Badges, Reordering & Spouse Grouping

| Field            | Value                                        |
| :--------------- | :------------------------------------------- |
| **Date**         | `2027-01-01`                                 |
| **Type**         | `Feature`                                    |
| **Status**       | `Completed`                                  |
| **Related Docs** | [docs/PEOPLE_MODULE.md](../PEOPLE_MODULE.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:** Update the Person Details page (`/people/[id]`) with six items: (1) change the Indonesian Siblings group label to `Saudara`, (2) show three sibling type badges (`Sibling` / `Saudara Kandung`, `Paternal Half Sibling` / `Saudara seayah`, `Maternal Half Sibling` / `Saudara seibu`), (3) move Partnerships before Children, (4) group half-siblings by partner, (5) group children from multiple spouses by spouse, and (6) investigate cross-screen dismissed suggestion persistence and stepchild notifications.
- **Clarifications & Feedback:** Discussed whether item 6 required a backend update and provided an agent-ready backend requirement for persistent dismissed suggestions. User confirmed to implement **items 1–5 only** and skip item 6.
- **Agreed Constraints:** Keep existing single-spouse/full-sibling views clean (flat list when no half-siblings exist and when there is at most one spouse/co-parent), maintain read-only & edit-mode parity, and follow all Svelte 5, i18n, and accessibility standards.

---

## 2. Plan

1. Update `people.detail.siblings.title` in `src/lib/i18n/messages.ts` (`id`) from `Saudara Kandung` to `Saudara`, and add localized keys for all sibling badge types and sibling/children group headers (`en` and `id`).
2. Extend `ProjectedPersonSibling` (`siblingType`, `sharedParent`, `otherParent`) and `ProjectedPersonParentChild` (`otherParent`) in `src/lib/types/people.ts`.
3. In `src/routes/(app)/people/[id]/+page.server.ts`, classify siblings (`FULL`, `PATERNAL_HALF`, `MATERNAL_HALF`, `HALF`), fetch `getPersonParents` for half-siblings (to resolve the other parent) and for children (to resolve co-parents), and pass pre-fetched `childParentsByChildId` into `loadRelationshipSuggestions` to avoid duplicate backend calls.
4. Update `PersonDetailState` and `PersonDetailView.svelte` to reorder **Partnerships** before **Children**, render sibling type badges on every sibling row, group half-siblings by partner when half-siblings exist, and group children by spouse when multiple partnerships or distinct co-parents exist (with an unsaved group for newly added rows in edit mode).
5. Add unit/component tests in `PersonDetailView.test.ts` (and locale support in `PersonDetailTestHost.svelte`), run verification commands, and update module documentation.

- **Deviations from Plan:** Replaced local `Map`/`Set` in `person-detail-state.svelte.ts` grouping getters with plain `Record` objects to satisfy `svelte/prefer-svelte-reactivity`.

---

## 3. Decisions & Reasons

| Topic                        | Decision                                                                                        | Rationale & Trade-offs                                                                                         | Alternatives Considered                                        |
| :--------------------------- | :---------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------- |
| **Half-sibling Lookup**      | Fetch `getPersonParents` only for half-siblings in `+page.server.ts`                            | Avoids extra backend calls when a person only has full siblings while accurately resolving each partner group. | Fetching parents for every sibling unconditionally             |
| **Child Co-Parent Sharing**  | Reuse `childParentsByChildId` fetched in `+page.server.ts` inside `loadRelationshipSuggestions` | Eliminates duplicate `GET /persons/{childId}/parents` calls while ensuring read-only users also see groupings. | Fetching child parents separately for display and suggestions  |
| **Edit-Mode Child Grouping** | Place newly added unsaved child rows into a `New children (unsaved)` group                      | Keeps existing children anchored to their spouse groups during editing and refreshes co-parents after Save.    | Flattening the entire Children section when entering edit mode |

---

## 4. Business Process

- **Actors & Permissions:** All authenticated users with access to `/people/[id]` see the updated section order, sibling badges, half-sibling partner groupings, and multi-spouse children groupings. Users with write permissions can still edit children and partnerships seamlessly in Edit mode.
- **End-to-End Flow:**
  1. Server load resolves parents, siblings (with half-sibling other parents), partnerships, and children (with co-parents).
  2. Relationships render in order: **Parents** → **Siblings (`Saudara`)** → **Partnerships** → **Children**.
  3. Every sibling shows a type badge (`Sibling`, `Paternal Half Sibling`, `Maternal Half Sibling`, or fallback `Half-sibling`). When half-siblings exist, siblings are grouped into full siblings followed by half-sibling partner groups (and `Other parent unknown` when unrecorded).
  4. When a person has multiple partnerships or children with multiple distinct co-parents, children are grouped by spouse (ordered by the partnerships list, followed by `Other parent unknown`, and `New children (unsaved)` during edit mode). Saving child changes triggers a refresh so new children acquire their server-resolved co-parent group.

---

## 5. Code & Verification

### File Map

| File                                                                              | Action     | Purpose                                                                                              |
| :-------------------------------------------------------------------------------- | :--------- | :--------------------------------------------------------------------------------------------------- |
| `src/lib/types/people.ts`                                                         | `Modified` | Added `SiblingType` and optional `siblingType`, `sharedParent`, `otherParent` projection fields      |
| `src/lib/i18n/messages.ts`                                                        | `Modified` | Changed `id` siblings title to `Saudara` and added badge and grouping labels for `en` and `id`       |
| `src/lib/server/relationship-suggestions.ts`                                      | `Modified` | Accepted optional `prefetchedChildParents` map to reuse child parent lookups from `+page.server.ts`  |
| `src/routes/(app)/people/[id]/+page.server.ts`                                    | `Modified` | Classified sibling types, resolved half-sibling other parents, and attached co-parents to children   |
| `src/routes/(app)/people/[id]/person-detail-state.svelte.ts`                      | `Modified` | Added sibling/children grouping getters, `isChildrenDirty`, and post-save refresh on child changes   |
| `src/routes/(app)/people/[id]/_components/PersonDetailView.svelte`                | `Modified` | Moved Partnerships before Children, rendered all sibling badges, and rendered partner/spouse groups  |
| `src/routes/(app)/people/[id]/__tests__/PersonDetailTestHost.svelte`              | `Modified` | Added optional `locale` prop for testing English and Bahasa Indonesia rendering                      |
| `src/routes/(app)/people/[id]/__tests__/PersonDetailView.test.ts`                 | `Modified` | Added tests for section order, 3 sibling badges (`en`/`id`), half-sibling grouping, and child groups |
| `docs/PEOPLE_MODULE.md`                                                           | `Modified` | Documented updated Person Details relationship ordering, sibling badges, and spouse groupings        |
| `docs/implementations/2027-01-01-person-detail-siblings-and-children-grouping.md` | `Created`  | Recorded conversation summary, plan, decisions, business process, and verification results           |

### Verification

| Command / Check | Result | Notes                                                                      |
| :-------------- | :----- | :------------------------------------------------------------------------- |
| `npm run test`  | `Pass` | 28/28 test files passed (132/132 tests, including 3 new detail page tests) |
| `npm run check` | `Pass` | `svelte-check` found 0 errors and 0 warnings                               |
| `npm run lint`  | `Pass` | Prettier formatting and ESLint passed with 0 errors and 0 warnings         |
| `npm run build` | `Pass` | Production SSR + client build succeeded cleanly                            |
