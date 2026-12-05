# UI Design System

Status: foundations implemented in M1; components grow in M2.

## Character

A premium gaming product, not an admin dashboard. Deep charcoal surfaces, one restrained violet
accent, generous spacing, quiet motion. Dark first; light theme is deferred and must reuse the same
token names.

## Tokens

Defined once in `apps/desktop/src/styles/globals.css` under `@theme` (Tailwind CSS v4 - no config
file). Use utilities (`bg-surface-1`, `text-ink-dim`, `border-line`); never hard-code a hex value in a
component.

| Token | Value | Use |
|---|---|---|
| `surface-0` | `#08080c` | App background |
| `surface-1` | `#0e0e15` | Rail, panels |
| `surface-2` | `#15151f` | Hover, inset areas |
| `surface-3` | `#1d1d29` | Raised/active elements |
| `line` | white 7 % | Hairline borders |
| `line-strong` | white 13 % | Emphasis borders, dashed placeholders |
| `ink` | `#f4f4f5` | Primary text |
| `ink-dim` | `#a1a1aa` | Body text |
| `ink-faint` | `#6b6b7b` | Labels, metadata |
| `accent` | `#8b5cf6` | Primary accent |
| `accent-bright` | `#a78bfa` | Accent text on dark |
| `accent-soft` | violet 14 % | Active nav, chips |
| `verified` | `#34d399` | Steam-verified provenance |
| `manual` | `#fbbf24` | Manual provenance |
| `estimate` | `#60a5fa` | Estimate provenance |
| `danger` | `#f87171` | Errors |
| `radius-card` | `14px` | Cards, panels |

## Typography

- **Inter** (fallback: Segoe UI Variable → Segoe UI → system) for UI.
- **JetBrains Mono** (fallback: Cascadia Code → ui-monospace) for SteamID64, counters and code.
- Numerals use `font-variant-numeric: tabular-nums` (`.tabular`) everywhere a value changes - a stats
  product must not jitter.
- Scale in use: 28 px page title, 13-14 px body, 12 px dense metadata, 10-11 px uppercase labels with
  wide tracking for section headers.

## Layout

- Fixed 248 px navigation rail, 56 px top bar, content constrained to 1240 px with 40 px gutters.
- Navigation groups mirror the product pillars: Discover, Track, Complete, System.
- Cards use one radius and one border colour; hierarchy comes from spacing and text weight, not from
  shadows.

## Motion

- `motion` (Framer Motion) at 150-250 ms, ease-out, transform/opacity only.
- Honour `prefers-reduced-motion`.
- Motion is reserved for three things: screen entry, the unlock moment, and progress value changes.
  Everything else is static.

## Accessibility

- Minimum 4.5:1 contrast for body text; `ink-dim` on `surface-0` meets this, `ink-faint` is for
  non-essential labels only.
- Visible focus ring (`2px accent`, offset 2) on every interactive element.
- Never encode rarity or provenance by colour alone - pair with an icon and a text label.
- Full keyboard navigation; the rail uses real links, the top bar marks the current location with
  `aria-current`.

## Provenance vocabulary (product-wide)

The same five words appear wherever progress is shown, and in the schema:

| Label | Meaning |
|---|---|
| **Steam verified** | Steam reports the achievement unlocked |
| **Detected (game stats)** | read from a statistic the game publishes |
| **Detected (local data)** | read from a local file a game adapter understands |
| **Manual** | entered by the user |
| **Estimate** | derived or community data, never presented as fact |

## Component conventions

- Primitives live in `src/components/ui`, follow the shadcn/ui copy-in model (cva + `cn`), and take
  `className` for layout overrides.
- Native `<select>` is not used: Windows draws its popup, so it cannot be themed. Use
  `components/ui/select.tsx`, which implements a themed listbox with keyboard support.
- Screens live in `src/features/<feature>/` and compose primitives only.
- An unbuilt surface renders `PlannedNotice` - never demo values without a "Demo data" label.
- Every loading, empty, private, offline and error state is designed before the feature is considered
  done.

## Localization

- Every user-facing string in the shell goes through `useT()` from `src/i18n/useT.ts`.
- Keys live in `src/i18n/locales/en.ts`; the type is derived from that object, so referencing a key
  that does not exist fails the build.
- To add a language:
  1. Copy `en.ts` to e.g. `fr.ts` and translate the values, keeping the keys identical.
  2. Register it in `dictionaries` and `LOCALES` in `src/i18n/index.ts`.
  3. Nothing else changes: the Settings selector lists it automatically.
- A missing key falls back to English, so a partially translated language never renders a raw key.
- The preference is stored by the `useLocaleStore` Zustand store under `seikai.locale`.
- Dates and times use `toLocaleDateString`/`toLocaleTimeString` with the system locale, so they follow
  the operating system rather than the app's language list.
