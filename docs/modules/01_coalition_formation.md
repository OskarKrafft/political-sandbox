# Coalition Formation Module

**Status:** ✅ Ready for Implementation (Research data integrated)
**Priority:** Phase 2 - Week 1-2
**Estimated Effort:** 1-2 weeks
**Player Perspective:** You play as the SPD (Junior Partner in Grand Coalition)

---

## 1. Overview

**Purpose:** Form a post-election coalition government as the SPD and establish the political foundation for gameplay.

**Key Context:**
- **Player Party:** SPD (Fixed for MVP)
- **Player Role:** Vice-Chancellor & Finance Minister (Junior Partner)
- **Scenario:** Post-2025 Election ("Grand Coalition of Necessity")

**Trigger:**
- Round 1 (February 2025) - Start of game after Bundestagswahl 2025
- Election Result: CDU/CSU (208) + SPD (120) = 328 Seats (Majority > 316)

**Duration:** Single interaction session (~3-5 minutes player time for MVP)

**Exit Condition:** Coalition agreement signed → Return to Government Dashboard

---

## 2. User Flow (MVP - Simple & Fast)

### Flow Diagram
```
Election Results Screen (Feb 23, 2025 Results)
  ↓
Coalition Options (Restricted to Viable: GroKo)
  ↓
Player Confirms Grand Coalition (Only viable option)
  ↓
AI Negotiation (Mocked 2-3 seconds for MVP)
  ↓
Coalition Agreement Display ("Responsibility for Germany")
  ↓
Ministry Assignments (Pre-determined Logic)
  ↓
→ Government Dashboard (Role: Vice Chancellor, Finance Minister)
```

---

### Step 1: Election Results Screen

**Display:**
- **Title:** "Bundestagswahl 2025 - Ergebnisse"
- **Context:** "Die Ampel-Koalition ist gescheitert. Als SPD müssen Sie eine neue Regierung bilden."
- **Visual Style:** Classic "Sitzverteilung" (Hemicycle/Parliament Arch)
  - **Reference:** See `docs/assets/images/bundestag_hemicycle_example.png` (Bundestags-Halbkreis)
  - **Details:**
    - Dots representing individual seats
    - Colored by party (Left to Right: Linke, SPD, Greens, SSW, FDP/BSW, CDU, AfD)
    - **SPD highlighted** (pulsing or brighter opacity)
  - **Majority Indicator:** Text overlay "Mehrheit ab 316 von 630 Sitzen"

**Data (Official Final Result 2025):**
```typescript
{
  "CDU/CSU": { seats: 208, percentage: 28.5 },
  "AfD": { seats: 152, percentage: 20.8 },
  "SPD": { seats: 120, percentage: 16.4 }, // Player Party (Junior Partner)
  "GRÜNE": { seats: 85, percentage: 11.6 },
  "LINKE": { seats: 64, percentage: 8.8 },
  "SSW": { seats: 1, percentage: 0.2 },
  "BSW": { seats: 0, percentage: 4.98 },
  "FDP": { seats: 0, percentage: 4.3 }
}
// Majority needed: 316 (Total 630)
```

**User Action:** View results → Auto-advance after 3 seconds or click "Weiter"

---

### Step 2: Coalition Options Screen

**Display:**
- **Title:** "Regierungsbildung: Die Qual der Wahl?"
- **Context:** "Aufgrund der Brandmauer zur AfD (152 Sitze) und dem Scheitern von FDP/BSW ist nur **eine** stabile Regierung mathematisch möglich."
- **Coalition Cards:**

```
┌──────────────────────────────────────────┐
│ SPD + CDU/CSU (Große Koalition)          │
│ ──────────────────────────────────────   │
│ Sitze: 328 (52%) ✅ Mehrheit (>316)      │
│ SPD-Rolle: Vizekanzler (Juniorpartner)  │
│ Kanzler: Friedrich Merz (CDU)            │
│ Politische Nähe: Mittel (45/100)         │
│ Status: "Ehe der Vernunft"               │
│                                          │
│ [Verhandlungen beginnen]                 │
(Only viable option enabled for MVP)       │
└──────────────────────────────────────────┘

┌──────────────────────────────────────────┐
│ SPD + Grüne + SSW (Minderheit)           │
│ ──────────────────────────────────────   │
│ Sitze: 206 (33%) ❌ Keine Mehrheit       │
│ Status: Instabil / Nicht regierungsfähig │
│ [Gesperrt]                               │
└──────────────────────────────────────────┘
```

**MVP Logic:**
- Player is forced into the "Grand Coalition" path as it matches the historical scenario.
- Alternative options (Black-Green, etc.) are shown but disabled or marked "Impossible".

