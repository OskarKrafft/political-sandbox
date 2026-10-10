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

### ✅ Testing Suite Broken - RESOLVED

**Issue**: Tests were broken due to `next-intl` integration and missing i18n context.

**Resolution**:
- Created `lib/test-utils.tsx` with `renderWithI18n` helper.
- Mocked `next/navigation` and configured `timeZone`.
- Refactored tests to use the new helper and async params.

**Date Resolved**: 2025-12-29
**Resolved By**: Antigravity

---

## Active Issues

### ⚠️ Coverage Gap
**Issue**: Am 10. Oktober 2026 liegen die globalen Vitest-Werte bei 56,4% Statements, 41,05% Branches, 45,11% Functions und 58,71% Lines. Der zentrale `lib/game-engine` liegt dagegen bei 93,93% Statements und 96,55% Lines. Die größte Lücke ist die verzweigte Koalitions-UI.
**Plan**: Der schnelle Koalitionspfad einschließlich Kabinett, Kartenwirkungen und Persistenz wird jetzt durch separate Playwright-Browser-Tests abgedeckt. Als Nächstes gezielte Interaktionstests für die experimentelle Verhandlung und Migrationsfälle ergänzen; die globale Mindestschwelle bei zusätzlicher Vitest-Abdeckung schrittweise erhöhen.

### ✅ Low Test Coverage - RESOLVED

**Issue**: Coverage dropped from ~90% to ~60% following the Loveable UI port.
**Resolution**: Implemented smoke tests for key UI components (`PressReleaseModule`, `CoalitionFormationLoveable`) and added comprehensive unit tests for `GameStore` and `CoalitionNegotiator`.
**Date Resolved**: 2025-12-29
**Resolved By**: Antigravity

- [ ] **Data Persistence**: `localStorage` hat eine einfache Schema-Migration; Save-Slots, Validierung und explizite komplexe Migrationen fehlen.
- [ ] **Interactive Negotiation**: Leitlinien und Gegenvorschläge verändern die Partnerlogik noch nicht vollständig; im Auswahlmenü als experimentell gekennzeichnet. Auch die schnelle Simulation berücksichtigt nicht alle Texteingaben und Team-Einstellungen.
- [x] **Inactive Controls**: Funktionslose Settings-, Sound- und Help-Schaltflächen am 10. Oktober 2026 entfernt.
- [ ] **Long Game**: Endbedingungen, Ereignisdichte, Wirtschaft und Balancing für 55 Runden fehlen.
- Build system: Fully compatible with Turbopack
- No special configuration needed beyond `@theme` directive
