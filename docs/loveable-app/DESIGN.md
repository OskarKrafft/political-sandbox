# Progressive Politics Sandbox - Design System

## Design Vision

Progressive Politics Sandbox combines the gravitas of German political institutions with the clarity of modern data journalism and the strategic depth of grand strategy games like Crusader Kings III and Europa Universalis IV.

The design is intentionally **neutral and institutional** - the player's chosen party should inform accent colors, not dominate the base palette. This allows the interface to feel like a professional political simulation rather than partisan propaganda.

### Party Theming

When a player selects their party (SPD, Grüne, Linke), that party's color becomes the accent throughout the dashboard:
- Header accent bar
- Story section border
- Logo/badge colors
- Key highlights

The base theme (German gold/black/white with warm neutrals) remains consistent regardless of party choice.

---

## Design Principles

### 1. Institutional Clarity
The interface should feel like a well-designed government document or quality newspaper infographic. Clean, readable, authoritative. No unnecessary decoration.

### 2. Data-Forward
Political data (polls, resources, timelines) should be the hero. Charts and visualizations take center stage with clear, immediate readability.

### 3. Strategic Depth
Like classic strategy games, information density is high but organized. Every panel serves a purpose. Players should feel empowered by information, not overwhelmed.

### 4. Party-Neutral Foundation
The base theme uses German national colors (gold, black, white) subtly and elegantly. Party colors appear only where contextually relevant (player's chosen faction accent).

### 5. Accessible & Professional
High contrast, clear typography, consistent spacing. The interface should work for hours of gameplay without eye strain.

---

## Color Palette

### Foundation Colors

| Token | HSL | Usage |
|-------|-----|-------|
| `--background` | `40 20% 98%` | Page background - warm off-white |
| `--foreground` | `220 25% 12%` | Primary text - near black with blue undertone |
| `--card` | `40 15% 96%` | Card backgrounds - subtle warmth |
| `--muted` | `40 10% 93%` | Muted backgrounds |
| `--muted-foreground` | `220 10% 45%` | Secondary text |
| `--border` | `40 15% 88%` | Borders and dividers |

### Primary & Accent

| Token | HSL | Usage |
|-------|-----|-------|
| `--primary` | `220 55% 45%` | Primary actions - institutional blue |
| `--accent` | `40 15% 88%` | Subtle highlights |

### German National Colors (Subtle)

Used sparingly for branding and neutral interface elements:

| Token | HSL | Usage |
|-------|-----|-------|
| `--german-gold` | `45 85% 55%` | Brand accents, highlights |
| `--german-gold-muted` | `45 50% 70%` | Subtle gold tints |
| `--german-red` | `0 72% 50%` | Alert/warning accent |
| `--german-dark` | `0 0% 12%` | Dark backgrounds, logos |

### Status Colors

| Token | HSL | Usage |
|-------|-----|-------|
| `--success` | `142 60% 40%` | Positive changes, gains |
| `--destructive` | `0 65% 50%` | Negative changes, crises |
| `--warning` | `38 92% 50%` | Warnings, attention needed |
| `--info` | `210 75% 50%` | Informational elements |

### German Party Colors

Authentic colors from each party's official branding:

| Party | Token | HSL | Hex Equivalent |
|-------|-------|-----|----------------|
| CDU/CSU | `--party-cdu` | `0 0% 20%` | #333333 (Black) |
| SPD | `--party-spd` | `0 72% 51%` | #E3000F (Red) |
| Grüne | `--party-greens` | `142 55% 40%` | #46962B (Green) |
| FDP | `--party-fdp` | `48 95% 50%` | #FFED00 (Yellow) |
| AfD | `--party-afd` | `210 80% 50%` | #009EE0 (Blue) |
| Linke | `--party-linke` | `330 70% 45%` | #BE3075 (Magenta) |
| BSW | `--party-bsw` | `280 50% 40%` | #8B2D8B (Purple) |

---

## Typography

### Font Stack

| Purpose | Font | Fallback |
|---------|------|----------|
| Headlines | Sora | system-ui, sans-serif |
| Body | DM Sans | system-ui, sans-serif |
| Data/Mono | JetBrains Mono | monospace |

### Scale

- **Display (H1)**: 2.5rem / 600 weight - Major section headers
- **H2**: 1.5rem / 600 weight - Panel headers
- **H3**: 1.25rem / 600 weight - Sub-sections
- **Body**: 1rem / 400 weight - General content
- **Small**: 0.875rem / 400 weight - Metadata, labels
- **Mono Data**: 0.875rem / 500 weight - Numbers, percentages

---

## Component Patterns

### Cards

```
.glass-card {
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  box-shadow: var(--shadow-sm);
  border-radius: var(--radius);
}
```

### Data Visualization

- **Poll Charts**: Line charts with party-colored trend lines
- **Individual polls**: Scattered dots behind trend lines (lower opacity)
- **Current values**: Right-aligned labels with change indicators
- **Grid lines**: Very subtle (10% opacity)

### Status Indicators

- Use `success` color for positive changes (▲)
- Use `destructive` color for negative changes (▼)
- Neutral changes use `muted-foreground`

---

## Spacing System

Based on 4px grid:
- `0.5rem` (8px) - Tight spacing within components
- `1rem` (16px) - Standard element spacing
- `1.5rem` (24px) - Section spacing
- `2rem` (32px) - Major section gaps

---

## Animation Guidelines

### Principles
- Subtle and purposeful
- Never blocking user interaction
- Faster for feedback (200ms), slower for content (400-600ms)

### Key Animations
- `fade-in`: Content appearing (400ms)
- `slide-in-up`: Staggered list items (600ms)
- `slide-in-left`: Side panel content (500ms)
- `ticker`: News ticker continuous scroll (30s)

---

## Responsive Breakpoints

| Name | Width | Usage |
|------|-------|-------|
| Mobile | < 640px | Single column, stacked |
| Tablet | 640-1024px | 2 columns |
| Desktop | > 1024px | Full 3-column layout |

---

## Accessibility

- Minimum 4.5:1 contrast ratio for text
- Focus indicators on all interactive elements
- Reduced motion support via `prefers-reduced-motion`
- Semantic HTML structure throughout

---

## Future Considerations

### Party-Themed Modes
When player selects a party, consider subtle theming:
- SPD: Red accent highlights
- CDU: Black/dark gray accents
- Grüne: Green accent highlights
- etc.

This should be an overlay on the neutral base, not a replacement.

### Dark Mode
A dark mode variant is defined in CSS but not currently active. Consider implementing for evening play sessions.

---

## File References

- `src/index.css` - CSS variables and base styles
- `tailwind.config.ts` - Tailwind configuration
- `src/components/ui/` - Base UI components
- `src/components/game/` - Game-specific components
