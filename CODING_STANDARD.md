# Svelte & SvelteKit Engineering Standards

This document defines the architectural, coding, routing, decomposition, and stateless API integration standards for this project. All contributors and AI coding assistants must adhere to these patterns.

- For styling, responsive layout, accessibility, CRUD UX, and internationalization requirements, see [UI_UX_STANDARD.md](./UI_UX_STANDARD.md).
- For authentication, JWT/cookie lifecycle, CSRF, PII protection, anti-indexing, anti-scraping, and HTTP hardening requirements, see [SECURITY_STANDARD.md](./SECURITY_STANDARD.md).

---

## 1. Svelte 5 Component & Reactivity Rules

### Use Runes Exclusively

- **Props:** Always use `$props()` with TypeScript interfaces instead of `export let`.
- **State:** Use `$state()` for local reactive state and `$state.raw()` for large, immutable API DTOs to avoid deep-proxy overhead.
- **Derived Values:** Use `$derived()` or `$derived.by()` for computed values.
- **No Legacy Syntax:** Do not use Svelte 4 reactive statements (`$:`), `createEventDispatcher`, or `<slot />`.

### Minimize `$effect`

- **Never use `$effect` to synchronize state.** If a value can be computed from existing state or props, use `$derived`.
- **Valid `$effect` uses:** Only use `$effect` for side effects interacting with external systems (manual DOM manipulation, third-party libraries, analytics, or `localStorage`).

### Composition with Snippets

- Use `{#snippet name(params)}` and `{@render name(args)}` instead of `<slot />` for reusable markup and component composition.

### SSR-Safe State Management

- **Never store mutable `$state` in module-level variables** (`.svelte.ts` files). On the Node/SSR server, module state persists across requests and causes cross-user data leaks.
- **Use Svelte Context:** Instantiate reactive state classes inside a root component and share them down the tree via `setContext` / `getContext` (or `createContext`).

### Local Component State Isolation & Cleanup

- **Key stateful views on dynamic routes:** SvelteKit reuses `+page.svelte` and its child components when navigating between sibling dynamic route params (e.g., `/people/[id]` → `/people/[otherId]`). Wrap stateful detail views in `{#key data.<entity>.id}` (or isolate per-row state in dedicated child components) so component-local `$state` and timers never leak across records.
- **Avoid stale prop-initialized `$state`:** Do not capture a prop once via `let mode = $state(computeFrom(prop))` if the prop can be externally reset (e.g., cancelling edits or resetting a form). Compute it with `$derived` / `$derived.by()` so the UI stays in sync without using `$effect`.
- **Never use one-way `value={prop}` on interactive inputs without an input/change handler:** Setting `value={prop}` (or `checked={prop}`) on an `<input>`, `<textarea>`, or `<select>` without `bind:value` or a matching `oninput`/`onchange` handler that updates local state causes Svelte to reset the user's typed or selected value whenever any unrelated local state (such as a password-visibility toggle or submitting flag) triggers a re-render. Always either use `bind:value` or pair `value={derivedValue}` with an explicit `oninput`/`onchange` handler writing to local `$state` (e.g., `const value = $derived(userInput ?? initialProp)`), and pass `update({ reset: false })` in `use:enhance` when preserving inputs on failure.
- **Clean up keyed local state and timers on every exit path:** Whenever a component holds local maps keyed by row ID (e.g., search queries, dropdown results) or debounce timers (`setTimeout`), scope generated row IDs to the owning entity ID and clear entries, invalidate in-flight request sequences, and cancel timers on pick, quick-add, clear, row removal, cancel/save, and unmount (`onDestroy`).

---

## 2. Stateless Spring Boot API Integration (BFF Pattern)

SvelteKit acts as a **stateless Backend-for-Frontend (BFF)** proxy to a stateless Java Spring Boot REST API (`SessionCreationPolicy.STATELESS`). Neither SvelteKit nor Spring Boot stores server-side session state.

### Server-to-Server Communication

- **Proxy via SvelteKit Server:** Route all Spring Boot API calls through `+page.server.ts`, `+layout.server.ts`, or `+server.ts`. Never expose internal Spring Boot URLs or raw tokens to the browser.
- **Centralized Stateless API Client:** Send all requests through a typed wrapper in `src/lib/server/api.ts` that attaches the `Authorization: Bearer <token>` header, sets `Accept: application/json`, and enforces request timeouts.
- **No Session Cookies Forwarded:** Do not forward `JSESSIONID` or CSRF cookies to Spring Boot; rely strictly on stateless bearer tokens and standard `Authorization` headers.

