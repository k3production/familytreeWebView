# Project Agent Instructions

## Overview

- **Stack:** Svelte 5 (runes), SvelteKit (stateless BFF), Tailwind CSS v4 (`@tailwindcss/vite`), TypeScript (`strict`), Bootstrap Icons.
- **Backend:** Stateless Java Spring Boot REST API (OpenAPI spec: `http://localhost:8080/v3/api-docs`). All API calls are proxied server-side through `src/lib/server/api.ts` using `Authorization: Bearer <token>`.
- **Imports:** Use the `#lib/*` package import alias (configured in `package.json`) for `src/lib/*` modules.

## Verification Commands

Run these before finishing code changes:

- Type & Svelte check: `npm run check`
- Lint & format check: `npm run lint`
- Auto-format: `npm run format`
- Production build: `npm run build`

## Always-Apply Guardrails

### Workflow & Planning

- **Plan first, no unapproved implementation:** Whenever the user asks for a feature, change, or fix, always present a clear plan first without modifying code or files, and wait for the user's explicit approval before implementing (unless the user explicitly asks to implement immediately).
- **Document every implementation:** After completing any feature, fix, or configuration/standard change, create an implementation record at `docs/implementations/YYYY-MM-DD-<short-slug>.md` using [docs/implementations/_TEMPLATE.md](./docs/implementations/_TEMPLATE.md), and update any affected module doc in `docs/` when module behavior changes (if no module doc exists for an affected module, propose creating one such as `docs/<MODULE_NAME>.md` in the plan). Every record must include:
  1. **Summary of Conversation** — user request, clarifications, feedback, and agreed constraints (sanitized: never include secrets, tokens, credentials, or real user PII).
  2. **Plan** — approved implementation plan, scope, and any deviations made during execution.
  3. **Decisions & Reasons** — design rationale, trade-offs, and alternatives considered.
  4. **Business Process** — end-to-end user/domain workflow, roles/permissions, inputs/outputs, validation/edge-case rules, and optional flow diagrams.
  5. **Code & Verification** — file map of created/modified/deleted files, key architectural notes, and verification command results.

### Svelte 5 & Architecture

- Use Svelte 5 runes exclusively (`$props`, `$state`, `$state.raw`, `$derived`, `{#snippet}` / `{@render}`). Never use legacy `$:`, `export let`, `createEventDispatcher`, or `<slot />`.
- Never use `$effect` to synchronize state; use `$derived`.
- Never store mutable `$state` at module scope in `.svelte.ts` files (SSR cross-request leak). Share state via Svelte Context (`setContext`/`getContext`).
- Keep route-private sub-components in `_components/` and heavy route logic in `<feature>-state.svelte.ts`. Promote to `src/lib/components/` only when shared across routes.

### UI, Accessibility & i18n

- **No hardcoded UI strings:** Add every user-facing label, heading, tooltip (`title`), `aria-label`, and error message to `src/lib/i18n/messages.ts` for both `en` and `id`, and render via `i18n.t('...')`.
- **Styling:** Use Tailwind v4 utilities, `@theme` tokens from `src/routes/layout.css`, `cn()` from `#lib/utils/cn.js`, and shared helpers in `src/lib/components/ui/`. Use `focus-visible:outline-hidden` with `focus-visible:ring-4`.
- **Reading-first & responsive:** Design mobile-first across smartphone, tablet, and desktop with zero horizontal page overflow, minimum `16px` (`text-base`) labels / `18px` (`text-lg`) primary text, high contrast, and `≥ 48×48px` touch targets.
- **Viewport-fitted canvases:** Size charts/diagrams with `dvh`-based heights (not fixed pixel heights) and refit on resize/rotation so nothing is clipped on phones.
- **Responsive feedback & loading states:** Never leave screen transitions, form submissions, or async actions without visible feedback. Maintain global route-transition progress (`NavigationProgress` + `aria-busy`), immediate pending/disabled states on submit buttons and navigation controls, and accessible localized `role="status"` loading messages (`motion-reduce:animate-none`).

### Security & BFF Boundaries

- Never expose backend URLs, secrets, or raw JWTs to browser JS; never store tokens or PII in `localStorage`, `sessionStorage`, or URLs.
- Project only required view fields in `+page.server.ts` / `+server.ts`—never forward raw Spring Boot DTOs to the client.
- Enforce authorization in every `+page.server.ts` `load`/`action` and `+server.ts` handler (not only in `+layout.server.ts`).
- All state-changing mutations must use `POST`/`PUT`/`PATCH`/`DELETE` (never `GET`). Never render user-supplied text with `{@html ...}`.

## Detailed Standards (Read When Relevant)

- **[CODING_STANDARD.md](./CODING_STANDARD.md)** — Read before creating/refactoring Svelte 5 logic, BFF API integration, validation, routing, or component/page decomposition.
- **[UI_UX_STANDARD.md](./UI_UX_STANDARD.md)** — Read before designing or modifying UI, Tailwind styles, responsive layouts, accessibility, CRUD views, or i18n strings.
- **[SECURITY_STANDARD.md](./SECURITY_STANDARD.md)** — Read before touching authentication, `hooks.server.ts`, cookies, `+server.ts` endpoints, HTTP headers, media proxying, or PII/anti-scraping logic.
- **[docs/implementations/\_TEMPLATE.md](./docs/implementations/_TEMPLATE.md)** — Required template for documenting every agent-assisted implementation (conversation summary, plan, reasons, business process, and code).
- **[docs/implementations/\_TEMPLATE.md](./docs/implementations/_TEMPLATE.md)** — Required template for documenting every agent-assisted implementation (conversation summary, plan, reasons, business process, and code).
