# Design system application

How the supplied storefront foundation is applied to the marketing site and the inventory console.
It is a working specification: every rule below is implemented in `src/styles/tokens.css` and the
components in `src/components`.

## 1. Context and goals

**Intent:** a compact, white-and-blue storefront shell where dense operational data stays readable at
a 12px base size, and every interactive element has an explicit state and a keyboard path.

Goals:

- One token set for both surfaces; raw values live only in `tokens.css`.
- WCAG 2.2 AA, keyboard-first, visible focus at all times.
- Motion explains transitions and never blocks content.
- Component behaviour is identical between the marketing pages and the console.

## 2. Design tokens and foundations

### 2.1 Supplied primitives (implemented verbatim)

| Token | Value |
|---|---|
| `font.family.stack` | `Inter, Inter var, Arial, sans-serif` |
| `font.size` | `xs 12` · `sm 13.33` · `md 14` · `lg 16` · `xl 18` |
| `font.weight.base` | `400` |
| `font.lineHeight.base` | `normal` |
| `color.text.primary` | `#333333` → `--color-ink` |
| `color.text.secondary` | `#ffffff` → `--color-ink-inverse` |
| `color.text.inverse` | `#2874f0` → `--color-link-bright` |
| `color.surface.base` | `#000000` → `--color-code` |
| `color.surface.raised` | `#f0f0f0` → `--color-page` |
| `color.surface.strong` | `#2a55e5` → `--color-inverse` |
| `space.1..7` | `4 · 8 · 12 · 16 · 21 · 60.53 · 60.55` |
| `radius.xs..2xl` | `2 · 4 · 12 · 16 · 30 · 40` |
| `shadow.1` | `rgba(0,0,0,0.12) 0 1px 4px 0` |
| `motion` | `instant 200ms` · `fast 300ms` |

Utilities `space-8` and above are 4px multiples of `--spacing`, so layout steps stay on the same
rhythm without inventing one-off values.

### 2.2 Proposed extensions (marked `/* proposed */`)

| Gap | Extension | Reason |
|---|---|---|
| No page/card surface distinction | `--color-surface: #ffffff` | Cards must sit above the `#f0f0f0` canvas |
| No hover fill | `--color-accent: #e6ecff`, `--color-accent-strong` | Selected rows, hovers, skeletons |
| No secondary text colour | `--color-ink-subtle: #50535a` | 7.7:1 on white, 6.2:1 on accent |
| No link colour for text | `--color-link: #1f4bd0` | 7.1:1 on white, 5.7:1 on accent |
| No border colours | `--color-line`, `--color-line-subtle`, `--color-line-strong` | Dividers vs. 3.5:1 control boundaries |
| No feedback colours | `--color-danger`, `--color-success`, `--color-warning` + surfaces | Mandatory error states |
| No display sizes | `--text-2xl` clamp 20–24, `--text-3xl` clamp 24–32 | Marketing headings only |
| No heading weight | `--font-weight-strong: 600` | Hierarchy without new sizes |
| No pointer/touch targets | `--spacing-control: 32px`, `--spacing-touch: 44px` | WCAG 2.5.8 |

### 2.3 Contrast pairings in use

| Foreground / background | Ratio | Use |
|---|---|---|
| `ink` / `page` | 10.4:1 | Body text |
| `ink` / `surface` | 12.6:1 | Table and card text |
| `ink-subtle` / `surface` | 7.7:1 | Secondary text (6.2:1 on hover fills) |
| `ink-inverse` / `inverse` | 5.95:1 | Header, primary buttons |
| `link` / `surface` | 7.1:1 | Links and secondary button labels |
| `link` / `accent` | 5.7:1 | Links on hover/selected fills |
| `link-bright` / `surface` | 4.33:1 | Large text and icons only |
| `line-strong` / `surface` | 3.5:1 | Input and control borders |
| `danger` / `surface` | 6.5:1 | Errors |

`ink` on `inverse` is forbidden (1.1:1) and never used.

### 2.4 Typography rules

- Body is 12px/400/normal. Labels and menu items use `sm`–`md`; values use `lg`; page headings `xl`.
- Only the marketing heroes and section headings may use `2xl`/`3xl`, and those are the proposed
  display sizes — never the console.
- Numbers in tables, counts and deltas use `tabular-nums`.
- No size, weight or spacing value exists outside the token set.

## 3. Component rules

Density budget from the brief (links 468, inputs 8, buttons 5, lists 2, navigation 1) maps to: one
primary nav with 5 links, one data table per console page, at most 2 filter inputs, and 3–4 actions
per page header.

### 3.1 Button

- **Anatomy:** container, optional leading icon, label, optional trailing icon, loading spinner slot.
- **Variants:** primary (brand fill, white label), secondary (white fill, brand label, strong border),
  ghost, destructive.
- **States:** default → hover one step darker/lighter; focus-visible 2px ring at 2px offset; active
  scale 0.98; disabled fill `accent` with `ink-subtle` label (4.9:1); loading keeps the label, locks
  width, sets `aria-busy` and ignores clicks; error pairs a destructive style with a linked message.
- **Keyboard/pointer/touch:** Enter and Space activate; click (not mousedown); 32px pointer target,
  44px on touch.
