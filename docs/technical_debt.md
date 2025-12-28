# Technical Debt

## High Priority

### Color Utility Classes Not Generating (Tailwind v4)

**Issue**: Tailwind CSS v4 utility classes for custom colors (e.g., `bg-party-cdu`, `bg-german-gold`) are not being generated, despite colors being defined in both CSS variables and tailwind.config.ts.

**Symptoms**:
- Colors work in inline styles (e.g., `style={{ color: 'hsl(var(--party-cdu))' }}`)
- Bar charts display colors correctly (using inline styles)
- Tailwind utility classes like `bg-party-cdu` do NOT work (no color applied)
- Documentation page shows only black/white instead of colored swatches

**What We Tried**:
1. ✅ CSS variables defined in `:root` - Working
2. ❌ Safelist patterns in tailwind.config.ts - Not working
3. ❌ Explicit safelist array of class names - Not working
4. ❌ Tailwind v4 `@theme` directive - Not working
5. ❌ Traditional `@tailwind` directives - Broke everything

**Current State**:
- Using Tailwind v4 syntax (`@import "tailwindcss"`)
- Colors defined in CSS variables (working for inline styles)
- Utility classes not generating

**Potential Solutions to Investigate**:
1. Check if Next.js 16 + Tailwind v4 compatibility issue
2. Verify PostCSS configuration
3. Try downgrading to Tailwind v3
4. Check if Turbopack (Next.js) is causing issues with Tailwind processing
5. Use arbitrary values as workaround: `bg-[hsl(var(--party-cdu))]`
6. Investigate Tailwind v4 alpha/beta documentation for proper color configuration

**Impact**: High - Affects entire visual design system and brand colors

**Workaround**: Use inline styles or arbitrary values for now

**Date Added**: 2024-12-28
**Reported By**: User testing session

---

## Session Notes

### What Works
- ✅ Next.js 16 + Turbopack build system
- ✅ TypeScript compilation
- ✅ Component structure and routing
- ✅ State management (Zustand)
- ✅ AI integration (Coalition negotiation)
- ✅ CSS variables (for inline styles)
- ✅ Fonts (Sora, DM Sans, JetBrains Mono)
- ✅ Animations (float, slide-in, fade-in)

### What Doesn't Work
- ❌ Tailwind utility classes for custom colors
- ❌ Color palette display in Documentation

### Files to Review
- `tailwind.config.ts` - Color configuration
- `app/globals.css` - CSS variables and Tailwind imports
- `components/pages/Documentation.tsx` - Color swatches (currently broken)
- All components using `bg-party-*` or `bg-german-*` classes
