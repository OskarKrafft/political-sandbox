# Research Request: Bundestagswahl 2025 Data

**For:** Gemini Research Agent
**Purpose:** Gather real-world data for Coalition Formation Module
**Date Requested:** December 27, 2025

---

## Research Questions

### 1. Election Results (February 23, 2025)

**Primary Question:** What were the official results of the Bundestagswahl held on February 23, 2025?

**Required Data:**
- Party-by-party seat distribution in the Bundestag
- Vote percentages (Zweitstimme)
- Total number of Bundestag seats (including Überhangmandate)
- Threshold parties (which parties cleared the 5% threshold?)

**Format Needed:**
```json
{
  "electionDate": "2025-02-23",
  "totalSeats": 736,
  "results": {
    "SPD": { "seats": ???, "percentage": ??? },
    "CDU/CSU": { "seats": ???, "percentage": ??? },
    "GRÜNE": { "seats": ???, "percentage": ??? },
    "FDP": { "seats": ???, "percentage": ??? },
    "AfD": { "seats": ???, "percentage": ??? },
    "LINKE": { "seats": ???, "percentage": ??? },
    "BSW": { "seats": ???, "percentage": ??? }
  }
}
```

---

### 2. Coalition Formation (Post-Election)

**Primary Question:** Which coalition was actually formed after the 2025 Bundestagswahl?

**Required Data:**
- Coalition parties (e.g., "SPD + CDU/CSU" or "CDU + Grüne + FDP")
- Leading party (which party got Chancellor?)
- Coalition agreement highlights (top 3-5 policy priorities)
- Ministry assignments (which party got which ministries?)

**Format Needed:**
```json
{
  "coalition": {
    "parties": ["???", "???"],
    "leadingParty": "???",
    "chancellor": "??? (Name and Party)",
    "viceChancellor": "??? (Name and Party)",
    "priorities": [
      "Policy area 1",
      "Policy area 2",
      "Policy area 3"
    ],
    "ministries": {
      "Kanzleramt": "???",
      "Finanzen": "???",
      "Inneres": "???",
      "Auswärtiges": "???",
      "Wirtschaft": "???",
      "Verteidigung": "???",
      "Justiz": "???",
      "Arbeit": "???",
      "Gesundheit": "???",
      "Verkehr": "???",
      "Umwelt": "???",
      "Bildung": "???",
      "Familie": "???"
    }
  }
}
```

---

### 3. Party Positions and Preferences

**Primary Question:** What were the political positions and ministry preferences of each party in 2025?

**Required Data (For Each Party):**
- Left-Right alignment score (0 = far-left, 100 = far-right)
- Preferred ministries (which ministries does each party typically prefer?)
- Key policy positions (economy, climate, social policy, security, foreign policy)

**Format Needed:**
```json
{
  "parties": {
    "SPD": {
      "alignment": ??? (0-100 scale, where 50 is center),
      "preferredMinistries": ["Arbeit", "Soziales", "Gesundheit"],
      "policyPositions": {
        "economy": "social market economy, minimum wage",
        "climate": "renewable energy, climate neutrality by 2045",
        "social": "strengthen welfare state, pension security",
        "security": "multilateral cooperation, strong EU",
        "foreign": "transatlantic partnership, European integration"
      }
    },
    // Repeat for CDU/CSU, Grüne, FDP, AfD, Linke, BSW
  }
}
```

---

### 4. Coalition Negotiation Context

**Primary Question:** What were the coalition negotiation dynamics after the 2025 election?

**Required Information:**
- Which coalitions were considered but rejected?
- Why was the final coalition chosen? (political reasons, seat mathematics)
- Were there any notable negotiation challenges or controversies?
- How long did coalition negotiations take?

**Format:** Narrative summary (2-3 paragraphs)

---

### 5. Historical Coalition Precedents (Bonus Data)

**Primary Question:** What are the historical patterns of German coalitions (1949-2025)?

**Required Data:**
- List of all federal coalitions formed (e.g., "SPD-FDP (1969-1982)")
- Most common coalition types (Große Koalition, Ampel, Jamaica, etc.)
- Which parties have never formed coalitions together?
- Typical ministry distributions (e.g., "Finance usually goes to junior partner")

**Format:** Structured list or table

---

## Data Quality Requirements

**Verification:**
- Cross-reference multiple sources (Bundeswahlleiter, major news outlets)
- Use official government sources where possible
- Note any discrepancies between sources

**Accuracy:**
- Exact seat numbers (not approximations)
- Correct party names (official designations)
- Accurate ministry names (Bundesministerium für...)

**Completeness:**
- Cover all parties that cleared the 5% threshold
- Include all 13 federal ministries
- Provide both Zweitstimme percentages and seat counts

---

## Delivery Format

**Please provide:**
1. JSON data files (copy-pasteable into TypeScript)
2. Narrative summaries where requested
3. Source citations (URLs or references)
4. Date of data retrieval
5. Any important caveats or uncertainties

**Example Output Structure:**
```
## 1. Election Results
[JSON data]
Sources: [Links]

## 2. Coalition Formation
[JSON data + narrative]
Sources: [Links]

## 3. Party Positions
[JSON data]
Sources: [Links]

## 4. Coalition Context
[Narrative summary]
Sources: [Links]

## 5. Historical Precedents
[Structured data]
Sources: [Links]
```

---

## Timeline

**Needed by:** As soon as possible (blocking Phase 2 implementation)

**Priority:** HIGH (affects MVP game start state)

---

## Notes

- If any data is not yet available or uncertain, please indicate this clearly
- If the 2025 election results are still preliminary, note this
- If coalition formation is still ongoing, provide latest status

**Thank you!**
