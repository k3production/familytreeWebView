# Implementation Record: Uncut Full Names in Both Chart View and Fan View

| Field            | Value                                                |
| :--------------- | :--------------------------------------------------- |
| **Date**         | `2027-01-01`                                         |
| **Type**         | `Bug Fix`                                            |
| **Status**       | `Completed`                                          |
| **Related Docs** | [docs/FAMILY_TREE_CHART.md](../FAMILY_TREE_CHART.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:** User reported still seeing cut names in both the default Chart View and Full Family (Fan View) tree charts.
- **Clarifications & Feedback:** Approved the proposed fix (`proceed`).
- **Agreed Constraints:** Preserve `16px` readable card typography and zero-dependency SVG Fan View without introducing card overlap.

---

## 2. Plan

1. In `FamilyChartCanvas.svelte`, remove `line-clamp: 2` on `.tree-card-name` (use `overflow-wrap: break-word`), widen cards from `200×80px` to `240×96px` with a compact `32×32px` avatar slot, and update vertical/horizontal card spacing to match (`270×150` vertical, `300×128` horizontal).
2. In `fan-chart-layout.ts`, size `centerRadius` using true circular chord geometry (`Math.hypot(maxHalfWidth, maxHalfHeight) + 20`), measure wedge font size and 2-line wrapping against the narrower inner-edge arc width (`(innerRadius + 14) * wedgeSpan`), and use a conservative bold character-width factor (`fontSize * 0.86 + 34px`) for per-ring radial thickness.
3. Update `fan-chart-layout.test.ts` and run full verification (`format`, `test`, `check`, `lint`, `build`).

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                     | Decision                                                         | Rationale & Trade-offs                                                                               | Alternatives Considered                                        |
| :------------------------ | :--------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- | :------------------------------------------------------------- |
| **Chart Card Truncation** | Remove `line-clamp: 2`, widen cards to `240×96px`, `32px` avatar | Adds ~50% more horizontal text width per line and allows full multi-line names without `…` clipping. | Shrinking card font below `16px` (violates `UI_UX_STANDARD`)   |
| **Fan Ring Clearance**    | `fontSize * 0.86 + 34px` radial length + inner-edge arc width    | Bold sans-serif characters are wider than `0.64×`, and wedges narrow toward `innerRadius`.           | Using `midRadius` (let inner text ends collide on dense rings) |
| **Fan Center Clearance**  | `Math.hypot(maxHalfWidth, maxHalfHeight) + 20`                   | Accounts for circular chord shrinkage on top/bottom wrapped lines so names never cross the circle.   | Linear radius approximation (clipped top/bottom lines)         |

---

## 4. Business Process

- **Actors & Permissions:** Authenticated users viewing `/tree/[id]` in either Chart View or Fan View (default or Full Family).
- **End-to-End Flow:** Full names render completely without ellipsis truncation or border clipping in both Chart View cards and Fan View wedges/center circle.

---

## 5. Code & Verification

### File Map

| File                                                              | Action     | Purpose                                                                                                 |
| :---------------------------------------------------------------- | :--------- | :------------------------------------------------------------------------------------------------------ |
| `src/routes/(app)/tree/[id]/_components/FamilyChartCanvas.svelte` | `Modified` | Removed `line-clamp: 2`, widened cards to `240×96px` with `32px` avatar, and updated card spacing       |
| `src/routes/(app)/tree/[id]/fan-chart-layout.ts`                  | `Modified` | Updated center chord geometry, inner-edge arc width measurement, and bold character-width radial sizing |
| `src/routes/(app)/tree/[id]/__tests__/fan-chart-layout.test.ts`   | `Modified` | Added assertions for conservative bold radial clearance and expanded center radius                      |

### Verification

| Command / Check | Result | Notes                                                                        |
| :-------------- | :----- | :--------------------------------------------------------------------------- |
| `npm run test`  | `Pass` | 27/27 test files passed (119/119 tests), including `fan-chart-layout` checks |
| `npm run check` | `Pass` | `svelte-check` found 0 errors and 0 warnings                                 |
| `npm run lint`  | `Pass` | Prettier formatting and ESLint passed with 0 errors and 0 warnings           |
| `npm run build` | `Pass` | Production SSR + client build succeeded cleanly                              |
