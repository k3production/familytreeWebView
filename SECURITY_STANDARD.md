# Security Standards

This document defines the authentication, authorization, CSRF, PII protection, anti-indexing, anti-scraping, and HTTP/frontend hardening standards for this project. All contributors and AI coding assistants must adhere to these rules alongside [CODING_STANDARD.md](./CODING_STANDARD.md) and [UI_UX_STANDARD.md](./UI_UX_STANDARD.md).

---

## 1. Stateless Auth, JWT & Cookie Lifecycle

SvelteKit acts as a **stateless Backend-for-Frontend (BFF)** proxy to a stateless Java Spring Boot REST API (`SessionCreationPolicy.STATELESS`). Neither SvelteKit nor Spring Boot stores server-side session state.

- **No Token Exposure to Browser JS:** Never expose internal Spring Boot URLs or raw JWTs to browser JavaScript. Never store tokens in `localStorage` or `sessionStorage`.
- **No Session Cookies Forwarded:** Do not forward `JSESSIONID` or CSRF cookies to Spring Boot; rely strictly on stateless `Authorization: Bearer <token>` headers from SvelteKit server code (`src/lib/server/api.ts`).
- **HttpOnly Cookie Storage:** When Spring Boot returns an `accessToken` (and optional `refreshToken`) upon login, SvelteKit stores them in `HttpOnly`, `Secure` (in production), `SameSite=Lax` (or `SameSite=Strict`) cookies. In production (`!dev`), prefer the `__Host-` cookie prefix (`Path=/`, `Secure`, no `Domain`) to prevent subdomain cookie-tossing.
- **JWT Signature Verification:** Always verify the JWT cryptographic signature (and `exp` claim) in SvelteKit using the backend's signing secret or public key before trusting `event.locals.user` or role claims—never rely solely on unsigned Base64 payload decoding.
- **Stateless Request Pipeline (`hooks.server.ts`):**
  1. Read the auth cookie on every incoming request.
  2. Verify the token signature, revocation status, and expiry to populate `event.locals.user` and `event.locals.token` without hitting a database.
  3. If the `access_token` is expired and a `refresh_token` cookie exists, call Spring Boot's `/auth/refresh` endpoint in `hooks.server.ts`, update the `HttpOnly` cookies, and continue the request seamlessly.
  4. If Spring Boot responds with `401 Unauthorized`, clear the auth cookies and redirect to `/login`.
- **Immediate Logout Invalidation:** Logout must be a `POST`-only action that immediately revokes the current JWT, performs a best-effort backend logout call if supported, deletes auth cookies using matching cookie attributes, clears `event.locals`, sets `Cache-Control: no-store, private`, and sends `Clear-Site-Data: "cookies", "cache", "storage"` over HTTPS in production.
- **Secrets & Environment Variables:** Store Spring Boot base URLs, JWT verification keys, and private configuration in `$app/env/private` (defined in `src/env.ts`). Never prefix internal backend URLs, secrets, or signing keys with `PUBLIC_`.

---

## 2. Authorization & CSRF Boundary

- **Role & Authority Checks:** Extract user roles/authorities from verified JWT claims (or `/me` DTO) into `event.locals.user`. Perform coarse-grained authentication redirects in `hooks.server.ts`, and always enforce fine-grained authorization checks inside every `+page.server.ts` `load` and `action` (and `+server.ts` handler)—never rely solely on `+layout.server.ts` for security.
- **CSRF Boundary (Browser → SvelteKit BFF):** Spring Boot keeps CSRF disabled (`http.csrf(AbstractHttpConfigurer::disable)`) because it is strictly stateless and only receives server-to-server `Authorization: Bearer` headers from SvelteKit (never browser cookies). Because the browser automatically sends auth cookies to SvelteKit, CSRF protection must be enforced at the SvelteKit BFF boundary:
  - **Never disable SvelteKit's built-in CSRF origin checking** (keep default origin protection active in `vite.config.ts` / SvelteKit config).
  - **Never perform state-changing mutations on `GET` requests** (all mutations—including `/logout`, creates, updates, and deletes—must use `POST`, `PUT`, `PATCH`, or `DELETE` form actions or endpoints).
  - **Pair `SameSite=Lax` (or `SameSite=Strict`) cookies** with `Origin` and `Sec-Fetch-Site` (`same-origin`) validation on `+server.ts` endpoints returning or mutating PII/media.

---

## 3. PII Protection & Data Minimization

