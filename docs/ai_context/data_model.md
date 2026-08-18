# Data Model Specification — Progressive Politics Sandbox

> **This is the canonical data model contract.** All code — engine, UI, AI, and future modules — must follow these type definitions. The AI Agents must use exactly these types with exactly these fields. No inventing new attributes.

## CEO Decisions (Feb 2026)

- Two-tier policy system: 5 Clusters (gameplay) + 16 Fields (content)
- Politicians: qualitative profiles + popularity as only numeric stat
- No generic "resource bars" — structured political dimensions instead
- Media as narrative memory (log), not a score
- SPD internal factions tracked (Jusos, Seeheimer, Parlamentarische Linke)
- 1 action per round (action card)

---

## 1. Core Enums & Constants

### 1.1 Party

8 parties. Uppercase IDs everywhere. No lowercase, no `'greens'`.

```
'SPD' | 'CDU' | 'GRUNE' | 'FDP' | 'LINKE' | 'AFD' | 'BSW' | 'SSW'
```

Display names (for UI):

| ID | Display Name |
|----|-------------|
| SPD | SPD |
| CDU | CDU/CSU |
| GRUNE | Bündnis 90/Die Grünen |
| FDP | FDP |
| LINKE | Die Linke |
| AFD | AfD |
| BSW | BSW |
| SSW | SSW |

### 1.2 Ministry

17 ministries. German names.

```
'Bundeskanzleramt (BKAmt)' | 'Auswärtiges Amt (AA)' | 'Bundesministerium des Innern (BMI)' | 'Bundesministerium der Justiz und für Verbraucherschutz (BMJV)' | 'Bundesministerium der Finanzen (BMF)' | 'Bundesministerium für Wirtschaft und Energie (BMWE)' | 'Bundesministerium für Arbeit und Soziales (BMAS)' | 'Bundesministerium für Landwirtschaft, Ernährung und Heimat (BMLEH)' | 'Bundesministerium der Verteidigung (BMVg)' | 'Bundesministerium für Bildung, Familie, Senioren, Frauen und Jugend (BMBFSFJ)' | 'Bundesministerium für Gesundheit (BMG)' | 'Bundesministerium für Verkehr (BMV)' | 'Bundesministerium für Umwelt, Klimaschutz, Naturschutz und nukleare Sicherheit (BMUV)' | 'Bundesministerium für Forschung, Technologie und Raumfahrt (BMFTR)' | 'Bundesministerium für wirtschaftliche Zusammenarbeit und Entwicklung (BMZ)' | 'Bundesministerium für Wohnen, Stadtentwicklung und Bauwesen (BMWSB)' | 'Bundesministerium für Digitales und Staatsmodernisierung (BMDS)'
```

Each ministry has: `id`, `displayName`, `shortName`, `powerRating` (25|50|75), `policyFields[]`, `description`.

### 1.3 PolicyCluster (Gameplay Level — 5 clusters)

Used for: high-level strategic positioning.

| ID | Display Name |
|----|-------------|
| wirtschaft_arbeit_finanzen | Wirtschaft, Arbeit & Finanzen |
| klima_umwelt_infrastruktur | Klima, Umwelt & Infrastruktur |
| staat_gesellschaft_recht | Staat, Gesellschaft & Recht |
| bildung_zukunft_innovation | Bildung, Zukunft & Innovation |
| aussen_europa_verteidigung | Außen, Europa & Verteidigung |

### 1.4 PolicyField (Content Level — 16 fields)

Used for: manifesto positions, ministry responsibilities, AI prompting, event effects.

