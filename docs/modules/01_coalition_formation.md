# Coalition Formation Module

**Status:** Draft - Ready for implementation after research data received
**Priority:** Phase 2 - Week 1-2
**Estimated Effort:** 1-2 weeks
**Player Perspective:** You play as the SPD

---

## 1. Overview

**Purpose:** Form a post-election coalition government as the SPD and establish the political foundation for gameplay.

**Key Context:**
- **Player Party:** SPD (always)
- **Player Role:** Depends on coalition - Could be Chancellor (if SPD leads) or Junior Partner/Vice Chancellor
- **Post-2025 Election:** SPD must negotiate with other parties to form viable coalition

**Trigger:**
- Round 1 (February 2025) - Start of game after Bundestagswahl 2025
- Round 48+ (if re-election event occurs)

**Duration:** Single interaction session (~3-5 minutes player time for MVP)

**Exit Condition:** Coalition agreement signed → Return to Government Dashboard

---

## 2. User Flow (MVP - Simple & Fast)

### Flow Diagram
```
Election Results Screen
  ↓
Coalition Options (SPD's possible partners)
  ↓
Player Selects Coalition
  ↓
AI Negotiation (Mocked 2-3 seconds for MVP)
  ↓
Coalition Agreement Display
  ↓
Ministry Assignments
  ↓
→ Government Dashboard (with unlocked actions based on SPD's ministries)
```

---

### Step 1: Election Results Screen

