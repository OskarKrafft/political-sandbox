# Technical Debt

## Resolved Issues

### ✅ Color Utility Classes Not Generating (Tailwind v4) - RESOLVED

**Issue**: Tailwind CSS v4 utility classes for custom colors (e.g., `bg-party-cdu`, `bg-german-gold`) were not being generated.

**Resolution**: Used Tailwind v4's `@theme` directive in `globals.css` with proper `--color-` prefix naming convention.

**Solution Implemented**:
1. Added `@theme` block in `app/globals.css` with all custom colors using `--color-` prefix:
   ```css
   @theme {
     --color-party-spd: hsl(0 72% 51%);
     --color-party-cdu: hsl(0 0% 20%);
     --color-german-gold: hsl(45 85% 55%);
     /* ... etc */
   }
   ```

2. Kept legacy CSS variables in `:root` for backward compatibility with existing inline styles

3. Removed safelist from `tailwind.config.ts` (not needed with `@theme`)

4. Fixed TypeScript and build configuration issues

**Verification**:
- Generated CSS contains proper color utility classes: `.bg-german-gold{background-color:var(--color-german-gold)}`
- Color variables are defined with actual values: `--color-german-gold:#eebd2b`
- Build completes successfully with no Tailwind warnings
- All party colors (SPD, CDU, Greens, Linke, AfD, BSW, SSW, FDP) generating correctly
- All German colors (gold, dark, red) generating correctly

**Files Modified**:
- `app/globals.css` - Added `@theme` directive
- `tailwind.config.ts` - Removed safelist, fixed darkMode
- `tsconfig.json` - Excluded docs folder
- `hooks/use-mobile.tsx` - Created (missing dependency)
- `hooks/use-toast.ts` - Created (missing dependency)
- `package.json` - Installed next-themes

**Date Resolved**: 2025-12-28
**Resolved By**: Claude Code (CTO)

---

## Active Issues

(None currently - Color system fully operational ✅)

---

## Session Notes

### What Works ✅
- ✅ Next.js 16 + Turbopack build system
- ✅ TypeScript compilation
- ✅ Component structure and routing
- ✅ State management (Zustand)
- ✅ AI integration (Coalition negotiation)
- ✅ **Tailwind v4 color utility classes** (NOW WORKING!)
- ✅ CSS variables (for inline styles)
- ✅ Fonts (Sora, DM Sans, JetBrains Mono)
- ✅ Animations (float, slide-in, fade-in)
- ✅ Production build (no errors)

### Key Learnings

**Tailwind v4 Color Configuration**:
- Use `@theme` directive in CSS, NOT config file
- Colors must use `--color-` prefix (e.g., `--color-party-spd`)
- This auto-generates all variants: `bg-`, `text-`, `border-`, opacity modifiers, etc.
- Safelist is NOT needed when using `@theme`
- Legacy CSS variables can coexist for backward compatibility

**Next.js 16 + Tailwind v4**:
- PostCSS plugin: `@tailwindcss/postcss` (not `tailwindcss/postcss`)
- Import syntax: `@import "tailwindcss"` in CSS
- [ ] **Data Persistence**: `localStorage` implementation is basic; specific handling for versions/migrations needed.
- [ ] **Testing Suite**: Current tests are broken due to i18n changes (`next-intl` context missing). Refactor required to support localized components.
- Build system: Fully compatible with Turbopack
- No special configuration needed beyond `@theme` directive
