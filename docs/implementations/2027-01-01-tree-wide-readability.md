# Implementation Record: Wide Family Tree Readability Controls

| Field            | Value                                                |
| :--------------- | :--------------------------------------------------- |
| **Date**         | `2027-01-01`                                         |
| **Type**         | `Feature`                                            |
| **Status**       | `Completed`                                          |
| **Related Docs** | [docs/FAMILY_TREE_CHART.md](../FAMILY_TREE_CHART.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:** The user noted that their family tree data has much more breadth than depth and asked how to make it more readable.
- **Clarifications & Feedback:**
  - After reviewing five options, the user requested a plan for four complementary enhancements: **(1) Horizontal/Vertical orientation toggle**, **(2) Collapsible descendant branches**, **(3) Path-to-main highlighting**, and **(4) In-chart Find in Tree quick jump**.
  - The user specified that the defaults must remain **Vertical** orientation and **Expanded** branches, and asked how toggle clutter would be avoided.
  - Agreed decluttering approach: keep `TreeControls.svelte` untouched, place orientation and collapse/expand-all inside the collapsible **Chart Tools** drawer, add a single `bi-search` trigger on the canvas overlay for **Find in Tree**, hide the per-card `−` collapse pill at rest (showing it on hover/focus/selection plus inside `PersonQuickPanel`), and always display the `+N` badge when a branch is collapsed.
- **Agreed Constraints:** Follow project standards (`CODING_STANDARD.md`, `UI_UX_STANDARD.md`, `SECURITY_STANDARD.md`), zero hardcoded UI strings (`en` + `id`), `≥ 48×48px` touch targets, `≥ 16px` readable text, and no PII in URLs or browser storage.

---

## 2. Plan

1. Create pure branch-management and search helpers in `tree-branches.ts` with unit tests.
2. Extend `TreePageState` with `chartOrientation` (`'vertical'` default), `collapsedBranchIds` (empty/expanded default), and branch toggle/auto-expand methods; add all `en` and `id` i18n keys.
3. Build `TreeFindControl.svelte` (accessible combobox filtering loaded nodes by name/alias) and component tests.
4. Update `FamilyChartCanvas.svelte`, `PersonQuickPanel.svelte`, and `TreeView.svelte` to support horizontal/vertical switching (with matching zone bands), progressive-disclosure branch toggles, hover + selection path-to-main highlighting, and Find-in-Tree jump with auto-expand + pan.
5. Update `docs/FAMILY_TREE_CHART.md` and record this implementation.
6. Run `npm run test`, `npm run check`, `npm run lint`, and `npm run build`.

- **Deviations from Plan:** Used `await tick()` in `TreeView.svelte`'s `handleJumpToPerson` when auto-expanding a collapsed ancestor chain so `family-chart`'s `updateTree` flushes before `panToPerson` looks up the newly revealed node datum.

---

## 3. Decisions & Reasons

| Topic                  | Decision                                                                                     | Rationale & Trade-offs                                                                                           | Alternatives Considered                                                  |
| :--------------------- | :------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------- |
| **Control Placement**  | Put Orientation & Collapse/Expand All inside Chart Tools; Find in Tree as a `bi-search` icon | Keeps `TreeControls.svelte` uncluttered on phones and avoids multi-row toolbar wrapping.                         | Adding 3+ buttons directly to `TreeControls.svelte` (too busy on mobile) |
| **Card Toggle UX**     | Hide `−` at rest (reveal on hover/focus/select + in `PersonQuickPanel`); always show `+N`    | Preserves clean default expanded cards while keeping touch/keyboard parity and clear collapsed-branch feedback.  | Always-visible `−` pill on every parent card (visual clutter)            |
| **Horizontal Spacing** | Use `260px` X / `110px` Y in horizontal mode (remembering `family-chart` swaps axes)         | `family-chart` swaps `node_separation` and `level_separation` in horizontal mode; tuned values prevent overlap.  | Keeping `230px` / `135px` unchanged (leaves uneven connector spacing)    |
| **Path Highlighting**  | Highlight on both desktop hover and active selection (`selectedPersonId`)                    | Ensures touch and keyboard users get the same lineage-tracing clarity as desktop pointer users.                  | Hover-only `setOnHoverPathToMain()` (inaccessible on touchscreens)       |
| **In-Tree Search**     | Client-side filter over already-loaded `tree.nodes`, panning via `cardToMiddle` (`scale: 1`) | Zero extra BFF requests, instant feedback, no PII in URLs/storage, and avoids `cardToMiddle` non-unit scale bug. | Server-side search endpoint (unnecessary latency for loaded tree data)   |

---

## 4. Business Process

- **Actors & Permissions:** Authenticated users with an active family context viewing `/tree/[id]` (auth and opaque ID checks remain enforced in `+page.server.ts`).
- **Trigger & Inputs:** User interacts with Chart Tools (orientation, collapse/expand all), card/panel branch toggle, card hover/selection, or the Find in Tree search popover (name or alias query).
- **End-to-End Flow:**
  1. Chart loads in **Vertical** orientation with all branches **Expanded**.
  2. User can switch to **Horizontal View** in Chart Tools; the canvas re-lays out ancestors on the left and descendants on the right, updating lineage zone bands accordingly.
  3. User can collapse any non-root descendant parent via the card edge toggle (visible on hover/focus/selection), the **Collapse Branch** button in `PersonQuickPanel`, or **Collapse Branches** in Chart Tools; collapsed nodes show a `+N` badge with the count of hidden descendants.
  4. Hovering or selecting a card highlights the lineage path back to the starting person and subtly dims surrounding branches.
  5. Clicking **Find in Tree** (`bi-search`) opens a combobox over the loaded tree; picking a match auto-expands any collapsed ancestors, selects the person, highlights their path, and pans the canvas to center on them.
- **Outputs & Side Effects:** Pure client-side view state (resets cleanly on route navigation via `{#key}` in `+page.svelte`); no mutations or browser storage writes.

```mermaid
flowchart LR
    A["User clicks Find / Selects Match"] --> B["Auto-expand collapsed ancestors"]
    B --> C["Update family-chart hierarchy"]
    C --> D["Select person & highlight path to root"]
    D --> E["Pan viewport to person (cardToMiddle)"]
```

---

## 5. Code & Verification

### File Map

| File                                                                  | Action     | Purpose                                                                                                                                                                |
| :-------------------------------------------------------------------- | :--------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/routes/(app)/tree/[id]/tree-branches.ts`                         | `Created`  | Pure descendant count, collapsible branch set, ancestor-chain lookup, hierarchy pruning, and node filter helpers                                                       |
| `src/routes/(app)/tree/[id]/__tests__/tree-branches.test.ts`          | `Created`  | Unit tests for branch collapse/expand info, hierarchy pruning, and node filtering                                                                                      |
| `src/routes/(app)/tree/[id]/_components/TreeFindControl.svelte`       | `Created`  | Accessible floating combobox for jumping to any loaded person by name or alias                                                                                         |
| `src/routes/(app)/tree/[id]/__tests__/TreeFindControl.test.ts`        | `Created`  | Component tests for Find in Tree filtering, keyboard navigation, selection, and empty/Escape states                                                                    |
| `src/routes/(app)/tree/[id]/__tests__/TreeFindControlTestHost.svelte` | `Created`  | Test host providing `i18n` context for `TreeFindControl`                                                                                                               |
| `src/routes/(app)/tree/[id]/tree-state.svelte.ts`                     | `Modified` | Added `chartOrientation`, `collapsedBranchIds`, branch counts/queries, and collapse/expand/auto-expand actions                                                         |
| `src/routes/(app)/tree/[id]/_components/FamilyChartCanvas.svelte`     | `Modified` | Added horizontal/vertical switching & zone bands, branch pruning & edge toggles, hover+select path highlighting, `panToPerson`, and Find/Orientation/Collapse controls |
| `src/routes/(app)/tree/[id]/_components/PersonQuickPanel.svelte`      | `Modified` | Added **Collapse Branch / Expand Branch (+N)** action for collapsible descendant parents                                                                               |
| `src/routes/(app)/tree/[id]/_components/TreeView.svelte`              | `Modified` | Wired `FamilyChartCanvas` ref for `handleJumpToPerson` (auto-expand + select + pan) and passed branch/orientation props                                                |
| `src/lib/i18n/messages.ts`                                            | `Modified` | Added English (`en`) and Bahasa Indonesia (`id`) translations for all new tree controls, branch toggles, and Find in Tree labels                                       |
| `docs/FAMILY_TREE_CHART.md`                                           | `Modified` | Documented horizontal layout, collapsible branches, path highlighting, and Find in Tree                                                                                |

### Key Implementation Notes

- Per-card branch toggle uses a `::after` pseudo-element (`inset: -10px`) to keep the visual badge compact (`28×26px`) while providing a `≥ 44×44px` touch target.
- `pruneCollapsedHierarchy` skips `isAncestry === true` and never prunes `root`, ensuring ancestors and the starting person's direct children always remain reachable.
- `prefers-reduced-motion` disables CSS opacity/transform transitions and sets chart transition time to `0ms`.

### Verification

| Command / Check | Result | Notes                                                                                  |
| :-------------- | :----- | :------------------------------------------------------------------------------------- |
| `npm run test`  | `Pass` | 24/24 test files passed (109/109 tests), including `tree-branches` & `TreeFindControl` |
| `npm run check` | `Pass` | `svelte-check` found 0 errors and 0 warnings                                           |
| `npm run lint`  | `Pass` | Prettier formatting and ESLint passed with 0 errors and 0 warnings                     |
| `npm run build` | `Pass` | Production SSR + client build succeeded cleanly                                        |
