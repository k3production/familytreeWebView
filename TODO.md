# TODO

## Security & Session Management

- [ ] **Check backend (Spring Boot) JWT token lifetime**
  - Verify the configured `accessToken` expiration (`exp` / `expiresIn`) in Spring Boot and ensure it is appropriately short-lived for PII access (e.g., 15–30 minutes).
  - Verify whether Spring Boot implements a `/auth/logout` token revocation / denylist endpoint and whether refresh tokens are planned.
- [ ] **Enforce frontend (SvelteKit BFF) session/cookie lifetime cap**
  - Cap cookie `maxAge` in `src/lib/server/auth.ts` (`setAuthCookie`) via an externalized environment variable (e.g., `SESSION_MAX_AGE_SECONDS`) so the BFF never honors an overly long token lifetime.
  - Decide whether to add an idle session timeout.
- [ ] **Verify JWT cryptographic signature in SvelteKit**
  - Update `parseJwtUser` in `src/lib/server/auth.ts` to verify the JWT signature using the backend signing secret or public key (not just Base64 payload decoding).
- [ ] **Enable strict CSP and production cookie hardening**
  - Configure `csp` (`mode: 'auto'`) in `vite.config.ts`.
  - Use the `__Host-` cookie prefix in production (`!dev`) and consider `sameSite: 'strict'`.
  - Send `Clear-Site-Data: "cookies", "cache", "storage"` on `POST /logout` in production HTTPS.
  - Ensure `static/robots.txt` (`Disallow: /`) is present.