Because this application handles sensitive family and personal records (names, birth/death dates, relationships, contact info, photos), treat all member data as **PII**:

- **Strict BFF Projection:** Never pass raw Spring Boot DTOs directly from `+page.server.ts` or `+server.ts` to the browser. Explicitly project only the fields required by the current view so unused PII is never serialized into SSR HTML hydration payloads or JSON responses.
- **No PII in URLs, Logs, or Browser Storage:** Never place PII (names, emails, phone numbers, DOBs) in URL paths, query strings, `localStorage`, `sessionStorage`, `console.log`, or client-side telemetry. Use opaque UUIDs for all person, relationship, and tree identifiers.
- **No Caching of Sensitive Responses:** Set `Cache-Control: no-store, private` and `Pragma: no-cache` on all authenticated PII responses (`hooks.server.ts`, `+page.server.ts`, and `+server.ts`) so shared browsers, proxies, and CDNs do not retain personal data.
- **Authenticated Media Access:** Never expose predictable or permanently public URLs for family photos or documents. Serve media through authenticated SvelteKit proxy endpoints or short-lived signed URLs with `Cache-Control: private, no-store`.

---

## 4. Non-Searchable & Non-Indexable Pages

Every page and asset in the application **must** be strictly non-searchable and non-indexable by search engines, AI crawlers, and link-preview bots:

- **Block All Crawlers (`static/robots.txt`):** Serve a site-wide `robots.txt` with `User-agent: *` and `Disallow: /` so no route or asset is crawled.
- **Global `X-Robots-Tag` Header:** Attach `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet, noimageindex` to **every** response in `hooks.server.ts` (HTML pages, JSON endpoints, and proxied media/photos).
- **Default `<meta>` Directives (`src/app.html`):** Include `<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex">` and `<meta name="googlebot" content="noindex, nofollow, noarchive, nosnippet">` in `src/app.html` so all routes inherit non-indexability automatically.
- **No SEO or Unfurl Metadata:** Never generate `sitemap.xml`, canonical SEO links, JSON-LD / Schema.org structured data, or OpenGraph (`og:*`) / Twitter Card tags that expose titles, names, or previews to external crawlers or chat unfurlers.
- **Generic, Non-PII Document Titles:** Keep `<title>` and `<meta name="description">` generic (never embed person names, dates, or family details in document titles).
- **No Public Search or Directory Routes:** Never expose unauthenticated search endpoints, member directories, or public profile pages.

---

## 5. Anti-Scraping & Anti-Enumeration

- **Auth-Gated Routes & Endpoints:** Require authentication on every family tree page, person profile, search route, and media endpoint. Never render PII in unauthenticated SSR pages or public JSON endpoints.
- **Bounded Queries Only:** Enforce strict server-side pagination caps (e.g., max `size` per request) and traversal depth limits on tree/graph loads in `+page.server.ts` and `+server.ts`. Never expose unbounded "fetch all members" endpoints or embed full-tree datasets in hydration payloads.
- **Opaque IDs & Uniform Errors:** Use UUIDs (never sequential numeric IDs) validated with SvelteKit param matchers, and return uniform `404` responses for unauthorized or missing records to prevent ID enumeration.
- **Rate Limiting & Fetch Metadata Checks:** Enforce per-user and per-IP rate limits on sensitive BFF endpoints (login, search, tree traversal, media proxy) in `hooks.server.ts` or the edge gateway, and reject cross-site automated requests to `+server.ts` endpoints by validating `Origin` and `Sec-Fetch-Site` headers.
- **Clean DOM Surface:** Never embed hidden PII in `data-*` attributes, HTML comments, or global `window` objects, and avoid exposing unmasked high-sensitivity fields (e.g., contact info or exact DOB) unless explicitly requested by an authorized user action.

---

## 6. HTTP & Frontend Hardening

- **Security Headers (`hooks.server.ts`):** Apply hardened headers to all responses:
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` (production HTTPS)
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: no-referrer`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- **Strict CSP & XSS Prevention:** Enable `csp` (`mode: 'auto'`) in SvelteKit configuration (`vite.config.ts`) with `frame-ancestors 'none'`, `object-src 'none'`, and `base-uri 'self'`. Never render user-supplied content (names, notes, biographies) with `{@html ...}`.
- **Production Hardening:** Do not publish source maps in production, strip stack traces and internal Spring Boot error details from client-facing responses, and run dependency vulnerability audits (`npm audit`) in CI.