### Stateless Auth & JWT Lifecycle

Authentication, `HttpOnly` cookie storage, JWT signature verification, `hooks.server.ts` request pipeline, and immediate logout invalidation rules are defined in [SECURITY_STANDARD.md](./SECURITY_STANDARD.md#1-stateless-auth-jwt--cookie-lifecycle).

### Data Mapping & DTOs

- **Contract Alignment:** Mirror Spring Boot request/response DTOs as TypeScript interfaces in `src/lib/types/api.ts` (ideally generated from Spring Boot's OpenAPI/Swagger spec via `openapi-typescript`).
- **Pagination (`Page<T>`):** Standardize a shared TypeScript generic `SpringPage<T>` matching Spring Data's `Page` response structure (`content`, `totalElements`, `totalPages`, `number`, `size`).
- **Date & Number Formatting:** Spring Boot serializes `Instant`/`LocalDateTime` as ISO-8601 strings and `BigDecimal` as numbers or strings. Format these in `src/lib/utils/format.ts` rather than inside Svelte templates.
- **Spring Error Mapping:** Map Spring Boot `ProblemDetail` (RFC 7807) or validation responses (`MethodArgumentNotValidException`) into SvelteKit's `fail(400, { errors })` for forms or `error(status, message)` for page loads.

### Mutations & Async Queries

- **Form Actions:** Use `+page.server.ts` Form Actions paired with `use:enhance` for `POST`, `PUT`, `PATCH`, and `DELETE` operations.
- **Internal JSON Endpoints (`+server.ts`):** Use SvelteKit `+server.ts` routes only when client-side UI components need async JSON data (e.g., debounced search, table pagination/sorting, or streamed file downloads from Spring Boot).

---

## 3. Project Structure & Boundaries

```text
src/
├── lib/
│   ├── components/
│   │   ├── ui/           # Generic primitives (Button, Input, Modal, Table)
│   │   └── domain/       # Feature-specific components (OrderCard, UserForm)
│   ├── server/
│   │   ├── api.ts        # Stateless typed fetch client for Spring Boot
│   │   └── auth.ts       # JWT cookie helpers & token refresh logic
│   ├── state/            # Context builders & .svelte.ts state classes
│   ├── types/
│   │   └── api.ts        # Spring Boot DTOs & SpringPage<T> interfaces
│   └── utils/            # Pure helpers (cn class merger, date/currency formatters)
├── routes/               # File-based routing (+page.svelte, +page.server.ts, etc.)
└── hooks.server.ts       # Stateless JWT cookie parsing, refresh, and route guards
```

### Environment Variables

- Store Spring Boot base URLs and JWT verification keys (if verifying signatures in SvelteKit) in `$env/static/private` or `$env/dynamic/private` (e.g., `SPRING_API_BASE_URL=http://localhost:8080/api/v1`).
- Never prefix internal backend URLs or keys with `PUBLIC_`.

---

## 4. Validation, Error Handling & Code Quality

- **Double Validation:** Validate form inputs on the SvelteKit server (e.g., Zod/Valibot) before calling Spring Boot to fail fast, while still mapping Spring Boot's `400 Bad Request` field validation errors gracefully.
- **Forgiving Input Parsing & Normalization:** Accept natural human input variations—such as 1- or 2-digit day/month in `d/m/yyyy` dates (`6/10/1975` as well as `06/10/1975`) and surrounding whitespace—and normalize them to canonical ISO/API formats (`yyyy-MM-dd`) before running strict semantic validation (calendar validity, date ranges, future-date checks).
- **Code Quality:** Enforce `"strict": true` in `tsconfig.json` and run `svelte-check`, `eslint`, and `prettier` (with `prettier-plugin-svelte` and `prettier-plugin-tailwindcss`) in CI.
- **Security Standards:** Follow [SECURITY_STANDARD.md](./SECURITY_STANDARD.md) for authorization, CSRF protection, PII minimization, anti-indexing, anti-scraping, CSP, and HTTP security headers.

---

## 5. SvelteKit Routing Standards

Use SvelteKit's standard **file-system-based routing** under `src/routes/` exclusively. Do not introduce third-party client-side routers (e.g., `svelte-spa-router`, `svelte-routing`) or manual hash-based routing.

### Standard Route Files

- **`+page.svelte`**: Page UI for a route segment.
- **`+layout.svelte`**: Shared UI wrapper across child routes. Always render child content with Svelte 5 `{@render children()}` (never `<slot />`).
- **`+page.server.ts` / `+layout.server.ts`**: Preferred location for data loading (`load`) and form mutations (`actions`) that communicate with the Spring Boot API.
- **`+page.ts` / `+layout.ts`**: Universal load functions—use only for client-safe transformations or non-serializable data; never call internal backend URLs directly from universal loads.
- **`+server.ts`**: Internal JSON or streaming endpoints when client-side UI requires async requests.
- **`+error.svelte`**: Route-level error boundaries to handle `error(status, message)` responses cleanly.

### Route Organization & Dynamic Segments

- **Dynamic & Rest Parameters:** Use standard SvelteKit segment syntax (`[id]`, `[[optional]]`, `[...rest]`).
- **Route Groups:** Use parentheses folders (e.g., `(auth)/login`, `(app)/tree/[id]`) to share layouts without changing the URL path.
- **Param Matchers:** Validate route parameter formats (e.g., UUIDs) using matchers in `src/params/` (e.g., `[id=uuid]`) so invalid URLs fail fast with `404`.
- **Co-location:** Place components or helpers used by a single route alongside its `+page.svelte` (files without a `+` prefix are ignored by the router; prefer `_components/` for route-private sub-components—see [Section 6](#6-component--page-decomposition-guidelines)). Promote to `src/lib/components/` only when shared across multiple routes.

### Navigation & URL State

- **Declarative Links:** Prefer standard `<a href="...">` elements for navigation so SvelteKit's client-side router, preloading (`data-sveltekit-preload-data`), and accessibility work natively.
- **Programmatic Navigation:** Use `goto()` from `$app/navigation` on the client, and `redirect(303, '/path')` from `@sveltejs/kit` in server `load` functions and form actions.
- **Route State:** Read current URL, params, and status from `$app/state` (`page.url`, `page.params`, `page.status`) instead of the legacy `$app/stores` (`$page`).
- **URL-Driven UI State:** Store non-PII pagination, sorting, and view state in URL query parameters (`?page=0&size=20&sort=asc`) so views remain bookmarkable and SSR-compatible; never put PII (names, emails, DOBs) into URL query strings.

### Route Guards

- Perform coarse-grained authentication redirects in `hooks.server.ts`, and always enforce fine-grained authorization checks in each `+page.server.ts` `load` and `action` (never rely solely on `+layout.server.ts` for security).

---

## 6. Component & Page Decomposition Guidelines

### When to Split (~300–500+ Lines)

Split a `+page.svelte`, `+layout.svelte`, or component file based on **separation of concerns** rather than line count alone:

- **Distinct UI Regions:** Extract self-contained visual blocks (e.g., filter bars, data tables, drawers, modals) into dedicated child components to isolate local UI state.
- **Complex State & API Logic:** Move heavy reactive state, form validation, and CRUD/API handlers out of `<script>` blocks into `.svelte.ts` (using Svelte 5 runes) or `.ts` modules.
- **Reusable UI Patterns:** Promote repeated elements (e.g., pagination, status badges, confirmation dialogs) to a shared `$lib/components/` directory.

### When to Keep Together

- **Static or Simple Markup:** Do not split files that are long solely due to static HTML/Tailwind content (e.g., landing pages, documentation, legal text) without complex logic.
- **Tightly Coupled State:** Avoid splitting if doing so forces excessive prop drilling (e.g., passing 6+ props or callbacks across multiple layers) without a clear boundary.

### Recommended Route Co-Location Structure

Keep route-specific components and state modules co-located inside the route folder using an underscore prefix (`_`) so SvelteKit ignores them as routes:

```text
src/routes/<feature>/
├── +page.svelte              # Layout orchestration & high-level composition (~100–150 lines)
├── <feature>-state.svelte.ts # Reactive state ($state, $derived), API calls, and business logic
└── _components/              # Route-private UI sub-components
    ├── <Feature>Filters.svelte
    ├── <Feature>Table.svelte
    └── <Feature>Modal.svelte
```

### Refactoring Rules

- **Keep `+page.svelte` Declarative:** Aim for `+page.svelte` (and `+layout.svelte`) to read like a high-level layout blueprint that wires state modules to sub-components.
- **Share State Cleanly:** When multiple route sub-components need access to the same state, pass a reactive state class/object from `.svelte.ts` or use Svelte's `setContext`/`getContext` instead of deep prop chains.
