# Family Tree Chart Documentation

This document summarizes the planning decisions, architecture, implementation, edge-case handling, and verification for the **Family Tree Chart** feature (`/tree/[id]`).

---

## 1. Summary of Planning & Key Decisions

The feature was designed and implemented iteratively around real genealogy quirks and strict project standards (`CODING_STANDARD.md`, `UI_UX_STANDARD.md`, `SECURITY_STANDARD.md`):

| Topic                           | Decision & Rationale                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| :------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Chart Library**               | **`family-chart` v0.9.0 (donatso)** — **ISC license** (commercially free, equivalent to MIT), D3-based, framework-agnostic. Verified via a Phase 0 spike against a 124-node synthetic edge-case fixture (~20–30ms render, 0 console errors). Alternatives evaluated: **Svelte Flow + `elkjs`** (MIT/EPL-2.0, true graph with zero duplicates, higher custom layout cost), **topola** (Apache-2.0), **`d3-dag`** (ISC/MIT). Excluded `pedigreejs` (GPL-3.0) and commercial libraries (BALKAN FamilyTreeJS, GoJS).                                                                |
| **Backend Endpoint**            | Uses the existing Spring Boot endpoint `GET /persons/{personId}/tree?upDepth=&downDepth=` returning `FamilyTreeResponse` (`nodes`, `parentChildEdges`, `partnershipEdges`) in a single server-to-server call.                                                                                                                                                                                                                                                                                                                                                                   |
| **Scope**                       | **View-only** in the chart; editing stays on `/people/[id]`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Entry Points**                | Accessible via a **View tree** action on each search result in `/people/search` and a **View Family Tree** button in the header of `/people/[id]`. No standalone sidebar link.                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Traversal Depth**             | Defaults to **5 up / 5 down**. Because the Spring Boot endpoint does not yet enforce a server cap, the SvelteKit BFF clamps `?up=` and `?down=` to **`[1, 20]`** (`MAX_TREE_DEPTH = 20`) to satisfy `SECURITY_STANDARD.md` §5. A follow-up task is tracked in [TODO.md](../TODO.md).                                                                                                                                                                                                                                                                                            |
| **Generation Numbering**        | **Relative** to the centered person using the backend's `generationOffset` (`0` = selected, `-1` = parents, `+1` = children, etc.). Fixed absolute numbering remains a possible future backend enhancement.                                                                                                                                                                                                                                                                                                                                                                     |
| **Minimalist Chart Cards**      | Cards display only the **person's name**, an **empty person icon** placeholder (`bi-person-fill`), and **non-text visual cues** (colors, patterns, shapes, icons, line styles) for generation, sex, and relationships—avoiding redundant text labels on cards. Full details remain in the collapsible **Legend**, **Person Quick Panel**, **List View**, and `aria-label`s.                                                                                                                                                                                                     |
| **Photos**                      | **Postponed for now** (since `PersonTreeNodeDto` does not currently include `primaryPhotoId`). Cards reserve the avatar slot with `bi-person-fill` so photos can be plugged in later without changing the card layout.                                                                                                                                                                                                                                                                                                                                                          |
| **Direct Lineage vs. Siblings** | Because `GET /persons/{id}/tree` walks strictly upward (ancestors) and downward (descendants) from the centered person, siblings of the centered person and ancestors are not returned in a centered view. Addressed with **(1) three background lineage zones** (_Ancestors_ / _Descendants_ labels with an unlabeled middle band) making the scope visually clear, and **(2) a "Full Family" toolbar control** that jumps to the top-most ancestor couple(s) so all siblings, aunts, uncles, and cousins appear as descendants while keeping the original person highlighted. |

---

## 2. Navigation, Routes & URL Contract

| Entry Point                                         | Target Route              | Access Requirement                         |
| :-------------------------------------------------- | :------------------------ | :----------------------------------------- |
| `/people/search` (**View tree** button per result)  | `/tree/[id]`              | Authenticated user + active family context |
| `/people/[id]` (**View Family Tree** header button) | `/tree/[id]?from=profile` | Authenticated user + active family context |

