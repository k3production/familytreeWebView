# Implementation Record: <Short Descriptive Title>

| Field            | Value                                                                                     |
| :--------------- | :---------------------------------------------------------------------------------------- |
| **Date**         | `YYYY-MM-DD`                                                                              |
| **Type**         | `Feature` / `Bug Fix` / `Refactor` / `Guardrail` / `Ops`                                  |
| **Status**       | `Completed` / `Partially Completed`                                                       |
| **Related Docs** | _Link updated/new module docs in `docs/` (or note if creating one was proposed) or `N/A`_ |

> **Privacy & Security Reminder:** Never record secrets, API keys, JWTs, credentials, internal-only hostnames, or real user PII in this document (see `SECURITY_STANDARD.md`). Summarize user inputs and examples using placeholders or synthetic data.

---

## 1. Summary of Conversation

- **Original Request:** _What the user asked for._
- **Clarifications & Feedback:** _Key questions asked, user preferences, and course corrections during the session._
- **Agreed Constraints:** _Scope limits, non-goals, or explicit guardrails confirmed with the user._

---

## 2. Plan

_Record the approved plan before implementation began, plus any deviations discovered while executing._

1. _Step 1_
2. _Step 2_
3. _Step 3_

- **Deviations from Plan:** _None, or explain what changed and why._

---

## 3. Decisions & Reasons

| Topic       | Decision         | Rationale & Trade-offs                           | Alternatives Considered      |
| :---------- | :--------------- | :----------------------------------------------- | :--------------------------- |
| _e.g. Auth_ | _Chosen pattern_ | _Why this approach fits project standards/needs_ | _Other options and why nope_ |

---

## 4. Business Process

- **Actors & Permissions:** _Who triggers this workflow and what auth/role/family-context checks apply._
- **Trigger & Inputs:** _How the workflow starts and what data/parameters it accepts._
- **End-to-End Flow:** _Step-by-step business/user flow, including validation rules, state transitions, and edge cases._
- **Outputs & Side Effects:** _What the user sees, what persists, and any downstream effects._

```mermaid
flowchart LR
    A["Trigger / User Action"] --> B["Validation & Auth"]
    B --> C["Processing / BFF Call"]
    C --> D["Result / UI State"]
```

_(Remove or replace the diagram above with a flow/sequence diagram tailored to the implementation, or omit if not applicable.)_

---

## 5. Code & Verification

### File Map

| File                | Action                 | Purpose                                 |
| :------------------ | :--------------------- | :-------------------------------------- |
| `path/to/file.ts`   | `Created` / `Modified` | _Brief summary of changes in this file_ |
| `path/to/removed.s` | `Deleted`              | _Why it was removed_                    |

### Key Implementation Notes

- _Highlight important components, server endpoints, types, state transitions, i18n keys, or security boundaries._

### Verification

| Command / Check  | Result         | Notes                                    |
| :--------------- | :------------- | :--------------------------------------- |
| `npm run check`  | `Pass` / `N/A` | _Errors/warnings summary_                |
| `npm run lint`   | `Pass` / `N/A` | _ESLint & Prettier check_                |
| `npm run build`  | `Pass` / `N/A` | _Production build status_                |
| Unit / Manual QA | `Pass` / `N/A` | _Tests run or manual verification notes_ |
