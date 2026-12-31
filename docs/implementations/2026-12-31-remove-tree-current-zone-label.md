# Implementation Record: Remove "You & Partner(s)" Zone Label from Default Tree Chart

| Field            | Value                                           |
| :--------------- | :---------------------------------------------- |
| **Date**         | `2026-12-31`                                    |
| **Type**         | `Bug Fix`                                       |
| **Status**       | `Completed`                                     |
| **Related Docs** | [FAMILY_TREE_CHART.md](../FAMILY_TREE_CHART.md) |

---

## 1. Summary of Conversation

- **Original Request:** Remove the "You & Partner(s)" label from the default family tree chart because it does not make sense when viewing any person's tree.
- **Agreed Constraints:** Plan first, remove the label cleanly (including unused i18n keys), update `docs/FAMILY_TREE_CHART.md`, and run all verification checks.

---

## 2. Plan

1. Make `labelText` optional (`string | null`) in `addZone` inside `FamilyChartCanvas.svelte` and pass `null` for the middle (`--color-tree-zone-current`) band while keeping **Ancestors** and **Descendants** labels.
2. Remove the unused `tree.zone.current` keys from `src/lib/i18n/messages.ts` (`en` and `id`).
3. Update `docs/FAMILY_TREE_CHART.md` and run format, check, test, lint, and build.

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                | Decision                                                                                      | Rationale & Trade-offs                                                                                                                    | Alternatives Considered                                                          |
| :------------------- | :-------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------- |
| **Middle zone band** | Keep the subtle tinted background band and dashed dividers, omit only the SVG `<text>` label. | Preserves clear visual separation between ancestors, the centered generation, and descendants without misleading "You & Partner(s)" text. | Removing the entire middle band (reduces visual separation of the centered row). |

---

## 4. Business Process

- **Actors & Permissions:** Any authenticated user with `ACCESS_TREE_READ` viewing `/tree/[id]` in the default view.
- **Outputs & Side Effects:** Default tree chart renders **Ancestors** and **Descendants** zone labels only; no "You & Partner(s)" / "Anda & Pasangan" SVG text is rendered.

---

## 5. Code & Verification

### File Map

| File                                                              | Action     | Purpose                                                                   |
| :---------------------------------------------------------------- | :--------- | :------------------------------------------------------------------------ |
| `src/routes/(app)/tree/[id]/_components/FamilyChartCanvas.svelte` | `Modified` | Made `addZone` label optional and passed `null` for the middle zone band. |
| `src/lib/i18n/messages.ts`                                        | `Modified` | Removed unused `tree.zone.current` keys from `en` and `id`.               |
| `docs/FAMILY_TREE_CHART.md`                                       | `Modified` | Updated lineage zone documentation.                                       |

### Verification

| Command / Check     | Result | Notes                                        |
| :------------------ | :----- | :------------------------------------------- |
| `npm run check`     | `Pass` | `svelte-check found 0 errors and 0 warnings` |
| `npm run lint`      | `Pass` | Prettier and ESLint passed with 0 errors     |
| `npm run build`     | `Pass` | Production build succeeded                   |
| `npm test -- --run` | `Pass` | 19/19 test files passed (88/88 tests)        |