- **Opaque Identifiers:** `[id]` and optional `?focus=` use family-scoped opaque tokens via `encodePersonId` / `decodePersonId` ([person-id.ts](../src/lib/server/person-id.ts)). Invalid or unauthorized tokens return a uniform `404`.
- **Non-PII Query Parameters:** `?up=<1..20>&down=<1..20>&focus=<opaqueToken>&from=profile`. No names, numeric IDs, or dates appear in URLs or `<title>`.
- **Consistent Header Navigation & Print Options:** The Tree View header renders **Back to Search** (`/people/search`), **Back to Profile** (when `from=profile`) or **View Profile** (otherwise, targeting `focusPersonId ?? rootPersonId`), and **Print PDF** (opening an accessible Print Options modal to choose between **Classic Data Printout (PDF)** via `/people/[rootId]/printout?up=...&down=...&download=true` or **Current Chart as PDF**, a lazy-loaded `jsPDF` vector export of the active Chart or Fan view). `from=profile` is preserved across depth changes, **Full Family** view, and returning to the focused person, and cleared when re-centering on a different relative. Both Profile and Tree headers follow the same responsive icon-button pattern (`sr-only sm:not-sr-only` + `title` on `< sm`).
- **Breadcrumbs:** `tree` is localized via `tree.heading` (`Family Tree` / `Bagan Silsilah`) and marked non-linkable in [AppHeader.svelte](<../src/routes/(app)/_components/AppHeader.svelte>) so clicking it does not navigate to a 404.
- **Response Hardening:** `/tree/[id]/+page.server.ts` enforces auth and active family directly in the `load` function and sets `Cache-Control: no-store, private` and `Pragma: no-cache`.

---

## 3. Code Architecture & File Map

### Server & Types

- [src/lib/types/api.ts](../src/lib/types/api.ts) — Spring Boot DTOs (`FamilyTreeResponse`, `PersonTreeNodeDto`, `ParentChildEdgeDto`, `PartnershipEdgeDto`).
- [src/lib/types/tree.ts](../src/lib/types/tree.ts) — Client-safe projected view model (`ProjectedFamilyTree`, `ProjectedTreeNode`, edges).
- [src/lib/server/api.ts](../src/lib/server/api.ts) — `getFamilyTree(token, personId, { upDepth, downDepth })`.
- [src/lib/server/tree-projection.ts](../src/lib/server/tree-projection.ts) — Pure server mapper: encodes opaque IDs, minimizes PII (birth/death year only, drops `placeOfBirth`), deduplicates nodes/edges, filters dangling edges, and clamps depths (`parseTreeDepthParam`, `MAX_TREE_DEPTH = 20`).
- [src/routes/(app)/tree/[id]/+page.server.ts](<../src/routes/(app)/tree/[id]/+page.server.ts>) — Auth, active-family check, opaque token decoding (`id` and optional `focus`), depth clamping, and projection.

### Route State, Helpers & Components (`src/routes/(app)/tree/[id]/`)

