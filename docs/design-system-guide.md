# Markly — Design System & Visual Direction

## 1. Core Visual Identity

* **Product Character**: A fast, distraction-free archival bookmark workspace for developers, writers, and researchers who organize thousands of technical references.
* **Aesthetic Tone**: Quiet, architectural, ink-like, and exact.
* **Visual Atmosphere**: A precision archival library: graphite and warm stone surfaces, crisp black ink on off-white paper, calibrated hairline dividers, and muted linen textures.
* **Signature Elements**: Monospaced tabular catalog stamps (`#domain` pill, `84ms` latency badge, and ISO date stamps in muted tabular figures).

---

## 2. Design Rules & Guardrails

### Surfaces & Elevation
- Prefer flat surfaces with calibrated hairline borders (`border-border/60` or `border-border`) over heavy drop shadows.
- Avoid multi-tinted dark background inconsistencies (`#121212` vs `#181818` vs `#151515`). Use the unified Tailwind token scale (`bg-background`, `bg-card`, `bg-secondary`).
- Do not use arbitrary gradient washes behind metric cards or banners.

### Typography
- Monospace font (`font-mono`) is reserved strictly for stamps, timestamps, latency metrics, counts, and code.
- Avoid forced uppercase tracking (`uppercase tracking-wider`) on navigation labels or section headers.
- Keep table headers legible at standard letter-spacing without artificial negative tracking.

### Motion & Interactions
- Avoid `transition-all` across broad component trees. Target specific properties (e.g. `transition-colors`, `transition-opacity`).
- Eliminate non-functional animations (`animate-pulse`, `animate-bounce`) on static metrics or status badges.
- Avoid scale zoom effects (`hover:scale-105`) on action cards.

### Icons & Decorators
- Use Lucide vector icons with consistent stroke widths (`strokeWidth={1.85}`).
- Do not use raw emoji characters in UI labels, column headers, or navigation items.
