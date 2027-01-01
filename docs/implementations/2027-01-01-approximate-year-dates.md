# Implementation Record: Approximate Year (`YYYY~`) Support for Dates

| Field            | Value                                                                                              |
| :--------------- | :------------------------------------------------------------------------------------------------- |
| **Date**         | `2027-01-01`                                                                                       |
| **Type**         | `Feature`                                                                                          |
| **Status**       | `Completed`                                                                                        |
| **Related Docs** | [docs/PEOPLE_MODULE.md](../PEOPLE_MODULE.md), [docs/FAMILY_TREE_CHART.md](../FAMILY_TREE_CHART.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:** Backend represents imprecise birth/death years as `YYYY~` (e.g., `1990~`); user asked for frontend alternatives to receive and display them.
- **Clarifications & Feedback:** User selected:
  - **Option A** for input: keep `[Exact Date | Year Only]` + an **Approximate year** checkbox in Year Only mode.
  - **Option 1** for display: plain localized words (`About 1990` in `en`, `Sekitar 1990` in `id`).
  - **Clean read-only profile display:** show formatted text (`About 1990` / `Sekitar 1990`, `01/05/1970`, etc.) on `/people/[id]` until **Edit** is clicked.
  - **Scope:** Apply to **Date of Birth**, **Date of Death**, and **Partnership Start/End dates**.

---

## 2. Plan

1. Add `isApproximateYearDate`, `formatFlexibleDateDisplay`, and `YYYY~` validation/range support in `validation.ts`, and preserve trailing `~` in `tree-projection.ts`'s `extractYear`.
2. Upgrade `FlexibleDateInput.svelte` with the Year-Only **Approximate year** checkbox (auto-detecting typed `~`) and a `readonly` prop for clean read-only rendering on `/people/[id]`.
3. Pass `readonly={!pageState.editMode}` on Birth, Death, and Partnership Start/End dates in `PersonDetailView.svelte`, and format approximate years with `common.aboutYearPrefix` (`About` / `Sekitar`) across `PersonQuickPanel.svelte`, `SearchPersonView.svelte`, `PersonDetailsSection.svelte`, and `PersonSearchCombobox.svelte`.
4. Add `en` and `id` translation keys, update unit/component tests, and run full verification (`format`, `test`, `check`, `lint`, `build`).

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                 | Decision                                                        | Rationale & Trade-offs                                                                                      | Alternatives Considered                                 |
| :-------------------- | :-------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------- | :------------------------------------------------------ |
| **Input UX**          | Year Only mode + `Approximate year` checkbox (auto-detects `~`) | Preserves smartphone numeric keypad and compact 2-button mode bar while remaining obvious for older users.  | 3-button mode bar or free-typing `~` only               |
| **Display Format**    | Plain localized words (`About 1990` / `Sekitar 1990`)           | Unambiguous for older readers and screen readers across both English and Bahasa Indonesia.                  | Symbol-only `~1990`                                     |
| **Read-Only Profile** | Render clean read-only formatted input when `!editMode`         | Removes mode-toggle and checkbox clutter while viewing a profile; switches to interactive controls on Edit. | Showing disabled mode toggles & checkboxes in view mode |

---

## 4. Business Process

- **Actors & Permissions:** Authenticated users viewing or editing person profiles, adding family members, searching people, or viewing tree details.
- **End-to-End Flow:**
  1. In Add/Edit mode, selecting **Year only** reveals the **Approximate year** checkbox; entering `1990` with it checked sends `1990~` to the backend (for Birth, Death, and Partnership Start/End dates).
  2. When receiving `1990~` from the backend, all read-only views (`/people/[id]` before Edit, Search results, Comboboxes, Tree Quick Panel) display `About 1990` (`en`) or `Sekitar 1990` (`id`), while Tree sibling sorting continues to use the numeric year `1990`.

---

## 5. Code & Verification

### File Map

| File                                                                  | Action     | Purpose                                                                                          |
| :-------------------------------------------------------------------- | :--------- | :----------------------------------------------------------------------------------------------- |
| `src/routes/(app)/people/add/validation.ts`                           | `Modified` | Added `isApproximateYearDate`, `formatFlexibleDateDisplay`, and `YYYY~` validation/range support |
| `src/lib/server/tree-projection.ts`                                   | `Modified` | Preserved trailing `~` in `extractYear('1990~')` while keeping numeric birth-order sorting       |
| `src/routes/(app)/people/add/_components/FlexibleDateInput.svelte`    | `Modified` | Added `Approximate year` checkbox in Year Only mode and `readonly` clean display mode            |
| `src/routes/(app)/people/[id]/_components/PersonDetailView.svelte`    | `Modified` | Passed `readonly={!pageState.editMode}` to Birth, Death, and Partnership Start/End date inputs   |
| `src/routes/(app)/tree/[id]/_components/PersonQuickPanel.svelte`      | `Modified` | Formatted `birthYear` and `deathYear` via `formatFlexibleDateDisplay`                            |
| `src/routes/(app)/people/search/_components/SearchPersonView.svelte`  | `Modified` | Passed localized `common.aboutYearPrefix` to `formatPersonDisambiguation`                        |
| `src/routes/(app)/people/add/_components/PersonDetailsSection.svelte` | `Modified` | Passed localized `common.aboutYearPrefix` to `formatPersonDisambiguation`                        |
| `src/routes/(app)/people/add/_components/PersonSearchCombobox.svelte` | `Modified` | Passed localized `common.aboutYearPrefix` to `formatPersonDisambiguation`                        |
| `src/lib/i18n/messages.ts`                                            | `Modified` | Added `common.aboutYearPrefix` and `people.add.date.approximateLabel` in `en` and `id`           |
| `src/routes/(app)/people/add/__tests__/validation.test.ts`            | `Modified` | Added unit tests for `YYYY~` validation, formatting, and range checks                            |
| `src/lib/server/__tests__/tree-projection.test.ts`                    | `Modified` | Added `extractYear('1990~')` assertion                                                           |
| `src/routes/(app)/people/[id]/__tests__/PersonDetailView.test.ts`     | `Modified` | Added component test for clean read-only `About 1990` display and edit-mode approximate checkbox |

### Verification

| Command / Check | Result | Notes                                                                                        |
| :-------------- | :----- | :------------------------------------------------------------------------------------------- |
| `npm run test`  | `Pass` | 28/28 test files passed (128/128 tests), including `validation`, `tree-projection`, & Detail |
| `npm run check` | `Pass` | `svelte-check` found 0 errors and 0 warnings                                                 |
| `npm run lint`  | `Pass` | Prettier formatting and ESLint passed with 0 errors and 0 warnings                           |
| `npm run build` | `Pass` | Production SSR + client build succeeded cleanly                                              |