| PolicyField ID | Display Name | Cluster |
|---------------|-------------|---------|
| wirtschaftspolitik | Wirtschaftspolitik | wirtschaft_arbeit_finanzen |
| arbeits_sozialpolitik | Arbeits- und Sozialpolitik | wirtschaft_arbeit_finanzen |
| finanzpolitik | Finanzpolitik | wirtschaft_arbeit_finanzen |
| klima_energie | Klima & Energie | klima_umwelt_infrastruktur |
| umwelt_naturschutz | Umwelt & Naturschutz | klima_umwelt_infrastruktur |
| verkehr_infrastruktur | Verkehr & Infrastruktur | klima_umwelt_infrastruktur |
| wohnen_bauen | Wohnen & Bauen | klima_umwelt_infrastruktur |
| innenpolitik_sicherheit | Innenpolitik & Sicherheit | staat_gesellschaft_recht |
| migration_integration | Migration & Integration | staat_gesellschaft_recht |
| gesellschaft_familie | Gesellschaft & Familie | staat_gesellschaft_recht |
| gesundheit_pflege | Gesundheit & Pflege | staat_gesellschaft_recht |
| bildung_forschung | Bildung & Forschung | bildung_zukunft_innovation |
| digitales | Digitales | bildung_zukunft_innovation |
| europapolitik | Europapolitik | aussen_europa_verteidigung |
| aussenpolitik | Außenpolitik | aussen_europa_verteidigung |
| verteidigung | Verteidigung | aussen_europa_verteidigung |

### 1.5 Party Factions

#### SPD
| ID | Display Name | Political Orientation |
|----|-------------|----------------------|
| jusos | Jusos | Left / Youth / Progressive |
| seeheimer | Seeheimer Kreis | Center / Pragmatic / Pro-Business |
| parlamentarische_linke | Parlamentarische Linke | Traditional Left / Social Justice |

#### GRUNE
| ID | Display Name | Political Orientation |
|----|-------------|----------------------|
| gruene_jugend | Grüne Jugend | Left / Youth / Radical Ecological |
| realos | Realo-Flügel | Center / Pragmatic / Gov-Oriented |
| fundis | Linker Flügel (Fundis) | Left / Ecological Fundamentalism |

#### CDU/CSU
| ID | Display Name | Political Orientation |
|----|-------------|----------------------|
| junge_union | Junge Union (JU) | Conservative / Youth |
| mit | Mittelstands- u. Wirtschaftsunion (MIT) | Neoliberal / Economic / Deregulation |
| cda | Christlich-Demokratische Arbeitnehmerschaft | Social / Labor Rights / "Herz Jesu Marxisten" |

#### AFD
| ID | Display Name | Political Orientation |
|----|-------------|----------------------|
| junge_alternative | Junge Alternative (JA) | Far-Right / Youth / Extremist |
| der_fluegel | Der Flügel (Netzwerk)* | Völkisch / Nationalist / Far-Right |
| alternative_mitte | Alternative Mitte | National-Conservative / Economic Liberal |

#### LINKE
| ID | Display Name | Political Orientation |
|----|-------------|----------------------|
| linksjugend | Linksjugend | Socialist / Youth / Activist |
| fds | Forum Demokratischer Sozialismus (fds) | Reformer / Pragmatic / Gov-Oriented |
| akl | Antikapitalistische Linke (AKL) | Radical Left / System Opposition |
| bewegungslinke | Bewegungslinke | Activism / Extra-parliamentary |

### 1.6 Demographic Groups

Used for: Tracking distributional effects of the budget and policies.

```typescript
type DemographicGroup =
  | 'low_income'    // Bottom 20%
  | 'middle_income' // Middle 60%
  | 'high_income'   // Top 20% (Wealthy)
  | 'pensioners'    // 65+
  | 'youth'         // < 30
  | 'families'      // Households with children
  | 'rural'         // Rural population
  | 'urban';        // Urban population
```

---

## 2. Static Game Data (Immutable During Gameplay)

### 2.1 PartyIdentity
`id`, `displayName`, `corePhilosophy`, `factions[]`, `color`, `currentLeader`

### 2.2 PoliticianProfile
`id`, `name`, `party`, `faction`, `role`, `image`, `bio`, `strengths[]`, `weaknesses[]`, `popularity`

### 2.3 MinistryDefinition
`id`, `displayName`, `shortName`, `powerRating`, `policyFields[]`, `description`

### 2.4 PolicyFieldDefinition
`id`, `displayName`, `cluster`, `description`

### 2.5 ElectionManifesto
`partyId`, `electionId`, `year`, `slogan`, `positions` (Record<PolicyField, { summary }>)

