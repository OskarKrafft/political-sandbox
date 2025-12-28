# Visual Design System (Revised: Light & Clean)

**Goal:** Create a clean, modern, and accessible interface.
**Core Inspiration:** Swiss Design, Modern Apple UI, "Linear" Light Mode, German Government (Bundesregierung) Web Design (Clean).

## 1. Core Principles
1.  **Light & Airy**: White backgrounds, soft cool grays, and ample whitespace. Avoid dense, heavy blocks.
2.  **Soft Depth**: Use subtle shadows (`shadow-sm`, `shadow-md`) and fine borders (`border-gray-200`) to define structure. No "Heavy Glass".
3.  **Vibrant Data**: Data points (seats, charts) provides the color. The UI frame remains neutral to let the data pop.
4.  **Crisp Typography**: High contrast text (`gray-900` on `white`). Clear hierarchy.
5.  **Smooth Interactions**: Subtle transitions associated with "Premium" feel (e.g., button hovers, fade-ins).

## 2. Color Palette

### Backgrounds (The Canvas)
- **Canvas**: `#f8fafc` (Slate 50) - Main page background.
- **Surface**: `#ffffff` (White) - Cards and Panels.
- **Subtle**: `#f1f5f9` (Slate 100) - Secondary backgrounds / Hovers.

### Political Identity (The "Actors")
*Retained vibrant party colors for data visualization.*
- **SPD**: `#E3000F` (Classic Red)
- **CDU/CSU**: `#151518` (Black)
- **Grüne**: `#46962b` (Green)
- **FDP**: `#FFED00` (Yellow)
- **AfD**: `#009EE0` (Blue)
- **Linke**: `#BE3075` (Magenta)

### UI Accents
- **Primary**: `#0f172a` (Slate 900) - Primary buttons/actions (High contrast).
- **Secondary**: `#e2e8f0` (Slate 200) - Secondary borders/dividers.
- **Text Primary**: `#0f172a` (Slate 900).
- **Text Secondary**: `#64748b` (Slate 500).
- **Success**: `#059669` (Emerald 600).

## 3. Typography
**Font Family:** `Inter`, `Roboto`, or system-ui.

- **Display (H1)**: `text-3xl font-bold tracking-tight text-slate-900`.
- **Headings (H2/H3)**: `font-semibold text-slate-800`.
- **Body**: `text-sm leading-relaxed text-slate-600`.
- **Labels**: `text-xs font-medium uppercase tracking-wide text-slate-500`.

## 4. Components

### The "Card" (Clean Panel)
```css
.clean-panel {
  @apply bg-white border border-slate-200 rounded-xl shadow-sm hover:shadow-md transition-shadow duration-200;
}
```

### The "Button"
Clean, solid, high-contrast.
```css
.btn-primary {
  @apply px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium transition-colors shadow-sm;
}
.btn-secondary {
  @apply px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg font-medium transition-colors shadow-sm;
}
```

### Data Viz
- **Charts**: Use the vibrant party colors.
- **Backgrounds**: Neutral grays (`#e2e8f0`) for empty bar tracks.

## 5. Layout Structure
- **Container**: Centered, max-width `6xl`, `px-4`.
- **Spacing**: Generous padding (`p-6` or `p-8` for cards).
