# Changelog

## 1.1.0 — 2026-12-24

### Changed

- License the UI icon artwork under CC BY-NC-ND 4.0. Include attribution
  and license links in the original SVGs, gallery and shared catalog. Brand
  drafts and software remain outside this grant.

- Implement the approved Sunshine palette in authoritative raw OKLCH YAML and
  regenerate CSS, TypeScript, JSON, Dart and the token reference. Golden amber
  primary, muted lavender secondary (superseding rejected coral), sky-blue
  tertiary and golden-yellow accent sit on warm ivory/cream/charcoal neutrals.
- Preserve theme identity/pairing, shape values, public keys/selectors and
  target adapter compatibility.
- Keep warm-neutral mappings: surface/base-100, surface-container-low/base-200,
  surface-container-high/base-300. Reserve red for error/destructive, green for
  success, blue for info and deeper orange for warning.

### Added

- [Original icon gallery](https://duskmoon-dev.github.io/design/icons/) with
  320 UI icons, 357 UI variants and separate product identity drafts. The
  [catalog reader](scripts/icons/build.ts) supplies the SVGs and metadata to
  Web and Flutter generators.
- Add `ui:wallet`, `ui:stethoscope` and `ui:table-search` for finance, medical
  records and archive searches (#17). Add `solid` variants of `ui:home` and
  `ui:bug` for active panels while keeping `outline` as the default (#18).
- Required Sunshine preclamp sRGB gamut and context-specific contrast gates,
  reference round-trip, finite/malformed, negative-control, alpha, independent
  color-math and deterministic multi-target regression tests in check/CI.
- Generated-data workspace preview with gold Save, neutral Cancel, red Delete,
  lavender/sky-blue supporting roles, labeled/icon status containers, selected
  navigation, real keyboard focus, paired contrast results and native
  OKLCH/generated sRGB comparison at desktop/mobile widths.
- Preserve upstream color-math APIs, palette assessment/audit tooling and
  original regression tests when reconciling the Sunshine implementations;
  extend their cue gates to all intended light surfaces and selected panels.
- [Validation scope and existing other-theme follow-ups](docs/sunshine-validation.md).

### Fixed

- Generate Dart `surfaceVariant` and `surfaceContainerHighest` from their
  respective theme tokens (#2).
- Correct Moonlight error labels and Forest tertiary and success fills to
  meet 4.5:1 contrast in both OKLCH and generated sRGB (#3).

### Migration Notes

- Bright fills are not ink. Audit consumer white-on-brand text, coral secondary,
  magenta accent, cool surfaces, fill-as-ink and hue-only focus/selection. Use
  existing suitable dark ink and meaningful outlines; decorative separators
  remain separate. Labels/icons/destructive wording remain necessary beyond hue.
- Dedicated downstream ink, hover and pressed state roles still need work.
  Verify each component in its application after updating the tokens.
- For icon generation, pin the design source commit and follow the
  [platform instructions](docs/icons/README.md#generate-platform-packages).
  The token package contains only the token sources and generated outputs.
