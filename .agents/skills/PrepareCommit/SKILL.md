---
name: PrepareCommit
description: >-
  Use this skill when the user asks to stage current changes, prepare a commit,
  or summarize working tree changes into a ready-to-enter commit message
  without committing automatically.
---

# PrepareCommit

Stage the current working tree changes, review the staged diff, summarize what
changed, and output a ready-to-enter commit message. Do **not** run `git commit`
unless the user explicitly asks to commit.

## Steps

1. **Inspect the working tree**
   Run `git status --short` to see modified, deleted, untracked, and already-staged files.
   - If there are no unstaged or staged changes, inform the user that the working tree is clean and stop.

2. **Check for sensitive or unintended files**
   Before staging, scan the file list for files that should not be committed (for example: `.env*`, credential/key files, local scratch files, or unintended build artifacts).
   - If any suspicious files appear, list them and ask the user whether to exclude them before staging.
   - Otherwise, proceed to stage all changes.

3. **Stage changes and verify**
   Run `git add -A` (or `git add <paths>` if specific files were excluded), then verify what is staged with:
   - `git status --short`
   - `git diff --cached --stat`

4. **Review the staged diff and repository style**
   - Run `git diff --cached` to understand the actual changes. If the diff is very large, inspect per-file stats and targeted diffs (`git diff --cached -- <path>`) so nothing important is missed.
   - Run `git log -n 5 --oneline` to match the repository's commit message convention (for example, concise imperative subject lines such as `Add ...`, `Fix ...`, `Update ...`).

5. **Summarize changes and output the commit message**
   Present the result in two short sections:
   - **Staged changes summary**: Briefly list the key changes and affected areas.
   - **Commit message**: Provide the final commit message inside a fenced `text` code block so it can be copied and entered directly:
     - First line: imperative, concise subject line (ideally ≤ 72 characters, no trailing period unless the repo uses one).
     - Optional body (separated by a blank line): concise bullet points explaining the main changes when multiple distinct items are included.

## Guardrails

- Never run `git commit` or `git push` as part of this skill.
- Never stage secret or credential files without explicit confirmation.
- Base the commit message strictly on the actual staged diff (`git diff --cached`).
