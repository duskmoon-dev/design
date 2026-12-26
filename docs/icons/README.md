# Duskmoon icon originals

[Browse the gallery](https://duskmoon-dev.github.io/design/icons/) · [UI artwork](../../icons/ui/) · [Product artwork](../../icons/brands/) · [Asset policy](../../icons/POLICY-DRAFT.md)

## Artwork license

[CC BY-NC-ND 4.0](../../icons/ui/LICENSE.md) applies to `ui:*` artwork,
including the enable and disable icons. Product identities (`brand:*`) have
[separate terms](../../icons/POLICY-DRAFT.md#product-identities). The editing
instructions below are for maintainers and authorized contributors.

## Edit an icon

Open [add.outline.svg](../../icons/ui/actions/add.outline.svg) in a vector editor
or edit it directly. Each SVG owns its geometry, paint and viewBox. Saving a
shape change requires editing that file alone. The [adjacent metadata](../../icons/ui/actions/add.yaml)
maps each variant to a sibling SVG and records its ID, labels, category, RTL
behavior, draft status and provenance.

For a new UI icon, add one metadata file, an outline SVG and any distinct
variants under `icons/ui/<category>/`. Register the ID, metadata path and
variant names in [catalog.yaml](../../icons/catalog.yaml). The catalog records
the design brief and demand history. Use the per-icon metadata for display labels.
Each original belongs to one variant. A missing, reused or unreferenced SVG
fails validation. Preserve the two license and credit comments immediately
inside each UI SVG. For new originals, use the add icon as a template and
verify the credit against the contributor's provenance.

Use a 24-unit viewBox for UI artwork. Keep the SVG flat, with explicit paint
and presentation attributes. The standard outline uses currentColor and a
two-unit stroke with round joins and caps. Flatten groups and transforms, convert
text to paths, and remove editor metadata before committing. The
[schema](../../icons/schema.yaml) lists the supported primitives and attributes.
Product identities have their own canvases, palettes, manifest and separate mark,
wordmark and lockup originals under `icons/brands/<product>/`.

### Identity and intent

`ui:search` names artwork. `action.search` expresses an interaction. A legacy
name such as `mdi:magnify` is an explicit migration aid. Roles and migration
aliases resolve directly to a canonical ID and variant. Physical arrows keep
their direction. Logical roles can request mirroring. Callers supply accessible
labels appropriate to the action. Only reviewed mappings in `icons/migrations/`
are active. The research in `docs/icons/audit/` is historical.

For row and bulk commands, show the action the user can take. A disabled
item offers `action.enable` (check and right thumb). An enabled item offers
`action.disable` (cross and left thumb). Both use the outline by default and
keep the same orientation in RTL. The corresponding `ui:enable` and
`ui:disable` originals also have solid variants. Keep the label explicit,
including for an icon-only button. Use the playback icons only for playback.

### Mail and provider choices

Use `ui:mail` for a closed envelope and `ui:mail-open` for an opened one.
When the button changes read state, label the action “Mark as unread” or
“Mark as read”. Give the adjacent `ui:reply`, `ui:reply-all` and `ui:forward`
buttons their own accessible names. The double arrowhead identifies Reply all.

For Gmail, Microsoft 365 and iCloud, show the provider name as visible text.
Pair it with `ui:mail` for email, `ui:mail-add` for adding an account or
`ui:cloud-sync` for synchronization. For a GitHub link, use `ui:git-repository`
for a repository or `ui:external-link` for a profile. Pair `ui:sign-in` with
“Sign in with Google” or “Sign in with Apple” where provider rules allow.

These symbols describe the task. The catalog supplies no approved provider
logos. The [UI artwork license](../../icons/ui/LICENSE.md) grants no rights to
provider identities or trademarks. Follow the provider’s branding requirements
and the [brand policy](../../icons/POLICY-DRAFT.md#product-identities).

## Review the artwork

Install dependencies with `bun install --frozen-lockfile`, then run `bun run check`
and `bun run build:pages`. Open `_site/icons/index.html` directly. The gallery
reads original files at build time and works offline. Search by name, role or
alias, inspect variants at several sizes, switch themes, follow the GitHub source
link or download the selected original. The Pages workflow deploys Tokens,
Icons, [Brands and Artwork](../brands/README.md) together on main.

Run `bun run test:icons:browser` with Playwright Chromium or set `CHROMIUM_PATH`
to an installed browser. Optional `bun run icons:brands` creates local review
assets in `_site/icons/brands/` for each profile's enabled platforms. The
browser command also runs the Brands and Artwork checks. Brand concepts remain drafts.

## Generate platform packages

The shared reader `readCatalog(designRoot)` in [build.ts](../../scripts/icons/build.ts)
validates the original SVGs, metadata, semantic roles and migration aliases. It
returns data in memory, including the SVG text and normalized geometry. It has
no platform emitters and writes no files. The existing `generated/` tree belongs
to theme and shared design tokens.

Use `readCatalog(designRoot).uiArtworkLicense` for the SPDX identifier,
license URL, credit and source of the UI icons. Include this notice in
distribution files when generating code that omits SVG comments. Keep the
artwork license separate from package code licenses. Check the
[reuse terms](../../icons/ui/LICENSE.md#reuse) before distribution.

| Repository | Generator | Owned outputs |
| --- | --- | --- |
| [duskmoon-web](https://github.com/duskmoon-dev/duskmoon-web) | `scripts/icons/sync.mjs` | `@duskmoon-dev/icons`, CSS, Phoenix and Yew assets |
| [duskmoon-flutter](https://github.com/duskmoon-dev/duskmoon-flutter) | `tool/sync_design_icons.ts` | `duskmoon_icons` Dart definitions and typed references |

Check out the same reviewed design commit for both workspaces and install its
locked reader dependencies. Run each workspace's generator with that commit,
then repeat with `--check`. Review the local package diff and recorded source
revision together. A shape edit changes the shared content hash. A formatting
change can affect SVG bytes while preserving the normalized geometry. The Git
commit pins the exact files. Application builds consume their own package and
require no design checkout or network access for icons.
