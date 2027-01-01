# Implementation Record: Person Detail Relationship Group Header Hierarchy

| Field            | Value                                        |
| :--------------- | :------------------------------------------- |
| **Date**         | `2027-01-01`                                 |
| **Type**         | `Refactor` / `Feature`                       |
| **Status**       | `Completed`                                  |
| **Related Docs** | [docs/PEOPLE_MODULE.md](../PEOPLE_MODULE.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:** Improve the visual distinction between parent/partner grouping headers and the actual sibling and child rows on the Person Details page (`/people/[id]`).
- **Clarifications & Feedback:** Presented a plan and an interactive visual preview comparing Before, Proposed (Soft Tinted Header), and Alternative (Dark Bar) styles across Siblings and Children. The user selected the **Proposed (Tinted)** color style.
- **Agreed Constraints:** Maintain high contrast (`≥ 16px` readable text, `≥ 48×48px` touch targets), non-color-only cues (icons, role prefixes, count pills, indentation), and visual consistency between Siblings and Children group containers.

---

## 2. Plan

1. Restyle `inlinePersonLink` in `PersonDetailView.svelte` as a compact header chip (`border-2`, `bg-brand-card`, `min-h-12`) so parent/partner links in group headers look distinct from member rows.
2. Update both `siblingGroups` and `childGroups` in `PersonDetailView.svelte` to use a soft-tinted header band (`bg-tree-zone-current` + `border-l-4 border-l-brand-primary` for known parents/partners; `bg-brand-border/35` + `border-l-4 border-l-brand-muted` for unknown/unsaved groups), explicit leading icons and role prefixes (`Parents:` / `With`), right-aligned count pills, and indented nested member lists with a vertical guide bar.
3. Update `PersonDetailView.test.ts` and `docs/PEOPLE_MODULE.md`, and run `npm run format`, `npm run test`, `npm run check`, `npm run lint`, and `npm run build`.

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                 | Decision                                                                                 | Rationale & Trade-offs                                                                                                 | Alternatives Considered                                                                           |
| :-------------------- | :--------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------ |
| **Header color tone** | Soft green tint (`bg-tree-zone-current`) + strong left accent (`border-l-brand-primary`) | Clearly separates group headers from white/zebra member rows while keeping a calm, reading-first look for older users. | Solid dark `bg-brand-primary` bar (higher visual weight; user preferred the softer tinted style). |
| **Hierarchy cue**     | Icon + role prefix + chip links + count pill + indented left guide bar                   | Ensures color-blind users and quick scanners can immediately distinguish group headers from nested sibling/child rows. | Color tint alone (violates color-independence standard).                                          |

---

## 4. Business Process

- **Actors & Permissions:** Authenticated users viewing or editing `/people/[id]` when a person has half-siblings or multiple spouse/co-parent child groups.
- **End-to-End Flow:** No functional or API changes; visual hierarchy clearly distinguishes parent/partner group headers from member rows in both read-only and edit modes.

---

## 5. Code & Verification

### File Map

| File                                                               | Action     | Purpose                                                                                                                |
| :----------------------------------------------------------------- | :--------- | :--------------------------------------------------------------------------------------------------------------------- |
| `src/routes/(app)/people/[id]/_components/PersonDetailView.svelte` | `Modified` | Styled group header bands, header link chips, count pills, and indented nested lists for Siblings and Children groups. |
| `src/routes/(app)/people/[id]/__tests__/PersonDetailView.test.ts`  | `Modified` | Verified `Parents:` group header prefix alongside existing sibling/child grouping assertions.                          |
| `docs/PEOPLE_MODULE.md`                                            | `Modified` | Documented the updated visual grouping hierarchy for Siblings and Children.                                            |

### Verification

| Command / Check | Result | Notes                                     |
| :-------------- | :----- | :---------------------------------------- |
| `npm run test`  | `Pass` | 32/32 test files passed (148/148 tests).  |
| `npm run check` | `Pass` | 0 errors, 0 warnings (`svelte-check`).    |
| `npm run lint`  | `Pass` | Prettier and ESLint passed with 0 issues. |
| `npm run build` | `Pass` | Production build succeeded cleanly.       |
