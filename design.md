# Design: Personal Trainer

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal
- Shape of the first page: app screen
- Theme: Console (deal 2/3, seed single-user-home-gym-workout-b9a2·15f52096·2026-11-28·r0)
- Axes: dark/grotesk-sans/chromatic-amber · posture: restrained
- Dial: graphite. Amber is the person (current session, primary control). Cool is the instrument (charts, timestamps, measured figures).

## Tokens
`src/tokens.css` is the source of truth. The roles:
```css
:root {
  --color-paper: oklch(17% 0.008 250);  --color-paper-2: oklch(21% 0.009 250);  --color-paper-3: oklch(13.5% 0.007 250);
  --color-ink: oklch(95% 0.005 250);  --color-ink-2: oklch(83% 0.008 250);  --color-muted: oklch(71% 0.01 250);  --color-rule: oklch(31% 0.01 250);
  --color-accent: oklch(82% 0.15 80);  --color-accent-ink: oklch(18% 0.04 75);  --color-focus: oklch(82% 0.15 80);
  --font-display: "Host Grotesk", ui-sans-serif, system-ui, sans-serif;  --font-body: var(--font-display);  --font-outlier: "Atkinson Hyperlegible Mono", ui-monospace, monospace;
  --radius-card: 10px;  --radius-pill: 6px;  --rule-hair: 1px;  --shadow-card: none;
}
```
The spacing scale, the type scale, the easings and the durations are the scaffold's and live in `tokens.css`.

## Controls
- Primary: amber fill, accent-ink · 6px · 36px (44px hit on coarse pointers)
- Secondary: 1px rule-2 outline on paper-2 · same radius and height

## Motion
- Character: still; no reveal on load; values change over `--dur-short` when their source does. Under reduced motion everything ends at once.

## Variants
- `/` landing (Workbench, Stage hero): same faces, accent and graphite. Display scale on `.landing` only, so the app screens stay dense. Product samples in `data-slot` are not live data.

## Exports
`src/tokens.css` in this project. shadcn semantic tokens (`--background`, `--primary`, `--muted-foreground`) map onto Hallmark roles in `src/index.css`.
