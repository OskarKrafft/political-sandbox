# CTO Response to CEO Comments on Coalition Formation V2 Spec

**Date:** 2026-01-14
**Branch:** `feature/coalition-refactor-v2`
**Status:** Awaiting CEO approval before finalizing spec

---

## Comment 1: Coalition Screen Dynamics & Reusability (Line 182)

### Your Comment
> "but the rest on this screen stays the same, right? (meaning the player can view the different options and select coalition with CDU / accept invitation). Also, at some point we will have different elections with different outcomes that should be able to use this re-use this module. thus this must be dynamic i guess? is that too early for the mvp?"

### CTO Response

**YES to both questions!**

1. **Screen Layout Stays Same**: Only the **text content** changes. The coalition option cards remain, player still "selects" grand coalition to proceed. Think of it as:
   - Old text: "Choose your coalition"
   - New text: "CDU invites you - accept to proceed"
   - Same UI, different framing

2. **Must Be Dynamic for Reusability**: **NOT too early for MVP** - actually, doing this NOW prevents future refactor pain.

**Technical Solution:**

```typescript
// Dynamic coalition calculation based on ANY election result
interface ElectionResult {
  totalSeats: number;
  majorityThreshold: number;
  results: Record<string, { seats: number; percentage: number }>;
}

function calculateViableCoalitions(
  election: ElectionResult,
  playerParty: string // 'SPD'
): CoalitionOption[] {
  const options: CoalitionOption[] = [];
  const playerSeats = election.results[playerParty].seats;

  // Two-party coalitions
  for (const partner of Object.keys(election.results)) {
    if (partner === playerParty || partner === 'AfD') continue; // Skip self and AfD

    const coalitionSeats = playerSeats + election.results[partner].seats;
    const viable = coalitionSeats >= election.majorityThreshold;

    // Determine who leads (most seats)
    const leadingParty = election.results[partner].seats > playerSeats
      ? partner
      : playerParty;

    options.push({
      id: `${playerParty.toLowerCase()}-${partner.toLowerCase()}`,
      parties: [playerParty, partner],
      seats: coalitionSeats,
      leadingParty,
      playerRole: leadingParty === playerParty ? 'chancellor' : 'vice-chancellor',
      viable,
      invitedBy: leadingParty // NEW - who sent invitation
    });
  }

  // Three-party coalitions (if needed)
  // ... similar logic

  return options.sort((a, b) => b.seats - a.seats);
}
```

**UI Updates:**
- Coalition cards show "Einladung von [Party]" badge if that party leads
- Text adapts: "CDU/CSU lädt Sie ein" or "Sie laden die Grünen ein" depending on who leads
- For MVP: 2025 election → CDU leads. Future election: SPD might lead!

**Benefits:**
- Works for ANY election outcome
- No hardcoding of 2025 specifics
- Enables future scenarios (2029 election, alternate history, etc.)
- Clean separation: Data → Logic → UI

---

## Comment 2: Ministry Ordering, Policy Priorities, Promise Detail (Line 228)

### Your Comment (Multi-Part)
> 1. "I would like to let the player order the ministries based on importance to them."
> 2. "I am also still a bit uncertain about the policy priorities. what if everything is deemed a priority?"
> 3. "what are examples for promises? should this go in-depth into policy details (15€ minimum wage) or stay abstract?"
> 4. "parties do not promise ministries to their voters during elections, these priorities are downstream implied by policy objectives"

### CTO Response

#### Part 1: Ministry Ordering - **GREAT IDEA!**

**Current:** Checkbox selection (3-5 ministries, no order)
**Improved:** Drag-and-drop or numbered priority

**UI Mock:**
```
┌─ Ministeriumsprioritäten (Ordnen Sie nach Wichtigkeit) ─┐
│                                                          │
│ 1st Priority  [Arbeit & Soziales     ] ⬆️⬇️ [X Remove]  │
│ 2nd Priority  [Umwelt & Klimaschutz  ] ⬆️⬇️ [X Remove]  │
│ 3rd Priority  [Gesundheit            ] ⬆️⬇️ [X Remove]  │
│ 4th Priority  [Verteidigung          ] ⬆️⬇️ [X Remove]  │
│ 5th Priority  [—Add Priority—        ]                   │
│                                                          │
│ (Max 5 priorities)                                       │
└──────────────────────────────────────────────────────────┘
```

