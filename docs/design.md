# Design: Personal Trainer

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System

- Genre: modern-minimal
- Shape of the first page: app screen
- Theme: Dusk (by request)
- Axes: dark/grotesk-sans/cool · posture: committed
- Dial: fog/periwinkle-apricot/glass. Periwinkle is the primary action. Apricot is the chart series; periwinkle is the trend line. Progress, regress and same stay green, red and yellow.

## Tokens

`src/tokens.css` is the source of truth. The roles:

```css
:root {
  --color-paper: oklch(17.5% 0.014 268);
  --color-paper-2: oklch(21% 0.016 268);
  --color-paper-3: oklch(25% 0.017 268);
  --color-ink: oklch(96% 0.006 75);
  --color-ink-2: oklch(85% 0.01 262);
  --color-muted: oklch(70% 0.016 262);
  --color-rule: oklch(30% 0.016 266);
  --color-accent: oklch(77% 0.1 274);
  --color-accent-ink: oklch(19% 0.035 274);
  --color-focus: oklch(80% 0.1 274);
  --font-display: "Wix Madefor Display", ui-sans-serif, system-ui, sans-serif;
  --font-body: "Wix Madefor Text", ui-sans-serif, system-ui, sans-serif;
  --radius-card: 18px;
  --radius-pill: 999px;
  --rule-hair: 1px;
  --shadow-card:
    0 1px 0 oklch(100% 0 0 / 0.06) inset,
    0 40px 80px -32px oklch(8% 0.02 268 / 0.7);
}
```
The spacing scale, the type scale, the easings and the durations are the scaffold's and live in `tokens.css`.

## Controls

- Primary: periwinkle fill, accent-ink · pill · 36px (44px hit on coarse pointers)
- Secondary: 1px rule outline on paper-2 · same radius and height

## Motion

- Character: still; no reveal on load; values change over `--dur-short` when their source does. Under reduced motion everything ends at once.

## Variants

- `/` landing (Workbench, Stage hero): same faces, accent and slate. Display scale on `.landing` only, so the app screens stay dense. Product samples in `data-slot` are not live data.

## Exports

`src/tokens.css` in this project. shadcn semantic tokens (`--background`, `--primary`, `--muted-foreground`) map onto Hallmark roles in `src/index.css`.