**User Action:** Click "Große Koalition" → Proceed

---

### Step 3: Coalition Confirmation

**Display:**
```
┌────────────────────────────────────────────┐
│ Koalitionsverhandlungen mit CDU/CSU?       │
│                                            │
│ Als SPD werden Sie:                        │
│  • Vizekanzler stellen                     │
│  • Ca. 45% der Ministerien erhalten        │
│  • Kompromisse mit CDU/CSU aushandeln      │
│                                            │
│ Erwartete SPD-Ministerien:                 │
│  - Auswärtiges (Foreign Affairs)           │
│  - Arbeit (Labor)                          │
│  - Gesundheit (Health)                     │
│  - ... (weitere nach Verhandlung)          │
│                                            │
│ [Verhandlungen beginnen]  [Zurück]         │
└────────────────────────────────────────────┘
```

**User Action:** Confirm → AI Negotiation

---

### Step 4: AI Negotiation (MVP - Fast/Mocked)

**Display:**
```
┌───────────────────────────────────────┐
│   Koalitionsverhandlungen laufen...   │
│                                       │
│   [=======>..................] 35%    │
│                                       │
│   Verhandlungsthema: Haushalt         │
└───────────────────────────────────────┘
```

**MVP Behavior:**
- Progress bar animates for 2-3 seconds
- Topics rotate: Haushalt → Klima → Soziales → Sicherheit
- Then reveals agreement

**AI Backend (OpenAI call):**

**Input:**
- SPD position (player party)
- Partner parties (e.g., CDU/CSU)
- Election results (seat distribution)
- Party preferences (from research data)

**AI Prompt:**
```
You are simulating coalition negotiations in Germany after the 2025 Bundestagswahl.

The SPD (??? seats) is negotiating with CDU/CSU (??? seats) to form a government.

Context:
- Total Bundestag seats: ???
- Combined coalition seats: ??? (??% majority)
- SPD role: Vizekanzler (junior partner, as CDU/CSU has more seats)

Generate a realistic coalition agreement following German political conventions:

1. Policy Priorities (rank as high/medium/low for each):
   - Wirtschaft (Economy)
   - Klima (Climate)
   - Soziales (Social Policy)
   - Sicherheit (Security)
   - Europa (Foreign/EU Policy)

2. Ministry Assignments (17 ministries total):
   - Kanzleramt: CDU/CSU (leading party)
   - Finanzen: Typically CDU/CSU or junior partner as trust signal
   - Distribute remaining ~15 ministries roughly 55% CDU, 45% SPD (by seat share)

   Consider party preferences:
   - SPD traditionally prefers: Arbeit, Soziales, Gesundheit, Außen
   - CDU/CSU traditionally prefers: Finanzen, Inneres, Verteidigung, Wirtschaft

3. Agreement Summary (2-3 sentences in German)

Output as valid JSON:
{
  "priorities": { "wirtschaft": "high", ... },
  "ministries": { "Kanzleramt": "CDU", ... },
  "summary": "Die Große Koalition fokussiert auf..."
}
```

**Output:** Coalition agreement JSON

**Future Enhancement:** Multi-round negotiation where player makes trade-offs

---

### Step 5: Coalition Agreement Display

**Display:**
```
┌──────────────────────────────────────────────────┐
│ Koalitionsvertrag unterzeichnet                  │
│ ────────────────────────────────────────────────│
│ Große Koalition: CDU/CSU + SPD                   │
│                                                  │
│ Regierungsstruktur:                              │
│  • Kanzler: CDU/CSU                              │
│  • Vizekanzler: SPD (Sie)                        │
│  • Koalitionsstabilität: 78% ●●●●●●●○○○         │
│                                                  │
│ Politische Schwerpunkte:                         │
│  • Wirtschaft: Hoch                              │
│  • Sicherheit: Hoch                              │
│  • Soziales: Mittel                              │
│  • Klima: Mittel                                 │
│  • Europa: Hoch                                  │
│                                                  │
│ Ministerien der SPD (7 von 17):                  │
│  ✓ Finanzen (Finance)                            │
│  ✓ Verteidigung (Defense)                        │
│  ✓ Arbeit & Soziales (Labor)                     │
│  ✓ Justiz (Justice)                              │
│  ✓ Umwelt & Klimaschutz (Environment)            │
│  ✓ Entwicklung (Development)                     │
│  ✓ Wohnen (Housing)                              │
│                                                  │
│ Ministerien der CDU/CSU (10 von 17):             │
│  • Kanzleramt, Inneres, Auswärtiges,             │
│    Wirtschaft & Energie, Verkehr,                │
│    Bildung & Familie, Landwirtschaft,            │
│    Gesundheit, Forschung, Digitales              │
│                                                  │
│ [Regierung bilden]                                │
└──────────────────────────────────────────────────┘
```

