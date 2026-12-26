# Gridline Studio — Photo Grid Maker

A fast, 100% client-side Photo Grid Maker built with React, TypeScript, Tailwind CSS, and HTML5 Canvas. All image processing, grid rendering, filtering, full-resolution exporting, and ZIP tile splitting run locally in the browser with zero backend or external upload APIs.

## Features

- **Image Import:** Drag-and-drop or file picker support for PNG, JPG, and WebP, with live dimensions, aspect ratio, file size metadata, a **Reset / New Photo** button, and a bundled sample photo.
- **Grid Customization:** Rows and Columns from `1×1` to `20×20`, a **Lock square cells** toggle, quick presets (**Rule of Thirds**, **Golden Ratio / Phi**, **Diagonal Guide**, and **Artist Grid** with `A, B, C…` / `1, 2, 3…` labels), plus color picker/swatches, opacity (`10%–100%`), line thickness (`1px–10px`), solid/dashed line pattern, outer border, and cell crosshairs.
- **Reference Drawing Mode:** Toggleable Black & White / Grayscale filter, Brightness (`50%–150%`) and Contrast (`50%–200%`) sliders applied identically in live preview and export.
- **Social Media Splitter:** Slice the original full-resolution image along grid lines and download numbered tiles as a ZIP archive via `JSZip`, with optional Instagram upload order (bottom-right → top-left) and filter preservation.
- **Full-Resolution Export:** Export as PNG or JPG (with quality slider) at the image's original `naturalWidth × naturalHeight`.
- **Zoom, Pan & Compare:** Scroll/pinch zoom, drag-to-pan, double-click toggle, floating Fit/`-`/`%`/`+` toolbar, Grid toggle (`G`), and **Hold Compare** (`Space`) for instant Before/After preview.
- **Responsive Studio UI:** Dark-mode workspace with a collapsible control sidebar on desktop and a stacked canvas + 5-tab controls layout on mobile/tablet.

## Local Development

```bash
npm install
npm run dev
```

## Build & Lint

```bash
npm run lint
npm run build
npm run preview
```

## Tech Stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- HTML5 Canvas API
- `lucide-react`
- `jszip`
