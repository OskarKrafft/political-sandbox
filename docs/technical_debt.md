# Technical Debt Backlog

## Active Debt Items

### TD-001: Route.ts Branch Coverage Gap
**Priority:** Low
**Area:** Testing
**File:** `app/api/simulate/route.test.ts`
**Created:** Dec 26, 2025
**Status:** Open

**Description:**
Branch coverage for `app/api/simulate/route.ts` is at 66.66%, below the 75% target threshold.

**Impact:**
Some error handling edge cases are not tested, but all critical paths have coverage.

**Recommendation:**
Add tests for:
- Invalid model parameter handling
- Timeout scenarios (when implemented)
- Additional analyst JSON parsing edge cases

**Acceptance Criteria:**
- Branch coverage ≥ 75% for route.ts
- All error paths tested

---

### TD-002: API Key Management
**Priority:** Medium
**Area:** Security
**File:** `app/api/simulate/route.ts`
**Created:** Dec 26, 2025 (Code Review v0.2)
**Status:** Open

**Description:**
API key stored in environment variable instead of user-provided per-session.

**Impact:**
Users must configure environment variables. Not suitable for multi-tenant deployment.

**Recommendation:**
- Move API key to client-side input field
- Store in session/local storage (encrypted)
- Update API route to accept key in request body

**Acceptance Criteria:**
- Users can provide OpenAI API key in UI
- No server-side API key storage required
- Keys encrypted in browser storage

---

### TD-003: Inline Styles in Components
**Priority:** Low
**Area:** Code Quality
**File:** `app/page.tsx`
**Created:** Dec 26, 2025 (Code Review v0.2)
**Status:** Open

**Description:**
Component uses inline styles instead of CSS modules or Tailwind.

**Impact:**
Harder to maintain consistent styling as app grows.

**Recommendation:**
- Extract to CSS modules or Tailwind classes
- Create reusable style constants
- Apply during refactoring (not urgent)

**Acceptance Criteria:**
- All styles in external files or utility classes
- No inline style objects in JSX

---

### TD-004: Hemicycle Faction Line Straightness
**Priority:** Low
**Area:** UI/Visualization
**File:** `components/visualizations/Hemicycle.tsx`
**Created:** Dec 28, 2025
**Status:** Open

**Description:**
The hemicycle visualization uses fraction-based party assignment to determine dot colors. Due to the discrete nature of dots and varying dot counts per row, faction boundaries (where colors change) are not perfectly straight radial lines—some boundaries show minor "stepping" or jaggedness.

**Impact:**
Visual polish issue. The visualization is functional and dynamically adjusts to seat count changes, but doesn't match the perfectly clean look of professional parliamentary diagrams.

**Recommendation:**
Options to improve:
- Use smaller dots (more dots per row reduces visible stepping)
- Add thin radial divider lines between parties to mask boundary irregularities
- Use SVG path-based wedges instead of discrete circles for a filled appearance
- Implement a more sophisticated algorithm that ensures boundary alignment across rows

**Acceptance Criteria:**
- Faction boundaries appear as straight radial lines from center to outer edge
- No visible "stepping" at color transitions
- Maintains dynamic behavior (adjusts to any seat distribution)

---

## Resolved Items

None yet.

---

## Backlog Prioritization

**High Priority** (Address in next sprint):
- None currently

**Medium Priority** (Address within 2-3 sprints):
- TD-002: API Key Management

**Low Priority** (Address when convenient):
- TD-001: Route.ts Branch Coverage Gap
- TD-003: Inline Styles in Components
- TD-004: Hemicycle Faction Line Straightness

---

## Notes

- Technical debt items are tracked separately from feature requests
- Each item should have clear acceptance criteria
- Items are reviewed quarterly for relevance
- Priority can be adjusted based on project needs