- [+page.svelte](<../src/routes/(app)/tree/[id]/+page.svelte>) — Wires `TreePageState` and keys `TreeView` on `rootPersonId:upDepth:downDepth:focusPersonId` so component-local state never leaks across navigations.
- [tree-state.svelte.ts](<../src/routes/(app)/tree/[id]/tree-state.svelte.ts>) — Svelte 5 runes state (`SvelteMap`/`SvelteSet`), view mode (`chart` | `fan` | `list`), chart orientation (`vertical` default / `horizontal`), Accordion ("Focus One Branch") mode, collapsible branch state, viewport-aware Full Family default (`(min-width: 768px) and (min-height: 500px)` → Fan View; smaller viewports → Chart View + Accordion Mode), selected person, legend toggle, partner-grouped children, and top-ancestor branches.
- [tree-branches.ts](<../src/routes/(app)/tree/[id]/tree-branches.ts>) — Pure helpers for computing descendant counts, collapsible non-root descendant branch IDs, Accordion sibling-collapse and initial-collapse sets, ancestor-chain auto-expansion (including spouses of descendants), `family-chart` `modifyTreeHierarchy` pruning, and client-side node filtering for Find in Tree.
- [fan-chart-layout.ts](<../src/routes/(app)/tree/[id]/fan-chart-layout.ts>) — Pure polar-coordinate concentric Fan Chart layout engine (Ring 0 center root + spouse with full multi-line wrapped names, Rings 1..N descendants weighted by leaf count with dynamic per-ring radial thickness so every full name is visible without truncation, SVG arc wedge paths, and cousin-marriage duplicate safety).
- [multi-spouse-layout.ts](<../src/routes/(app)/tree/[id]/multi-spouse-layout.ts>) — Pure layout rebalancer invoked in `family-chart`'s `setBeforeUpdate` hook so multi-spouse parents sit in the middle (`Wife1 — Husband — Wife2` or `Husband1 — Wife — Husband2`, alternating outward for 3+ spouses) with child drop anchors (`sx`/`psx`/`psy`) aligned to the correct couple midpoint.
- [family-chart-adapter.ts](<../src/routes/(app)/tree/[id]/family-chart-adapter.ts>) — Pure adapter converting `ProjectedFamilyTree` to `family-chart` `Datum[]`, sorting spouses (`SPOUSE` before `EX_SPOUSE`, then `startDate`) and grouping children by their placed spouse side (then `birthOrder` ascending within each spouse group).
- [top-ancestors.ts](<../src/routes/(app)/tree/[id]/top-ancestors.ts>) — Finds top-most ancestor branches (`generationOffset < 0`), collapses married top-level couples into one branch, and computes required `downDepth` for **Full Family** view.
- [tree-visuals.ts](<../src/routes/(app)/tree/[id]/tree-visuals.ts>) — Generation slot mapping (`0..6`), `@theme` color variable helpers, pattern class helpers, and relative generation labels.
- [_components/FamilyChartCanvas.svelte](<../src/routes/(app)/tree/[id]/_components/FamilyChartCanvas.svelte>) — Client-only `onMount` dynamic import of `family-chart`, safe DOM card builder (`document.createElement` / `textContent`, zero `innerHTML` XSS), crisp orthogonal connectors, dashed `EX_SPOUSE` link styling, default-view-only background lineage zone bands (horizontal top/bottom in vertical mode; vertical left/right in horizontal mode), blue male / pink female card styling, focus highlight ring, progressive-disclosure per-card branch collapse/expand pills (`−` on hover/focus/select; `+N` always visible when collapsed), hover + selection path-to-main highlighting, top-right **Find in Tree** (`bi-search`) + Full Screen + collapsible **Chart Tools** overlay (Zoom In/Out, Center, Fit All, Horizontal/Vertical toggle, Focus One Branch / Accordion toggle, Collapse/Expand All, Legend), and `prefers-reduced-motion` support.
- [_components/FanChartCanvas.svelte](<../src/routes/(app)/tree/[id]/_components/FanChartCanvas.svelte>) — Pure Svelte 5 + SVG concentric Fan Chart for high-branching families (up to hundreds per generation), with pointer drag pan, wheel zoom, Find in Tree pan-to-wedge, hover/selection lineage highlighting, Full Screen, Chart Tools, and `PersonQuickPanel` integration.
- [_components/TreeFindControl.svelte](<../src/routes/(app)/tree/[id]/_components/TreeFindControl.svelte>) — Accessible floating combobox (`≥ 48×48px` touch targets, keyboard Up/Down/Enter/Escape) that searches loaded tree nodes by name or alias, auto-expands any collapsed ancestor branches, selects the person, and pans the canvas to them.
- [_components/TreeControls.svelte](<../src/routes/(app)/tree/[id]/_components/TreeControls.svelte>) — Decluttered `≥ 48×48px` top toolbar: Chart / Fan / List toggle, **Full Family** (1-click or multi-branch menu), Legend toggle (List View only), and Up/Down depth selectors (`1..20`).
- [_components/GenerationLegend.svelte](<../src/routes/(app)/tree/[id]/_components/GenerationLegend.svelte>) — Collapsible legend explaining generation color + pattern swatches, shapes, icons, and line styles.
- [_components/TreeListView.svelte](<../src/routes/(app)/tree/[id]/_components/TreeListView.svelte>) — Reading-first linear view (default on `< 768px` smartphones): Parents → Centered Person → collapsible Partnerships & Children (numbered `1 of N`) + all generations (generations `> 2` levels away collapsed by default).
- [_components/PersonQuickPanel.svelte](<../src/routes/(app)/tree/[id]/_components/PersonQuickPanel.svelte>) — Slide-over detail panel opened on card click/Enter with alias, sex, birth/death year, generation label, **Center Tree Here**, **Collapse / Expand Branch** (for collapsible descendant parents), and **View Full Profile**.

### Styling, Entry Points & i18n

- [src/routes/layout.css](../src/routes/layout.css) — Layered `@import 'family-chart/styles/family-chart.css' layer(base);`, `@theme` tokens (`--color-gen-0..6`, `--color-tree-zone-*`), and `.tree-gen-pattern-0..6` non-color band patterns.
- [src/lib/i18n/messages.ts](../src/lib/i18n/messages.ts) — Full English (`en`) and Bahasa Indonesia (`id`) translations for all `tree.*`, `people.search.viewTree`, and `people.detail.viewTree` keys.
- [SearchPersonView.svelte](<../src/routes/(app)/people/search/_components/SearchPersonView.svelte>) & [PersonDetailView.svelte](<../src/routes/(app)/people/[id]/_components/PersonDetailView.svelte>) — Added **View tree** / **View Family Tree** navigation actions.

---

## 4. Handling Family-Tree Quirks

