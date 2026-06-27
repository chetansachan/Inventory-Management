# Inventory Web

The marketing site and the operations console, built from one token set and one component library.
Every API type is generated from the backend's OpenAPI document, so the UI cannot drift from the
TypeBox schemas.

```
React 19 · TypeScript (strict) · Vite · TanStack Router + Query · Tailwind v4 · Radix · GSAP
```

## Run it

```bash
npm install
npm run dev        # http://localhost:5173, or the next free port
```

The dev server proxies `/api`, `/docs`, `/health` and `/ready` to `http://127.0.0.1:3000`, so start
the backend first (`cd ../backend && npm run migrate && npm run seed && npm run dev`).

```bash
npm run gen:api    # regenerate src/lib/api/schema.d.ts from http://localhost:3000/docs/json
```

## Surfaces

**Marketing** (`/`, `/features`, `/ledger`) — hero, a pinned scroll story that derives a balance from
four movements, a concurrency race with a replay control, feature grid, and the API pitch. All motion
has an explicit reduced-motion path.

**Console** (`/console` after sign-in):

| route | what it does |
|---|---|
| `/console` | stock rows, units on hand, open alerts, latest movements |
| `/console/stock` | levels with receive / ship / transfer / adjust dialogs |
| `/console/movements` | keyset-paginated ledger with a type filter and "Load more" |
| `/console/products` | products, variants, create dialogs (manager+) |
| `/console/orders` | purchase order lifecycle: draft, submit, receive, cancel |
| `/console/alerts` | open/acknowledged/resolved alerts, acknowledge (manager+) |
| `/console/audit` | audit entries with keyset pagination (admin only) |
| `/console/import` | CSV import with dry-run report, plus streamed exports (manager+) |
| `/console/settings` | warehouses and suppliers, create dialogs (manager+) |

Role guards run in the router (`beforeLoad`), and actions the role cannot use are hidden — the API
remains the source of truth.

## Design tokens

`src/styles/tokens.css` is the only place raw values live; `npm run lint:tokens` fails the build if a
hex, `px` or `ms` literal appears in component code. The full specification — anatomy, states,
keyboard/touch behaviour, contrast table, anti-patterns and QA checklist — is in
[DESIGN.md](./DESIGN.md).

- Inter at a **12px base**, scale `xs 12` · `sm 13.33` · `md 14` · `lg 16` · `xl 18`, plus proposed
  `2xl`/`3xl` display sizes used only by marketing headings.
- Spacing `1–7` from the brief (`4/8/12/16/21/60.53/60.55`), with 4px multiples above that for
  layout, and named `control` (32px) / `touch` (44px) / icon sizes.
- Radius `2/4/12/16/30/40`, `shadow.1`, motion `200ms`/`300ms` only.
- Semantic colours: `page` (`#f0f0f0` canvas), `surface` (white cards), `inverse` (`#2a55e5` brand),
  `ink` (`#333`), `ink-subtle`, `line`, `line-strong`, `ring`, and feedback
  `danger`/`success`/`warning`. `ink` on `inverse` (1.1:1) is never used.
- Extensions for gaps the brief does not cover are marked `/* proposed */`.

Contrast pairings in use: `ink`/`page` 10.4:1, `ink`/`surface` 12.6:1, `ink-subtle`/`surface` 7.7:1,
`ink-inverse`/`inverse` 5.95:1, `link`/`surface` 7.1:1, `link`/`accent` 5.7:1,
`line-strong`/`surface` 3.5:1.

## Components

`src/components/ui` implements the seven states (default, hover, focus-visible, active, disabled,
loading, error) for Button, Link styling, Card/StatTile, Field/Input/Select/Textarea/Checkbox, Badge,
DataTable, Modal (Radix Dialog), Tabs (Radix), and Toast (polite/assertive live regions, pausable).

Behaviour that matters:

- Buttons keep their label during loading, lock width, set `aria-busy`, and never shrink below the
  44px touch target on small screens.
- Inputs always have visible labels, `aria-invalid` and `aria-describedby` on error, and errors are
  text plus icon, never colour alone.
- DataTable uses native table semantics, a focusable labelled scroll region, `aria-busy` while
  loading, and explicit empty/error rows with retry.
- Toasts are `role="status"` for success and `role="alert"` for failures; errors also appear inline,
  never only in a toast.
- Dialog focus trap and focus return come from Radix.

## Motion

`src/motion` registers GSAP once (`ScrollTrigger`, `Flip`, `useGSAP`). Rules enforced in code:

- Only `transform` and `opacity` are animated; layout properties are not.
- Every animation is created inside `useGSAP` with a scope, so it is cleaned up on unmount.
- `Reveal`, `CountUp`, `LedgerStory` and `ConcurrencyDemo` read `useReducedMotion()` and jump to the
  final state instead of animating; the pinned ledger story is not pinned under reduced motion.
- UI durations come from `motion/tokens.ts` (0.15–0.3s). Only the scroll-scrubbed narrative is
  longer, and it is position-bound rather than time-bound.
- Content is never hidden by CSS alone: initial states are set by GSAP after `js-motion` is added.

## API and auth

- `src/lib/api/schema.d.ts` is generated from `openapi-typescript`; `client.ts` wraps
  `openapi-fetch` with typed `unwrap()` errors (`ApiError` carries `status`, `code`, `details`).
- Access token lives in memory. The refresh token is stored in `localStorage` because the current
  API returns it in the login body rather than as an httpOnly cookie — swap this when the API gains a
  cookie-based refresh endpoint.
- A 401 triggers a single-flight refresh; safe GETs are replayed with the new token, mutations
  surface the error. Tokens refresh proactively 30 seconds before expiry.
- `409 INSUFFICIENT_STOCK` is rendered with the available quantity; `VERSION_CONFLICT`,
  `OVER_RECEIPT` and idempotency conflicts get specific copy.
- Stock mutations send a fresh `Idempotency-Key` per submit.

## Tests

```bash
npm test
```

Vitest + Testing Library (jsdom): formatting helpers, Button state coverage, and an app-shell smoke
test that renders the marketing home through the real router. Playwright/axe and Storybook from the
plan are not included yet; the accessibility properties they would assert are implemented in the
components and documented in DESIGN.md.

## Known scope notes

- DataTable is not virtualized: keyset pagination loads at most 50 rows, so virtualization would add
  complexity without a user-facing benefit yet.
- Charts (stock-over-time) and Lenis smooth scrolling are not implemented.
- Inter is referenced first in the font stack with an Arial/system fallback; no font binary is
  bundled.
