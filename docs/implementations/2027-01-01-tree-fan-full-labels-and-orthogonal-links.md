# Implementation Record: Restore Orthogonal Tree Links & Full Uncut Fan Chart Labels

| Field            | Value                                                |
| :--------------- | :--------------------------------------------------- |
| **Date**         | `2027-01-01`                                         |
| **Type**         | `Bug Fix` / `Refactor`                               |
| **Status**       | `Completed`                                          |
| **Related Docs** | [docs/FAMILY_TREE_CHART.md](../FAMILY_TREE_CHART.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:** User tested the updated tree views and reported two visual issues:
  1. Slanted/curved connectors in Chart View made visual clutter more pronounced — requested reverting back to orthogonal connectors.
  2. Most names in the Concentric Fan Chart were cut off — requested ensuring all full names are visible without truncation.
- **Clarifications & Feedback:** User approved the plan immediately (`implement`).
- **Agreed Constraints:** Preserve zero-dependency SVG Fan Chart, `prefers-reduced-motion`, and full verification checks.

---

## 2. Plan

1. Remove `applySlantedParentChildLinks` and its timer from `FamilyChartCanvas.svelte` to restore `family-chart`'s crisp orthogonal stepped connectors.
2. Upgrade `fan-chart-layout.ts` and `FanChartCanvas.svelte` to wrap names cleanly onto multi-line `<tspan>` elements with dynamic per-ring radial thickness and dynamic center radius so every full name renders without `…` truncation, and raise Fan Chart max zoom from `6×` to `12×`.
3. Add unit tests verifying full uncut names and dynamic ring thickness, update `docs/FAMILY_TREE_CHART.md`, and run verification checks.

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                       | Decision                                                              | Rationale & Trade-offs                                                                                       | Alternatives Considered                                       |
| :-------------------------- | :-------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------ |
| **Chart Connectors**        | Restore `family-chart`'s native orthogonal stepped lines              | Stepped lines keep shared-parent trunks visually bundled and reduce crossing clutter in wide generations.    | Curved Bézier links (reverted per visual QA feedback)         |
| **Fan Chart Label Fitting** | Balanced word-wrapping (`wrapFullName`) + dynamic per-ring thickness  | Eliminates all `…` truncation while keeping each ring only as thick as needed for its longest rendered line. | Fixed wider ring thickness (wastes space or still truncates)  |
| **Dense Outer Rings**       | Always render full label with proportional SVG font size + `12×` zoom | Never silently drops names; vector SVG text remains crisp when zoomed in on dense outer generations.         | Hiding labels below `13px` arc width (made outer rings blank) |

---

## 4. Business Process

- **Actors & Permissions:** Authenticated users viewing `/tree/[id]`.
- **End-to-End Flow:**
  - Chart View renders crisp orthogonal connectors between parents and children.
  - Fan View displays every person's complete name (center root + spouse wrapped cleanly; outer rings wrapped and dynamically sized per ring) with up to `12×` zoom for reading dense generations.

---

## 5. Code & Verification

### File Map

| File                                                              | Action     | Purpose                                                                                                                                 |
| :---------------------------------------------------------------- | :--------- | :-------------------------------------------------------------------------------------------------------------------------------------- |
| `src/routes/(app)/tree/[id]/_components/FamilyChartCanvas.svelte` | `Modified` | Reverted slanted parent-child link rewriting to restore orthogonal connectors                                                           |
| `src/routes/(app)/tree/[id]/fan-chart-layout.ts`                  | `Modified` | Added `wrapFullName`, dynamic center radius, dynamic per-ring radial thickness, and proportional wedge font sizing with zero truncation |
| `src/routes/(app)/tree/[id]/_components/FanChartCanvas.svelte`    | `Modified` | Rendered multi-line `<tspan>` labels for wedges and center circle; increased max zoom to `12×`                                          |
| `src/routes/(app)/tree/[id]/__tests__/fan-chart-layout.test.ts`   | `Modified` | Added unit test verifying full uncut names and dynamic ring thickness                                                                   |
| `docs/FAMILY_TREE_CHART.md`                                       | `Modified` | Updated Chart View connector and Fan Chart label descriptions                                                                           |

### Verification

| Command / Check | Result | Notes                                                                            |
| :-------------- | :----- | :------------------------------------------------------------------------------- |
| `npm run test`  | `Pass` | 27/27 test files passed (119/119 tests), including full-label `fan-chart-layout` |
| `npm run check` | `Pass` | `svelte-check` found 0 errors and 0 warnings                                     |
| `npm run lint`  | `Pass` | Prettier formatting and ESLint passed with 0 errors and 0 warnings               |
| `npm run build` | `Pass` | Production SSR + client build succeeded cleanly                                  |
