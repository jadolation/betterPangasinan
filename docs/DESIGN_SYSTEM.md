# Better Pangasinan Design System

Better Pangasinan uses a small CSS design-system layer on top of its existing Python static builder, HTML partials, vanilla JavaScript, and page-specific styles.

## Principles

- Preserve the Pangasinan blue and yellow identity.
- Use Plus Jakarta Sans for display and interface hierarchy.
- Use Inter for body copy and dense reading surfaces.
- Use Roboto Mono for technical identifiers, coordinates, and raw evidence.
- Keep content in a centered 78rem container with 16px mobile and 24px desktop gutters.
- Use 44px or larger interactive controls where practical.
- Keep evidence, warnings, source dates, and geographic limitations visible.
- Retain the existing squiggly hero dividers and Pangasinan-specific artwork.

## Shared files

- `assets/design-system/tokens.css`: aliases for colors, type, spacing, shape, motion, and shadows.
- `assets/design-system/typography.css`: shared type roles and technical text rules.
- `assets/design-system/layout.css`: container and section spacing primitives.
- `assets/design-system/components.css`: buttons, cards, icon tiles, controls, and motion behavior.
- `assets/design-system/utilities.css`: small composition helpers such as stacks and clusters.

The files are loaded from `src/partials/base.html` after the existing global and Transparency styles. Page-specific CSS remains available for maps, budget tables, source evidence, and other specialized interfaces.

## Tokens

`--bp-primary` is `#01407F` and `--bp-accent` is `#FBC711`. Existing names such as `--blue-deep`, `--gold`, `--paper`, and `--line` remain supported for compatibility.

The shared layer uses:

- `--max-w: 78rem`
- `--gutter-mobile: 1rem`
- `--gutter-desktop: 1.5rem`
- `--radius-card: 1rem`
- `--radius-pill: 9999px`
- `--control-height: 2.75rem`
- `--control-height-lg: 3rem`
- `--transition-fast: 150ms`
- `--transition-normal: 200ms`

## Usage

Use existing semantic classes first. New templates may use:

- `.ds-container` for a standalone centered container.
- `.ds-section` for shared vertical section spacing.
- `.ds-card` for a neutral content card.
- `.ds-stack` for vertical rhythm.
- `.ds-cluster` for wrapped inline actions.
- `.ds-label` for uppercase section labels.
- `.ds-mono` for technical values.

Do not use the shared card class for source tables, maps, or evidence disclosures when their specialized layout communicates meaning more clearly.

## Intentional differences

- The emergency contact ticker remains a Pangasinan-specific civic safety feature.
- Capitol, boat, salt-farmer, and other local artwork remain unchanged.
- Squiggly hero sections remain part of the visual identity.
- Transparency pages retain explicit source qualifications and review warnings.
- Map markers preserve geographic status colors and suspicious-location warnings.
- The project does not add React, Tailwind, or the Kapwa package solely for visual consistency.
