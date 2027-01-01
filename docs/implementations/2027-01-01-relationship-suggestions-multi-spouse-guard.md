# Implementation Record: Multi-Spouse Guard for Relationship Suggestions

| Field            | Value                                        |
| :--------------- | :------------------------------------------- |
| **Date**         | `2027-01-01`                                 |
| **Type**         | `Bug Fix`                                    |
| **Status**       | `Completed`                                  |
| **Related Docs** | [docs/PEOPLE_MODULE.md](../PEOPLE_MODULE.md) |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:** User reported that when a person has multiple spouses (e.g., `Husband` with `Wife1` and `Wife2`), relationship suggestions recommended linking `Husband + Wife1`'s children to `Wife2` (and vice versa), which would create 3-parent children and break the family tree chart.
- **Clarifications & Feedback:** Approved the proposed fix (`Proceed`).
- **Agreed Constraints:** Prevent suggesting a 3rd parent across Rules 2, 3, and 5 while keeping genuine missing-parent suggestions working for children who only have 1 recorded parent.

---

## 2. Plan

1. Track known parent IDs per child (`knownParentsByChildId`) in `relationship-suggestions-engine.ts` and block `canSuggestParentChild(parentId, childId)` whenever `childId` already has `≥ 2` known parents.
2. In `relationship-suggestions.ts`, fetch existing parents (`getPersonParents`) for partner children not already in `childParentsByChildId` so Rule 3 (viewing `Wife2`) knows when a partner's child already has 2 parents.
3. Add multi-spouse unit tests in `relationship-suggestions.test.ts` covering Rules 2, 3, and 5.
4. Run `npm run format`, `npm run test`, `npm run check`, `npm run lint`, and `npm run build`.

- **Deviations from Plan:** Follow-up hardening made Rules 3 and 5 fail-closed (`if (!childParentsByChildId.has(childId)) continue;`), raised `MAX_HOP2_LOOKUP_IDS` from `25` to `100`, and updated `PersonDetailState` + `RelationshipSuggestionsPanel.svelte` so accepting a parent suggestion immediately dismisses competing parent suggestions for the same child while **Add All** skips ambiguous multi-spouse parent choices (and hides when only competing choices remain).

---

## 3. Decisions & Reasons

| Topic                    | Decision                                                                             | Rationale & Trade-offs                                                                                       | Alternatives Considered                                                           |
| :----------------------- | :----------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| **Multi-Spouse Guard**   | Centralize `knownParentsByChildId.get(childId).size >= 2` in `canSuggestParentChild` | Protects Rules 2, 3, and 5 uniformly while still suggesting missing parents for 1-parent children.           | Disabling suggestions for all multi-spouse parents (too broad)                    |
| **Partner Child Lookup** | Fetch `getPersonParents` for partner children in `loadRelationshipSuggestions`       | Necessary for Rule 3 when viewing `Wife2` so children already belonging to `Husband + Wife1` are suppressed. | Skipping Rule 3 entirely for multi-spouse couples (misses single-parent children) |

---

## 4. Business Process

- **Actors & Permissions:** Authenticated users viewing `/people/[id]` with relationship suggestion recommendations.
- **End-to-End Flow:** Whenever a child already has 2 recorded parents (`Husband + Wife1`), no suggestion recommends adding `Wife2` as a 3rd parent—whether viewing `Husband`, `Wife2`, or the `Child`.

---

## 5. Code & Verification

### File Map

| File                                                        | Action     | Purpose                                                                                                  |
| :---------------------------------------------------------- | :--------- | :------------------------------------------------------------------------------------------------------- |
| `src/lib/server/relationship-suggestions-engine.ts`         | `Modified` | Tracked `knownParentsByChildId` and blocked `canSuggestParentChild` when a child already has ≥ 2 parents |
| `src/lib/server/relationship-suggestions.ts`                | `Modified` | Fetched existing parents for partner children so Rule 3 respects the 2-parent limit                      |
| `src/lib/server/__tests__/relationship-suggestions.test.ts` | `Modified` | Added multi-spouse unit tests covering Rules 2, 3, and 5                                                 |

### Verification

| Command / Check | Result | Notes                                                                            |
| :-------------- | :----- | :------------------------------------------------------------------------------- |
| `npm run test`  | `Pass` | 28/28 test files passed (125/125 tests), including multi-spouse suggestion tests |
| `npm run check` | `Pass` | `svelte-check` found 0 errors and 0 warnings                                     |
| `npm run lint`  | `Pass` | Prettier formatting and ESLint passed with 0 errors and 0 warnings               |
| `npm run build` | `Pass` | Production SSR + client build succeeded cleanly                                  |