### 2.6 ElectionResult
`totalSeats`, `majorityThreshold`, `results` (Record<Party, { seats, percentage }>)

---

## 3. Dynamic Game State

### 3.1 GameState (Top-Level)

```typescript
interface GameState {
  // Lifecycle
  gameStarted: boolean;

  // Time
  round: { number: 1-55, month: 1-12, year: 2025-2029, nextElectionIn: number, nextElectionDate: string };

  // Player Agency
  actionPlayed: boolean;                          // 1 action per round

  // Public Standing
  polls: Record<Party, number>;                   // Current %
  pollHistory: PollSnapshot[];                    // Time series
  mediaNarratives: MediaNarrative[];              // Narrative memory log

  // Leaders
  partyLeaders: Record<Party, PoliticianProfile>; // Current leader of each party

  // Internal Standing (SPD)
  factionApproval: Record<SPDFaction, number>;    // 0-100 per faction
  memberApproval: number;                         // 0-100 general base

  // Interparty Relationships
  partyRelationships: Record<Party, number>;      // Trust 0-100
  partyStates: Record<Party, PartyDynamicState>;  // Mood per party

  // Coalition & Government
  election: ElectionResult;
  coalition: CoalitionState | null;
  cabinet: CabinetAssignment[];
  agreement: CoalitionAgreement | null;

  // Budget & Economy
  budget: BudgetState;
  economy: EconomyState;

  // Active Module State
  negotiation: NegotiationState | null;

  // Events & Actions
  events: GameEvent[];
  hand: ActionCard[];
  campaignPromises: CampaignPromise[];
}
```

### 3.2 Key Sub-Types

- **PollSnapshot**: `{ round, date, results: Record<Party, number> }`
- **MediaNarrative**: `{ id, round, topic, trigger, reactions: { bild, taz, faz (each: sentiment, headline, summary) }, analystAssessment: { summary, publicImpact, factionImpacts } }`
TODO: we have to distinguish between ongoing media coverage that is based on social media feeds and traditional media as well as specific action cards that are played and cause a media reaction (e.g. current version of the press statement module). It has yet to be defined how frequent this state gets updated (e.g. every round etc.) and based on what inputs specifically. But we should lay the basis here in the data model.
- **PartyDynamicState**: `{ partyId, relationshipScore, aggressionModifier, patience, negotiationHistory[] }`
TODO: get rid of this aggression Modifier. I dont know what the point of it is. Relationship score, and negotiation history should be enough to determine the behavior of a party.
- **CoalitionState**: `{ isActive, partners[], leadingParty, playerRole, ministryAllocation, stability, governmentApproval }`
TODO: to me the distinction between the state where the player is in government vis-a-vis in the opposition is not well defined. I guess the state should capture the same metrics for both scenarios, but the way they are calculated and what they mean should be different. E.g. in government, the player can pass laws and budgets, while in opposition, the player can block laws and budgets. Also, certain states might be hidden from the player depending on whether they are in government or in opposition such as the internal negotiation history of the government.
- **CoalitionAgreement**: `{ id, parties[], signedAt, policyPriorities (per policy field and cluster), ministryAllocation, negotiationRounds, stabilityAtSigning }`
- **CabinetAssignment**: `{ ministry, politicianId, party, chemistry }`
- **BudgetState**:
  ```typescript
  {
    // 1. Fiscal Levers (Control Variables)
    totalBudget: number;           // in Mrd. €
    schuldenbremseActive: boolean;
    sondervermoegen: number;       // Remaining funds in Mrd. €

    // 2. Projected Impact (Estimated Causal Effects)
    // "What will happen to the economy if we pass this budget?"
    estimatedEffects: {
        gdpGrowthDelta: number;        // e.g. +0.2%
        inflationRateDelta: number;    // e.g. +0.1%
        unemploymentDelta: number;     // e.g. -0.1%

        // Distributional Impact (The "Who wins/loses" vector)
        giniChange: number;            // e.g. -0.01
        demographicWinners: DemographicGroup[];
        demographicLosers: DemographicGroup[];
        wealthEffectByGroup: Record<DemographicGroup, number>; // % wealth change estimate
    }
  }
  ```

