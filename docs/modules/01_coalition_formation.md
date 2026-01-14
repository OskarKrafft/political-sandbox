# Coalition Formation Module - V2 (Refactored)

**Status:** ✅ SPECIFICATION COMPLETE - Ready for Implementation
**Priority:** Phase 2 - High Priority
**Estimated Effort:** 3-4 weeks
**Player Perspective:** You play as SPD leadership navigating coalition negotiations with CDU

---

## 🎯 CTO Review Summary

**Specification Status**: APPROVED for Antigravity handoff

**Completeness Check**:
- ✅ All 6 screens fully specified with UI mockups
- ✅ Complete data models (CoalitionAgreement, NegotiationState, Cabinet, Politician)
- ✅ All algorithms defined (coalition calculation, power allocation, chemistry, negotiation)
- ✅ UI requirements clear with ASCII mockups
- ✅ AI integration points documented (4 total)
- ✅ Implementation phases broken down (4 weeks)
- ✅ Visual design references included

**Key Technical Decisions**:
1. **Dynamic Coalition Support**: Architecture supports 2+ party coalitions (MVP: 2-party)
2. **Ministry Power System**: 3-tier (High=75, Medium=50, Low=25 pts), 16 ministries total, 675 pts
3. **Coalition Share**: Party seats/coalition total (not Bundestag), modified by negotiation power (±25%)
4. **SPD Wing System**: Party-specific factions (Seeheimer, Forum DL21, etc.) for realistic chemistry
5. **Negotiation Flow**: Proposal-based with Leitlinie (directive) system, 3-5 rounds

**Critical Path for Implementation**:
- Week 1: Election results + coalition invitation + negotiation prep UI
- Week 2: Automated + manual negotiation mechanics (AI integration)
- Week 3: Cabinet selection with politician cards + chemistry system
- Week 4: Promise tracking + impact calculations + testing

**Potential Risks**:
- AI prompt engineering for realistic CDU proposals (mitigate: test early, iterate)
- Drag-and-drop UI complexity for ministry ordering (fallback: numbered dropdowns)
- Chemistry calculation performance with 10-15 politicians (pre-calculate pairwise matrix)

**Recommendation**: PROCEED with implementation. Spec is mathematically sound, UI flows are clear, all CEO feedback integrated.

---

## 1. Overview & Vision

### Core Concept
Realistic coalition formation simulation where players experience the complexity of German coalition negotiations as SPD leadership. Players must balance campaign promises, party unity, negotiation leverage, and political reality to form a stable government.

### Key Design Pillars
1. **Meaningful Player Agency**: Real choices with consequences (ministry selection, policy priorities, negotiator assignments)
2. **Political Realism**: Reflects actual German coalition formation processes and constraints
3. **Strategic Depth**: Multiple variables (trust, negotiation power, campaign promises, party unity)
4. **Beautiful UI**: "Ultimate Team" style visual design for politician/cabinet selection
5. **Cascading Consequences**: Decisions affect party unity, polls, and future gameplay

---

## 2. Game Flow Architecture

### Complete User Journey
```
┌─────────────────────────────────────────────────────────────┐
│ SCREEN 1: Election Results                                  │
│ • Display 2025 Bundestagswahl results                       │
│ • Show percentages on bars + "Other" remainder              │
│ • Keep FDP/BSW context                                      │
│ Duration: ~30 seconds (view results)                        │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ SCREEN 2: Coalition Invitation                              │
│ • CDU (highest seats) invites SPD to coalition talks        │
│ • "Friedrich Merz lädt die SPD zu Koalitionsgesprächen ein" │
│ • Player confirms: "Einladung annehmen"                     │
│ Duration: ~10 seconds (accept invitation)                   │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ SCREEN 3: Negotiation Preparation (NEW - MAJOR)             │
│ • Display SPD & CDU campaign promises (constraints)         │
│ • Player selects ministry priorities (which to fight for)   │
│ • Player sets policy priorities across domains              │
│ • Player assigns lead negotiators (SPD politicians)         │
│ Duration: ~3-5 minutes (strategic planning)                 │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ SCREEN 4A: Automated Negotiation (Option 1)                 │
│ • AI runs full negotiation simulation                       │
│ • Progress bar with topic rotation                          │
│ • Duration: ~5 seconds                                      │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ SCREEN 4B: Multi-Round Negotiation (Option 2)               │
│ • 3-5 rounds of back-and-forth with CDU                     │
│ • Player makes concessions vs. demands                      │
│ • AI simulates CDU responses                                │
│ • Duration: ~5-8 minutes (interactive)                      │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ SCREEN 5: Coalition Agreement                               │
│ • Display final ministry distribution                       │
│ • Show policy objectives agreed upon                        │
│ • Comparison to campaign promises (satisfaction %)          │
│ • Sign agreement → Proceed to cabinet selection             │
│ Duration: ~1 minute (review agreement)                      │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ SCREEN 6: Cabinet Selection (NEW - "Ultimate Team" Style)   │
│ • Player assigns SPD politicians to SPD ministries          │
│ • Politician cards with traits/stats                        │
│ • Chemistry system preview (wing + relationships)           │
│ • "Regierung bilden" → Start governance                     │
│ Duration: ~2-4 minutes (team selection)                     │
└─────────────────────────────────────────────────────────────┘
                            ↓
                   GAME DASHBOARD (Round 2)
```

---

## 3. Screen-by-Screen Specifications

### SCREEN 1: Election Results (Minor Updates)

#### Visual Changes
**Current Issues:**
- Seat numbers displayed on top of bars (208, 152, 120, etc.)
- No representation of "Other parties"

**Required Changes:**
1. **Show percentages instead of seats on bars**
   ```
   CDU        AFD        SPD       GRÜNE      LINKE      SSW
   33.0%      24.1%      19.0%     13.5%      10.2%      0.2%
   ```

2. **Add grey "Other" bar at the end**
   ```
   ... SSW (0.2%) | [GREY BAR: "Andere" 3.7%]
   ```
   - Represents FDP (3.5%) + BSW (3.7%) = 7.2% not in Bundestag
   - Label: "Andere (unter 5%)"

3. **Keep existing FDP/BSW legend**
   ```
   Nicht im Bundestag (unter 5%)
   • FDP 3.5%  • BSW 3.7%
   ```

#### Component Updates
**File:** `components/game/ElectionBarChart.tsx`

**Props to modify:**
```typescript
interface ElectionBarChartProps {
  parties: Array<{
    party: string;
    seats: number;
    percentage: number;
    color: string;
  }>;
  totalSeats: number;
  majorityLine: number;
  highlightParty?: string;
  showPercentagesOnBars?: boolean; // NEW - default true
  showOtherBar?: boolean;           // NEW - default true
}
```

