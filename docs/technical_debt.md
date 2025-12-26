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

---

## Notes

- Technical debt items are tracked separately from feature requests
- Each item should have clear acceptance criteria
- Items are reviewed quarterly for relevance
- Priority can be adjusted based on project needs
