# Implementation Record: Centered Multi-Spouse Layout & Fan Chart Minimum Wedge Size

| Field            | Value                                                |
| :--------------- | :--------------------------------------------------- |
| **Date**         | `2027-01-01`                                         |
| **Type**         | `Feature` / `Bug Fix`                                |
| **Status**       | `Completed`                                          |
| **Related Docs** | [docs/FAMILY_TREE_CHART.md](../FAMILY_TREE_CHART.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:**
  1. Multi-spouse layouts in Chart View were confusing with all spouses stacked on one side; requested placing the shared partner in the middle (`Wife1 — Husband — Wife2` or `Husband1 — Wife — Husband2`) with children following their correct parents.
  2. In the Concentric Fan Chart, people with no children received too little angular space next to large sibling branches, making their names unreadable.
- **Clarifications & Feedback:** User approved the plan (`implement`).
- **Agreed Constraints:** Reuse `family-chart`'s existing allocated slots so cards never collide, keep spouse-grouped child order consistent, and ensure childless Fan Chart wedges get a readable minimum angular floor.

---

## 2. Plan

1. Create `multi-spouse-layout.ts` (+ unit tests) with symmetric slot indexing and `rebalanceMultiSpousePositions` for both vertical and horizontal orientations, wired into `family-chart`'s `setBeforeUpdate` hook in `FamilyChartCanvas.svelte`.
2. Update `family-chart-adapter.ts` (+ unit tests) to group children of multi-spouse parents by their placed spouse slot index (`Wife1` left, `Wife2` right), sorted by `birthOrder` within each group.
3. Add iterative minimum angular floor redistribution (`distributeSpansWithFloor`, `26px` inner-edge arc target) to `fan-chart-layout.ts` (+ unit test) so childless siblings stay readable alongside large branches.
4. Update `docs/FAMILY_TREE_CHART.md` and run verification (`format`, `test`, `check`, `lint`, `build`).

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                         | Decision                                                              | Rationale & Trade-offs                                                                                                    | Alternatives Considered                                        |
| :---------------------------- | :-------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------- |
| **Multi-Spouse Positioning**  | Rebalance existing `d3.tree()` slots in `setBeforeUpdate`             | Runs after `calcTree()` and before `view()`, guaranteeing zero collisions with neighboring branches in both orientations. | Post-DOM CSS transforms (would desync link paths & fit bounds) |
| **Child Ordering**            | Group by placed spouse slot first, then `birthOrder`                  | Ensures `Wife1`'s children stay on the left and `Wife2`'s on the right so parent-child lines do not cross.                | Global `birthOrder` across wives (crossed parent-child lines)  |
| **Fan Chart Childless Space** | Iterative minimum angular floor (`26px` inner arc) capped at `span/N` | Gives childless siblings comfortable `11–13px` readable wedges while preserving proportional sizing for large branches.   | Equal angles for all siblings (would crush large outer rings)  |

---

## 4. Business Process

- **Actors & Permissions:** Authenticated users viewing `/tree/[id]`.
- **End-to-End Flow:**
  - Any person with 2+ spouses renders centered between their spouses (`Wife1 — Husband — Wife2` or `Husband1 — Wife — Husband2`) with children grouped and anchored directly beneath their corresponding parent couple.
  - In Fan View, childless individuals receive a guaranteed readable minimum angular share whenever the ring has room.

---

## 5. Code & Verification

### File Map

| File                                                                | Action     | Purpose                                                                                                |
| :------------------------------------------------------------------ | :--------- | :----------------------------------------------------------------------------------------------------- |
| `src/routes/(app)/tree/[id]/multi-spouse-layout.ts`                 | `Created`  | Pure multi-spouse slot calculation and `rebalanceMultiSpousePositions` for vertical & horizontal modes |
| `src/routes/(app)/tree/[id]/__tests__/multi-spouse-layout.test.ts`  | `Created`  | Unit tests for 2/3/4-spouse slot placement and couple midpoint child anchors                           |
| `src/routes/(app)/tree/[id]/family-chart-adapter.ts`                | `Modified` | Grouped children of multi-spouse parents by placed spouse slot index before `birthOrder`               |
| `src/routes/(app)/tree/[id]/__tests__/family-chart-adapter.test.ts` | `Modified` | Added unit test verifying spouse-grouped child ordering                                                |
| `src/routes/(app)/tree/[id]/_components/FamilyChartCanvas.svelte`   | `Modified` | Registered `rebalanceMultiSpousePositions` in `chart.setBeforeUpdate`                                  |
| `src/routes/(app)/tree/[id]/fan-chart-layout.ts`                    | `Modified` | Added iterative minimum angular floor redistribution (`FAN_MIN_WEDGE_ARC_PX = 26`)                     |
| `src/routes/(app)/tree/[id]/__tests__/fan-chart-layout.test.ts`     | `Modified` | Added test verifying readable minimum wedge share for childless siblings                               |
| `docs/FAMILY_TREE_CHART.md`                                         | `Modified` | Documented centered multi-spouse layout and spouse-grouped child ordering                              |

### Verification

| Command / Check | Result | Notes                                                                                                       |
| :-------------- | :----- | :---------------------------------------------------------------------------------------------------------- |
| `npm run test`  | `Pass` | 28/28 test files passed (124/124 tests), including `multi-spouse-layout`, `family-chart-adapter`, & Fan min |
| `npm run check` | `Pass` | `svelte-check` found 0 errors and 0 warnings                                                                |
| `npm run lint`  | `Pass` | Prettier formatting and ESLint passed with 0 errors and 0 warnings                                          |
| `npm run build` | `Pass` | Production SSR + client build succeeded cleanly                                                             |