**User Action:** Click "Regierung bilden" → Transition to Dashboard

---

### Step 6: Transition to Government Dashboard (Role Check)

**Display:** Brief animation (1 second): "Regierung gebildet. Runde 2 beginnt..."

**State Updates:**
- GameState.coalition populated
- GameState.round.number = 2
- **Player Role set to: 'vice-chancellor'**
- **Ministries Unlocked:**
  - Finanzministerium (Lars Klingbeil - Key leverage!)
  - Verteidigungsministerium (Boris Pistorius)
  - Arbeitsministerium
  - Gesundheitsministerium
  - Justizministerium
  - Umweltministerium
- **Locked:** Kanzleramt (CDU), Wirtschaft (CDU), Inneres (CSU)

---

## 3. Data Model

### GameState.election (Input)

```typescript
election: {
  date: { month: 2, year: 2025 };  // Feb 23, 2025
  totalSeats: number;  // Total Bundestag seats (including Überhangmandate)
  results: Record<string, {
    seats: number;
    percentage: number;  // Zweitstimme percentage
  }>;
}
```

**Example (Real 2025 Data):**
```typescript
election: {
  date: { month: 2, year: 2025 },
  totalSeats: 630,
  results: {
    'CDU/CSU': { seats: 208, percentage: 28.5 },
    'AfD': { seats: 152, percentage: 20.8 },
    'SPD': { seats: 120, percentage: 16.4 },
    'GRÜNE': { seats: 85, percentage: 11.6 },
    'LINKE': { seats: 64, percentage: 8.8 },
    'SSW': { seats: 1, percentage: 0.2 },
    'FDP': { seats: 0, percentage: 4.3 }, // Scheitert an 5%
    'BSW': { seats: 0, percentage: 4.98 } // Scheitert an 5%
  }
}
```

---

### GameState.coalition (Output)

```typescript
coalition: {
  // Core coalition structure
  parties: string[];  // ['CDU', 'SPD']
  leadingParty: string;  // 'CDU' (most seats)
  playerRole: 'chancellor' | 'vice-chancellor';  // 'vice-chancellor' (SPD is junior)

  // Government positions
  chancellor: string;  // 'CDU'
  viceChancellor: string;  // 'SPD' (always player party for now)

  // Coalition agreement
  agreement: {
    priorities: Record<string, 'high' | 'medium' | 'low'>;
    summary: string;  // AI-generated summary
  };

  // Ministry assignments
  ministries: Record<string, string>;  // Ministry -> Party

  // SPD-specific data (player's ministries)
  spdMinistries: string[];  // List of ministries SPD controls

  // Coalition metadata
  stability: number;  // 0-100
  seatsTotal: number;  // Combined coalition seats
  seatPercentage: number;  // Coalition percentage of Bundestag
  startRound: number;  // Round when formed (usually 1)
};
```

**Ministry List (13 Federal Ministries):**
```typescript
const MINISTRIES = [
  'Kanzleramt',                   // Chancellery
  'Finanzen',                     // Finance
  'Inneres',                      // Interior
  'Auswärtiges',                  // Foreign Affairs
  'Wirtschaft & Energie',         // Economy & Energy (CDU)
  'Verteidigung',                 // Defense
  'Justiz',                       // Justice
  'Arbeit & Soziales',            // Labor & Social Affairs
  'Gesundheit',                   // Health
  'Verkehr',                      // Transport
  'Umwelt & Klimaschutz',         // Environment & Climate (SPD)
  'Bildung & Familie',            // Education & Family (Merged)
  'Landwirtschaft',               // Agriculture
  'Entwicklung',                  // Development
  'Wohnen',                       // Housing
  'Forschung & Raumfahrt',        // Research & Space
  'Digitales',                    // Digital Transformation
];
```

---

## 4. Game Mechanics

### Coalition Viability for SPD

