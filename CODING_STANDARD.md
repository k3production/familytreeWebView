# Svelte & SvelteKit Engineering Standards

This document defines the architectural, coding, styling, and stateless API integration standards for this project. All contributors and AI coding assistants must adhere to these patterns.

For authentication, JWT/cookie lifecycle, CSRF, PII protection, anti-indexing, anti-scraping, and HTTP hardening requirements, see [SECURITY_STANDARD.md](./SECURITY_STANDARD.md).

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

## 4. Styling, Responsive & Accessible UI/UX Standards

- **CSS-First Tailwind v4 Setup & Third-Party Layering:** Use `@tailwindcss/vite` with `@import 'tailwindcss';` in `src/routes/layout.css` (no legacy `tailwind.config.*` or PostCSS config). Import third-party stylesheets (e.g., `bootstrap-icons/font/bootstrap-icons.css`) inside a CSS layer (`@import '...' layer(base);`) so Tailwind's `@layer utilities` always takes precedence.
- **Utility-First Styling:** Style components using Tailwind utility classes directly in markup. Avoid custom `<style>` blocks unless defining complex keyframe animations or styling third-party DOM elements.
- **Reusable UI Primitives & Style Helpers:** Extract repeated UI patterns into shared components under `src/lib/components/ui/` (e.g., `Button.svelte`, `Alert.svelte`, `Modal.svelte`) and shared class builders in `src/lib/components/ui/styles.ts` (`buttonClasses`, `linkButtonClasses`, `inputClasses`) rather than copy-pasting long utility strings across pages.
- **Dynamic Class Merging & Prettier Sorting:** Use `cn()` from `#lib/utils/cn.js` (`clsx` + `tailwind-merge`) when combining conditional classes or accepting a `class` prop on reusable UI components, and register `cn` plus custom class-builder helpers in `tailwindFunctions` in `prettier.config.js` so `prettier-plugin-tailwindcss` sorts their classes automatically:
  ```svelte
  <script lang="ts">
  	import { cn } from '#lib/utils/cn.js';
  	let { class: className = '', children } = $props();
  </script>

  <button class={cn('rounded-xl bg-brand-primary px-4 py-2 text-white', className)}>
  	{@render children()}
  </button>
  ```
- **Design Tokens:** Define brand colors, spacing, and typography tokens in the `@theme` block in `src/routes/layout.css`—avoid arbitrary hex values like `bg-[#1a2b3c]` in components.
- **High-Contrast Focus Outlines:** Use Tailwind v4's `focus-visible:outline-hidden` instead of `focus-visible:outline-none` when pairing with custom focus rings (`focus-visible:ring-4`), so focus indicators remain visible in Windows Forced Colors / High Contrast mode.
- **CSS Variants & Shorthands Over JS Ternaries:** Prefer native Tailwind variants—`odd:` / `even:` for alternating zebra-striped rows, `enabled:` / `disabled:` for interactive button states, and `size-*` for equal width/height—instead of template ternaries (`index % 2 === 0 ? ... : ...`).
- **No `@apply` Abuse:** Avoid `@apply` in CSS files; extract reusable UI patterns into Svelte components or `{#snippet}` blocks instead.

### Responsive Design & Form Factors

Every page and shared layout **must** cater to three primary form factors using a **mobile-first** Tailwind breakpoint strategy:

| Form Factor     | Target Width     | Tailwind Prefix       | Layout & Interaction Expectations                                                                                                                                                                                                                                                               |
| :-------------- | :--------------- | :-------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Smartphones** | `< 768px`        | Base (default), `sm:` | Single-column stacked layouts, drawer or bottom navigation, full-width primary actions, and generous touch targets (`≥ 48×48px` preferred, `44×44px` hard minimum). Adapt dense tables into stacked cards or horizontally scrollable containers without causing page-level horizontal overflow. |
| **Tablets**     | `768px – 1023px` | `md:`                 | Adaptive 2-column grids, collapsible sidebars or slide-over detail drawers, and comfortable spacing that works cleanly in both portrait and landscape orientations with touch or pointer input.                                                                                                 |
| **PC / Laptop** | `≥ 1024px`       | `lg:`, `xl:`, `2xl:`  | Multi-column workspaces, persistent navigation, side-by-side detail panels, hover states, and keyboard-friendly controls. Constrain readable text/form containers (`max-w-*`) so wide monitors do not stretch content excessively.                                                              |