**Display:**
- **Title:** "Bundestagswahl 2025 - Ergebnisse"
- **Context:** "Die Ampel-Koalition ist gescheitert. Als SPD müssen Sie eine neue Regierung bilden."
- **Bar Chart:** Party seats (horizontal bars with party colors)
  - Sorted by seat count (descending)
  - **SPD highlighted** (player's party)
  - Majority line at 50%

**Data (Will be provided by Gemini research):**
```typescript
{
  "CDU/CSU": { seats: ???, percentage: ??? },  // TBD
  "SPD": { seats: ???, percentage: ??? },      // Player party
  "GRÜNE": { seats: ???, percentage: ??? },
  "AfD": { seats: ???, percentage: ??? },
  "FDP": { seats: ???, percentage: ??? },
  "LINKE": { seats: ???, percentage: ??? },
  "BSW": { seats: ???, percentage: ??? }
}
```

**User Action:** View results → Auto-advance after 3 seconds or click "Weiter"

---

### Step 2: Coalition Options Screen

**Display:**
- **Title:** "Mögliche Koalitionen für die SPD"
- **Player Framing:** "Sie verhandeln als SPD..."
- **Coalition Cards:** 3-6 viable SPD-led or SPD-partner coalitions

**Example Coalition Cards:**

```
┌──────────────────────────────────────────┐
│ SPD + CDU/CSU (Große Koalition)          │
│ ──────────────────────────────────────   │
│ Sitze: ??? (??%) ✅ Mehrheit             │
│ SPD-Rolle: Vizekanzler (Juniorpartner)  │
│ Politische Nähe: Mittel (65/100)         │
│ Historisch: Häufig (zuletzt 2018-2021)   │
│                                          │
│ [Diese Koalition bilden]                 │
└──────────────────────────────────────────┘

┌──────────────────────────────────────────┐
│ SPD + Grüne + FDP (Ampel-Neuauflage)     │
│ ──────────────────────────────────────   │
│ Sitze: ??? (??%) ❌ Keine Mehrheit       │
│ SPD-Rolle: Kanzler                       │
│ Politische Nähe: Hoch (82/100)           │
│ Historisch: Gescheitert 2024             │
│                                          │
│ [Nicht tragfähig]                        │
└──────────────────────────────────────────┘
```

**Calculation Rules:**
- **Viability:** Total seats > 50% Bundestag
- **SPD Role:**
  - If SPD has most seats in coalition → Kanzler
  - Otherwise → Vizekanzler (Juniorpartner)
- **AfD Exclusion:** No coalitions with AfD shown (cordon sanitaire)
- **Policy Alignment:** Distance calculation between party positions

**User Action:** Click viable coalition → Proceed to negotiation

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

2. Ministry Assignments (13 ministries total):
   - Kanzleramt: CDU/CSU (leading party)
   - Finanzen: Typically CDU/CSU or junior partner as trust signal
   - Distribute remaining ~11 ministries roughly 55% CDU, 45% SPD (by seat share)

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
│ Ministerien der SPD (6 von 13):                  │
│  ✓ Auswärtiges (Foreign Affairs)                │
│  ✓ Arbeit (Labor)                                │
│  ✓ Gesundheit (Health)                           │
│  ✓ Umwelt (Environment)                          │
│  ✓ Familie (Family)                              │
│  ✓ Justiz (Justice)                              │
│                                                  │
│ Ministerien der CDU/CSU (7 von 13):              │
│  • Kanzleramt, Finanzen, Inneres,                │
│    Verteidigung, Wirtschaft, Verkehr, Bildung    │
│                                                  │
│ [Regierung bilden]                                │
└──────────────────────────────────────────────────┘
```

**User Action:** Click "Regierung bilden" → Transition to Dashboard

---

### Step 6: Transition to Government Dashboard

**Display:** Brief animation (1 second): "Regierung gebildet. Runde 2 beginnt..."

**State Updates:**
- GameState.coalition populated
- GameState.round.number = 2
- Action cards filtered by SPD ministries (only actions available for ministries SPD controls)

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

**Example (will be replaced with real data):**
```typescript
election: {
  date: { month: 2, year: 2025 },
  totalSeats: 736,
  results: {
    'CDU': { seats: 220, percentage: 32.5 },
    'SPD': { seats: 180, percentage: 26.0 },
    'GRÜNE': { seats: 95, percentage: 14.0 },
    // ... etc (from Gemini research)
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
  'Kanzleramt',       // Chancellery (always leading party)
  'Finanzen',         // Finance
  'Inneres',          // Interior
  'Auswärtiges',      // Foreign Affairs
  'Wirtschaft',       // Economy & Climate
  'Verteidigung',     // Defense
  'Justiz',           // Justice
  'Arbeit',           // Labor & Social Affairs
  'Gesundheit',       // Health
  'Verkehr',          // Transport & Digital
  'Umwelt',           // Environment & Nuclear Safety
  'Bildung',          // Education & Research
  'Familie',          // Family, Seniors, Women, Youth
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
  const totalSeats = 736;  // From election.totalSeats
  const majorityNeeded = Math.ceil(totalSeats / 2);  // 369
  const options: CoalitionOption[] = [];

  // Generate all possible coalition combinations with SPD
  const partners = ['CDU', 'GRÜNE', 'FDP', 'LINKE', 'BSW'];  // Exclude AfD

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

  // Step 2: Calculate seat-based quotas
  const quotas = coalition.parties.map(party => ({
    party,
    quota: Math.round((electionResults[party] / coalition.seatsTotal) * 12),  // 12 remaining
    assigned: 0
  }));

  // Step 3: Assign ministries based on preferences + quotas
  const remainingMinistries = [
    'Finanzen', 'Inneres', 'Auswärtiges', 'Wirtschaft', 'Verteidigung',
    'Justiz', 'Arbeit', 'Gesundheit', 'Verkehr', 'Umwelt', 'Bildung', 'Familie'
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
  'SPD': ['Arbeit', 'Soziales', 'Gesundheit', 'Auswärtiges'],
  'CDU': ['Finanzen', 'Inneres', 'Verteidigung', 'Wirtschaft'],
  'GRÜNE': ['Umwelt', 'Auswärtiges', 'Wirtschaft', 'Familie'],
  'FDP': ['Finanzen', 'Justiz', 'Verkehr', 'Bildung'],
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
- Horizontal bar chart
- Party colors from GameState
- SPD highlighted (player party)
- Majority line at 50%

**2. CoalitionOptionCard**
- Display coalition parties
- Show SPD's role (Kanzler or Vizekanzler)
- Viability indicator
- Click to select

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

**Ready for Gemini research! Once data arrives, Antigravity can begin implementation.**
