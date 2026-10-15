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

### TD-004: Simulations-UI beim Engine-Umbau verloren
**Priority:** Critical
**Area:** Playability
**File:** `app/page.tsx`
**Created:** Oct 15, 2026 (Live-Playtest)
**Status:** Open

**Description:**
Commit `a455157` (Core Game Engine, Debug UI) hat die in `f520b66` gebaute
Simulations-UI ersetzt statt ergänzt. `app/page.tsx` enthält 0 Textareas und
0 Modell-Auswahlfelder — `/api/simulate` ist aus dem Browser nicht erreichbar.

**Impact:**
Das Spiel ist End-to-End nicht spielbar. Die KI-Schicht funktioniert, ist aber
nur per `curl` nutzbar.

**Recommendation:**
UI aus `git show f520b66:app/page.tsx` zurückholen und mit dem Zustand aus
`lib/store/gameStore.ts` verbinden (Eingabe, Modellauswahl, Ladezustand, Ergebnisanzeige).

**Acceptance Criteria:**
- Pressemitteilung im Browser eingebbar, Ergebnis sichtbar
- Runde läuft über die Game Engine, nicht an ihr vorbei

---

### TD-005: Tailwind-Klassen ohne Tailwind-Installation
**Priority:** Critical
**Area:** UI / Build
**File:** `app/page.tsx`, `app/globals.css`, `package.json`
**Created:** Oct 15, 2026 (Live-Playtest)
**Status:** Open

**Description:**
`app/page.tsx` ist vollständig in Tailwind-Utilities geschrieben, aber `tailwindcss`
fehlt in `package.json` und es existiert weder `tailwind.config.*` noch `postcss.config.*`.
Parallel liegt in `app/globals.css` ein fertiges Designsystem in Bundesregierungs-Farben
(`.card`, `.btn`, `.input-area`, `.grid-3`) ungenutzt herum.

**Impact:**
Die Seite rendert komplett ungestylt (per Screenshot verifiziert). Zwei konkurrierende
Styling-Ansätze im selben Projekt.

**Recommendation:**
Eine Richtung festlegen. Empfehlung: `page.tsx` auf das bestehende `globals.css`
umstellen — näher am Bundesregierungs-Look, eine Abhängigkeit weniger.

**Acceptance Criteria:**
- Genau ein Styling-Ansatz im Projekt
- UI rendert wie gestaltet

---

### TD-006: LLM-Metriken nicht reproduzierbar
**Priority:** High
**Area:** Game Mechanics
**File:** `lib/personas.ts` (analyst), `app/api/simulate/route.ts`
**Created:** Oct 15, 2026 (Live-Playtest)
**Status:** Open

**Description:**
Bei identischem Input liefert `budgetImpact` über 6 Messungen
-12.000 / +1.500 / +2.500 / +3.000 / +6.000 / +8.000 (Mio €) — Vorzeichenwechsel und
20-Mrd-Spanne, dazu Einheiten-Ambiguität (Mio vs. Mrd). `partyCohesion` ergab
0 / +2 / +1 / -2. Nur `publicSentiment` war stabil (4x exakt 3).

**Impact:**
Der Spieler kann keine Ursache-Wirkung lernen. Zwei von drei Metriken sind als
Spielmechanik unbrauchbar.

**Recommendation:**
`budgetImpact` aus dem LLM-Schema entfernen und deterministisch aus Aktionskarten
berechnen. Trennung: LLM für Narrativ, Code für Zahlen. `partyCohesion` aus einem
Fraktions-/Koalitionsmodell ableiten.

**Acceptance Criteria:**
- Numerische Spielzustandsänderungen sind bei gleichem Zug reproduzierbar

---

### TD-007: Deltas erreichen die Game Engine nicht
**Priority:** High
**Area:** Architecture
**File:** `lib/game-engine/GameLoop.ts`, `lib/store/gameStore.ts`
**Created:** Oct 15, 2026 (Live-Playtest)
**Status:** Open

**Description:**
Es gibt keine Funktion, die das `gameState`-Objekt aus `/api/simulate` in den
Spielzustand schreibt. `advanceRound()` kennt nur Datum und `actions`. Zusätzlich
fehlt jedes Clamping: `publicApproval` und `politicalCapital` sind als 0-100
dokumentiert, aber unbegrenzt. `actions` wird nie dekrementiert.

**Impact:**
Die KI-Ergebnisse haben keine Wirkung auf das Spiel. Ressourcen können aus dem
gültigen Bereich laufen.

**Recommendation:**
`applySimulationResult(state, gameState)` per TDD implementieren, inkl. Clamping
und Aktionsverbrauch.

**Acceptance Criteria:**
- Simulationsergebnis verändert den persistierten Zustand
- Ressourcen bleiben in dokumentierten Grenzen

---

### TD-008: Verschwendete Reasoning-Tokens, 45 s pro Runde
**Priority:** High
**Area:** Performance / Cost
**File:** `app/api/simulate/route.ts`
**Created:** Oct 15, 2026 (Live-Playtest)
**Status:** Open

