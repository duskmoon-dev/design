# @duskmoon-dev/design

[![CI](https://github.com/duskmoon-dev/design/actions/workflows/ci.yml/badge.svg)](https://github.com/duskmoon-dev/design/actions)
[![Pages](https://github.com/duskmoon-dev/design/actions/workflows/pages.yml/badge.svg)](https://duskmoon-dev.github.io/design)

Duskmoon design tokens and editable SVG originals. The design galleries show
the same sources used by the Web and Flutter workspaces.

[Tokens](https://duskmoon-dev.github.io/design/) · [Icons](https://duskmoon-dev.github.io/design/icons/) · [Brands](https://duskmoon-dev.github.io/design/brands/) · [Artwork](https://duskmoon-dev.github.io/design/artwork/)

## Quick Start

```bash
bun install
bun run generate
bun run check
```

## Package Contents

| Path | Purpose |
|------|---------|
| `tokens/` | Source YAML for themes, typography, spacing, radius, elevation, and schema |
| `icons/` | Original UI geometry, product brand drafts, roles and bounded migration names |
| `brands/catalog.yaml` | Public organizations, products, projects and their relationships |
| `artwork/` | Original banners with attribution and publication permissions |
| `scripts/artwork/` | Directory, link and grouped SVG validation for the two galleries |
| `scripts/codegen.ts` | Generator and validator for all output targets |
| `scripts/icons/` | Platform-independent SVG and metadata reader |
| `generated/` | Committed design token outputs |
| `docs/index.html` | GitHub Pages gallery template |
| `docs/icons/` | Original icon atlas template, contracts and migration evidence |
| `_site/` | Built GitHub Pages output from `bun run build:pages` |

Token outputs are committed so consumers can import them directly.

## Used By

These DuskMoon projects use this design token package:

| Repository | Purpose |
|------------|---------|
| [`duskmoon-web`](https://github.com/duskmoon-dev/duskmoon-web) | Active monorepo for Core/CSS, React, Elements, Phoenix and Yew |
| [`duskmoon-flutter`](https://github.com/duskmoon-dev/duskmoon-flutter) | Active Flutter workspace |

## Original icons

The catalog contains **320 UI identities / 357 variants**. The brand directory
links seven organizations and 101 software identities to their SVG originals.
The icon atlas also retains earlier concepts without public project links.
Brand marks are design proposals. Adoption by each product is a separate decision.

Edit the SVG files in [icons/ui](icons/ui) and [icons/brands](icons/brands).
Each YAML sidecar maps variants to original artwork and records design intent.
Run `bun run build:pages` to inspect and download the originals from
`_site/icons/index.html`. The Web and Flutter repositories generate
`@duskmoon-dev/icons` and `duskmoon_icons` directly from a pinned design checkout.
See the [authoring and generation guide](docs/icons/README.md) and
[icon and brand policy](icons/POLICY-DRAFT.md).

## Brands and Artwork

Browse [GSMLG.DEV](https://duskmoon-dev.github.io/design/brands/#org:gsmlg-dev)
or open its [wide banner](https://duskmoon-dev.github.io/design/artwork/#artwork:gsmlg-dev-banner)
directly. Both pages use the same transparent, 2000 × 400 SVG. Search by
project name, selection number or repository. Compare mark sizes, change the
background independently of the theme and check circular avatar crops.

See [how to register and review a brand](docs/brands/README.md). Run
`bun run artwork:validate`, then `bun run build:pages` and
`bun run test:artwork:browser` to check the two offline galleries.

## Using Tokens

### CSS

```css
@import '@duskmoon-dev/design/generated/sunshine.css';
@import '@duskmoon-dev/design/generated/spacing.css';

body {
  color: var(--color-on-surface);
  background: var(--color-surface);
  padding: var(--spacing-4);
  border-radius: var(--radius-md);
}

/* Theme metadata available as custom properties */
/* --theme-name, --theme-mode, --theme-family, --theme-pair, --theme-description */
```

### TypeScript

```typescript
import { sunshineMeta, sunshineColors, sunshineShape } from '@duskmoon-dev/design/generated/ts/sunshine.generated';
import { typeScale } from '@duskmoon-dev/design/generated/ts/typography.generated';
import { spacing, radius, elevation } from '@duskmoon-dev/design/generated/ts/spacing.generated';
import type { ThemeMeta, ThemeColors } from '@duskmoon-dev/design/generated/ts/types';

// Switch to dark pair
const darkTheme = sunshineMeta.pair; // → "moonlight"
```

### Dart

```dart
import 'package:duskmoon_design/generated/dart/sunshine_tokens.g.dart';
import 'package:duskmoon_design/generated/dart/dm_type_scale.g.dart';
import 'package:duskmoon_design/generated/dart/dm_spacing.g.dart';

// Access metadata
print(DuskMoonSunshineTokens.family);      // → "duskmoon"
print(DuskMoonSunshineTokens.pair);         // → "moonlight"
print(DuskMoonSunshineTokens.description);  // → "Sunlit ivory with golden amber, muted lavender and sky blue"
```

Dart emits all 61 color tokens as separate camelCase constants, including
`surfaceVariant` from `surface-variant` and `surfaceContainerHighest` from
`surface-container-highest`. Flutter `ColorScheme` API compatibility belongs in
consumers.

Earlier Dart output aliased `surface-variant` to `surfaceContainerHighest` and
omitted its canonical source value. `surfaceContainerHighest` now uses the
correct source value in Moonlight, Forest, and Ocean; use `surfaceVariant` if
you need the former aliased color. Sunshine's two source values currently match.

### JSON

```javascript
import sunshine from '@duskmoon-dev/design/generated/sunshine.json';
import tokens from '@duskmoon-dev/design/generated/tokens.json';

sunshine.meta.family;  // → "duskmoon"
sunshine.meta.pair;    // → "moonlight"
sunshine.colors;       // → { primary: { l, c, h, hex }, ... }
tokens.typeScale;      // shared type scale
tokens.spacing;        // shared spacing, radius, elevation
```

## Token Model

### Theme Tokens

Each theme file in `tokens/{theme}.yaml` contains metadata, 61 OKLCH color tokens, and 8 shape tokens.

| Group | Tokens | Purpose |
|-------|--------|---------|
| Primary | 4 | Brand color + content/container states |
| Secondary | 4 | Secondary brand |
| Tertiary | 4 | Complementary accent |
| Accent | 2 | Highlight |
| Neutral | 3 | Grays |
| Surface | 11 | Background layers (MD3 surface scale) |
| Base | 10 | Extended neutral scale (100–900) |
| Outline | 2 | Borders, dividers |
| Inverse | 3 | High-contrast states |
| Shadow | 2 | Shadows, overlays (with alpha) |
| Semantic | 16 | Info, success, warning, error + states |

All colors use the [OKLCH](https://oklch.com) color space for perceptually uniform color adjustment. Shadow and scrim tokens may include alpha values.

Shape tokens are per-theme:

`radius-selector`, `radius-field`, `radius-box`, `size-selector`, `size-field`, `border`, `depth`, `noise`

### Shared Tokens

Shared token files apply to every theme:

| Source | Contents |
|--------|----------|
| `tokens/_typography.yaml` | 15 Material Design 3 type scale styles |
| `tokens/_spacing.yaml` | Spacing, radius, and elevation scales |
| `tokens/_semantic.yaml` | Semantic color role mappings |
| `tokens/_schema.yaml` | Color and shape token schema |

## Themes

4 themes in 2 paired families (light + dark):

| Family | Theme | Mode | Character |
|--------|-------|------|-----------|
| DuskMoon | Sunshine | Light | Golden amber, muted lavender, sky blue, warm ivory |
| DuskMoon | Moonlight | Dark | Neutral white/gold |
| Ecotone | Forest | Light | Cool green/teal |
| Ecotone | Ocean | Dark | Cool blue |

Each theme carries metadata (`family`, `pair`, `description`) propagated to all generated targets. Use `pair` to look up the light/dark counterpart at runtime.

### Sunshine roles and migration

Sunshine uses golden amber for primary, **muted lavender for secondary**, sky
blue for tertiary, and soft golden yellow for accent. Lavender supersedes the
earlier coral proposal: a supporting brand role must not look like an error or
destructive action. Warm ivory/cream surfaces and warm charcoal text create a
sunlit workspace rather than an interface painted yellow. Error/destructive is
red, success is green, info is blue, and warning is deeper orange.

- Save uses gold with `primary-content`; Cancel is neutral with
  `neutral-content`; Delete is red with `error-content`. Lower-priority actions
  are not automatically secondary-colored.
- Preserve `surface = base-100`, `surface-container-low = base-200`, and
  `surface-container-high = base-300`. Use `base-content` on these three light
  bases, not all nine shades.
- Use each actual content token on its fill, and `on-*-container` on its matching
  container. Do not choose black or white independently in previews.
- A bright fill is not foreground ink. Gold is unsuitable for small text,
  necessary standalone icons, or sole selection/focus cues on ivory. The
  gallery uses `on-primary-container` for links, focus and selected markers,
  and `outline` for neutral control boundaries. Brand boundaries use
  `on-primary-container` against the fill and adjacent surface; destructive
  boundaries use `error`. `outline-variant` is for
  decorative separation, not a substitute for a control boundary.
- Labels, icons and explicit destructive wording remain necessary. Lavender
  does not guarantee separation under every color-vision condition; primary
  and warning also need semantic cues beyond hue.

### Downstream migration

Regenerate/import the updated outputs, then audit consumer assumptions about
white brand-button text, coral secondary actions, magenta accent and cool gray
surfaces. Replace fill-as-ink and hue-only selected states with suitable existing
dark roles and independently verified outlines/icons/labels. Dedicated ink,
hover and pressed state-role work belongs in downstream follow-up; this change
does **not** add `primary-ink`, `primary-hover`, `primary-active` or `focus-ring`
to the shared schema. The earlier consumer-state color suggestions are not
production tokens and are not hardcoded into the gallery.

Theme identity, pairing, shape and public keys/selectors are unchanged.
Moonlight remains the dark pair with its white/gold brand roles and pink accent;
its error label is corrected for contrast in design#3. The brand roles still
warrant a separate semantic-continuity review.
Token validation is not proof that downstream web/Flutter integration is fixed.

## Generated Outputs

| Target | Output |
|--------|--------|
| TypeScript | `generated/ts/{theme}.generated.ts`, shared `spacing.generated.ts`, `typography.generated.ts`, and `types.ts` |
| Dart | `generated/dart/{theme}_tokens.g.dart`, `dm_spacing.g.dart`, and `dm_type_scale.g.dart` |
| JSON | `generated/{theme}.json` plus combined shared tokens in `generated/tokens.json` |
| CSS | `generated/{theme}.css` and `generated/spacing.css` |
| Markdown | `generated/TOKENS.md` reference from `bun run docs` |

## Development

```bash
bun run generate        # All targets (TS, Dart, JSON, CSS)
bun run generate:ts     # TypeScript only
bun run generate:dart   # Dart only
bun run generate:json   # JSON only
bun run generate:css    # CSS only
bun run validate        # Validate tokens against schema
bun test                # Run tests
bun run check           # validate + test
bun run diff            # Compare themes
bun run docs            # Generate TOKENS.md
bun run build:pages     # Build _site/ for GitHub Pages
```

### Codegen pipeline

```text
tokens/*.yaml
  -> scripts/codegen.ts
  -> generated/ts/
  -> generated/dart/
  -> generated/*.json
  -> generated/*.css
```

`codegen.yaml` controls input/output directories, file patterns, and CSS selector naming.

Sunshine's required palette checks run in `validate` (also before generation)
and `check`/CI. Tests compare all 61 approved sRGB references across CSS, TS,
JSON and Dart, with at most one 8-bit channel difference; the hex references
live only in test fixtures, never in a runtime palette. YAML remains
authoritative. Unbounded linear-sRGB channels must lie in `[0, 1]` with `1e-6`
numerical tolerance before any clipping. Text uses unrounded ratios of at
least 4.5:1; meaningful outline/selection/focus contexts use at least 3:1.
Alpha is composited over the actual opaque background. Decorative separators
and arbitrary surface pairs are not subjected to a control-boundary gate.
All themes also require at least 4.5:1 for the eight brand/semantic filled-label
pairs (`primary`, `secondary`, `tertiary`, `accent`, `info`, `success`, `warning`,
`error`). Regression tests check native-derived and generated sRGB values and
reject unreadable labels before generation. Other palette concerns remain
diagnostics outside Sunshine's broader gate.

### Adding a theme

1. Create `tokens/mytheme.yaml` with `name`, `mode`, `family`, `pair`, `description`, all 61 colors, and all 8 shape tokens
2. Ensure the paired theme points back to the new theme with its own `pair` field
3. Run `bun run generate`
4. Run `bun run check`
5. Commit `tokens/mytheme.yaml` and `generated/`

### Adding a token

1. Add the token to the relevant group in `tokens/_schema.yaml`
2. Add values to all 4 theme files
3. Update generator/tests if the new token requires target-specific behavior
4. Run `bun run generate`
5. Run `bun run check`

## GitHub Pages

`docs/index.html` is the gallery template. `bun run build:pages` injects generated token data and writes `_site/index.html`, which the Pages workflow deploys.

The gallery includes an interactive workspace, keyboard focus, action/status
roles, secondary/error and primary/warning comparisons, calculated contrast
results and a native OKLCH/generated sRGB rendering switch. Reports consume
generated JSON via the same color utilities as validation; they never maintain
a second palette. `_site/` remains ignored build output.

See [validation scope and existing other-theme follow-ups](docs/sunshine-validation.md)
and run `bun run scripts/audit-palette.ts` for the shared context report.

## License

[UI icon artwork](icons/ui/LICENSE.md) is licensed under
[CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/).
This license excludes [brand drafts](icons/POLICY-DRAFT.md#product-identities),
design tokens, metadata, documentation and software.
