# Brand — Switch B

A capital **B** whose two bowls are toggle switches, both **ON**. It stands for a maker of tools,
menu-bar apps, and admin panels, and it reads as a B at 16 px.

## Files

| File | Use |
|---|---|
| `public/brand/logo-symbol.svg` | Master, one colour (ink `#111113`) |
| `public/brand/logo-symbol-color-light.svg` | Full colour on light backgrounds (ember knobs `#F04A0E`) |
| `public/brand/logo-symbol-color-dark.svg` | Full colour on dark backgrounds (ink `#F4F4F5`, knobs `#FF5A1F`) |
| `public/brand/logo-symbol-black.svg` / `-white.svg` | One-colour black / white |
| `public/brand/logo-symbol-mono-ff5a1f.svg` | One-colour ember |
| `public/brand/logo-symbol-small.svg` | Simplified cut for 16–32 px (wider waist) |
| `public/brand/logo-symbol-square.svg` | Padded square for avatars and social profiles |
| `public/brand/logo-app-icon.svg` | Dark rounded tile |
| `public/brand/lockup-light@2x.png` / `lockup-dark@2x.png` | Symbol + name, for docs and slides |
| `src/app/icon.svg` | Favicon that follows the OS light/dark theme |
| `src/app/favicon.ico`, `src/app/icon.png`, `src/app/apple-icon.png` | Browser and iOS icons (picked up by Next.js file conventions) |
| `public/icon-192.png`, `public/icon-512.png`, `public/maskable-512.png` | PWA icons used by `src/app/manifest.ts` |
| `src/components/brand/BrandMark.tsx` | React component: B in `currentColor`, knobs in `--brand-accent` |

## Colours

| Role | Light theme | Dark theme |
|---|---|---|
| Ink (the B) | `#111113` | `#F4F4F5` |
| Knobs (accent) | `#F04A0E` | `#FF5A1F` |
| Tile background | — | `#0A0A0B` |

## Rules

- **Clear space:** keep at least one knob diameter (≈ 19 % of the mark's height) empty on every side.
- **Minimum size:** regular mark from 33 px; below that use the small cut (`small` prop / `logo-symbol-small.svg`).
- The knobs always sit on the right and are always both ON; never mirror the mark or move a knob left.
- Only ink + ember. Don't add gradients, shadows, outlines, or a third colour.
- On photos or busy backgrounds use the app-icon tile instead of the bare mark.
- Lockup wordmark: "Badryansah" in Inter Tight Bold + "Bangsawan" in Instrument Serif Italic, stacked,
  mark height ≈ two lines of the wordmark.

## Using it in code

```tsx
import BrandMark from "@/components/brand/BrandMark";

<BrandMark size={36} className="text-neutral-900 dark:text-neutral-50" />;
```

Set `--brand-accent` in CSS to change the knob colour per theme.