**Description:**
`gpt-5-nano` verbraucht ohne `reasoning_effort` 2.624 Reasoning-Tokens für einen
101-Wort-Artikel (17,2 s statt 2,5 s). Eine volle Runde dauert gemessen 41-49 s,
in Spitzen 71 s. Hochrechnung: ~577.000 verschwendete Tokens pro 55-Runden-Durchlauf,
bezahlt vom Nutzer.

**Impact:**
Unzumutbare Wartezeit und unnötige Kosten bei nutzereigenen API-Keys.

**Recommendation:**
Default auf `gpt-5-mini` + `reasoning_effort: 'minimal'` (gemessen 7,2-9,2 s pro Runde
bei unveränderter Sprachqualität). **Nicht** `gpt-5-nano` + minimal — das zerstört
nachweislich das Deutsch.

**Acceptance Criteria:**
- Rundendauer unter 10 s
- Deutsche Textqualität unverändert

---

### TD-009: Keine Rundenhistorie im Prompt-Kontext
**Priority:** High
**Area:** Architecture
**File:** `app/api/simulate/route.ts`
**Created:** Oct 15, 2026 (Live-Playtest)
**Status:** Open

**Description:**
Die API ist zustandslos. Eine Pressemitteilung, die sich ausdrücklich auf die Kritik
der Vorrunde bezieht, trifft auf Agenten ohne jede Erinnerung daran.

**Impact:**
Keine Konsistenz, keine Eskalation, keine Glaubwürdigkeit über 55 Runden. Blockiert
das geplante Koalitionsmodul (Phase 2).

**Recommendation:**
Rundenhistorie (verdichtet) in den Kontext der Personas aufnehmen.

**Acceptance Criteria:**
- Agenten referenzieren frühere Runden nachvollziehbar

---

### TD-010: Robustheitslücken der Simulations-API
**Priority:** Medium
**Area:** Robustness
**File:** `app/api/simulate/route.ts`, `lib/personas.ts`
**Created:** Oct 15, 2026 (Live-Playtest)
**Status:** Open

**Description:**
Gesammelte kleinere Befunde aus dem Playtest:
- Kein Längen-Limit (7.000-Wort-Input akzeptiert, löst 4 LLM-Calls aus)
- Ungültiges Modell fällt still auf `gpt-5-nano` zurück, ohne Hinweis
- Kein Timeout, kein Retry bei hängenden OpenAI-Calls
- Modell-Whitelist veraltet (`gpt-5.4`, `gpt-5.4-mini` fehlen)
- Rollenbruch bei Unsinn-Input: BILD antwortet als Assistent statt als Redaktion
- Format-Leaks: "Überschrift:"/"Titel:" landen wörtlich im Output

**Impact:**
Kosten-Vektor bei nutzereigenen Keys, gelegentliche Immersionsbrüche.

**Recommendation:**
Längenbegrenzung, echte Modell-Validierung (400 statt Fallback), Timeout,
Persona-Prompts um eine In-Character-Regel für unbrauchbare Eingaben ergänzen.

**Acceptance Criteria:**
- Überlange Eingaben werden vor dem LLM-Call abgelehnt
- Personas bleiben bei jeder Eingabe in Rolle

---

### TD-011: Lint-Fehler
**Priority:** Low
**Area:** Code Quality
**File:** mehrere
**Created:** Oct 15, 2026 (Live-Playtest)
**Status:** Open

**Description:**
`npm run lint` meldet 4 Fehler: 3x `@typescript-eslint/no-explicit-any`
(`route.ts:95`, `page.test.tsx:21`, `GameState.ts:23`) und 1x
`react-hooks/set-state-in-effect` (`page.tsx:12`).

**Impact:**
Build und Tests laufen grün, aber der Lint-Gate ist rot.

**Recommendation:**
`any` durch konkrete Typen ersetzen; Hydration-Guard ohne setState-im-Effect lösen.

**Acceptance Criteria:**
- `npm run lint` fehlerfrei

---

## Backlog Prioritization

**Critical** (Blockiert die Spielbarkeit – zuerst angehen):
- TD-004: Simulations-UI beim Engine-Umbau verloren
- TD-005: Tailwind-Klassen ohne Tailwind-Installation

**High Priority** (Address in next sprint):
- TD-008: Verschwendete Reasoning-Tokens, 45 s pro Runde (größter Hebel, Einzeiler)
- TD-007: Deltas erreichen die Game Engine nicht
- TD-006: LLM-Metriken nicht reproduzierbar
- TD-009: Keine Rundenhistorie im Prompt-Kontext (blockiert Phase 2)

**Medium Priority** (Address within 2-3 sprints):
- TD-002: API Key Management
- TD-010: Robustheitslücken der Simulations-API

**Low Priority** (Address when convenient):
- TD-001: Route.ts Branch Coverage Gap
- TD-003: Inline Styles in Components
- TD-011: Lint-Fehler

---

## Notes

- Technical debt items are tracked separately from feature requests
- Each item should have clear acceptance criteria
- Items are reviewed quarterly for relevance
- Priority can be adjusted based on project needs