**Visual Design:**
- Percentage labels: **Bold, 14px, positioned 8px above bar top**
- "Other" bar: **Light grey (#94a3b8), pattern/hatching optional**
- Seat numbers: **Move below percentage (smaller, 12px, muted color)**

---

### SCREEN 2: Coalition Invitation (Text Update)

#### Current Text (Incorrect)
```
"Regierungsbildung: Die Qual der Wahl?"
"Aufgrund der Brandmauer zur AfD und dem Scheitern von FDP/BSW
ist nur eine stabile Regierung mathematisch möglich."
```

#### New Text (Reflects Reality)
```
Title: "Einladung zur Regierungsbildung"

Body:
"Als stärkste Fraktion im Bundestag lädt die CDU/CSU unter
Friedrich Merz die SPD zu Koalitionsgesprächen ein.

Die Union verfügt über 208 Sitze, die SPD über 120 Sitze.
Gemeinsam würden beide Parteien mit 328 Sitzen eine komfortable
Mehrheit von 52% erreichen.

Trotz politischer Differenzen ist die Große Koalition die einzige
mathematisch stabile Regierung - Koalitionen mit AfD, FDP oder BSW
sind ausgeschlossen."

Button: "Einladung annehmen" (Primary CTA)
Button: "Zurück" (Secondary, grey)
```

#### Key Changes
- **Frame as invitation from CDU** (they have most seats)
- Explain seat arithmetic (328 total, 52% majority)
- Acknowledge this as "Notlösung" (coalition of necessity)
- Keep existing coalition option cards, but disable non-viable ones

#### Dynamic Coalition Calculation (Reusability)

**YES** - The UI layout stays the same, only text content changes. The coalition is determined dynamically:

**Technical Implementation:**
```typescript
function calculateViableCoalitions(
  election: ElectionResult,
  playerParty: string
): CoalitionOption[] {
  const options: CoalitionOption[] = [];
  const playerSeats = election.results[playerParty].seats;

  for (const partner of Object.keys(election.results)) {
    if (partner === playerParty || partner === 'AfD') continue;

    const coalitionSeats = playerSeats + election.results[partner].seats;
    const viable = coalitionSeats >= election.majorityThreshold;

    // Determine leading party (most seats)
    const leadingParty = election.results[partner].seats > playerSeats
      ? partner : playerParty;

    options.push({
      id: `${playerParty.toLowerCase()}-${partner.toLowerCase()}`,
      parties: [playerParty, partner],
      seats: coalitionSeats,
      leadingParty,
      playerRole: leadingParty === playerParty ? 'chancellor' : 'vice-chancellor',
      viable,
      invitedBy: leadingParty
    });
  }
  return options.sort((a, b) => b.seats - a.seats);
}
```

**Benefits:**
- Works for ANY election outcome (not hardcoded for 2025)
- Enables future scenarios (2029 election, alternate history)
- Coalition invitation text adapts: "CDU lädt Sie ein" or "Sie laden die Grünen ein"

**Three-Party Coalition Support:**

YES - The module is designed to handle 3+ party coalitions (e.g., SPD-Greens-Linke). The algorithm calculates all viable combinations:

```typescript
// Extension for three-party coalitions
function calculateThreePartyCoalitions(
  election: ElectionResult,
  playerParty: string
): CoalitionOption[] {
  const options: CoalitionOption[] = [];
  const parties = Object.keys(election.results).filter(p => p !== 'AfD');

  for (let i = 0; i < parties.length; i++) {
    for (let j = i + 1; j < parties.length; j++) {
      const partner1 = parties[i];
      const partner2 = parties[j];

      if (!parties.includes(playerParty)) continue;
      if (partner1 === playerParty || partner2 === playerParty) continue;

      const totalSeats =
        election.results[playerParty].seats +
        election.results[partner1].seats +
        election.results[partner2].seats;

      const viable = totalSeats >= election.majorityThreshold;

      // Leading party = most seats among the three
      const leadingParty = [playerParty, partner1, partner2]
        .reduce((lead, party) =>
          election.results[party].seats > election.results[lead].seats
            ? party : lead
        );

      options.push({
        id: `${playerParty}-${partner1}-${partner2}`.toLowerCase(),
        parties: [playerParty, partner1, partner2],
        seats: totalSeats,
        leadingParty,
        playerRole: leadingParty === playerParty ? 'chancellor' : 'vice-chancellor',
        viable
      });
    }
  }
  return options;
}
```

**For MVP**: Focus on 2-party coalitions (CDU-SPD). Three-party support is architecturally ready but UI/negotiation complexity deferred to Phase 2.

---

### SCREEN 3: Negotiation Preparation (NEW - MAJOR FEATURE)

This is the **strategic planning screen** where players set up their negotiation position.

#### Layout Structure
```
┌─────────────────────────────────────────────────────────────┐
│ Header: "Vorbereitung der Koalitionsverhandlungen"          │
└─────────────────────────────────────────────────────────────┘

┌──────────────────────┬──────────────────────────────────────┐
│ LEFT PANEL (40%)     │ RIGHT PANEL (60%)                    │
│                      │                                      │
│ SECTION A:           │ SECTION C:                           │
│ Campaign Promises    │ Ministry Priorities                  │
│ (Read-only)          │ (Player selects top 3-5 ministries)  │
│                      │                                      │
│ • SPD Promises       │ [Checkbox List with Icons]           │
│ • CDU Promises       │ ☐ Finanzen                           │
│                      │ ☐ Arbeit & Soziales                  │
│                      │ ☐ Verteidigung                       │
│ SECTION B:           │ ... (17 total)                       │
│ Trust Meter          │                                      │
│ CDU Relationship:    │ SECTION D:                           │
│ [████████░░] 65%     │ Policy Priorities                    │
│ (Neutral-Positive)   │ (Player adjusts sliders)             │
│                      │                                      │
│                      │ Economy:     [████░░░░] High         │
│                      │ Climate:     [██░░░░░░] Low          │
│                      │ Social:      [██████░░] High         │
│                      │ Security:    [████░░░░] Medium       │
│                      │ Europe:      [█████░░░] Medium-High  │
│                      │                                      │
│                      │ SECTION E:                           │
│                      │ Lead Negotiator Assignment           │
│                      │ (Player picks politicians)           │
│                      │                                      │
│                      │ [Politician Cards - see below]       │
└──────────────────────┴──────────────────────────────────────┘

Bottom: [Zurück] [Verhandlungen starten →]
```

**Important Design Decisions:**

1. **Ministry Ordering**: Player orders ministries by importance (1st, 2nd, 3rd...) via drag-and-drop or numbered priority. This creates negotiation weight (1st = 90%, 2nd = 70%, etc.)

2. **Policy Priority Budget**: 350-point total budget across 5 domains forces trade-offs. Player cannot set everything to "High" - must make strategic choices.

3. **Promise Detail Level**: Mix of concrete (trackable) and abstract promises:
   - **Concrete**: "Mindestlohn auf 15€ erhöhen" (can be measured downstream via action cards)
   - **Abstract**: "Soziale Gerechtigkeit stärken" (guides general direction)
   - Parties promise **policies**, NOT ministries. Ministry preferences are **derived** from policy promises.
   - Example: CDU promises "Grenzkontrollen verschärfen" → implies Interior Ministry priority

---

#### SECTION A: Campaign Promises (Read-Only Display)

**Purpose:** Show player what SPD and CDU promised voters during campaign. These create constraints and preferences for negotiations.

**Data Model:**
```typescript
interface CampaignPromise {
  id: string;
  party: 'SPD' | 'CDU';
  category: 'ministry' | 'policy';
  priority: 'high' | 'medium' | 'low';
  text: string; // German text

  // What this promise implies
  ministryPreference?: Ministry; // If category = 'ministry'
  policyPreference?: {
    domain: PolicyDomain;
    position: 'progressive' | 'conservative' | 'moderate';
  };
}
```

**Example Promises:**
```typescript
const SPD_PROMISES = [
  {
    id: 'spd-1',
    party: 'SPD',
    category: 'ministry',
    priority: 'high',
    text: 'Arbeitsministerium für soziale Gerechtigkeit',
    ministryPreference: 'Arbeit & Soziales'
  },
  {
    id: 'spd-2',
    party: 'SPD',
    category: 'policy',
    priority: 'high',
    text: 'Erhöhung des Mindestlohns auf 15€',
    policyPreference: { domain: 'social', position: 'progressive' }
  },
  // ... more
];

const CDU_PROMISES = [
  {
    id: 'cdu-1',
    party: 'CDU',
    category: 'ministry',
    priority: 'high',
    text: 'Finanzministerium zur Haushaltsdisziplin',
    ministryPreference: 'Finanzen'
  },
  // ... more
];
```

**UI Display:**
```
┌─ SPD Wahlversprechen ────────────┐
│ 🔴 Hoch:                         │
│  • Arbeitsministerium sichern    │
│  • Mindestlohn 15€               │
│                                  │
│ 🟡 Mittel:                       │
│  • Klimaschutzministerium        │
│  • Mietpreisbremse ausbauen      │
└──────────────────────────────────┘

┌─ CDU Wahlversprechen ────────────┐
│ 🔴 Hoch:                         │
│  • Finanzministerium behalten    │
│  • Schuldenbremse einhalten      │
│                                  │
│ 🟡 Mittel:                       │
│  • Verteidigungsausgaben 2% BIP  │
└──────────────────────────────────┘
```

**Functional Impact:**
- If player abandons high-priority promises → **Party unity decreases**
- If player secures promised ministries → **Party unity increases**
- Promises create **default selections** in SECTION C/D

---

#### SECTION B: Trust Meter (Read-Only)

**Purpose:** Show current relationship level with CDU. Affects negotiation outcomes.

**Data Model:**
```typescript
interface PartyRelationship {
  party: string; // 'CDU'
  trust: number; // 0-100
  tension: number; // 0-100 (inverse of trust for some contexts)
  history: Array<{
    event: string;
    impact: number; // ±10
    round: number;
  }>;
}
```

**UI Display:**
```
Beziehung zur CDU/CSU
[████████░░] 65/100

Status: Angespannt aber konstruktiv
Verhandlungsposition: Mittel
```

**Relationship Levels:**
- **0-25**: Feindlich (Hostile) - Negotiations likely to fail
- **26-50**: Angespannt (Tense) - Difficult negotiations
- **51-75**: Neutral (Neutral) - Standard negotiations
- **76-90**: Konstruktiv (Constructive) - Favorable negotiations
- **91-100**: Vertrauensvoll (Trusting) - Highly favorable

**Default for MVP:** 65 (Neutral-Positive, historical Grand Coalition precedent)

---

#### SECTION C: Ministry Priorities (Player Ordering)

**Purpose:** Player orders ministries by importance to create negotiation priorities.

**Mechanics:**
- Player selects **3-5 ministries** and **orders them by importance**
- Pre-selected based on SPD campaign promises (Section A)
- Drag-and-drop or numbered priority UI

**UI Design:**
```
┌─ Ministeriumsprioritäten (Ordnen Sie nach Wichtigkeit) ─┐
│                                                          │
│ 1st Priority  [Arbeit & Soziales     ] ⬆️⬇️ [X Remove]  │
│               └─ Power: Medium (50)  [Hoch empfohlen]   │
│                                                          │
│ 2nd Priority  [Umwelt & Klimaschutz  ] ⬆️⬇️ [X Remove]  │
│               └─ Power: Medium (50)  [Hoch empfohlen]   │
│                                                          │
│ 3rd Priority  [Gesundheit            ] ⬆️⬇️ [X Remove]  │
│               └─ Power: Medium (50)  [Empfohlen]        │
│                                                          │
│ 4th Priority  [Verteidigung          ] ⬆️⬇️ [X Remove]  │
│               └─ Power: High (75)    [Von CDU umkämpft] │
│                                                          │
│ 5th Priority  [—Add Priority—        ]                   │
│                                                          │
│ (Max 5 priorities)                                       │
│ Total Power Budget Available: 292 points (36.5% seats)  │
│ Current Selection: 225 points ✅                         │
└──────────────────────────────────────────────────────────┘
```

**Ministry Power Hierarchy:**

| Power Tier | Points | Ministries |
|------------|--------|-----------|
| **HIGH** | 75 | Finanzen (BMF), Inneres (BMI), Auswärtiges (AA) |
| **MEDIUM** | 50 | Verteidigung (BMVg), Wirtschaft & Energie (BMWE), Arbeit & Soziales (BMAS), Umwelt & Klimaschutz (BMUKN), Verkehr (BMV) |
| **LOW** | 25 | Gesundheit (BMG), Justiz (BMJV), Digitales (BMDS), Forschung (BMFTR), Bildung & Familie (BMBFSFJ), Landwirtschaft (BMLEH), Entwicklung (BMZ), Wohnen (BMWSB) |

**Note**: Chancellery (Bundeskanzleramt) is **not negotiable** - automatically assigned to leading coalition party.

**Power-Weighted Allocation:**
```typescript
// SPD coalition share (120/328) = 36.5% of coalition seats
// Total power budget: 675 points (3×75 + 5×50 + 8×25, excluding Chancellery)
// SPD power budget: 675 × 0.365 = 246 points

// Example valid combinations:
// • 1 High (75) + 3 Medium (150) + 1 Low (25) = 250 ✅
// • 0 High + 4 Medium (200) + 2 Low (50) = 250 ✅
// • 3 High (225) = REJECTED ❌ (exceeds budget!)
```

**Functional Impact:**
- **1st priority** = 90% weight in negotiations
- **2nd priority** = 70% weight
- **3rd priority** = 50% weight
- **4th-5th** = 30% weight
- Power budget prevents unrealistic demands (can't get all high-power ministries)
- Budget based on **coalition share** (not total Bundestag seats)
- Final allocation also considers **negotiation power** (trust + negotiator strength)

---

#### SECTION D: Policy Priorities (Player Sliders with Budget)

**Purpose:** Set SPD's negotiation stance on key policy domains with enforced trade-offs.

**Policy Domains:**
1. **Wirtschaft** (Economy)
2. **Klima** (Climate)
3. **Soziales** (Social Policy)
4. **Sicherheit** (Security)
5. **Europa** (Europe/Foreign Policy)

**Budget System:** 350 points total - forces strategic choices!

**UI Design:**
```
┌─ Politische Prioritäten (350 Punkte verfügbar) ─┐
│                                                   │
│ Wirtschaft (Economy)                              │
│ SPD-Position: Soziale Marktwirtschaft             │
│ CDU-Position: Wettbewerbsfähigkeit                │
│ [████████░░] 80  (-20)                            │
│                                                   │
│ Klima (Climate)                                   │
│ SPD-Position: Klimaneutralität 2045               │
│ CDU-Position: Technologieoffenheit                │
│ [██████░░░░] 60  (-20)                            │
│                                                   │
│ Soziales (Social Policy)                          │
│ SPD-Position: Sozialer Ausgleich                  │
│ CDU-Position: Eigenverantwortung                  │
│ [██████████] 100 (+30)                            │
│                                                   │
│ Sicherheit (Security)                             │
│ SPD-Position: Bürgerrechte schützen               │
│ CDU-Position: Innere Sicherheit stärken           │
│ [████░░░░░░] 40  (-30)                            │
│                                                   │
│ Europa (Europe)                                   │
│ SPD-Position: Vertiefte Integration               │
│ CDU-Position: Stabilitätspakt                     │
│ [███████░░░] 70  (+0)                             │
│                                                   │
│ Verbraucht: 350/350 ✅                            │
└───────────────────────────────────────────────────┘
```

**Budget Examples:**
- **Balanced**: Each domain = 70 (5 × 70 = 350) ✅
- **Focused**: Social=100, Economy=100, Climate=80, Security=40, Europe=30 ✅
- **Impossible**: All=100 (500 total) ❌ REJECTED

**Functional Impact:**
- Budget constraint prevents "everything is a priority" problem
- High priority in contested domain = harder negotiation
- Priority mismatch with final agreement = party unity penalty
- Creates meaningful divergence from CDU position

---

#### SECTION E: Lead Negotiator Assignment (Player Selection)

**Purpose:** Assign SPD politicians as lead negotiators for different policy domains. Their **Negotiation Strength** trait determines success.

**Data Model - Politician Traits:**
```typescript
// Generic wing type for cross-party comparison
type GenericWing = 'left' | 'center' | 'right';

// SPD-specific faction system
type SPDFaction = 'seeheimer' | 'forum-dl21' | 'parlamentarisch-links' | 'parteiführung';

interface Politician {
  id: string;
  name: string;
  role: string; // 'Party Leader', 'Finance Spokesperson', etc.
  party: 'spd';
  image?: string;

  // Trait system (0-100 each)
  stats: {
    negotiation: number;    // KEY for coalition talks
    governing: number;      // KEY for ministry performance later
    media: number;          // KEY for press conferences
    policy: number;         // KEY for policy implementation
  };

  // Personality & internal positioning
  wing: {
    faction: SPDFaction;        // Party-specific (e.g., 'seeheimer', 'forum-dl21')
    genericWing: GenericWing;   // For cross-party comparisons
    description: string;        // German description
  };
  relationships: Record<string, number>; // politician_id -> chemistry (-100 to +100)

  // Public perception (for future election module)
  public: {
    popularity: number;      // 0-100 (general public approval)
    recognition: number;     // 0-100 (how well-known they are)
    trustworthiness: number; // 0-100 (perceived honesty)
  };

  // UI metadata
  chemistry: number; // Calculated aggregate for display
  trust: number;     // Internal party trust
}
```

**Example SPD Politicians:**
```typescript
const SPD_POLITICIANS = [
  {
    id: 'spd-klingbeil',
    name: 'Lars Klingbeil',
    role: 'Parteivorsitzender',
    stats: { negotiation: 85, governing: 78, media: 72, policy: 70 },
    wing: {
      faction: 'parteiführung',
      genericWing: 'center',
      description: 'Pragmatischer Parteiführungskreis'
    },
    public: { popularity: 65, recognition: 70, trustworthiness: 72 },
    relationships: { 'spd-esken': 90, 'spd-scholz': 75 }
  },
  {
    id: 'spd-esken',
    name: 'Saskia Esken',
    role: 'Parteivorsitzende',
    stats: { negotiation: 75, governing: 70, media: 80, policy: 72 },
    wing: {
      faction: 'forum-dl21',
      genericWing: 'left',
      description: 'Forum Demokratische Linke'
    },
    public: { popularity: 55, recognition: 68, trustworthiness: 70 },
    relationships: { 'spd-klingbeil': 90, 'spd-kuhnert': 85 }
  },
  {
    id: 'spd-scholz',
    name: 'Olaf Scholz',
    role: 'Bundeskanzler a.D.',
    stats: { negotiation: 90, governing: 92, media: 60, policy: 75 },
    wing: {
      faction: 'seeheimer',
      genericWing: 'right',
      description: 'Seeheimer Kreis (Konservativer Flügel)'
    },
    public: { popularity: 65, recognition: 95, trustworthiness: 60 },
    relationships: { 'spd-klingbeil': 75, 'spd-kuhnert': 40 }
  },
  // ... 10-15 more SPD politicians
];
```

**UI Design - "Ultimate Team" Style Cards:**
```
┌─ Verhandlungsführer wählen ──────────────────────┐
│                                                   │
│ Wirtschaft (Economy)                              │
│ ┌──────┐  ┌──────┐  ┌──────┐                     │
│ │ Lars │  │Saskia│  │ Rolf │                     │
│ │Kling-│  │ Esken│  │Mütz. │                     │
│ │ beil │  │      │  │      │                     │
│ ├──────┤  ├──────┤  ├──────┤                     │
│ │ 85 📊│  │ 75 📊│  │ 92 📊│ ← Negotiation stat   │
│ │ 78 🏛│  │ 70 🏛│  │ 80 🏛│ ← Governing stat     │
│ │ 72 📢│  │ 80 📢│  │ 65 📢│ ← Media stat         │
│ │Center│  │ Left │  │Right │ ← Wing               │
│ └──────┘  └──────┘  └──────┘                     │
│    [SELECT]  [ ]      [ ]                         │
│                                                   │
│ Klima (Climate)                                   │
│ [Cards for climate negotiators...]               │
│                                                   │
│ Soziales (Social)                                 │
│ [Cards for social negotiators...]                │
│                                                   │
│ ... (5 domains total)                             │
└───────────────────────────────────────────────────┘
```

**Card Design Details:**
- **Photo**: Politician headshot (or placeholder)
- **Name**: Bold, 16px
- **Stats**: Icon + number (Negotiation most prominent)
- **Wing Badge**: Color-coded (Left=Red, Center=Purple, Right=Blue)
- **Hover Effect**: Expand to show full traits + relationships

**Selection Rules:**
- Must assign 1 negotiator per domain (5 total)
- Can assign same politician to multiple domains (but spread recommended)
- Higher negotiation stat = better outcomes in that domain

**Functional Impact:**
- Negotiation stat directly affects **success probability** in AI negotiation
- Example: Lars Klingbeil (85 negotiation) vs. CDU (80 base) = +5% success modifier
- Low stats = risk of conceding on that domain

---

### Bottom Actions
```
┌──────────────────────────────────────────────────┐
│ [← Zurück]              [Verhandlungen starten →]│
└──────────────────────────────────────────────────┘
```

**Validation:**
- Must select 3-5 ministries
- Must assign negotiator to all 5 domains
- Policy priorities must sum to reasonable distribution

---

## 4. Core Negotiation Variables & Mechanics

### Variable 1: Trust/Relationship Level

**Definition:** Measure of SPD-CDU relationship quality.

**Range:** 0-100
- **0-25**: Hostile - negotiations likely fail, high tension
- **26-50**: Tense - difficult, many concessions required
- **51-75**: Neutral - standard negotiation
- **76-90**: Constructive - favorable outcomes
- **91-100**: Trusting - very favorable

**Impact on Negotiations:**
```typescript
function calculateNegotiationSuccess(
  trust: number,
  coalitionShare: number,
  negotiatorStrength: number
): number {
  // Base success = trust level
  let baseSuccess = trust;

  // Coalition share modifier (+/- based on strength within coalition)
  const shareModifier = (coalitionShare - 0.5) * 50; // If 60% share = +5%, if 40% = -5%

  // Negotiator strength modifier
  const negotiatorModifier = (negotiatorStrength - 70) / 2; // 85 strength = +7.5%

  return Math.min(100, Math.max(0, baseSuccess + shareModifier + negotiatorModifier));
}
```

**Example:**
- Trust: 65
- SPD Coalition Share: 36.5% (120/328 **coalition** seats)
- Negotiator: Lars Klingbeil (85 strength)
- Success = 65 + (-6.75) + 7.5 = **65.75%**

**Note**: "Coalition share" = party's seats / total coalition seats (SPD+CDU), NOT percentage of entire Bundestag.

---

### Variable 2: Negotiation Power

**Components:**
1. **Coalition Share** (weight: 40%)
   - Party's seats within coalition (not total Bundestag)
   - SPD: 120/328 = 36.5% of coalition
   - CDU: 208/328 = 63.5% of coalition

2. **Negotiator Strength** (weight: 35%)
   - Average of assigned negotiators' stats
   - Example: (85 + 88 + 75 + 80 + 90) / 5 = 83.6

3. **Trust Level** (weight: 25%)
   - Higher trust = more willing to compromise
   - Example: 65/100 = 65%

**Formula:**
```typescript
const negotiationPower =
  (coalitionShare * 0.4) +
  (negotiatorStrength / 100 * 0.35) +
  (trust / 100 * 0.25);

// Example:
// (0.365 * 0.4) + (0.836 * 0.35) + (0.65 * 0.25) = 0.601 = 60.1%
```

**Usage:**
- **Coalition share** determines **base power budget** (starting point)
- **Negotiation power** can **increase or decrease** final ministry allocation
- High negotiation power (>70%) = can exceed base budget by ~10%
- Low negotiation power (<50%) = may fall short of base budget by ~10%

**Power-Adjusted Ministry Allocation Algorithm:**

```typescript
function calculateMinistryPowerBudget(
  coalitionShare: number,    // Base share (e.g., 0.365 for SPD)
  negotiationPower: number,   // Calculated power (e.g., 0.601 = 60.1%)
  totalPower: number          // Total ministries power (e.g., 675)
): number {
  // Base budget from coalition share
  const baseBudget = totalPower * coalitionShare; // 675 × 0.365 = 246

  // Adjustment based on negotiation power
  // If negotiation power > coalition share, player gets bonus
  // If negotiation power < coalition share, player gets penalty
  const powerDelta = negotiationPower - coalitionShare; // 0.601 - 0.365 = 0.236
  const adjustment = powerDelta * totalPower * 0.25; // 25% of delta

  return Math.round(baseBudget + adjustment);
}

// Example with SPD:
// Coalition share: 36.5%
// Negotiation power: 60.1% (strong negotiators + decent trust)
// Base budget: 246 points
// Adjustment: +39 points (strong negotiation!)
// Final budget: 285 points
//
// This allows SPD to get either:
// • 1 High (75) + 4 Medium (200) + 0 Low = 275 ✅
// • 2 High (150) + 2 Medium (100) + 1 Low (25) = 275 ✅
// Instead of being limited to 246 points!
```

**Why This Works:**
- **Rewards skilled negotiation**: Good negotiators can "punch above their weight"
- **Penalizes weak negotiation**: Poor trust or weak negotiators lose leverage
- **Balanced**: Coalition share is still primary factor (60% weight)
- **Dynamic**: Creates meaningful gameplay consequences for negotiator selection

---

### Variable 3: Campaign Promise Alignment

**Definition:** How closely final agreement matches campaign promises.

**Calculation:**
```typescript
function calculatePromiseFulfillment(
  promises: CampaignPromise[],
  finalAgreement: CoalitionAgreement
): number {
  let totalWeight = 0;
  let fulfilledWeight = 0;

  for (const promise of promises) {
    const weight = promise.priority === 'high' ? 3 :
                   promise.priority === 'medium' ? 2 : 1;
    totalWeight += weight;

    if (promise.category === 'ministry') {
      // Check if SPD got this ministry
      if (finalAgreement.ministries[promise.ministryPreference] === 'SPD') {
        fulfilledWeight += weight;
      }
    } else if (promise.category === 'policy') {
      // Check if policy priority is high in agreement
      const priorityLevel = finalAgreement.priorities[promise.policyPreference.domain];
      if (priorityLevel === 'high' || priorityLevel === 'medium') {
        fulfilledWeight += weight;
      }
    }
  }

  return (fulfilledWeight / totalWeight) * 100;
}
```

**Impact:**
- **>80%**: Excellent - Party unity +10, Polling +2%
- **60-80%**: Good - Party unity +5, Polling +1%
- **40-60%**: Mixed - No change
- **20-40%**: Poor - Party unity -5, Polling -1%
- **<20%**: Terrible - Party unity -15, Polling -3%

---

## 5. SCREEN 4A: Automated Negotiation

**Purpose:** Fast-track option for players who want to skip detailed negotiation.

**Process:**
1. Player clicks "Automatisch verhandeln"
2. AI runs full simulation using:
   - Player's ministry priorities
   - Player's policy priorities
   - Player's assigned negotiators
   - Trust level + negotiation power
3. Progress bar animates (5 seconds)
4. AI generates coalition agreement
5. Jump to Screen 5 (Agreement Review)

**UI:**
```
┌──────────────────────────────────────────┐
│ Koalitionsverhandlungen laufen...        │
│                                          │
│ [████████████░░░░░░░] 75%                │
│                                          │
│ Aktuelles Thema: Haushaltspolitik       │
│                                          │
│ Verhandlungsführer:                      │
│ SPD: Lars Klingbeil                      │
│ CDU: Carsten Linnemann                   │
└──────────────────────────────────────────┘
```

**Topics Rotation:**
- Haushalt (Budget)
- Ministerien (Ministries)
- Klima & Umwelt (Climate)
- Soziales (Social Policy)
- Sicherheit (Security)

---

## 6. SCREEN 4B: Multi-Round Negotiation (Interactive - Proposal-Based)

**Purpose:** Deep player engagement with realistic proposal-based negotiations.

**Structure: 3-5 Rounds**

Each round:
1. **AI generates full proposal** (all ministries + all policies)
2. **Player reviews:** Accept OR provide Leitlinie (negotiation directive)
3. **AI generates counter-proposal** incorporating player feedback
4. **Progress toward agreement** or **collapse**

**Round 1 Example:**

```
┌─────────────────────────────────────────────────────┐
│ Runde 1 von 5                                       │
├─────────────────────────────────────────────────────┤
│                                                     │
│ CDU/CSU Verhandlungsvorschlag                       │
│                                                     │
│ ┌─ Ministerienverteilung ─────────────┐            │
│ │ CDU (11): Kanzleramt, Finanzen,     │            │
│ │          Inneres, Auswärtiges,      │            │
│ │          Wirtschaft, Verkehr,       │            │
│ │          Landwirtschaft, Bildung,   │            │
│ │          Forschung, Digitales,      │            │
│ │          Wohnen                     │            │
│ │                                     │            │
│ │ SPD (6):  Arbeit & Soziales,        │            │
│ │          Gesundheit, Umwelt,        │            │
│ │          Verteidigung, Justiz,      │            │
│ │          Entwicklung                │            │
│ └─────────────────────────────────────┘            │
│                                                     │
│ ┌─ Politische Prioritäten ────────────┐            │
│ │ Wirtschaft:   Hoch  (CDU-Position)  │            │
│ │ Klima:        Niedrig               │            │
│ │ Soziales:     Mittel                │            │
│ │ Sicherheit:   Hoch  (CDU-Position)  │            │
│ │ Europa:       Mittel                │            │
│ └─────────────────────────────────────┘            │
│                                                     │
│ Vergleich zu Ihren Prioritäten:                    │
│ ✅ Arbeit & Soziales gesichert (1. Priorität)      │
│ ⚠️  Finanzen nicht erhalten (abgelehnt)            │
│ ⚠️  Klima-Priorität zu niedrig (Sie: Hoch, CDU: Niedrig)│
│ ✅ Umwelt & Klimaschutz gesichert (2. Priorität)   │
│                                                     │
│ Erfüllung Ihrer Prioritäten: 65%                   │
│ Wahlversprechen-Erfüllung: 60%                     │
│                                                     │
│ ┌─────────────────────────────────────┐            │
│ │ [Vorschlag akzeptieren]             │            │
│ │ → Verhandlungen enden                │            │
│ │ → Koalitionsvertrag wird erstellt    │            │
│ └─────────────────────────────────────┘            │
│                                                     │
│ ┌─────────────────────────────────────┐            │
│ │ [Gegenvorschlag mit Leitlinie]      │            │
│ │ → Öffnet Leitlinie-Editor            │            │
│ └─────────────────────────────────────┘            │
│                                                     │
│ [Verhandlungen abbrechen]                           │
└─────────────────────────────────────────────────────┘
```

**Leitlinie Editor (Negotiation Directive):**

When player clicks "Gegenvorschlag", open modal:

```
┌──────────────────────────────────────────────────────┐
│ Verhandlungsleitlinie für Hauptverhandlungsgruppe    │
├──────────────────────────────────────────────────────┤
│                                                      │
│ Die Hauptverhandlungsgruppe (Lars Klingbeil, Saskia │
│ Esken, Matthias Miersch) benötigt eine Leitlinie    │
│ für die nächste Verhandlungsrunde.                  │
│                                                      │
│ ┌─ Nicht verhandelbare Punkte (Rote Linien) ──┐    │
│ │                                              │    │
│ │ ☑ Arbeitsministerium muss bei SPD bleiben   │    │
│ │ ☑ Klimapolitik muss hohe Priorität haben    │    │
│ │ ☐ Finanzministerium ist nicht verhandelbar  │    │
│ │ ☐ Verteidigungsausgaben max. 2% BIP         │    │
│ │                                              │    │
│ │ (Max 3 rote Linien - mehr = Verhandlungsrisiko)│ │
│ └──────────────────────────────────────────────┘    │
│                                                      │
│ ┌─ Konzessionsbereitschaft ────────────────────┐    │
│ │                                               │    │
│ │ Wir sind bereit zu verzichten auf:           │    │
│ │                                               │    │
│ │ ☑ Finanzministerium (gegen Wirtschafts- oder │    │
│ │   Außenministerium tauschen)                 │    │
│ │ ☐ Verteidigungsministerium                   │    │
│ │ ☑ Niedrigere Europa-Priorität                │    │
│ │                                               │    │
│ └───────────────────────────────────────────────┘    │
│                                                      │
│ ┌─ Freie Anmerkungen (Optional) ───────────────┐    │
│ │                                               │    │
│ │ [Textarea, 0-500 characters]                 │    │
│ │ "Wir müssen das Klimaschutzministerium       │    │
│ │  sichern, auch wenn es bedeutet, auf         │    │
│ │  Finanzen zu verzichten. Die Basis           │    │
│ │  erwartet konkrete Klimapolitik."            │    │
│ │                                               │    │
│ └───────────────────────────────────────────────┘    │
│                                                      │
│ Verhandlungsrisiko: Mittel ⚠️                       │
│ (3 rote Linien = höheres Scheitern-Risiko)         │
│                                                      │
│ [Zurück] [Leitlinie absenden → Nächste Runde]       │
└──────────────────────────────────────────────────────┘
```

**AI Processing (Behind Scenes):**
```typescript
async function generateCounterProposal(
  currentProposal: CoalitionProposal,
  playerLeitlinie: {
    redLines: string[];
    concessions: string[];
    notes?: string;
  },
  negotiationState: {
    round: number;
    trust: number;
    playerPower: number;
  }
): Promise<CoalitionProposal> {
  const aiPrompt = `
You are simulating CDU/CSU coalition negotiators.

Current Proposal: ${JSON.stringify(currentProposal)}
SPD Leitlinie:
- Red Lines: ${playerLeitlinie.redLines.join(', ')}
- Concessions: ${playerLeitlinie.concessions.join(', ')}
- Context: "${playerLeitlinie.notes}"

Generate NEW proposal respecting SPD red lines if power >65 or trust >70.
  `;
  return await callOpenAI(aiPrompt);
}
```

**Round 2 Example (After Leitlinie):**

```
┌─────────────────────────────────────────────────────┐
│ Runde 2 von 5                                       │
├─────────────────────────────────────────────────────┤
│                                                     │
│ CDU/CSU Antwort auf Ihre Leitlinie:                │
│ "Wir verstehen die Bedeutung der Klimapolitik      │
│  für die SPD. Als Zeichen des guten Willens        │
│  akzeptieren wir eine höhere Klimapriorität,       │
│  erwarten aber im Gegenzug das Finanzministerium." │
│                                                     │
│ ┌─ Angepasster Ministerienvorschlag ──┐            │
│ │ CDU (10): Kanzleramt, Finanzen,     │            │
│ │          Inneres, Auswärtiges,      │            │
│ │          Wirtschaft, Verkehr,       │            │
│ │          Bildung, Forschung,        │            │
│ │          Digitales, Wohnen          │            │
│ │                                     │            │
│ │ SPD (7):  Arbeit & Soziales,        │   ← +1!   │
│ │          Gesundheit, Umwelt,        │            │
│ │          Verteidigung, Justiz,      │            │
│ │          Entwicklung,               │            │
│ │          Landwirtschaft             │            │
│ └─────────────────────────────────────┘            │
│                                                     │
│ ┌─ Angepasste Prioritäten ────────────┐            │
│ │ Wirtschaft:   Hoch                  │            │
│ │ Klima:        Mittel  (war: Niedrig)│ ← Änderung!│
│ │ Soziales:     Mittel                │            │
│ │ Sicherheit:   Hoch                  │            │
│ │ Europa:       Mittel                │            │
│ └─────────────────────────────────────┘            │
│                                                     │
│ Erfüllung Ihrer Prioritäten: 75% (+10%)            │
│ Wahlversprechen-Erfüllung: 70% (+10%)              │
│                                                     │
│ [Vorschlag akzeptieren]                             │
│ [Weitere Leitlinie]                                 │
│ [Verhandlungen abbrechen]                           │
└─────────────────────────────────────────────────────┘
```

**Collapse Conditions:**
- Trust drops below 30
- Player sets too many red lines (4+) repeatedly
- CDU rejects Leitlinie after 3+ attempts

**If Collapse:**
```
┌──────────────────────────────────────────┐
│ ⚠️ Verhandlungen gescheitert!            │
│                                          │
│ "Die SPD-Forderungen sind nicht akzeptabel.│
│  Wir können nicht alle Hochleistungs-    │
│  ministerien abgeben. Verhandlungen      │
│  gescheitert."                           │
│                                          │
│ Optionen:                                │
│ • Verhandlungen neu starten (-20 Polling)│
│ • Minderheitsregierung versuchen (Hard)  │
│ • Neuwahlen (Game Over für MVP)         │
└──────────────────────────────────────────┘
```

---

## 7. SCREEN 5: Coalition Agreement Review

**Purpose:** Show final negotiated agreement and compare to promises.

**Layout:**
```
┌───────────────────────────────────────────────────────┐
│ Koalitionsvertrag unterschriftsbereit                 │
├───────────────────────────────────────────────────────┤
│                                                       │
│ ┌─ Ministerienverteilung ─────────────────┐          │
│ │ SPD (6 von 17):                          │          │
│ │ ✅ Arbeit & Soziales    [Versprochen]    │          │
│ │ ✅ Gesundheit           [Versprochen]    │          │
│ │ ✅ Umwelt & Klimaschutz [Versprochen]    │          │
│ │ ✅ Verteidigung                          │          │
│ │ ✅ Justiz                                │          │
│ │ ✅ Entwicklung                           │          │
│ │                                          │          │
│ │ CDU (11 von 17):                         │          │
│ │ • Kanzleramt, Finanzen, Inneres,         │          │
│ │   Auswärtiges, Wirtschaft, Verkehr,      │          │
│ │   Bildung, Landwirtschaft, Wohnen,       │          │
│ │   Forschung, Digitales                   │          │
│ └──────────────────────────────────────────┘          │
│                                                       │
│ ┌─ Politische Prioritäten ────────────────┐          │
│ │ Wirtschaft:     Hoch     (CDU-Focus)     │          │
│ │ Klima:          Mittel   (Kompromiss)    │          │
│ │ Soziales:       Hoch     (SPD-Focus)     │          │
│ │ Sicherheit:     Hoch     (CDU-Focus)     │          │
│ │ Europa:         Mittel   (Gemeinsam)     │          │
│ └──────────────────────────────────────────┘          │
│                                                       │
│ ┌─ Wahlversprechen-Bilanz ────────────────┐          │
│ │ [████████████░░░░░] 75% erfüllt          │          │
│ │                                          │          │
│ │ ✅ Arbeitsministerium gesichert          │          │
│ │ ✅ Soziale Priorität hoch                │          │
│ │ ⚠️  Finanzministerium nicht erreicht     │          │
│ │ ✅ Klimaschutz mittlere Priorität        │          │
│ └──────────────────────────────────────────┘          │
│                                                       │
│ Auswirkungen:                                         │
│ • Parteieinheit: +5 (75% Versprechen erfüllt)        │
│ • Umfragen: +1% (Gute Verhandlung)                   │
│ • Koalitionsstabilität: 78/100                       │
│                                                       │
│ [Zurück zu Verhandlungen] [Vertrag unterzeichnen →]  │
└───────────────────────────────────────────────────────┘
```


**Key Elements:**
1. **Ministry Distribution**: Clear SPD vs. CDU split
2. **Promise Tracking**: Which promises fulfilled (✅) vs. not (⚠️)
3. **Impact Preview**: Party unity, polling, stability changes
4. **Player Choice**: Sign or go back to renegotiate

---

## 8. SCREEN 6: Cabinet Selection ("Ultimate Team" Style)

**Purpose:** Player assigns specific SPD politicians to SPD ministries.

**Flow:**
1. Player sees list of SPD ministries from agreement
2. For each ministry, player picks politician from roster
3. System calculates chemistry between ministers
4. Player reviews final cabinet
5. Confirms → Game starts

**Layout:**
```
┌────────────────────────────────────────────────────┐
│ Kabinett zusammenstellen                            │
├────────────────────────────────────────────────────┤
│                                                    │
│ SPD-Ministerien (6):                               │
│                                                    │
│ ┌─ Arbeit & Soziales ──────────────┐              │
│ │ Anforderungen: Governing (Hoch)  │              │
│ │                                  │              │
│ │ Kandidaten:                      │              │
│ │ ┌──────┐ ┌──────┐ ┌──────┐       │              │
│ │ │Hubertus│Andrea │ Kevin │       │              │
│ │ │ Heil  │Nahles │Kühnert│       │              │
│ │ ├──────┤ ├──────┤ ├──────┤       │              │
│ │ │ 88🏛 │ │ 85🏛 │ │ 72🏛 │ ← Governing        │
│ │ │ 75📊 │ │ 90📊 │ │ 80📊 │ ← Negotiation      │
│ │ │ 70📢 │ │ 92📢 │ │ 88📢 │ ← Media            │
│ │ │Center│ │Center│ │ Left │ ← Wing             │
│ │ └──────┘ └──────┘ └──────┘       │              │
│ │   [SELECT]  [ ]     [ ]          │              │
│ └──────────────────────────────────┘              │
│                                                    │
│ ┌─ Gesundheit ─────────────────────┐              │
│ │ [Similar card selection...]      │              │
│ └──────────────────────────────────┘              │
│                                                    │
│ ... (6 ministries total)                          │
│                                                    │
│ ┌─ Kabinetts-Chemie ───────────────┐              │
│ │ [████████░░░░] 68%                │              │
│ │                                   │              │
│ │ Starke Verbindungen:              │              │
│ │ • Heil ↔ Esken: +25 (Flügel)     │              │
│ │ • Scholz ↔ Klingbeil: +30 (Alt)  │              │
│ │                                   │              │
│ │ Spannungen:                       │              │
│ │ • Kühnert ↔ Scholz: -10 (Flügel) │              │
│ └───────────────────────────────────┘              │
│                                                    │
│ [Zurück]              [Regierung bilden →]         │
└────────────────────────────────────────────────────┘
```

---

### Chemistry System

**Base Chemistry Formula (Updated for SPD Wings):**
```typescript
function calculateChemistry(
  politician1: Politician,
  politician2: Politician
): number {
  let chemistry = 0;

  // Factor 1: Faction & Wing Alignment
  if (politician1.wing.faction === politician2.wing.faction) {
    chemistry += 40; // Same SPD faction = very strong alignment
  } else if (politician1.wing.genericWing === politician2.wing.genericWing) {
    chemistry += 20; // Same broad wing = moderate alignment
  } else if (
    politician1.wing.genericWing === 'center' ||
    politician2.wing.genericWing === 'center'
  ) {
    chemistry += 5; // One centrist = slight positive
  } else {
    chemistry -= 20; // Different wings = tension (e.g., Seeheimer vs. Forum DL21)
  }

  // Factor 2: Personal Relationship (±20 points)
  const relationship = politician1.relationships[politician2.id] || 0;
  chemistry += relationship / 5; // Scale -100 to +100 → -20 to +20

  // Factor 3: Random Factor (±10 points)
  const random = Math.floor(Math.random() * 21) - 10;
  chemistry += random;

  return chemistry; // Range: -50 to +90
}

// Example chemistry scores:
// Klingbeil ↔ Esken (both leaders, different factions): 20 (wing) + 18 (relationship) + random = ~45
// Kühnert ↔ Scholz (forum-dl21 vs. seeheimer): -20 (wing) + 8 (relationship) + random = ~-5
// Scholz ↔ Miersch (both pragmatic): 20 (wing) + 16 (relationship) + random = ~40
```

**Cabinet-Wide Chemistry:**
```typescript
function calculateCabinetChemistry(cabinet: Politician[]): number {
  let totalChemistry = 0;
  let pairCount = 0;

  // Calculate pairwise chemistry
  for (let i = 0; i < cabinet.length; i++) {
    for (let j = i + 1; j < cabinet.length; j++) {
      totalChemistry += calculateChemistry(cabinet[i], cabinet[j]);
      pairCount++;
    }
  }

  // Average and normalize to 0-100
  const avgChemistry = totalChemistry / pairCount;
  return Math.max(0, Math.min(100, 50 + avgChemistry)); // Center at 50
}
```

**Chemistry Growth Over Time:**
```typescript
function updateChemistryOverTime(
  currentChemistry: number,
  roundsInOffice: number
): number {
  // Chemistry increases by ~1% per round (capped at 90)
  const growth = Math.min(roundsInOffice * 1, 40);
  return Math.min(90, currentChemistry + growth);
}
```

**Impact of Chemistry:**
- **>75%**: Excellent - Government actions +10% effectiveness
- **60-75%**: Good - Government actions +5% effectiveness
- **40-60%**: Average - No modifier
- **25-40%**: Poor - Government actions -5% effectiveness
- **<25%**: Crisis - Government actions -10%, risk of resignations

---

## 9. Data Models - Complete Specification

### CoalitionAgreement
```typescript
interface CoalitionAgreement {
  // Core structure
  parties: string[];           // ['CDU', 'SPD']
  leadingParty: string;        // 'CDU'
  playerRole: 'chancellor' | 'vice-chancellor'; // 'vice-chancellor'

  // Agreement details
  ministries: Record<Ministry, string>;  // Ministry → Party
  priorities: Record<PolicyDomain, 'high' | 'medium' | 'low'>;

  // Metadata
  stability: number;           // 0-100
  trustLevel: number;          // Final trust after negotiations
  promiseFulfillment: number;  // % of campaign promises kept

  // Impact tracking
  partyUnityChange: number;    // ±XX based on promises
  pollingChange: number;       // ±XX% based on performance

  // Timestamps
  negotiationRounds: number;   // How many rounds it took
  signedDate: { round: number; month: number; year: number };
}
```

### NegotiationState
```typescript
interface NegotiationState {
  round: number;               // Current round (1-5)
  maxRounds: number;           // Usually 5

  // Current positions
  playerDemands: {
    ministries: Ministry[];
    policies: Record<PolicyDomain, number>; // Priority levels
  };

  partnerDemands: {
    ministries: Ministry[];
    policies: Record<PolicyDomain, number>;
  };

  // Negotiation status
  trust: number;               // Live trust level (starts at base, changes per round)
  concessionsGiven: number;    // Count of player concessions
  concessionsReceived: number; // Count of CDU concessions

  // History
  roundHistory: Array<{
    round: number;
    demand: string;            // Text of demand
    response: 'accept' | 'counter' | 'reject';
    outcome: 'success' | 'failure';
    trustChange: number;
  }>;

  // Collapse risk
  collapseRisk: number;        // 0-100 (>80 = very high risk)
}
```

### Cabinet
```typescript
interface Cabinet {
  ministries: Record<Ministry, {
    politician: Politician;
    performanceRating: number;  // 0-100 (calculated over time)
    roundsInOffice: number;
  }>;

  // Overall metrics
  chemistry: number;           // 0-100 (cabinet-wide)
  stability: number;           // 0-100
  effectiveness: number;       // 0-100 (impacts action card success)

  // Chemistry matrix (for visualization)
  chemistryMatrix: Record<string, Record<string, number>>;
  // politician_id → politician_id → chemistry score
}
```

---

## 10. AI Integration Points

### AI Call 1: Campaign Promise Generation (Pre-Game)
**When:** Game initialization
**Input:** Party ideology, historical positions
**Output:** List of campaign promises for SPD and CDU

### AI Call 2: Negotiation Demands (Multi-Round Mode)
**When:** Each negotiation round
**Input:** Current state, CDU priorities, trust level
**Output:** CDU demand text + priority level

### AI Call 3: Counter-Offer Evaluation
**When:** Player makes counter-offer
**Input:** Player offer, CDU position, trust, negotiation power
**Output:** Accept/Reject + trust change

### AI Call 4: Coalition Agreement Summary
**When:** Negotiations complete
**Input:** Final ministry distribution, policy priorities
**Output:** German summary text (2-3 sentences)

---

## 11. Success Metrics & Testing Checklist

### Functional Requirements
- [ ] Election results display percentages + "Other" bar
- [ ] Coalition invitation shows CDU as initiator
- [ ] Negotiation prep screen shows promises, trust, priorities
- [ ] Ministry selection (3-5 picks) works with validation
- [ ] Policy sliders update and enforce budget
- [ ] Negotiator assignment shows stats and allows selection
- [ ] Automated negotiation completes in 5 seconds
- [ ] Multi-round negotiation has 5 rounds with decisions
- [ ] Agreement review shows promise fulfillment %
- [ ] Cabinet selection displays chemistry calculations
- [ ] Final government transitions to dashboard

### Visual/UX Requirements
- [ ] Politician cards match "Ultimate Team" aesthetic
- [ ] Chemistry visualization is clear and attractive
- [ ] Progress bars and animations are smooth
- [ ] All text is in German (i18n can come later)
- [ ] Mobile-responsive design (test on 375px width)

### Data Integrity
- [ ] Campaign promises stored in GameState
- [ ] Trust level persists across rounds
- [ ] Ministry assignments match final agreement
- [ ] Cabinet chemistry updates each round
- [ ] Party unity changes reflected in GameState

---

## 12. Implementation Phases

### Phase 1: Core Screens (Week 1)
- Screen 1: Update ElectionBarChart component
- Screen 2: Update invitation text
- Screen 3: Build negotiation prep UI (no AI yet)

### Phase 2: Negotiation Mechanics (Week 2)
- Implement automated negotiation
- Build multi-round negotiation flow
- Integrate AI calls for demands/responses

### Phase 3: Cabinet System (Week 3)
- Politician card components
- Chemistry calculation engine
- Cabinet selection UI

### Phase 4: Polish & Integration (Week 4)
- Promise tracking system
- Impact calculations (party unity, polling)
- Transition to dashboard
- End-to-end testing

---

## 13. Future Enhancements

### Post-MVP Features
1. **Dynamic Campaign Promises**: Generated by AI based on party ideology + current events
2. **Coalition Renegotiation**: Mid-game events trigger renegotiation
3. **Minister Performance Tracking**: Track individual minister effectiveness over time
4. **Cabinet Reshuffles**: Player can replace underperforming ministers
5. **Coalition Partner AI Demands**: CDU makes demands during gameplay (not just formation)
6. **Opposition Pressure**: Other parties criticize coalition, affecting trust
7. **Multiple Coalition Options**: Allow player to negotiate with Greens, FDP, etc.
8. **Minority Government Mode**: High-difficulty option if negotiations fail

---

## 14. Visual Design References

### Inspiration Sources
- **FIFA Ultimate Team**: Card design, chemistry links
- **Football Manager**: Stats display, detailed player info
- **Civilization VI**: Negotiation screens, diplomatic relations
- **Koalitionsrechner.de**: Coalition bar visualization

### Color Palette
- **SPD Red**: `#E3000F`
- **CDU Black**: `#151518`
- **Success Green**: `hsl(var(--success))`
- **Warning Yellow**: `hsl(var(--warning))`
- **Muted Grey**: `#94a3b8`

### Typography
- **Headers**: `font-display` (existing)
- **Body**: Sans-serif (existing)
- **Stats**: Monospace for numbers

---

**This specification is ready for Antigravity to implement. All design decisions, data models, and mechanics are fully defined.**