- **CSS-First Responsiveness:** Use Tailwind responsive utilities and container queries (`@container`) for layout adaptation—never branch routes or templates based on `User-Agent` sniffing.
- **No Unintended Overflow:** Ensure zero horizontal page scrolling (`overflow-x`) across all three form factors; keep interactive canvases, diagrams, or wide data tables contained within their own pan/scroll viewports.
- **Three-Tier Verification:** Verify every page across representative smartphone (`~390px`), tablet (`~768px`), and laptop/desktop (`≥ 1280px`) viewports to ensure no clipped controls, overlapping text, or unreachable actions.

### Reading-First & Accessible UI/UX (Older Adults & Low-Vision Smartphone Users)

Because the app's primary purpose is **reading** family records across a wide audience—especially **older users with poor eyesight on smartphones**—every UI component and page must follow these rules:

- **Generous, Scalable Typography:**
  - Use a minimum **`18px` (`text-lg`)** for primary reading text and person details on smartphones, and never go below **`16px` (`text-base`)** for labels, dates, or helper text (avoid `text-xs` / `12px` for readable content).
  - Use `rem`-based sizing and generous line height (`leading-relaxed` / `≥ 1.5`) with clean, high-legibility sans-serif fonts.
  - **Never disable browser pinch-to-zoom** (never set `user-scalable=no` or `maximum-scale=1` in `<meta name="viewport">`), and ensure layouts reflow cleanly up to **200% text zoom** without clipping or overlap.
  - Provide an easy-to-find, persistent **Text Size control** (e.g., Normal / Large / Extra Large) in the main header or settings so users can enlarge text with one tap.
- **High Contrast & Color Independence:**
  - Target **WCAG AAA (`≥ 7:1`)** contrast for primary reading text and **minimum WCAG AA (`≥ 4.5:1`)** for all secondary text, buttons, and icons (`≥ 3:1` for borders and focus rings). Never use faint light-gray text on white backgrounds.
  - Never convey meaning by color alone—pair color indicators (e.g., branches, status badges, form errors) with explicit text labels or distinct icons/shapes.
- **Forgiving Touch Ergonomics & Explicit Controls:**
  - Size primary buttons, links, and tree controls to at least **`48×48px`** with at least **`8–12px` (`gap-2` / `gap-3`)** spacing between adjacent interactive elements to prevent mis-taps.
  - Always pair icons with clear, plain-language text labels on `sm:` and wider viewports (e.g., `"Back"`, `"Zoom In"`, `"Zoom Out"`, `"Reset View"`). On smaller viewports (`< sm`), buttons show only their icon (`min-h-12 min-w-12`) with the localized label kept for screen readers (`sr-only sm:not-sr-only`) and exposed as a tooltip (`title`). Avoid hover-only information or gesture-only interactions (like hidden swipe actions).
- **Accessible Tree Reading on Smartphones:**
  - Pair any interactive pan/zoom tree canvas with large on-screen **`+` / `−` / `Center`** buttons so users never have to rely solely on two-finger pinch gestures.
  - Offer a **simple card/list family view** (e.g., Parents → Selected Person → Spouse & Children) alongside the graphical tree so low-vision smartphone users can read relationships linearly with large text and simple vertical scrolling.
- **Calm, Low-Cognitive-Load Layouts:**
  - Favor uncluttered screens with generous whitespace, clear headings, predictable back navigation, plain everyday wording, and clear confirmation prompts for destructive actions.
  - Respect `prefers-reduced-motion` (`motion-reduce:`) and avoid sudden transitions or auto-animating elements.

### CRUD Page UX Standard

All CRUD-related pages (e.g., Person, Additional Info, Families, Users) **must** follow this consistent layout and interaction pattern:

1. **Page Header:** Display the name of the object being managed (e.g., `Person`, `Additional Info`, `Families`).
2. **Header Add Action:** Show an **Add** button on the right side of the page header.
3. **Alternating-Row Object List:** Display the list of objects with alternating (zebra-striped) row background colors, with an **Edit** and **Delete** button at the end of each row. Take into account if the backend supports paging.
4. **Add & Edit Forms:** Clicking **Add** or **Edit** opens a form for the object. Every form must include a **Cancel** button alongside its primary action button, **centered in a single row**:
   - **Add Form:** Opens with all fields empty. Mandatory fields must display a red asterisk (`*`) at the end of their label. The primary submit button is labeled **Add**. This button is only enabled if all mandatory fields are entered.
   - **Edit Form:** Opens pre-populated with the object's current values. Mandatory fields retain their red asterisk (`*`) at the end of their label. The primary submit button is labeled **Update**. This button is only enabled if there is a value change in any of the fields.
5. **Delete Confirmation:** Clicking **Delete** opens a confirmation prompt asking the user to confirm deletion of the record, displaying the record's identifying key/name in the confirmation message, with two buttons: **Confirm** and **Cancel**.

---

## 5. Validation, Error Handling & Code Quality

- **Double Validation:** Validate form inputs on the SvelteKit server (e.g., Zod/Valibot) before calling Spring Boot to fail fast, while still mapping Spring Boot's `400 Bad Request` field validation errors gracefully.
- **Code Quality:** Enforce `"strict": true` in `tsconfig.json` and run `svelte-check`, `eslint`, and `prettier` (with `prettier-plugin-svelte` and `prettier-plugin-tailwindcss`) in CI.
- **Security Standards:** Follow [SECURITY_STANDARD.md](./SECURITY_STANDARD.md) for authorization, CSRF protection, PII minimization, anti-indexing, anti-scraping, CSP, and HTTP security headers.

---

## 6. SvelteKit Routing Standards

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
- **Co-location:** Place components or helpers used by a single route alongside its `+page.svelte` (files without a `+` prefix are ignored by the router; prefer `_components/` for route-private sub-components—see [Section 8](#8-component--page-decomposition-guidelines)). Promote to `src/lib/components/` only when shared across multiple routes.

### Navigation & URL State

- **Declarative Links:** Prefer standard `<a href="...">` elements for navigation so SvelteKit's client-side router, preloading (`data-sveltekit-preload-data`), and accessibility work natively.
- **Programmatic Navigation:** Use `goto()` from `$app/navigation` on the client, and `redirect(303, '/path')` from `@sveltejs/kit` in server `load` functions and form actions.
- **Route State:** Read current URL, params, and status from `$app/state` (`page.url`, `page.params`, `page.status`) instead of the legacy `$app/stores` (`$page`).
- **URL-Driven UI State:** Store non-PII pagination, sorting, and view state in URL query parameters (`?page=0&size=20&sort=asc`) so views remain bookmarkable and SSR-compatible; never put PII (names, emails, DOBs) into URL query strings.

### Route Guards

- Perform coarse-grained authentication redirects in `hooks.server.ts`, and always enforce fine-grained authorization checks in each `+page.server.ts` `load` and `action` (never rely solely on `+layout.server.ts` for security).

---

## 7. Internationalization (i18n) Standards

The application supports **English (`en`)** and **Bahasa Indonesia (`id`)** out of the box via the typed translation dictionary in `src/lib/i18n/messages.ts` and the SSR-safe Svelte Context state in `src/lib/state/i18n.svelte.ts`.

- **No Hardcoded UI Literals:** Every new user-facing string—including headings, labels, button text, placeholders, tooltips (`title`), `aria-label`s, breadcrumbs, empty states, and validation/error messages—**must** be added to `src/lib/i18n/messages.ts` for **every** supported locale (`en` and `id`) and rendered via `i18n.t('...')`.
- **Typed Error Keys from Server Actions:** Return typed `TranslationKey` values (e.g., `errorKey`) from `+page.server.ts` form actions instead of hardcoded English strings, so error banners update immediately if the user switches language.
- **SSR-Safe Locale Context:** Always read and update the active locale through `getI18nContext()` (initialized from `data.locale` in the root `+layout.svelte`); never store locale state in module-level variables.
- **Exception for Externalized Config:** Externally configured environment values (e.g., `FOOTER_COPYRIGHT`, `FOOTER_CONTACT_INFO`, `FOOTER_CONTACT_EMAIL`) and user-entered domain records are exempt from the static dictionary.

---

## 8. Component & Page Decomposition Guidelines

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