- **EconomyState**:
  ```typescript
  {
    // The "State of the World" (State Vector) at start of round

    // Core Macro Indicators
    gdpGrowthRate: number;         // % (Annualized)
    inflationRate: number;         // % (Annualized)
    unemploymentRate: number;      // %

    // Trade
    yearlyImport: number;          // Mrd. €
    yearlyExport: number;          // Mrd. €

    // Sustainability Signals
    climateProgress: number;       // 0-100 (Where 100 = 1.5°C path)
    environmentalHealth: number;   // 0-100 index

    // Inequality Metrics
    giniCoefficient: number;       // 0.25 (egalitarian) - 0.60 (unequal)
    medianIncome: number;          // €/year
  }
  ```

- **CampaignPromise**: `{ id, party, priority, text, policyField, policyCluster, fulfilled }`
- **ActionCard**: `{ id, name, category, description, policyField, policyCluster, effects[] }` // TODO: How is the action card connected to a module such as the press statement module?
- **GameEvent**: `{ id, round, title, description, type, policyField, policyCluster, effects[] }` // TODO: How is the game event connected to a module such as the press statement module?

---

## 4. Module-Specific State (Coalition Negotiation)

- **NegotiationState**: `{ round, maxRounds, isActive, partnerId, currentOffer (ministries + policy priorities per cluster), trust, partnerMood, history[] }`
- **NegotiationPrepData**: `{ ministryPriority[], clusterPositions (ambition + guideline per cluster), leadNegotiators (per cluster), generalStrategy }`
TODO: Either build this out here in more detail or link to the respective module file @docs/modules/01_coalition_formation.md for a more detailed data model. What we need for this module going in is the: election results, current politicians and parties, their manifesto, a summary of the economy / world history for the Agents. What needs to be calculated in the module is the different coalition options. The player then negotiates (or not) with a partner or multiple partners. This can be automataded or done in a multi-round negotiation with the player. The parameters that the player needs to set in the beginning of a negotiation is: ministry allocation, policy priorities per cluster (or field). This is done in light of the relationship status between the partners, the players manifesto, the election results, the current state of the world and intra party dynamics. The negotiation can be done in a multi-round fashion where the player can make offers and counter-offers, or it can be done in a single-round fashion where the player makes a single offer and the partner either accepts or rejects it. The negotiation can also be done in a "hands-off" mode where the player sets the parameters and the AI negotiates the coalition on their behalf.

---

## 5. AI Data Contracts

### Media Simulation
- **Input**: pressRelease, locale, model, previousNarratives (last 3-5)
- **Output**: bild/taz/faz (headline + text + sentiment), analyst (summary + strengths + weaknesses + recommendation), impacts (publicApproval delta, factionImpacts, pollImpacts)

### Coalition Negotiation AI
- **Input**: partnerPersona, partnerState, playerPrep, currentOffer, electionResult, partnerManifesto
- **Output**: narrativeText, decision (accept/counter/walk_away), counterOffer?, mood, trustChange

---

## 6. File Structure

### Type Definitions: `lib/types/`
- `enums.ts` — Party, Ministry, PolicyCluster, PolicyField, SPDFaction
- `static-data.ts` — PartyIdentity, PoliticianProfile, MinistryDefinition, etc.
- `game-state.ts` — GameState and all dynamic sub-types
- `negotiation.ts` — NegotiationState, NegotiationPrepData
- `ai-contracts.ts` — AI input/output schemas
- `ui-view-models.ts` — DashboardViewModel
TODO: what is in the ui-view-models.ts file? I assume it is some kind of view model for the ui, but what does that mean in this context?

TODO: How does this file stracture scale to the whole game? I assume that currently the plan is to have one file per module, in this case the `negotiation.ts` that carries the data model for the coalition negotiation module. But what about the other modules such as the press statement module or other action cards that have a module behind it?

### Authored Data: `lib/game-data/`
- `parties.ts`, `politicians.ts`, `ministries.ts`, `policy-fields.ts`, `election-2025.ts`, `campaign-promises.ts`
