# Implementation Record: Agent Implementation Documentation Guardrails

| Field            | Value                                                         |
| :--------------- | :------------------------------------------------------------ |
| **Date**         | `2026-12-31`                                                  |
| **Type**         | `Guardrail`                                                   |
| **Status**       | `Completed`                                                   |
| **Related Docs** | [AGENTS.md](../../AGENTS.md), [\_TEMPLATE.md](./_TEMPLATE.md) |

---

## 1. Summary of Conversation

- **Original Request:** Add guardrails requiring agents to document the plan, reasons, code, summary of conversation, and business process for every implementation done using agents.
- **Clarifications & Feedback:** Presented the proposed guardrail structure, `docs/implementations/YYYY-MM-DD-<short-slug>.md` naming convention, template file, and first example entry; the user approved the plan with `proceed`. In a follow-up, the user requested that when an affected module has no existing module doc in `docs/`, agents must also propose creating one, and approved the follow-up plan with `proceed`.
- **Agreed Constraints:** Follow the existing plan-first guardrail in `AGENTS.md`, keep `AGENTS.md` concise, and enforce sanitization of secrets/PII in conversation summaries.

---

## 2. Plan

1. Update `AGENTS.md` under **Always-Apply Guardrails → Workflow & Planning** to add the mandatory **Document every implementation** rule covering all five required sections, plus a reference under **Detailed Standards**.
2. Create `docs/implementations/_TEMPLATE.md` as a reusable template with metadata, a privacy/security reminder, and the five required sections.
3. Create this first implementation record (`docs/implementations/2026-12-31-implementation-documentation-guardrails.md`) to establish the convention immediately.
4. Run `npm run lint` to verify Markdown formatting compliance.
5. _(Follow-up)_ Extend the guardrail in `AGENTS.md` and `_TEMPLATE.md` so agents propose creating a module doc (`docs/<MODULE_NAME>.md`) whenever an affected module lacks one.

- **Deviations from Plan:** None.

---

## 3. Decisions & Reasons

| Topic                  | Decision                                                  | Rationale & Trade-offs                                                                                                                    | Alternatives Considered                                                                              |
| :--------------------- | :-------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| **Storage Location**   | Chronological records in `docs/implementations/`          | Keeps per-task audit history append-only and easy to scan without cluttering or overwriting feature-level docs (`docs/PEOPLE_MODULE.md`). | Appending all logs to one giant changelog file (hard to read/merge); mixing logs into feature docs.  |
| **Rule Placement**     | Concise always-apply rule in `AGENTS.md` + `_TEMPLATE.md` | Ensures every agent session sees the requirement immediately while keeping `AGENTS.md` compact and giving a concrete copyable structure.  | Putting the full template inline in `AGENTS.md` (bloats always-loaded prompt instructions).          |
| **Privacy Guard**      | Explicit no-secrets / no-real-PII rule in both files      | Aligns conversation summaries with `SECURITY_STANDARD.md` so sensitive data is never committed into repository docs.                      | Verbatim conversation dumps (risks leaking tokens, credentials, or family member PII into git).      |
| **Missing Module Doc** | Propose creating `docs/<MODULE_NAME>.md` in the plan      | Gradually builds complete module-level docs while respecting the plan-first guardrail instead of silently creating unrequested docs.      | Silently auto-creating module docs (bypasses approval) or leaving undocumented modules undocumented. |
| **Missing Module Doc** | Propose creating `docs/<MODULE_NAME>.md` in the plan      | Gradually builds complete module-level docs while respecting the plan-first guardrail instead of silently creating unrequested docs.      | Silently auto-creating module docs (bypasses approval) or leaving undocumented modules undocumented. |

---

## 4. Business Process

- **Actors & Permissions:** AI coding agents and human reviewers working in this repository.
- **Trigger & Inputs:** Any user-approved feature, bug fix, refactor, or configuration/standard change implemented by an agent.
- **End-to-End Flow:**
  1. User requests a change; agent inspects the codebase and presents a plan (existing plan-first guardrail), including proposing a new `docs/<MODULE_NAME>.md` if an affected module has no module doc yet.
  2. User approves or refines the plan.
  3. Agent implements the changes and runs verification commands.
  4. Before finishing, the agent writes `docs/implementations/YYYY-MM-DD-<short-slug>.md` using `docs/implementations/_TEMPLATE.md` and updates (or creates, if approved) any affected module doc in `docs/`.
  5. Agent verifies formatting/linting and reports completion with clickable links.
- **Outputs & Side Effects:** A permanent, reviewable engineering record capturing context, rationale, business process, and code changes alongside each implementation.

```mermaid
flowchart LR
    A["User Request"] --> B["Agent Presents Plan"]
    B --> C["User Approves Plan"]
    C --> D["Implement & Verify Code"]
    D --> E["Write docs/implementations/ Record"]
    E --> F["Update Affected Module Docs & Lint"]
```

---

## 5. Code & Verification

### File Map

| File                                                                         | Action   | Purpose                                                                            |
| :--------------------------------------------------------------------------- | :------- | :--------------------------------------------------------------------------------- |
| `AGENTS.md`                                                                  | Modified | Added **Document every implementation** guardrail and `_TEMPLATE.md` link.         |
| `docs/implementations/_TEMPLATE.md`                                          | Created  | Standardized template for all five required implementation documentation sections. |
| `docs/implementations/2026-12-31-implementation-documentation-guardrails.md` | Created  | First implementation record documenting this guardrail addition.                   |

### Key Implementation Notes

- Placed the guardrail under **Always-Apply Guardrails → Workflow & Planning** right after **Plan first, no unapproved implementation** so the full lifecycle (plan → approve → implement → document) is read together.
- Explicitly links module docs in `docs/` so long-lived architecture docs stay synchronized with chronological implementation records.

### Verification

| Command / Check | Result | Notes                                  |
| :-------------- | :----- | :------------------------------------- |
| `npm run lint`  | Pass   | Verified Prettier & ESLint compliance. |