**Algorithm:**
```typescript
function calculateSPDCoalitionOptions(
  electionResults: Record<string, number>,
  spdSeats: number
): CoalitionOption[] {
  const totalSeats = 630;  // From election.totalSeats
  const majorityNeeded = 316;  // Strict Majority (Article 63)
  const options: CoalitionOption[] = [];

  // Generate possible coalition using real 2025 logic
  const partners = ['CDU/CSU'];  // For MVP, hardcode valid options or logic
  // Real logic: Filter out AfD

  // Two-party coalitions
  for (const partner of partners) {
    const coalitionSeats = spdSeats + electionResults[partner];
    if (coalitionSeats >= majorityNeeded) {
      options.push({
        parties: ['SPD', partner],
        seats: coalitionSeats,
        seatPercentage: (coalitionSeats / totalSeats) * 100,
        viable: true,
        playerRole: spdSeats > electionResults[partner] ? 'chancellor' : 'vice-chancellor',
        policyAlignment: calculatePolicyAlignment(['SPD', partner]),
      });
    }
  }

  // Three-party coalitions (most common: Ampel, Kenya, Deutschland)
  const threePartyOptions = [
    ['SPD', 'GRÜNE', 'FDP'],    // Ampel
    ['SPD', 'CDU', 'GRÜNE'],    // Kenya
    ['SPD', 'FDP', 'LINKE'],    // R2G
    // Add more combinations as needed
  ];

  for (const combo of threePartyOptions) {
    const coalitionSeats = combo.reduce((sum, party) => sum + electionResults[party], 0);
    if (coalitionSeats >= majorityNeeded) {
      options.push({
        parties: combo,
        seats: coalitionSeats,
        seatPercentage: (coalitionSeats / totalSeats) * 100,
        viable: true,
        playerRole: determinePlayerRole('SPD', combo, electionResults),
        policyAlignment: calculatePolicyAlignment(combo),
      });
    }
  }

  return options.sort((a, b) => b.seats - a.seats);  // Sort by seats (descending)
}
```

---

### Ministry Assignment (Mathematical + Preferences)

**Algorithm:**
```typescript
function assignMinistries(
  coalition: { parties: string[]; seatsTotal: number },
  electionResults: Record<string, number>,
  partyPreferences: Record<string, string[]>  // From research data
): Record<string, string> {
  const ministries: Record<string, string> = {};

  // Step 1: Assign Chancellery to leading party (most seats)
  const leadingParty = coalition.parties.reduce((lead, party) =>
    electionResults[party] > electionResults[lead] ? party : lead
  );
  ministries['Kanzleramt'] = leadingParty;
  
  // Step 1b: Specific logic for 2025 Grand Coalition (Finance to Junior Partner)
  if (coalition.parties.includes('CDU/CSU') && coalition.parties.includes('SPD')) {
      ministries['Finanzen'] = 'SPD'; // Lars Klingbeil
      ministries['Inneres'] = 'CDU/CSU'; // CSU (Dobrindt)
  }

  // Step 2: Calculate seat-based quotas
  const quotas = coalition.parties.map(party => ({
    party,
    quota: Math.round((electionResults[party] / coalition.seatsTotal) * 16),  // 16 remaining
    assigned: 0
  }));

  // Step 3: Assign ministries based on preferences + quotas
  const remainingMinistries = [
    'Finanzen', 'Inneres', 'Auswärtiges', 'Wirtschaft & Energie', 'Verteidigung',
    'Justiz', 'Arbeit & Soziales', 'Gesundheit', 'Verkehr', 'Umwelt & Klimaschutz',
    'Bildung & Familie', 'Landwirtschaft', 'Entwicklung', 'Wohnen', 
    'Forschung & Raumfahrt', 'Digitales'
  ];

  // Priority 1: Give parties their top preferences (if quota allows)
  for (const ministry of remainingMinistries) {
    for (const { party, quota, assigned } of quotas) {
      if (assigned < quota && partyPreferences[party]?.includes(ministry)) {
        ministries[ministry] = party;
        assigned++;
        break;
      }
    }
  }

  // Priority 2: Fill remaining ministries by seat share
  for (const ministry of remainingMinistries) {
    if (!ministries[ministry]) {
      // Assign to party with unfilled quota
      const partyWithQuota = quotas.find(q => q.assigned < q.quota);
      if (partyWithQuota) {
        ministries[ministry] = partyWithQuota.party;
        partyWithQuota.assigned++;
      }
    }
  }

  return ministries;
}
```

**Party Preferences (Will be provided by Gemini research):**
```typescript
const PARTY_PREFERENCES = {
  'SPD': ['Arbeit & Soziales', 'Wohnen', 'Entwicklung', 'Umwelt & Klimaschutz'],
  'CDU': ['Finanzen', 'Inneres', 'Wirtschaft & Energie', 'Verteidigung'],
  'GRÜNE': ['Umwelt & Klimaschutz', 'Auswärtiges', 'Wirtschaft & Energie', 'Bildung & Familie'],
  'FDP': ['Finanzen', 'Justiz', 'Verkehr', 'Digitales'],
   // ... etc from research
};
```

---

### Coalition Stability Score

