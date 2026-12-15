# Original icons

The icon source is `icons/`, independent of theme tokens. Every UI glyph is an
original geometric construction with a purpose brief and draft provenance.
`generated/icons/` is reproducible build output; do not edit it by hand.

## Build and inspect

Install with Bun 1.4.5 and `bun install --frozen-lockfile` before running the
commands below. The committed lockfile fixes the generator and raster tooling.

- `bun run icons:validate`: validate geometry, variants, roles and bounded aliases.
- `bun run icons:generate`: regenerate managed outputs and remove obsolete managed files.
- `bun run icons:check`: compare expected and current bytes, including missing/new output.
- `bun run build:pages`: build the token preview and self-contained `_site/icons/index.html`.
- `bun run icons:brands`: export managed platform brand assets to `_site/icons/brands/`.
- `bun run test:icons:browser`: exercise the atlas with Playwright Chromium after building it.
- `bun run check`: run token and icon contracts plus generated-output checks.

The browser check accepts `CHROMIUM_PATH` for a prepared Chromium executable;
CI installs Playwright's browser explicitly. Brand exports include SVG/PNG,
Android adaptive/monochrome VectorDrawable resources, and Apple layer sources.
These exports do not install an app or invoke any publishing workflow.

The atlas supports canonical/role/legacy-name search, four themes, 16/20/24/32px
inspection, available variants, semantic RTL previews and SVG downloads. It is
usable locally without a network or registry request. Physical arrows retain
their physical orientation; navigation roles can request mirroring.

## Public identities

`ui:search` identifies artwork. `action.search` expresses an interaction. A
bounded legacy name such as `mdi:magnify` is an explicit migration aid. These
identities are distinct: there is no global `remove` alias, suffix inference, or
automatic accessible label. Callers supply context-specific labels.

UI defaults are a 24-unit viewBox, 2-unit round strokes and currentColor.
Solid variants have independently constructed geometry. Brand sources use
separate canvases and fixed palettes; a brand mark is not a UI glyph.

## Consumption

Static consumers should import a single `icons/ui/<name>` ESM entry. Importing
`icons/registry` intentionally opts into the whole dynamic catalog. TypeScript,
Elixir, Dart and Rust outputs share the normalized source and content hash.
Platform renderers should consume the whitelisted nodes or generated trusted
SVG, preserve stroke/fill and use a deterministic missing-name policy.

Downstream sync records the upstream base commit, catalog content hash and
managed file hashes. Consumers carry generated data with their own packages;
their release runtime does not require Bun or access to this repository.

## Migration boundary

`icons/migrations/` contains reviewed, bounded visual-name translations.
`docs/icons/audit/` contains the broader research proposals and backlog; it is
not runtime configuration. A visual translation does not decide what a button
does: chat `arrow_upward` is migrated to the send role at its callsite, while a
physical up-arrow retains its direction in the compatibility table.

Do not remove an old provider until its selected consumer scope has no unresolved
calls, including dynamic names. External product identities are not owned brand
assets. Old unconverted geometry stays in its existing provider boundary and
must never become an input to the original icon generator.

## Draft status and licensing

The original UI geometry and eight product identities are review drafts. Brand
profiles include Web, Android and Apple layer recipes; this does not represent
store submission, trademark clearance, or Xcode/device validation.

This repository's existing license statement does not establish a new explicit
asset license. `POLICY-DRAFT.md` records the pending code/artwork/brand-policy
decision without inventing a grant. Local development is complete independently
of any future publication decision.