1. **Cousin Marriages:** Enabled `family-chart`'s `setDuplicateBranchToggle(true)`, which renders `C1` branch toggles so shared ancestors/descendants are not expanded multiple times. Duplicated cards are additionally marked with a `bi-link-45deg` icon and localized `aria-label`.
2. **Multiple Spouses (Simultaneous, Divorced, Widowed):** Spouses are sorted with current `SPOUSE` partnerships first, then by `startDate`. When a person has 2+ spouses, `rebalanceMultiSpousePositions` centers the shared partner between them (`Wife1 — Husband — Wife2` / `Husband1 — Wife — Husband2`, alternating outward for 3+ spouses), aligns each couple's child drop-point midpoint, and `family-chart-adapter.ts` groups children under their corresponding spouse side so parent-child lines do not cross. Former spouses are marked with **both** a dashed red link and a `bi-heartbreak-fill` icon on the card; deceased spouses show a `†` marker to distinguish widowhood from divorce.
3. **Teens of Children per Couple / Wide Trees:** Compact `200px` cards inside a contained pan/zoom viewport prevent page-level horizontal overflow; children are sorted by birth year (unknown last) and grouped/collapsible per partnership in List View. For broad, shallow trees, Chart View offers an optional **Horizontal (left-to-right)** orientation in Chart Tools (stacking siblings vertically), **collapsible descendant branches** (`+N` badges + Collapse/Expand All), **hover & selection path-to-main highlighting**, and an in-chart **Find in Tree** quick-jump popover.
4. **Single-Parent Children:** Enabled `setSingleParentEmptyCard(true)` and handled empty placeholder datums with a dashed card border, `?` icon, and localized `"Unknown parent"` `aria-label`.

---

## 5. Color-Blind-Safe Visual Encoding & Accessibility

No meaning relies on color alone:

| Meaning                               | Color Cue                                                                                       | Non-Color Cue                                                                                                    |
| :------------------------------------ | :---------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| **Generation**                        | Okabe-Ito-inspired `@theme` top band (`--color-gen-0..6`)                                       | Distinct CSS band pattern (solid, diagonal stripes, dots, vertical bars, reverse stripes, split bar, crosshatch) |
| **Sex**                               | Blue card tint/border (`--color-sex-male-*`) for male, pink (`--color-sex-female-*`) for female | Square corners + `♂` (male), rounded corners + `♀` (female), dashed neutral border + `?` (unknown)               |
| **Deceased**                          | —                                                                                               | `†` icon                                                                                                         |
| **Former Spouse**                     | Red dashed connector line                                                                       | Dashed line style + `bi-heartbreak-fill` icon                                                                    |
| **Cousin Duplicate**                  | —                                                                                               | `bi-link-45deg` icon + `C1` branch toggle                                                                        |
| **Starting / Focused Person**         | Brand primary ring                                                                              | Solid 4px ring (starting person) / dashed 4px ring + pin icon (highlighted person from Full Family)              |
| **Lineage Zones (default view only)** | Soft tinted background bands                                                                    | Dashed horizontal dividers + _Ancestors_ / _Descendants_ labels (omitted in Full Family view)                    |

- Card names use dark ink on white (`≥ 7:1` contrast) at `≥ 16px`, interactive controls meet `≥ 48×48px`, the chart opens by default on all devices (including smartphones) and is sized with `dvh` units so it fits the phone viewport, and `prefers-reduced-motion` disables chart transition animations (`transition_time = 0`).

---

## 6. Test Coverage & Verification

- **Unit Tests:**
  - [src/lib/server/**tests**/tree-projection.test.ts](../src/lib/server/__tests__/tree-projection.test.ts) — Depth parsing/clamping, year extraction, opaque ID projection, PII stripping, and edge deduplication/filtering.
  - [src/routes/(app)/tree/[id]/**tests**/family-chart-adapter.test.ts](<../src/routes/(app)/tree/[id]/__tests__/family-chart-adapter.test.ts>) — Spouse ordering (`SPOUSE` before `EX_SPOUSE`), child birth-year sorting, unknown-sex preservation, and partnership lookup map.
  - [src/routes/(app)/tree/[id]/**tests**/top-ancestors.test.ts](<../src/routes/(app)/tree/[id]/__tests__/top-ancestors.test.ts>) — Top-ancestor couple collapsing, multi-line separation, and `Full Family` `downDepth` calculation.
  - [src/routes/(app)/people/search/**tests**/SearchPersonView.test.ts](<../src/routes/(app)/people/search/__tests__/SearchPersonView.test.ts>) — Verifies **View tree** action navigates with the opaque person token.
- **Verification Pipeline:** `npm run check`, `npm run lint`, `npm run test` (10/10 suites), and `npm run build` all pass with 0 errors and 0 warnings.

---

## 7. Future Follow-Ups

- **Backend depth cap:** Add an equivalent hard cap on Spring Boot's `GET /persons/{id}/tree` endpoint (tracked in [TODO.md](../TODO.md)).
- **Card photos:** Once `PersonTreeNodeDto` exposes `primaryPhotoId`, wire lazy-loaded authenticated photo images into the existing avatar slot in `FamilyChartCanvas.svelte`.
- **Fixed generation numbering (optional):** If fixed colors across re-centers are needed later, add an absolute generation field to `PersonTreeNodeDto` on the backend.