**Formula:**
```typescript
function calculateCoalitionStability(
  coalition: Coalition,
  agreement: CoalitionAgreement
): number {
  let stability = 50;  // Base

  // Factor 1: Majority size
  if (coalition.seatPercentage > 60) stability += 15;
  else if (coalition.seatPercentage > 55) stability += 10;
  else if (coalition.seatPercentage < 52) stability -= 10;

  // Factor 2: Policy alignment
  if (coalition.policyAlignment > 80) stability += 15;
  else if (coalition.policyAlignment < 60) stability -= 15;

  // Factor 3: Historical precedent
  if (isHistoricalCoalition(coalition.parties)) stability += 10;
  else stability -= 10;

  // Factor 4: Ministry distribution fairness
  const fairness = calculateMinistryDistributionFairness(coalition, agreement);
  stability += fairness * 10;

  return Math.max(0, Math.min(100, stability));
}
```

---

## 5. UI Components

### Required Components

**1. ElectionResultsChart**
- **Type:** Hemicycle (Parliament Arch) + List
- **Visuals:** 
  - 630 dots arranged in semi-circle
  - Party colors: Linke (Purple), SPD (Red), Green (Green), FDP (Yellow), CDU (Black/Turquoise), AfD (Blue)
  - Hover effects: Show seat count and percentage
- **Reference:** `docs/assets/images/bundestag_hemicycle_example.png`

**2. CoalitionOptionCard (Koalitionsrechner Style)**
- **Type:** Stacked Horizontal Bar
- **Visuals:**
  - Grey background bar = Total Seats
  - Colored segments = Coalition Partners
  - **Vertical Line:** Majority Threshold (316)
  - **Checkmark/Cross:** Viability indicator on the left
- **Reference:** `docs/assets/images/coalition_options_example.png`
- **Click Interaction:** Selects this option for negotiation

**3. CoalitionAgreementView**
- Government structure (Kanzler/Vizekanzler)
- Policy priorities
- SPD ministries (highlighted)
- Partner ministries (listed)
- Stability meter

**4. NegotiationLoadingScreen**
- Progress bar (0% → 100%)
- Rotating topics
- 2-3 second duration

---

## 6. Success Criteria

- [ ] User sees real 2025 election results
- [ ] System calculates viable SPD coalition options
- [ ] User can select coalition
- [ ] AI generates realistic agreement (or fallback works)
- [ ] Ministries assigned based on preferences + seat share
- [ ] SPD ministries clearly identified
- [ ] Player role (Kanzler/Vizekanzler) correctly determined
- [ ] Coalition data saved to GameState
- [ ] Transition to dashboard works
- [ ] Action cards filtered by SPD ministries

---

## 7. Implementation Checklist

### Data Model
- [ ] Add `election` to GameState (with real 2025 data)
- [ ] Add `coalition` to GameState
- [ ] Add party preferences data
- [ ] Update `parties` with alignment scores and preferences

### AI Module
- [ ] Create `lib/modules/CoalitionNegotiator.ts`
- [ ] Write SPD-focused negotiation prompt
- [ ] Implement AI call with fallback
- [ ] Test with different coalition combinations

### Game Mechanics
- [ ] `calculateSPDCoalitionOptions()` - Generate viable coalitions for SPD
- [ ] `assignMinistries()` - Mathematical + preference-based assignment
- [ ] `calculateCoalitionStability()` - Stability score
- [ ] Unit tests for all functions

### UI Components
- [ ] `ElectionResultsChart` with SPD highlight
- [ ] `CoalitionOptionCard` with role indicator
- [ ] `CoalitionAgreementView` with SPD/partner split
- [ ] `NegotiationLoadingScreen`

### Integration
- [ ] Round 1 triggers coalition module
- [ ] Coalition → Dashboard transition
- [ ] Action card filtering by SPD ministries
- [ ] Full E2E test

---

## 8. Future Enhancements

### Multi-Round Negotiation
- 3-5 rounds of back-and-forth
- Player makes concessions as SPD
- Partner parties have "red lines"
- Trade priorities for ministries
- Risk: Coalition talks collapse → minority government

### Dynamic Coalition Events
- Mid-game coalition renegotiation
- Partner party threatens to leave
- New election triggers

### Coalition Partner AI
- Partners make demands during gameplay
- SPD must maintain coalition stability
- Competing priorities between partners

---

## 9. Dependencies

**Blocking:** Gemini research data
- Real 2025 Bundestagswahl results
- Party preferences
- Historical coalition data

**Once research complete:** Implementation can proceed (Week 1-2 of Phase 2)

---

**Ready for Implementation. Research data integrated.**