**Functional Impact:**
- 1st priority = 90% weight in negotiations
- 2nd priority = 70% weight
- 3rd priority = 50% weight
- 4th-5th = 30% weight
- Unordered selection = equal weight (40% each)

**Why This Works:**
- Forces strategic thinking (what matters MOST?)
- More realistic (parties always have top priorities vs. nice-to-haves)
- Affects AI negotiation outcomes meaningfully

---

#### Part 2: Policy Priority Budget - **ENFORCE SCARCITY!**

**Problem:** If player can set everything to "High", no trade-offs exist.

**Solution: Point Budget System**
```
Total Budget: 350 points across 5 domains
Each domain: 0-100 scale

Examples:
- Balanced:     Each domain = 70 (5 × 70 = 350)
- Focused:      Social=100, Economy=100, Climate=80, Security=40, Europe=30
- Impossible:   All=100 (500 total) ❌ REJECTED

UI enforces budget constraint:
┌─ Politische Prioritäten (350 Punkte verfügbar) ─┐
│                                                   │
│ Wirtschaft:  [████████░░] 80  (-20)              │
│ Klima:       [██████░░░░] 60  (-20)              │
│ Soziales:    [██████████] 100 (+30)              │
│ Sicherheit:  [████░░░░░░] 40  (-30)              │
│ Europa:      [███████░░░] 70  (+0)               │
│                                                   │
│ Verbraucht: 350/350 ✅                            │
└───────────────────────────────────────────────────┘
```

