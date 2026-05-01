# Drawing Canvas

A fully-featured browser drawing app built on the HTML5 Canvas API. Freehand drawing, shapes, flood fill, undo history, and PNG export — no frameworks, no dependencies.

## Features

- **Pencil** — smooth freehand curves using quadraticCurveTo
- **Eraser** — variable-size eraser
- **Line** — click and drag straight lines with live preview
- **Rectangle** — filled or outline, live preview while dragging
- **Circle** — filled or outline, live preview while dragging
- **Flood Fill** — BFS bucket fill with ±20 tolerance for anti-aliased edges
- **12 colour swatches** + custom colour picker
- **Brush size** — slider 1–50px with live preview dot
- **Undo** — up to 20 steps (Ctrl+Z)
- **Save as PNG** — downloads as `drawing-{timestamp}.png`
- **Touch support** — works on mobile and tablet
- **Keyboard shortcuts** — P/E/L/R/C/F to switch tools, Ctrl+Z to undo

## Tech Stack

- Vanilla HTML5
- CSS3
- Vanilla JavaScript
- HTML5 Canvas API
- Tailwind CSS (CDN, for toolbar layout)

## Usage

Open `index.html` directly in your browser — no setup needed.

## Keyboard Shortcuts

| Key | Tool |
|-----|------|
| P | Pencil |
| E | Eraser |
| L | Line |
| R | Rectangle |
| C | Circle |
| F | Fill (bucket) |
| Ctrl+Z | Undo |

## Project Structure

```
DrawingCanvas/
├── index.html   # Toolbar, canvas, status bar
├── style.css    # Toolbar styles, tool button states, cursor classes
└── script.js    # All drawing logic, flood fill, undo, touch events
```
