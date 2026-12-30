# UI/UX, Styling & Accessibility Standards

This document defines the styling, responsive layout, accessibility, CRUD UX, and internationalization standards for this project. All contributors and AI coding assistants must adhere to these rules alongside [CODING_STANDARD.md](./CODING_STANDARD.md) and [SECURITY_STANDARD.md](./SECURITY_STANDARD.md).

---

## 1. Styling & Tailwind CSS v4 Standards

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

---

## 2. Responsive Design & Form Factors

Every page and shared layout **must** cater to three primary form factors using a **mobile-first** Tailwind breakpoint strategy:

| Form Factor     | Target Width     | Tailwind Prefix       | Layout & Interaction Expectations                                                                                                                                                                                                                                                               |
| :-------------- | :--------------- | :-------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Smartphones** | `< 768px`        | Base (default), `sm:` | Single-column stacked layouts, drawer or bottom navigation, full-width primary actions, and generous touch targets (`≥ 48×48px` preferred, `44×44px` hard minimum). Adapt dense tables into stacked cards or horizontally scrollable containers without causing page-level horizontal overflow. |
| **Tablets**     | `768px – 1023px` | `md:`                 | Adaptive 2-column grids, collapsible sidebars or slide-over detail drawers, and comfortable spacing that works cleanly in both portrait and landscape orientations with touch or pointer input.                                                                                                 |
| **PC / Laptop** | `≥ 1024px`       | `lg:`, `xl:`, `2xl:`  | Multi-column workspaces, persistent navigation, side-by-side detail panels, hover states, and keyboard-friendly controls. Constrain readable text/form containers (`max-w-*`) so wide monitors do not stretch content excessively.                                                              |

- **CSS-First Responsiveness:** Use Tailwind responsive utilities and container queries (`@container`) for layout adaptation—never branch routes or templates based on `User-Agent` sniffing.
- **Viewport-Fitted Canvases:** Size full-height canvases (charts, diagrams, maps) with dynamic viewport units (`dvh`, e.g. `h-[calc(100dvh-14rem)] min-h-[420px]`) instead of fixed pixel heights so they never clip at the bottom or leave unused space on phones, and refit via `ResizeObserver` on rotation or resize.
- **No Unintended Overflow:** Ensure zero horizontal page scrolling (`overflow-x`) across all three form factors; keep interactive canvases, diagrams, or wide data tables contained within their own pan/scroll viewports.
- **Three-Tier Verification:** Verify every page across representative smartphone (`~390px`), tablet (`~768px`), and laptop/desktop (`≥ 1280px`) viewports to ensure no clipped controls, overlapping text, or unreachable actions.

---

## 3. Reading-First & Accessible UI/UX (Older Adults & Low-Vision Smartphone Users)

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
  - **Forgiving text & date inputs:** Accept natural human entry (e.g., `6/10/1975` as well as `06/10/1975`), parse and validate immediately so submit states respond right away, and keep the user's raw text intact while the field is focused—normalizing display formatting (such as zero-padding to `dd/mm/yyyy`) on `blur` so the input never fights cursor placement or edits.
- **Accessible Tree Reading on Smartphones:**
  - Pair any interactive pan/zoom tree canvas with large on-screen **`+` / `−` / `Center`** buttons so users never have to rely solely on two-finger pinch gestures.
  - Offer a **simple card/list family view** (e.g., Parents → Selected Person → Spouse & Children) alongside the graphical tree so low-vision smartphone users can read relationships linearly with large text and simple vertical scrolling.
- **Calm, Low-Cognitive-Load Layouts:**
  - Favor uncluttered screens with generous whitespace, clear headings, predictable back navigation, plain everyday wording, and clear confirmation prompts for destructive actions.
  - Respect `prefers-reduced-motion` (`motion-reduce:`) and avoid sudden transitions or auto-animating elements.
- **Perceived Responsiveness & Loading Feedback:**
  - Never leave screen transitions, form submissions, or async actions without visible feedback—users (especially on slower mobile connections) must always know their tap or click was registered.
  - Keep global route-transition feedback (`NavigationProgress` driven by `$app/state` `navigating`) with a short anti-flicker delay (`~150ms`), a high-contrast progress bar, a non-color-only localized status indicator (`role="status"`, `aria-live="polite"`, `≥ 16px` text paired with a spinner that respects `motion-reduce:animate-none`), and `aria-busy` on the main content region.
  - Show immediate pending/disabled states on navigation controls, async buttons, and form submissions (including full-page `POST` forms such as family switching and logout) to prevent duplicate taps and perceived unresponsiveness.

---

## 4. CRUD Page UX Standard

All CRUD-related pages (e.g., Person, Additional Info, Families, Users) **must** follow this consistent layout and interaction pattern:

1. **Page Header:** Display the name of the object being managed (e.g., `Person`, `Additional Info`, `Families`).
2. **Header Add Action:** Show an **Add** button on the right side of the page header.
3. **Alternating-Row Object List:** Display the list of objects with alternating (zebra-striped) row background colors, with an **Edit** and **Delete** button at the end of each row. Take into account if the backend supports paging.
4. **Add & Edit Forms:** Clicking **Add** or **Edit** opens a form for the object. Every form must include a **Cancel** button alongside its primary action button, **centered in a single row**:
   - **Add Form:** Opens with all fields empty. Mandatory fields must display a red asterisk (`*`) at the end of their label. The primary submit button is labeled **Add**. This button is only enabled if all mandatory fields are entered.
   - **Edit Form:** Opens pre-populated with the object's current values. Mandatory fields retain their red asterisk (`*`) at the end of their label. The primary submit button is labeled **Update**. This button is only enabled if there is a value change in any of the fields.
5. **Delete Confirmation:** Clicking **Delete** opens a confirmation prompt asking the user to confirm deletion of the record, displaying the record's identifying key/name in the confirmation message, with two buttons: **Confirm** and **Cancel**.

---

## 5. Internationalization (i18n) Standards

The application supports **English (`en`)** and **Bahasa Indonesia (`id`)** out of the box via the typed translation dictionary in `src/lib/i18n/messages.ts` and the SSR-safe Svelte Context state in `src/lib/state/i18n.svelte.ts`.

- **No Hardcoded UI Literals:** Every new user-facing string—including headings, labels, button text, placeholders, tooltips (`title`), `aria-label`s, breadcrumbs, empty states, and validation/error messages—**must** be added to `src/lib/i18n/messages.ts` for **every** supported locale (`en` and `id`) and rendered via `i18n.t('...')`.
- **Typed Error Keys from Server Actions:** Return typed `TranslationKey` values (e.g., `errorKey`) from `+page.server.ts` form actions instead of hardcoded English strings, so error banners update immediately if the user switches language.
- **SSR-Safe Locale Context:** Always read and update the active locale through `getI18nContext()` (initialized from `data.locale` in the root `+layout.svelte`); never store locale state in module-level variables.
- **Exception for Externalized Config:** Externally configured environment values (e.g., `FOOTER_COPYRIGHT`, `FOOTER_CONTACT_INFO`, `FOOTER_CONTACT_EMAIL`) and user-entered domain records are exempt from the static dictionary.
