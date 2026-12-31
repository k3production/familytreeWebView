# Implementation Record: Concentric Fan Chart, Accordion Mode & Slanted Connectors

| Field            | Value                                                |
| :--------------- | :--------------------------------------------------- |
| **Date**         | `2027-01-01`                                         |
| **Type**         | `Feature`                                            |
| **Status**       | `Completed`                                          |
| **Related Docs** | [docs/FAMILY_TREE_CHART.md](../FAMILY_TREE_CHART.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:** With couples having up to 12 children (hundreds of people in a single generation), the user asked for slanted connectors and better visualization alternatives for wide generations.
- **Clarifications & Feedback:**
  - User asked if **Option 2 (Concentric Fan / Radial Chart)** and **Option 4 (Accordion / Focus-One-Branch Mode + Slanted Connectors)** were feasible with current dependencies (confirmed: zero new packages required).
  - User requested both options, with **Full Family** defaulting to **Fan View (Option 2)** on bigger viewports and **Accordion Chart (Option 4)** on smaller viewports, plus toggles to switch between them freely.
  - User noted that bigger viewports must accommodate **720p monitors** while high-DPI phones (`3088 × 1440` hardware px, ~`412×880` portrait / `880×412` landscape CSS px) must stay on **Accordion Chart**. Agreed breakpoint: **`(min-width: 768px) and (min-height: 500px)`**.
- **Agreed Constraints:** Zero new dependencies, full `en` + `id` i18n, `≥ 48×48px` touch targets, `dvh`-fitted 720p-friendly height, `prefers-reduced-motion` compliance, and full verification suite.

---

## 2. Plan

1. Create pure polar-coordinate Fan Chart layout engine (`fan-chart-layout.ts`) and unit tests.
2. Add Accordion sibling-collapse and initial-collapse helpers to `tree-branches.ts` and unit tests.
3. Extend `TreePageState` with `'fan'` view mode, `accordionMode` state/toggle, and viewport-aware `applyFullFamilyViewportDefault`; add `en` and `id` i18n keys.
4. Build `FanChartCanvas.svelte` (+ tests), add slanted cubic Bézier parent-child links and **Focus One Branch** toggle to `FamilyChartCanvas.svelte`, add **Fan View** button to `TreeControls.svelte`, and wire viewport-aware Full Family defaults in `TreeView.svelte`.
5. Update `docs/FAMILY_TREE_CHART.md` and record this implementation.
6. Run `npm run format`, `npm run test`, `npm run check`, `npm run lint`, and `npm run build`.

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                   | Decision                                                                   | Rationale & Trade-offs                                                                                                                              | Alternatives Considered                                                                            |
| :---------------------- | :------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------- |
| **Viewport Breakpoint** | `(min-width: 768px) and (min-height: 500px)`                               | Accommodates 720p monitors (even at 125%–150% Windows scaling) and tablets while keeping high-DPI phones (portrait & landscape) on Accordion Chart. | `min-width: 1024px` (excludes scaled 720p); `min-width: 768px` alone (triggers in phone landscape) |
| **Fan Chart Library**   | Pure Svelte 5 + SVG (`fan-chart-layout.ts` + `FanChartCanvas.svelte`)      | Zero new dependencies, full keyboard/ARIA control, native reuse of `@theme` tokens and `PersonQuickPanel`.                                          | Adding a third-party sunburst library (unnecessary bundle weight)                                  |
| **Slanted Connectors**  | Rewrite non-spouse `path.link` `d` to cubic Bézier curves in `afterUpdate` | Smooth slanted curves without modifying `family-chart` internals; spouse lines remain cleanly horizontal.                                           | Replacing `family-chart` entirely (high cost & risk)                                               |

---

## 4. Business Process

- **Actors & Permissions:** Authenticated users with an active family context viewing `/tree/[id]`.
- **Trigger & Inputs:** User clicks **Full Family**, toggles **Chart / Fan / List** in `TreeControls`, or toggles **Focus One Branch** in Chart Tools.
- **End-to-End Flow:**
  1. Opening **Full Family** (`focusPersonId !== null`) checks `(min-width: 768px) and (min-height: 500px)` on mount:
     - Large viewport (720p+ monitor / tablet): opens **Fan View** showing all descendants in concentric rings with `focusPersonId` highlighted.
     - Small viewport (phone portrait or landscape): opens **Chart View** with **Accordion Mode** enabled, keeping the path to `focusPersonId` open and collapsing sibling branches into `+N` badges.
  2. Users can switch freely between **Chart**, **Fan**, and **List** at any time via the toolbar toggle, and toggle **Focus One Branch** inside Chart Tools.
  3. In **Fan View**, tapping/clicking any wedge selects the person in `PersonQuickPanel` (allowing re-centering or opening their profile); **Find in Tree** zooms and pans directly to the matched wedge.

---

## 5. Code & Verification

### File Map

| File                                                                 | Action     | Purpose                                                                                                          |
| :------------------------------------------------------------------- | :--------- | :--------------------------------------------------------------------------------------------------------------- |
| `src/routes/(app)/tree/[id]/fan-chart-layout.ts`                     | `Created`  | Pure polar-coordinate Fan Chart layout engine (concentric rings, weighted angles, SVG arcs, duplicate safety)    |
| `src/routes/(app)/tree/[id]/__tests__/fan-chart-layout.test.ts`      | `Created`  | Unit tests for Fan Chart layout, duplicate handling, and SVG arc path generation                                 |
| `src/routes/(app)/tree/[id]/_components/FanChartCanvas.svelte`       | `Created`  | Interactive pure-SVG Fan Chart with pan/zoom, Find in Tree, Full Screen, Chart Tools, and lineage highlighting   |
| `src/routes/(app)/tree/[id]/__tests__/FanChartCanvas.test.ts`        | `Created`  | Component tests for Fan Chart rendering, ARIA labels, and selection                                              |
| `src/routes/(app)/tree/[id]/__tests__/FanChartCanvasTestHost.svelte` | `Created`  | Test host providing `i18n` context for `FanChartCanvas`                                                          |
| `src/routes/(app)/tree/[id]/tree-branches.ts`                        | `Modified` | Added `getSiblingCollapsibleIds` and `computeAccordionCollapsedIds` helpers                                      |
| `src/routes/(app)/tree/[id]/__tests__/tree-branches.test.ts`         | `Modified` | Added unit tests for Accordion helpers                                                                           |
| `src/routes/(app)/tree/[id]/tree-state.svelte.ts`                    | `Modified` | Added `'fan'` view mode, `accordionMode`, and `applyFullFamilyViewportDefault`                                   |
| `src/routes/(app)/tree/[id]/_components/FamilyChartCanvas.svelte`    | `Modified` | Added slanted cubic Bézier parent-child links and **Focus One Branch** toggle in Chart Tools                     |
| `src/routes/(app)/tree/[id]/_components/TreeControls.svelte`         | `Modified` | Added **Fan View** button to the view-mode toggle group                                                          |
| `src/routes/(app)/tree/[id]/_components/TreeView.svelte`             | `Modified` | Wired `FanChartCanvas`, viewport-aware Full Family defaults on mount, and Find-in-Tree panning for both canvases |
| `src/lib/i18n/messages.ts`                                           | `Modified` | Added `en` and `id` strings for Fan View and Focus One Branch                                                    |
| `docs/FAMILY_TREE_CHART.md`                                          | `Modified` | Documented Fan Chart, Accordion mode, slanted connectors, and viewport-aware Full Family defaults                |

### Verification

| Command / Check | Result | Notes                                                                                                |
| :-------------- | :----- | :--------------------------------------------------------------------------------------------------- |
| `npm run test`  | `Pass` | 27/27 test files passed (118/118 tests), including `fan-chart-layout`, `FanChartCanvas`, & Accordion |
| `npm run check` | `Pass` | `svelte-check` found 0 errors and 0 warnings                                                         |
| `npm run lint`  | `Pass` | Prettier formatting and ESLint passed with 0 errors and 0 warnings                                   |
| `npm run build` | `Pass` | Production SSR + client build succeeded cleanly                                                      |