**Why This Works:**
- Forces strategic choices (you CAN'T prioritize everything!)
- Creates meaningful divergence from CDU position
- Makes policy sliders consequential (not decorative)
- Feels like budget allocation (intuitive for players)

---

#### Part 3: Promise Detail Level - **MIX OF ABSTRACT + CONCRETE**

**You're Right:** Parties promise policies, NOT ministries.

**Proposed Approach:**

**3-5 promises per party, mix of specificity:**

**Abstract Promises** (Thematic, interpretable):
```typescript
{
  id: 'spd-1',
  text: 'Soziale Gerechtigkeit stärken',
  category: 'policy',
  priority: 'high',
  impliedMinistries: ['Arbeit & Soziales', 'Gesundheit'], // DERIVED
  trackable: false // Cannot be directly measured
}
```

**Concrete Promises** (Specific, measurable):
```typescript
{
  id: 'spd-2',
  text: 'Mindestlohn auf 15€ erhöhen',
  category: 'policy',
  priority: 'high',
  impliedMinistries: ['Arbeit & Soziales'],
  policyDomain: 'social',
  trackable: true, // CAN be measured!
  fulfillmentCheck: (gameState) => {
    return gameState.policies.minimumWage >= 15;
  }
}
```

**Example Promise Sets:**

**SPD Promises:**
1. 🔴 **High**: "Mindestlohn auf 15€" (Concrete → Implies Arbeit & Soziales)
2. 🔴 **High**: "Klimaneutralität bis 2045" (Concrete → Implies Umwelt & Klimaschutz)
3. 🟡 **Medium**: "Bezahlbares Wohnen sichern" (Semi-abstract → Implies Wohnen)
4. 🟡 **Medium**: "Öffentliche Daseinsvorsorge stärken" (Abstract → Implies multiple)

**CDU Promises:**
1. 🔴 **High**: "Grenzkontrollen verschärfen" (Concrete → Implies Inneres!)
2. 🔴 **High**: "Schuldenbremse einhalten" (Concrete → Implies Finanzen!)
3. 🟡 **Medium**: "Wirtschaftsstandort stärken" (Abstract → Implies Wirtschaft)
4. 🟡 **Medium**: "Verteidigungsausgaben 2% BIP" (Concrete → Implies Verteidigung)

**How Ministry Preferences Are DERIVED:**
```typescript
function deriveMinistryPreferences(promises: CampaignPromise[]): Ministry[] {
  const preferences: Record<Ministry, number> = {};

  for (const promise of promises) {
    for (const ministry of promise.impliedMinistries) {
      const weight = promise.priority === 'high' ? 3 :
                     promise.priority === 'medium' ? 2 : 1;
      preferences[ministry] = (preferences[ministry] || 0) + weight;
    }
  }

  // Return ministries sorted by total weight
  return Object.entries(preferences)
    .sort((a, b) => b[1] - a[1])
    .map(([ministry]) => ministry);
}

// Example output for SPD:
// 1. Arbeit & Soziales (weight: 5)
// 2. Umwelt & Klimaschutz (weight: 3)
// 3. Wohnen (weight: 2)
// ...
```

**Downstream Consequences (Making Promises Meaningful):**

**IF promise is concrete + trackable:**
```typescript
// Round 10: Player tries to play "Reduce Minimum Wage" card
if (gameState.promises.includes('Mindestlohn auf 15€')) {
  // Check if action card contradicts promise
  if (actionCard.effect === 'reduce_minimum_wage') {
    showWarning(
      'Diese Aktion widerspricht Ihrem Wahlversprechen! ' +
      'Parteieinheit -10, Umfragen -2%'
    );
    // Player can still play it, but with penalty
  }
}
```

**Consequences Table:**
| Promise Fulfillment | Party Unity | Polling | Example |
|---------------------|-------------|---------|---------|
| 100% (all high priorities) | +15 | +3% | Secured all promised ministries + policies |
| 80-99% (most fulfilled) | +10 | +2% | Got Arbeit & Soziales, missed Finanzen |
| 60-79% (partial) | +5 | +1% | Mixed bag |
| 40-59% (weak) | 0 | 0% | Disappointing outcome |
| 20-39% (poor) | -10 | -2% | Failed on key promises |
| <20% (betrayal) | -25 | -5% | Total capitulation to CDU |

**Why This Works:**
- Promises feel real (specific enough to matter)
- Not overwhelming (3-5 per party, not 30)
- Creates strategic tension (can't fulfill everything)
- Enables long-term tracking (did you keep your word?)
- Scales well (future modules can add more trackable promises)

---

## Comment 3: Ministry Power Hierarchy (Line 398)

### Your Comment
> "Cool, however, i would also like to make sure that the number of ministries that the SPD gets in the end also depends on the number of votes and the power of the ministries as some ministries are considered to be more powerful /influential than others."

### CTO Response

**EXCELLENT POINT!** This is crucial for realism.

### Ministry Power Tier System (Using Your List)

```typescript
enum MinistryPower {
  HIGHEST = 100,  // Chancellery (not negotiable)
  HIGH = 75,
  MEDIUM = 50,
  LOW = 25
}

interface Ministry {
  id: string;
  name: string;
  abbreviation: string;
  power: MinistryPower;
  traditionalParty?: string; // Historical preference
}

const MINISTRIES: Ministry[] = [
  // HIGHEST POWER (Not negotiable)
  { id: 'chancellery', name: 'Bundeskanzleramt', abbreviation: 'BKAmt', power: MinistryPower.HIGHEST },

  // HIGH POWER
  { id: 'finance', name: 'Bundesministerium der Finanzen', abbreviation: 'BMF', power: MinistryPower.HIGH, traditionalParty: 'CDU' },
  { id: 'interior', name: 'Bundesministerium des Innern', abbreviation: 'BMI', power: MinistryPower.HIGH, traditionalParty: 'CDU' },
  { id: 'foreign', name: 'Auswärtiges Amt', abbreviation: 'AA', power: MinistryPower.HIGH, traditionalParty: 'CDU' },
  { id: 'defense', name: 'Bundesministerium der Verteidigung', abbreviation: 'BMVg', power: MinistryPower.HIGH, traditionalParty: 'SPD' },
  { id: 'economy', name: 'Bundesministerium für Wirtschaft und Energie', abbreviation: 'BMWE', power: MinistryPower.HIGH, traditionalParty: 'CDU' },

  // MEDIUM POWER
  { id: 'labor', name: 'Bundesministerium für Arbeit und Soziales', abbreviation: 'BMAS', power: MinistryPower.MEDIUM, traditionalParty: 'SPD' },
  { id: 'environment', name: 'Bundesministerium für Umwelt, Klimaschutz, Naturschutz und nukleare Sicherheit', abbreviation: 'BMUKN', power: MinistryPower.MEDIUM, traditionalParty: 'SPD' },
  { id: 'digital', name: 'Bundesministerium für Digitales und Staatsmodernisierung', abbreviation: 'BMDS', power: MinistryPower.MEDIUM },
  { id: 'transport', name: 'Bundesministerium für Verkehr', abbreviation: 'BMV', power: MinistryPower.MEDIUM, traditionalParty: 'CDU' },
  { id: 'health', name: 'Bundesministerium für Gesundheit', abbreviation: 'BMG', power: MinistryPower.MEDIUM, traditionalParty: 'SPD' },
  { id: 'justice', name: 'Bundesministerium der Justiz und für Verbraucherschutz', abbreviation: 'BMJV', power: MinistryPower.MEDIUM, traditionalParty: 'FDP' },

  // LOW POWER
  { id: 'research', name: 'Bundesministerium für Forschung, Technologie und Raumfahrt', abbreviation: 'BMFTR', power: MinistryPower.LOW },
  { id: 'education', name: 'Bundesministerium für Bildung, Familie, Senioren, Frauen und Jugend', abbreviation: 'BMBFSFJ', power: MinistryPower.LOW, traditionalParty: 'SPD' },
  { id: 'agriculture', name: 'Bundesministerium für Landwirtschaft, Ernährung und Heimat', abbreviation: 'BMLEH', power: MinistryPower.LOW, traditionalParty: 'CDU' },
  { id: 'development', name: 'Bundesministerium für wirtschaftliche Zusammenarbeit und Entwicklung', abbreviation: 'BMZ', power: MinistryPower.LOW, traditionalParty: 'SPD' },
  { id: 'housing', name: 'Bundesministerium für Wohnen, Stadtentwicklung und Bauwesen', abbreviation: 'BMWSB', power: MinistryPower.LOW, traditionalParty: 'SPD' },
];

// Total: 1 Highest + 5 High + 6 Medium + 5 Low = 17 ministries
```

### Power-Weighted Ministry Allocation Algorithm

**Key Principle:** SPD gets ministries proportional to seat share, but **balanced across power tiers**.

```typescript
function allocateMinistries(
  coalition: { parties: string[]; seats: Record<string, number> },
  playerPriorities: Ministry[],
  partnerPriorities: Ministry[]
): Record<Ministry, string> {
  const allocation: Record<Ministry, string> = {};

  // Step 1: Chancellery always goes to leading party
  const leadingParty = coalition.parties.reduce((lead, party) =>
    coalition.seats[party] > coalition.seats[lead] ? party : lead
  );
  allocation['chancellery'] = leadingParty;

  // Step 2: Calculate seat-based quota
  const totalSeats = Object.values(coalition.seats).reduce((a, b) => a + b, 0);
  const playerSeatShare = coalition.seats['SPD'] / totalSeats; // 0.365 for 120/328

  // Step 3: Calculate total power budget
  const totalPower = MINISTRIES.reduce((sum, m) =>
    m.id !== 'chancellery' ? sum + m.power : sum, 0
  );

  // Step 4: Player's fair power share
  const playerPowerBudget = totalPower * playerSeatShare; // ~36.5% of total power

  // Step 5: Allocate ministries respecting power budget
  let playerPowerUsed = 0;
  const sortedPriorities = playerPriorities; // Already ordered by player

  for (const ministry of sortedPriorities) {
    if (playerPowerUsed + ministry.power <= playerPowerBudget) {
      allocation[ministry.id] = 'SPD';
      playerPowerUsed += ministry.power;
    } else {
      // Can't afford this ministry (would exceed power budget)
      // CDU gets it
      allocation[ministry.id] = 'CDU';
    }
  }

  // Step 6: Remaining ministries go to CDU
  for (const ministry of MINISTRIES) {
    if (!allocation[ministry.id]) {
      allocation[ministry.id] = 'CDU';
    }
  }

  return allocation;
}
```

**Example Outcome (SPD with 36.5% seat share):**

**Power Budget Calculation:**
- Total power: 5×75 (high) + 6×50 (medium) + 5×25 (low) = 375 + 300 + 125 = 800
- SPD budget: 800 × 0.365 = **292 power points**

**SPD Could Get:**
- 1 High (75) + 4 Medium (200) + 1 Low (25) = 300 power ✅
- OR: 2 High (150) + 2 Medium (100) + 1 Low (25) = 275 power ✅
- BUT NOT: 5 High (375) = 375 power ❌ (exceeds budget!)

**Realistic Allocation (SPD priorities: Labor, Environment, Defense, Health, Housing):**
1. **Labor & Soziales** (Medium, 50) ✅ → SPD
2. **Environment** (Medium, 50) ✅ → SPD
3. **Defense** (High, 75) ✅ → SPD
4. **Health** (Medium, 50) ✅ → SPD
5. **Housing** (Low, 25) ✅ → SPD

**Total SPD Power:** 50 + 50 + 75 + 50 + 25 = 250 (within 292 budget) ✅

**CDU Gets (by default):**
- Chancellery (100) + Finance (75) + Interior (75) + Foreign (75) + Economy (75) + Others = 550+ power

**Why This Works:**
- Prevents unrealistic outcomes (SPD can't demand Finance + Interior + Foreign + Economy)
- Creates strategic trade-offs (want Defense? Then you can't afford 3 other medium ministries)
- Feels fair (power-weighted distribution)
- Matches political reality (junior partner gets fewer powerful ministries)

---

## Comment 4: SPD-Specific Wing System (Line 500)

### Your Comment
> "This must differ between parties and for the SPD this is 'Seeheimer Kreis' vs. 'Linker Flügel'"

### CTO Response

**100% CORRECT!** Generic 'left' | 'center' | 'right' is too simplistic.

### Revised Wing System (Party-Specific)

```typescript
// Generic wing type (for cross-party comparison)
type GenericWing = 'left' | 'center' | 'right';

// Party-specific wings (for internal chemistry)
interface SPDWing {
  faction: 'seeheimer' | 'forum-dl21' | 'parlamentarisch-links' | 'parteiführung';
  genericWing: GenericWing; // For external mapping
  description: string;
}

interface CDUWing {
  faction: 'wirtschaftsflügel' | 'sozialausschüsse' | 'junge-union' | 'werteunion';
  genericWing: GenericWing;
  description: string;
}

// Example SPD politician
const spdPoliticians = [
  {
    id: 'spd-klingbeil',
    name: 'Lars Klingbeil',
    party: 'SPD',
    wing: {
      faction: 'parteiführung', // Party leadership (pragmatic center)
      genericWing: 'center',
      description: 'Pragmatischer Parteiführungskreis'
    },
    stats: { negotiation: 85, governing: 78, media: 72, policy: 70 },
    relationships: {
      'spd-esken': 90,  // Strong alliance (both leaders)
      'spd-kuhnert': 65, // Moderate (different wings)
      'spd-scholz': 75   // Good (establishment)
    }
  },
  {
    id: 'spd-kuhnert',
    name: 'Kevin Kühnert',
    party: 'SPD',
    wing: {
      faction: 'forum-dl21', // Forum Demokratische Linke
      genericWing: 'left',
      description: 'Linker Parteiflügel'
    },
    stats: { negotiation: 72, governing: 65, media: 88, policy: 80 },
    relationships: {
      'spd-esken': 85,     // Strong (both left)
      'spd-klingbeil': 65, // Moderate (different wings)
      'spd-scholz': 40     // Tension (ideological gap)
    }
  },
  {
    id: 'spd-scholz',
    name: 'Olaf Scholz',
    party: 'SPD',
    wing: {
      faction: 'seeheimer', // Seeheimer Kreis (conservative SPD)
      genericWing: 'right', // Right of SPD = center overall
      description: 'Seeheimer Kreis (Konservativer Flügel)'
    },
    stats: { negotiation: 90, governing: 92, media: 60, policy: 75 },
    relationships: {
      'spd-klingbeil': 75, // Good (establishment)
      'spd-kuhnert': 40,   // Tension
      'spd-miersch': 80    // Strong (both pragmatic)
    }
  }
];
```

### Updated Chemistry Calculation

```typescript
function calculateChemistry(
  politician1: Politician,
  politician2: Politician
): number {
  let chemistry = 0;

  // Factor 1: Faction Alignment (party-specific!)
  if (politician1.wing.faction === politician2.wing.faction) {
    chemistry += 40; // Same faction = very strong alignment
  } else if (politician1.wing.genericWing === politician2.wing.genericWing) {
    chemistry += 20; // Same broad wing = moderate alignment
  } else if (
    politician1.wing.genericWing === 'center' ||
    politician2.wing.genericWing === 'center'
  ) {
    chemistry += 5; // One centrist = slight positive
  } else {
    chemistry -= 20; // Different wings = tension
  }

  // Factor 2: Personal Relationship (manual or random)
  const relationship = politician1.relationships[politician2.id] || 0;
  chemistry += relationship / 5; // -100 to +100 → -20 to +20

  // Factor 3: Random variance
  const random = Math.floor(Math.random() * 21) - 10;
  chemistry += random;

  return chemistry; // Range: -50 to +90
}
```

**Example Chemistry Scores:**
- Klingbeil ↔ Esken (both leaders): 40 (faction) + 18 (relationship 90/5) + random = ~65
- Kühnert ↔ Scholz (left vs. seeheimer): -20 (wing) + 8 (relationship 40/5) + random = ~-5
- Scholz ↔ Miersch (both pragmatic): 20 (wing) + 16 (relationship 80/5) + random = ~40

**Why This Works:**
- Respects SPD internal dynamics (Seeheimer vs. Linke)
- Allows for CDU internal dynamics too (Wirtschaftsflügel vs. Sozialausschüsse)
- Creates realistic cabinet tensions
- Adds strategic depth (do you put Kühnert and Scholz in same cabinet?)

---

## Comment 5: Public Popularity (Line 506)

### Your Comment
> "public_popularity: number; // useful for picking lead candidates for elections"

### CTO Response

**PERFECT ADDITION!** This sets up future election module.

### Updated Politician Interface

```typescript
interface Politician {
  id: string;
  name: string;
  role: string;
  party: string;
  image?: string;

  // Core stats (0-100 each)
  stats: {
    negotiation: number;    // KEY for coalition talks
    governing: number;      // KEY for ministry performance
    media: number;          // KEY for press conferences
    policy: number;         // KEY for policy implementation
  };

  // Personality & relationships
  wing: {
    faction: string;       // Party-specific (e.g., 'seeheimer', 'forum-dl21')
    genericWing: GenericWing;
    description: string;
  };
  relationships: Record<string, number>; // politician_id → chemistry

  // Public perception (NEW!)
  public: {
    popularity: number;    // 0-100 (general public approval)
    recognition: number;   // 0-100 (how well-known they are)
    trustworthiness: number; // 0-100 (perceived honesty)
  };

  // Internal party (existing)
  chemistry: number;       // Calculated aggregate
  trust: number;           // Internal party trust
}
```

**Usage in Future Modules:**

```typescript
// Future: Election Module (Kanzlerkandidat selection)
function selectBestCandidate(politicians: Politician[]): Politician {
  return politicians.reduce((best, current) => {
    const bestScore =
      (best.public.popularity * 0.5) +
      (best.stats.media * 0.3) +
      (best.trust * 0.2);

    const currentScore =
      (current.public.popularity * 0.5) +
      (current.stats.media * 0.3) +
      (current.trust * 0.2);

    return currentScore > bestScore ? current : best;
  });
}

// Example: Scholz (popularity: 65, media: 60, trust: 75) = 65.5 score
// vs. Kühnert (popularity: 50, media: 88, trust: 60) = 59.4 score
// → Scholz is better candidate despite lower media skill
```

**Why This Works:**
- Adds depth to politician cards
- Enables future gameplay (elections, press conferences)
- Creates trade-offs (popular but low skill vs. skilled but unpopular)
- Feels realistic (politicians have public + internal ratings)

---

## Comment 6: Manual Negotiation Rework (Line 809)

### Your Comment
> "Hm, I am not sure this is how the manual negotiation should work. I believe the different working groups should come back with a proposed set of ministry division and political priorities and the player gets to either accept and the negotiations are over or propose a counter offer with some written context (negotiation 'Leitlinie') this is then taken back to the AI negotiation and a new proposal is negotiated by the policy working groups and the leading group (Hauptverhandlungsgruppe)"

### CTO Response

**THIS IS BRILLIANT!** Much more realistic than individual demand-response.

### Revised Multi-Round Negotiation Flow

**Old Concept (REJECTED):**
- Round 1: CDU demands Finance ministry
- Player: Accept / Counter / Reject
- Round 2: CDU demands something else
- ...

**New Concept (APPROVED):**
- Round 1: AI generates **full proposal** (all ministries + all policies)
- Player: **Accept** (done!) or **Reject with Leitlinie** (negotiation directive)
- Round 2: AI generates **new proposal** incorporating Leitlinie
- Repeat 3-5 rounds

### Detailed Flow

#### Round Structure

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

#### Leitlinie Editor (Negotiation Directive)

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

#### AI Processing (Behind the Scenes)

```typescript
async function generateCounterProposal(
  currentProposal: CoalitionProposal,
  playerLeitlinie: {
    redLines: string[]; // Non-negotiable demands
    concessions: string[]; // Willing to give up
    notes?: string; // Free text context
  },
  negotiationState: {
    round: number;
    trust: number;
    playerPower: number;
  }
): Promise<CoalitionProposal> {

  const aiPrompt = `
You are simulating CDU/CSU coalition negotiators responding to SPD's Leitlinie.

## Current Proposal (from CDU):
Ministries: ${JSON.stringify(currentProposal.ministries)}
Policies: ${JSON.stringify(currentProposal.priorities)}

## SPD Leitlinie (Round ${negotiationState.round}):
Red Lines (Non-negotiable): ${playerLeitlinie.redLines.join(', ')}
Willing to Concede: ${playerLeitlinie.concessions.join(', ')}
Context: "${playerLeitlinie.notes || 'None'}"

## Negotiation Context:
- SPD Trust Level: ${negotiationState.trust}/100
- SPD Negotiation Power: ${negotiationState.playerPower}/100
- Rounds Remaining: ${5 - negotiationState.round}

## CDU Position:
- MUST have: Chancellery, Finance, Interior (high priority)
- Willing to negotiate: Medium/low power ministries
- Red lines: Cannot give up all high-power ministries

Generate a NEW proposal that:
1. Respects SPD's red lines IF their negotiation power is high (>65) OR trust is high (>70)
2. Accepts some concessions to show good faith
3. Maintains CDU core interests
4. Moves toward compromise (not identical to previous proposal)

Output as JSON:
{
  "ministries": { ... },
  "priorities": { ... },
  "cduComment": "2-3 sentence German response explaining changes"
}
  `;

  const aiResponse = await callOpenAI(aiPrompt);
  return aiResponse;
}
```

#### Round 2 Example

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

### Why This New Approach Works

1. **More Realistic**: Mirrors actual coalition talks (working groups propose, leadership decides)
2. **Strategic Depth**: Player must prioritize (can't demand everything)
3. **AI-Driven**: Leverages LLM strengths (generating coherent proposals vs. single demands)
4. **Cleaner UX**: One proposal per round (not fragmented demands)
5. **Meaningful Leitlinie**: Free text + checkboxes = player expression
6. **Progression Visible**: Each round shows % improvement toward player goals
7. **Tension Management**: Red lines create drama (will CDU accept or collapse?)

**Collapse Condition** (If player overreaches):
```
Runde 4: CDU rejects Leitlinie

"Die SPD-Forderungen sind nicht akzeptabel. Wir können
nicht alle Hochleistungsministerien abgeben und gleichzeitig
unsere Politikprioritäten aufgeben. Verhandlungen gescheitert."

[Verhandlungen neu starten] [Minderheitsregierung] [Spiel beenden]
```

---

## Summary of Changes to Implement

### High Priority (Must Address for MVP)
1. ✅ **Dynamic Coalition Calculation**: Works for any election, not just 2025
2. ✅ **Ministry Ordering**: Drag-and-drop or numbered priority (1st, 2nd, 3rd...)
3. ✅ **Policy Priority Budget**: 350 points total, forces trade-offs
4. ✅ **Promise Detail Mix**: 3-5 concrete + abstract promises per party
5. ✅ **Ministry Power Tiers**: High/Medium/Low power, affects allocation
6. ✅ **Power-Weighted Allocation**: SPD gets ministries by power budget, not just count
7. ✅ **SPD Wing System**: Seeheimer vs. Forum DL21 vs. Parlamentarisch-Links
8. ✅ **Public Popularity**: Add to Politician interface for future election module
9. ✅ **Reworked Multi-Round Negotiation**: Full proposals + Leitlinie system

### Medium Priority (Nice to Have, Can Defer)
- Detailed trackable promise fulfillment (check action cards against promises)
- CDU wing system (Wirtschaftsflügel vs. Sozialausschüsse)
- Advanced chemistry visualization (network graph)

### Questions for CEO Approval

1. **Ministry Ordering UI**: Prefer drag-and-drop or numbered dropdowns?
2. **Policy Budget**: 350 points OK, or different number?
3. **Promise Count**: 3-5 promises per party enough, or want more?
4. **Leitlinie Complexity**: Simple checkboxes or add more advanced options (ministry swaps, policy sliders)?
5. **Negotiation Rounds**: 3-5 rounds OK, or fixed number (e.g., always 5)?

---

**Next Steps:**
1. CEO reviews this response document
2. CEO approves/modifies proposed changes
3. CTO updates main spec document with approved changes
4. Commit final spec to branch
5. Hand off to Antigravity for implementation

**ETA for Spec Finalization:** Awaiting CEO feedback (you!)
