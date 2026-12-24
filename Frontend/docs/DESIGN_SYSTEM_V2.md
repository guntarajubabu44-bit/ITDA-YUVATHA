# Design system v2

## Contrast checks

Ratios use WCAG relative luminance for the semantic foreground/background combinations below; AA requires 4.5:1 for normal text and 3:1 for large text and controls. Ratios are rounded to two decimals.

| Theme | Foreground / background | Ratio |
| --- | --- | ---: |
| Light | text `#1b2920` / surface `#fffdf8` | 14.92:1 |
| Light | text-muted `#536258` / surface `#fffdf8` | 6.34:1 |
| Light | white / primary `#17643f` | 7.16:1 |
| Light | white / accent `#82520d` | 6.64:1 |
| Light | white / danger `#a63d2d` | 6.31:1 |
| Dark | text `#f4f6f1` / surface `#151d18` | 15.81:1 |
| Dark | text-muted `#c0cbc2` / surface `#151d18` | 10.29:1 |
| Dark | surface `#151d18` / primary `#84bd9b` | 7.97:1 |
| Dark | surface `#151d18` / accent `#ffdfa1` | 13.37:1 |
| Dark | surface `#151d18` / danger `#f49b83` | 8.08:1 |
| Dark | on-primary `#111b15` / primary `#84bd9b` | 8.17:1 |
| Dark | on-accent `#111b15` / accent `#ffdfa1` | 13.70:1 |
| Dark | on-danger `#111b15` / danger `#f49b83` | 8.28:1 |

Other state colors use the same semantic foreground and surface pairings. Do not place text directly on decorative palette steps without checking the resulting ratio.

## Fonts and motif

The app self-hosts variable Inter and Noto Sans Telugu WOFF2 subsets from the Fontsource packages. Both use `font-display: swap`; their unicode-range declarations allow the browser to request only the matching script. These font assets are an intentional size increase required by the requested self-hosted typography. The geometric divider is intentionally abstract; any community motif remains a placeholder until community review.

## Review notes

The shared component visuals move from white/gray cards to sand surfaces, forest actions, turmeric accents, and clay alerts. Mobile navigation labels are Home, Explore, Alerts, My Path, and Me. Review the updated Playwright styleguide screenshots before replacing visual baselines.
