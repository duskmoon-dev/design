# Brands and Artwork

[Brands](https://duskmoon-dev.github.io/design/brands/) covers seven organizations, 58 repositories and 43 separately identified components. [Artwork](https://duskmoon-dev.github.io/design/artwork/) indexes compositions by purpose. Duskmoon Design maintains the drafts here. Each linked project controls its own adoption.

## Register an identity

1. Review the current public repository, its existing visuals and any upstream names. Keep private briefs, source files and relations out of this repository. An unpublished work list is never a build input.
2. Edit the original files under [icons/brands](../../icons/brands). Give each mark its own silhouette and a brief in `mark.yaml`. Keep a color mark, mono, reversed and a separately drawn optical small. Only add wordmarks, lockups and alternatives with real source files.
3. Set the profile version, palette, assets, adoption status and enabled exports in the sibling `manifest.yaml`. Use an empty `profiles` mapping for source-only technical projects. An avatar-only profile declares `avatar.sizes`. Web, desktop, extension, Android, Apple and watchOS are individually opt-in. Existing Duskmoon assets also serve the design system.
4. Register the subject in [the public directory](../../brands/catalog.yaml). Its stable ID is independent of the repository name. Keep the selection number on software entries. Set `decision` to `new`, `refine` or `reuse` and record the reasoning in the mark brief. Publication here means the original can enter Git, be shown and be downloaded. It does not change review or adoption status.
5. Link each component to the brand IDs of its parents. Its repositories must match those parents. W08, W09 and W10 each have one source and two parent projects. Use `family` for an optional visual relationship, such as the SecretHub Agent and SecretHub. Do not collapse separate programs into aliases.

The original icon atlas includes historical design drafts that have no public repository relationship. Do not infer links from an identical name. Third-party package and distribution names describe their Duskmoon or Gao project context. Their marks here are independently drawn proposals without upstream endorsement.

## Register an original banner

Place the unmodified SVG beside its YAML under `artwork/banners/<brand>/`. The [GSMLG.DEV sidecar](../../artwork/banners/gsmlg-dev/banner.yaml) records the credit, owner, publication permissions and presentation. Require explicit approval for public source and display. A disabled download button cannot make a public Git file private.

The reader accepts only the sample's SVG, title, group and path structure. It validates the accessible title, intrinsic size, viewBox, path data and paint. This keeps group names and original file bytes intact. Scripts, events, external links, style strings, DTDs, symlinks, duplicate references and unowned files fail the build. The preview uses an isolated image URL. Source code is displayed as text.

## Review record

| Subject | Source and design choice | Review focus |
|---|---|---|
| GSMLG.DEV | [Supplied original](../../artwork/banners/gsmlg-dev/banner.svg) and an independently drawn hourglass avatar | Preserve the full 5∶1 composition. Compare the falling grain to the small hourglass. |
| Organizations | Reuse Duskmoon’s moon and sun. Six new silhouettes cover development, apps, operations, systems, builds and games. | Square and circle at 16, 20, 24, 32 and 48 px. Check the GSMLG products separately from the organizations. |
| Existing software | Open the GSMLG tile gaps, consolidate the Web Terminal cursor, separate Backplane ports and Synapsis endpoints, open the Sigma notch and simplify the SecretHub key. | Match the mark and lockup in color, mono and reversed. Keep paths and IDs stable. |
| D01 · Yellow Dog | [Existing dog](https://github.com/gsmlg-dev/yellow-dog/blob/main/priv/yellow_dog.png) and [management favicon](https://github.com/gsmlg-dev/yellow-dog/blob/main/apps/yellow_dog_management/priv/static/favicon.svg). Compare the new profile against a frontal head. | Use the projecting muzzle for the service and a routing arrow for the extension. Check the open eye in one color. |
| O01 · Agent Note | [Existing illustration](https://github.com/gsmlg-opt/agent-note/blob/main/agent-note-icon.svg). The notebook with a lens signals retrieval. The alternate uses a pointed note. | Check the bookmark and magnifier against ordinary document buttons. |
| G01 · GaoSense | [Console context](https://github.com/Gao-OS/GaoSense/blob/main/docs/images/console.png). Compare an open gateway with a bracketed junction. | Keep the gateway distinct from the Gao-OS peaks and GaoOS system. |
| O02 · Fornacast | [Existing logo](https://github.com/gsmlg-opt/Fornacast/blob/main/apps/fornacast_web/priv/static/images/logo.png). Compare a forge and split branch with a folded F. | Check the separation of the branch and anvil at favicon size. |
| Project and component marks | Search by selection ID for each brief, source, family and repository. | Check the small design alongside the color mark. For YellowDogxy also review 48, 64 and 128 px. |

## Verification and adoption

Run `bun run check`, `bun run build:pages` and `bun run test:icons:browser`. The browser suite covers both new pages and the existing atlas. Test the new galleries alone with `bun run test:artwork:browser`. Playwright uses its installed Chromium or `CHROMIUM_PATH`. Open `_site/brands/index.html` or `_site/artwork/index.html` offline. CI pins source links to the build commit.

Run `bun run icons:brands` for local review exports. Keep generated brand files out of Git and the token package. Review assets in the target application before recording a design revision, consuming package, device checks and rollback revision there. A gallery preview does not establish adoption, store readiness or native platform verification.