- **Responsive:** full width in forms below 480px; labels truncate rather than wrap past two lines.

### 3.2 Link and navigation

- Inline links use the brand link colour and an underline on hover and focus; they are never
  colour-only.
- Navigation uses `aria-current="page"` plus a filled background, not colour alone. Links the role
  cannot use are absent, not disabled.
- The mobile menu is a dialog with a title, description, focus trap and Esc close; it closes on
  navigation.
- External links keep the current tab; a "Skip to main content" link is the first tab stop.

### 3.3 Card and stat tile

- White surface, 4px radius, 1px `line` border, `shadow.1`, 16px padding.
- Hover only when the card is interactive (background to `accent`), never moving layout.
- Loading skeletons match final dimensions. Empty states state the cause and the next step.
- Stat tiles show a screen-reader value next to the animated one; animation is `aria-hidden`.

### 3.4 Inputs

- Visible label always; placeholders are never labels.
- Strong border (3.5:1); hover/focus thicken to 2px; focus adds the ring, so it is not ring-only.
- Error: `aria-invalid`, `aria-describedby` linking hint and error, text plus icon, focus moves to the
  first invalid field on submit.
- Quantity inputs use `inputmode="numeric"`, integers only, and show available stock as a hint.
- Touch height 44px; value text 16px so iOS does not zoom.

### 3.5 Data table

- Native `<table>` with `<caption>`, `<th scope="col">`, and a focusable labelled scroll region.
- States: skeleton rows with `aria-busy`; error row with the message and Retry; empty row with
  guidance; selected/hover rows use `accent`.
- Ledger and audit use keyset pagination with an explicit "Load more" button — no auto-loading.
- Negative deltas carry a minus sign and colour; SKUs never truncate.

### 3.6 Dialog and toast

- Dialog: Radix focus trap, Esc closes, focus returns to the trigger, destructive confirmations name
  the object. A missing description sets `aria-describedby={undefined}` instead of warning.
- Toast: `role="status"` for success, `role="alert"` for errors, 6s minimum, pauses on hover and
  focus, dismiss button labelled. Errors also appear inline.

## 4. Accessibility requirements (testable)

| # | Requirement | Pass condition | Check |
|---|---|---|---|
| A1 | Contrast | 4.5:1 text, 3:1 large/UI | Token table + axe |
| A2 | Focus visible | 2px ring, 3:1, never clipped | Keyboard walkthrough |
| A3 | Focus not obscured | Sticky header/modal never hides focus | Scroll-and-tab check |
| A4 | Keyboard only | Every flow completes without a mouse | Manual + E2E |
| A5 | Landmarks | One `main`, labelled `nav`s, skip link first | axe |
| A6 | Target size | 24px minimum, 44px on touch | Bounding-box check |
| A7 | Reduced motion | No pin/scrub, no motion > 300ms, content visible | `emulateMedia` run |
| A8 | Motion safety | No flashing; long motion has controls | Replay button on the race demo |
| A9 | Forms | Programmatic labels, text+icon errors, focus to first error | Testing Library + axe |
| A10 | Live updates | Count-ups and alerts announce once, politely | Live-region assertions |
| A11 | Not colour alone | Status badges and deltas include text | Visual review |
| A12 | Reflow | No loss at 400% zoom / 320px | Responsive pass |
| A13 | Route changes | Title updates; focus moves to the page `h1` | Router `RootShell` |
| A14 | Dragging | File drop has a button alternative | Import page |

## 5. Content and tone

Concise, confident, implementation-focused.

| Do | Don't |
|---|---|
| "Receive stock" | "Submit" |
| "Not enough stock. 2 available in that warehouse." | "Something went wrong." |
| "Adjustment saved. Ledger updated." | "Success!" |
| "No movements for this filter. Clear filters or receive stock." | "Nothing here." |

Buttons are verb + object. Errors state what happened, why, and the next action. Money renders from
integer cents; dates use `<time datetime>` with an absolute value on hover and focus.

## 6. Anti-patterns

- Raw hex, `px` or `ms` outside `tokens.css` and `motion/tokens.ts` (build fails).
- Disabled-looking text below 4.5:1, or `outline: none` without a replacement.
- One-off font sizes, spacing, radii or durations.
- Placeholder-as-label, icon-only buttons without names, "Click here".
- Animating width/height/top/left; registering GSAP plugins outside `motion/gsap.ts`.
- Pre-filled credentials or hidden focus indicators.
- Hiding content behind scroll animation that never resolves without JavaScript.
- Auto-loading infinite ledger pages; actions a role cannot perform.

## 7. QA checklist

- [x] Tokens are the only source of values (`npm run lint:tokens`)
- [x] Every component implements default, hover, focus-visible, active, disabled, loading, error
- [x] All flows keyboard-operable; skip link and landmarks present
- [x] Reduced-motion path renders the final state, including the pinned ledger story
- [x] Contrast pairings above verified in the token layer
- [x] Role-aware UI matches server permissions
- [x] Route changes update the title and focus the page heading
- [x] Responsive layouts checked at 320/480/768/1024/1280 (card stacks, table overflow region)
- [ ] Automated axe/Playwright suite (not yet included)
- [ ] Screen-reader spot checks on the dashboard and stock form
