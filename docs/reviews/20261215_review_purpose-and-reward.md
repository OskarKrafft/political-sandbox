# Review: does every element and action have a purpose? (December 15, 2026)

Owner's question (December 15): *"Hat jedes Element, jede Aktion einen Purpose? Ist es nachvollziehbar, meaningful, difficult yet rewarding? Gibt es unnecessary clicks?"*

**Method.** The lead played a fresh SPD game (seed 42, production build, no model) on a 1440 px desktop and a 390 px phone: the opening, two months of the running game, every tab and Analyse view, counting the clicks to each move and every interactive element on Lage. Self-play measured difficulty: the SPD over 48 months, seeds 42 and 7, once always taking the first option of every political decision and once always the last (`playtest/selfplay.ts`). Onboarding (start page, election night, guided start, tour, goals) was checked by the thread "Check game is ready for playtesting" at the same time and is not repeated here.

## Verdict

Almost every element has a purpose and can be traced to the world: every number explains itself, every gate names its decider, every option shows the vote it leads to. The game is **meaningful** (one decision per month changes how many of your laws pass: 5 against 19 enacted in four years at seed 42) and **difficult** (no strategy keeps the government's approval: 43 → 17–21 in every run). It is **not yet rewarding where the player looks first**: the five numbers at the top end the term where they started, whatever the player did. And **Lage shows too much**: about 90 interactive elements and 12 phone screens, where the concept art (board 2) shows two decisions, what runs in the background, this week and the press.

| Question | Verdict | Evidence |
|---|---|---|
| Purpose | Mostly yes | Every card, option, gate and number has a cause the player can open (Warum?, gate notes, „Was hilft“). Exceptions below. |
| Understandable | Mostly yes | Plain reasons since `fix/plain-reasons`; the card's facts still read as model values („Regulierungsstärke 0,4 → 0,5 Index 0–1“). |
| Meaningful | Yes, for laws and the coalition | Political decisions change the term: own bills enacted 5 vs 19 (seed 42), 15 vs 8 (seed 7); coalition stability at the end 28 vs 57 (seed 42). |
| Difficult | Yes | Approval falls from 43 to 17–21 in all four runs; 6–17 own bills fail per term. |
| Rewarding | Partly | Milestones and the month's „Gesetzgebung“ lines reward laws. The SPD's poll ends within ±0.7 points of the start in every run (peak 21–22 in between), so the KPI strip shows no lasting gain for a strong term. |

## Self-play: four years, best and worst choice

| Run | SPD poll (range, end) | Approval (range, end) | Stability (end) | Own bills enacted / failed | Milestone points |
|---|---|---|---|---|---|
| seed 42, first option | 16.9–21.7, **17.6** | 20.9–43.5, **20.9** | 56.5 | **19** / 6 | 280 („Eine Ära“) |
| seed 42, last option | 17.3–21.1, **17.3** | 17.7–43.6, **17.7** | 27.6 | **5** / 16 | 155 |
| seed 7, first option | 16.4–21.3, **16.9** | 16.8–43.4, **16.8** | 49.0 | 8 / 17 | 180 |
| seed 7, last option | 17.4–20.8, **17.7** | 20.0–43.5, **20.0** | 53.7 | 15 / 8 | 230 |

The advisers play the cards in every run; only the political decisions differ. Choices matter for laws, stability and milestones, and the option order carries no hidden „right answer“ (first wins at seed 42, last at seed 7). Public standing does not follow: a term with 19 laws ends at the same poll as a term with 5. That is the main gap between *difficult* and *rewarding* (gap G58).

## Unnecessary clicks and duplicates found

| Where | Finding | Status |
|---|---|---|
| Analyse › Chronik | Every entry was invisible (opacity 0: the `motion-safe:` variant of a custom animation generated no CSS). The tab looked empty. | **Fixed** |
| Lage (desktop) | The free team was listed twice side by side: „Aufträge an dein Team“ in the move and „Dein Team im Dienst“ beside it (20 buttons for 10 people). | **Fixed**: once per screen size (the rail on wide screens, the list in the move on narrower ones) |
| Lage after a card | The played bill was confirmed four times: Jetzt entscheiden, Dein Gesetz, „Gespielt“, „Eingebracht“. | **Fixed**: „Eingebracht“ is dropped for the played bill; „Gespielt“ names the next step |
| Opposition motions | Every option named only its cost; all three ended „abgelehnt“ without saying why the choice still matters. | **Fixed**: each option names who stays calm and who takes offence; a line says when the motion fails (or passes) either way |
| Month report | „Medienecho (+0,6)“ did not say which story. | **Fixed**: „Medienecho zu „Gesetz für gemeinnützigen Wohnungsbau eingebracht“ (+0,6)“ |
| Lage, overall | ~90 interactive elements, ~12 phone screens: Büroleiterin, three adviser cards, team grid, the full menu of 15 cards (repeating the advisers' three), Lagevortrag, findings, calendar, team, legacy, polls. The concept's Lage has two decisions, „Das läuft gerade“, this week, one team proposal, the press. | Open (G53): move the full menu and the team grid out of Lage (Vorhaben for bills, Team for assignments), keep two decisions and one proposal |
| Opening | 18 clicks from „Regierung bilden“ to the first month (election night 7, talks 3, cabinet 2, goals 2, level and tour 4). | Handed to the onboarding thread |
| Büroleiterin field | „KI-Verbindung testen“ and „Modelle wählen“ sit in the month's move; they are settings. | Open: show them only after a failed call (the owner asked for the test after a silent failure, so it stays reachable) |
| Card list | „Prognose“ costs a click per card while the advisers' cards show the forecast inline. | Kept on purpose: a forecast plays six months (~0.4 s each); the advisers compute theirs in a worker |
| Played card's facts | „Regulierungsstärke 0,4 → 0,5 Index 0–1“ reads as a model value. | **Done** (bills since December 16; talks, motions, bargains, the term's record and the log since December 22): an abstract scale in words, the numbers on tap |

## What carries

- Every number opens its causes (Warum?), every gate its decider, every failure a lever („Was hilft“).
- Team, Presse and Parteitag ask for decisions whose price is named (who takes offence, which outlet).
- The month report closes the loop: what you decided, what passed, why the numbers moved.
- Milestones and the „Vermächtnis“ card give long projects a visible goal.

## Recommendations, by weight

1. **Reward a good term in public standing (G58).** Check the opinion model's attrition and the `retro` (Regierungsbilanz) weight against the enacted laws: today laws reach the poll only through the media's echo of the moment. A plan for the model goes to the changelog first (calibration, determinism, self-play fingerprints change).
2. **Lage as board 2 (G53).** Two decisions, „Das läuft gerade“, this week, one team proposal, the press; the full card menu to Vorhaben, the team grid to Team.
3. **Say the card's facts in words** (the reason-words pattern for `playedEvent.facts`).
4. Model settings out of the move unless a call failed.
