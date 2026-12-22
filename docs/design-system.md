# Matte design system (MATTE-002)

One palette and one set of controls for every SEFGH page. The Grain Glow shader carries the colour; everything in front of it is solid, near-neutral and flat.

## Where a value lives

1. `src/app/globals.css` `:root` holds the palette as `--matte-*` constants. Portaled menus and dialogs can read them.
2. `.dark` in the same file repeats them as HSL triplets for the shadcn components and Tailwind.
3. `src/components/landing/landing.module.css` `.root` aliases them as `--l-*`; `home.module.css` `.root` composes it.
4. `tailwind.config.mjs` exposes `matte-*`, `link`, `quiet`, `shadow-float` and the hover, press and text forms of `primary` and `destructive`.

Change a value in step 1, then its copy in step 2. `matte-surfaces.test.mjs` fails if the two differ, if a page token stops being an alias, or if a text pair drops below WCAG AA.

## Palette

| Role | Token | Value |
|---|---|---|
| Recessed (table heads, fields, tracks) | `--matte-void` | `#030304` |
| App frame, chat column | `--matte-chrome` | `#080809` |
| Cards | `--matte-surface` | `#101011` |
| Menus, dialogs | `--matte-raised` | `#171719` |
| Hover | `--matte-hover` | `#1d1f20` |
| Selected, secondary button | `--matte-selected` | `#242726` |
| Separator | `--matte-line` | `#292a2c` |
| Control boundary (3:1) | `--matte-edge` | `#676c71` |
| Main, body, quiet text | `--matte-ink`, `-text`, `-quiet` | `#f1f1f0`, `#b4b5b8`, `#93969b` |
| Text directly on the shader | `--matte-over` | `#dddbe6` |
| Primary action, hover, press | `--matte-green`, `-hover`, `-press` | `#3e745a`, `#40795d`, `#305b49` |
| Text on green | `--matte-on-green` | `#f7faf8` |
| Active marks | `--matte-sage` | `#82b69a` |
| Links in prose | `--matte-link` | `#a5b7cb` |
| Accent words, avatars | `--matte-lilac` | `#cdc7e2` |
| Focus ring | `--matte-focus` | `#b9b1e5` |
| Warning, error | `--matte-warn`, `-danger` | `#d3b488`, `#e3a09e` |
| Destructive action, hover | `--matte-brick`, `-hover` | `#96504d`, `#a15955` |
| Tints behind a tone | `--matte-*-tint` | sage `#15201a`, link `#171c22`, lilac `#1c1b26`, warn `#221d16`, danger `#251a1a` |

Activity charts share one ramp, `src/lib/heat.js`: `#1d1f20 #24382e #3e745a #5c9a7c #92c7aa`. Language dots come from `src/lib/lang-colors.js`. The shader keeps `#5b54f5`.

## Shape, type and motion

- Radii: card 16, main action 14, control 11, inner 8 pixels.
- Space Mono for headings, IBM Plex Mono for data and labels, IBM Plex Sans for reading. Weight and size make the hierarchy, not colour.
- Motion: 140 ms for hover and press, 240 ms for panels, `cubic-bezier(0.2, 0, 0, 1)`. No scaling, glow or cursor-following. Reduced motion holds the shader still.
- One neutral shadow, `shadow-float`, for menus, dialogs and toasts only.

## Controls

Use these classes (or the matching `src/components/ui` primitive) instead of styling a control again:

`ui-btn` with `ui-btn-primary`, `-secondary`, `-quiet`, `-danger` and `ui-btn-sm`; `ui-icon-btn`; `ui-field`; `ui-chip` with `ui-chip-on`; `ui-tag` for topics; `ui-status` with `data-tone="good|warn|bad|info"`; `ui-link`; `ui-avatar`; `ui-skeleton`.

- One green button per view. Everything else is secondary or quiet.
- A repository's name is ink, not blue; it opens the full repository page in a new tab through `RepoLink`.
- Selection is a filled neutral surface, plus a check where colour alone would carry it.

## Text on the shader

Wrap copy that has no card in `.over` (`home.module.css`). It switches to the lighter grey and lays a soft dark pool, in the shape of the text, directly above the shader and below every other surface. The wrapper must not become a stacking context (`isolation`, `transform`, `opacity`), or the pool will dim its neighbours.
