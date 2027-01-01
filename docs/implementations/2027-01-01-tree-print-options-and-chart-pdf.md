# Implementation Record: Unified Print PDF & Tree Chart-as-PDF (Step 2)

| Field            | Value                                                                                              |
| :--------------- | :------------------------------------------------------------------------------------------------- |
| **Date**         | `2027-01-01`                                                                                       |
| **Type**         | `Feature` / `Refactor`                                                                             |
| **Status**       | `Completed`                                                                                        |
| **Related Docs** | [docs/FAMILY_TREE_CHART.md](../FAMILY_TREE_CHART.md), [docs/PEOPLE_MODULE.md](../PEOPLE_MODULE.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:** Add a consistent **Print PDF** function to Tree View (`/tree/[id]`) alongside Profile (`/people/[id]`), offering a choice in Tree View between the **Classic Data Printout (PDF)** and exporting the **Current Chart as PDF**.
- **Clarifications & Feedback:**
  - User requested splitting the navigation consistency work (Step 1 / Commit 1) and all print-related changes (Step 2 / Commit 2) into separate commits.
  - Confirmed `jsPDF` is MIT-licensed (free for commercial use) and approved **Option A (Direct 1-click `.pdf` download via lazy-loaded `jsPDF`)**.
- **Agreed Constraints:** Lazy-load `jsPDF` so it does not bloat initial bundles, keep filenames non-PII (`family-tree-printout.pdf` and `family-tree-chart.pdf`), maintain `≥ 48×48px` accessible controls and full `en` + `id` localization.

---

## 2. Plan

1. Install `jspdf` (MIT license) and extract a shared classic PDF download helper (`src/lib/utils/printout.ts`), refactoring `/people/[id]/+page.svelte` to use it.
2. Implement crisp vector Chart-as-PDF export (`src/routes/(app)/tree/[id]/chart-pdf-export.ts`) supporting both **Chart View** (`FamilyChartCanvas.exportPdfSnapshot()`) and **Fan View** (`FanChartCanvas.exportPdfLayout()`).
3. Add **Print PDF** to the Tree View header in slot 3 (matching Profile) and render an accessible **Print Options** `<Modal>` with **Classic Data Printout (PDF)** and **Current Chart as PDF** choices, plus loading and dismissible error feedback.
4. Add unit/component tests, update `docs/FAMILY_TREE_CHART.md`, and run `npm run format`, `npm run test`, `npm run check`, `npm run lint`, and `npm run build`.

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                          | Decision                                                          | Rationale & Trade-offs                                                                                                                                                               | Alternatives Considered                                                                                |
| :----------------------------- | :---------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| **Chart PDF engine**           | Lazy-loaded `jsPDF` (MIT) vector rendering                        | Produces crisp, zoomable vector PDFs with 1-click download matching Classic Print PDF, avoids `html2canvas` Tailwind/CSP issues, and auto-sizes the page to fit large trees cleanly. | Browser `@media print` / `window.print()` (requires print dialog, harder to scale wide trees cleanly). |
| **Non-PII download filenames** | `family-tree-printout.pdf` & `family-tree-chart.pdf`              | Complies with `SECURITY_STANDARD.md` §3 by keeping person names out of download filenames.                                                                                           | Including person fullName in filename.                                                                 |
| **List View chart export**     | Disable Chart-as-PDF option with an explanatory hint in List View | Keeps expectations clear when no graphical canvas is mounted; Classic Data Printout remains available.                                                                               | Silently switching view modes on print click.                                                          |

---

## 4. Business Process

- **Actors & Permissions:** Authenticated users with an active family context viewing `/people/[id]` or `/tree/[id]`.
- **Trigger & Inputs:** Clicking **Print PDF** in the Profile header (downloads Classic Data Printout directly) or in the Tree View header (opens the **Print Options** modal).
- **End-to-End Flow:**
  1. On `/tree/[id]`, clicking **Print PDF** opens the Print Options modal.
  2. Choosing **Classic Data Printout (PDF)** calls `downloadPersonPrintout()` against `/people/[rootId]/printout?download=true&up=<upDepth>&down=<downDepth>`.
  3. Choosing **Current Chart as PDF** captures the active Chart View snapshot (cards + connector paths) or Fan View layout (concentric wedges + center circle), dynamically imports `jsPDF`, renders a vector PDF sized to fit the tree, and downloads `family-tree-chart.pdf`.
  4. Errors display a dismissible localized `<Alert>` without losing tree state; `401` redirects to `/login`.
- **Outputs & Side Effects:** Client-side `.pdf` file download; no server state mutations.

---

## 5. Code & Verification

### File Map

| File                                                              | Action     | Purpose                                                                                     |
| :---------------------------------------------------------------- | :--------- | :------------------------------------------------------------------------------------------ |
| `package.json`, `package-lock.json`                               | `Modified` | Added `jspdf` (MIT) dependency.                                                             |
| `src/lib/utils/printout.ts`                                       | `Created`  | Shared classic PDF printout fetch/download helper.                                          |
| `src/lib/utils/__tests__/printout.test.ts`                        | `Created`  | Unit tests for `downloadPersonPrintout`.                                                    |
| `src/routes/(app)/people/[id]/+page.svelte`                       | `Modified` | Refactored Profile Print PDF handler to use shared `downloadPersonPrintout`.                |
| `src/routes/(app)/tree/[id]/chart-pdf-export.ts`                  | `Created`  | Lazy-loaded `jsPDF` vector exporter for Family Chart and Fan Chart views.                   |
| `src/routes/(app)/tree/[id]/__tests__/chart-pdf-export.test.ts`   | `Created`  | Unit tests for SVG path parsing, chart bounds, and vector PDF export.                       |
| `src/routes/(app)/tree/[id]/_components/FamilyChartCanvas.svelte` | `Modified` | Added `exportPdfSnapshot()` method.                                                         |
| `src/routes/(app)/tree/[id]/_components/FanChartCanvas.svelte`    | `Modified` | Added `exportPdfLayout()` method.                                                           |
| `src/routes/(app)/tree/[id]/+page.svelte`                         | `Modified` | Wired `onPrintClassic` using `downloadPersonPrintout` with current `upDepth`/`downDepth`.   |
| `src/routes/(app)/tree/[id]/_components/TreeView.svelte`          | `Modified` | Added **Print PDF** header button, **Print Options** modal, loading state, and error alert. |
| `src/routes/(app)/tree/[id]/__tests__/TreeViewHeader.test.ts`     | `Modified` | Added tests for Print Options modal, Classic/Chart options, and List View disabled hint.    |
| `src/routes/(app)/tree/[id]/__tests__/TreeViewTestHost.svelte`    | `Modified` | Forwarded optional print callbacks for testing.                                             |
| `src/lib/i18n/messages.ts`                                        | `Modified` | Added `tree.print.*` translation keys in `en` and `id`.                                     |
| `docs/FAMILY_TREE_CHART.md`                                       | `Modified` | Documented Tree View Print PDF options and Chart-as-PDF export.                             |

### Verification

| Command / Check | Result | Notes                                                               |
| :-------------- | :----- | :------------------------------------------------------------------ |
| `npm run test`  | `Pass` | 32/32 test files passed (148/148 tests, including new print tests). |
| `npm run check` | `Pass` | 0 errors, 0 warnings (`svelte-check`).                              |
| `npm run lint`  | `Pass` | Prettier and ESLint passed with 0 issues.                           |
| `npm run build` | `Pass` | Production build succeeded with `jsPDF` in a lazy-loaded chunk.     |
