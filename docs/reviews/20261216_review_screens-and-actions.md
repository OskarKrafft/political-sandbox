# Review: is every screen up to speed, is every action meaningful? (December 16, 2026)

Owner's request (December 15, 23:34): *"Und bitte nochmal das Game überprüfen ob alles up to speed ist und jede Aktion meaningful ist. Put in a lot of effort."* The second audit after [the first one](20261215_review_purpose-and-reward.md): every screen against the approved concept art (`docs/concept-art/`, vision 9.4), every action for purpose, clarity, difficulty and reward, no unnecessary clicks, and a design that explains itself without tutorial layers.

**Method.** A production build (no model, so the rules play every part the Game Master would) with nine game states from self-play (SPD seed 42: start, month 8 with a decision, month 9 with a party-conference motion, months 9, 20 and 40, the end of the term; the Greens at months 3 and 6). Every tab and sub-view photographed on a 390 px phone and a 1440 px desktop, plus the dialogs (month report, TV interview, party conference, decision card) and the daily challenges; an overflow probe flagged anything wider than the screen. Each finding was checked against the engine before it was called a bug. The start and the formation were reworked at the same time by the onboarding thread (PR #66) and are not repeated here; Lage's decision card, "Was ansteht" and the team proposal were reworked by the Lage thread.

## Verdict

| Question | Before | After this pass |
|---|---|---|
| Up to speed with the concept art | Lage, Kalender, Team, Presse and Parteitag in the new look; Vorhaben, Analyse and the month report still partly the old panels | Vorhaben as the concept's list (one row per bill, details in the row); Analyse's chart and Chronik in the new look. Open: Analyse's sub-tabs differ from the concept (below) |
| Every action meaningful | Mostly; dead ends in Team (warnings without a move, an empty office without a way to fill it) and in the daily challenge (talks that change nothing, at full price) | Every warning and every empty seat leads to a move; idle talks step aside |
| Understandable | Several screens contradicted each other or the procedure: the calendar a month later than Lage, an objection law described as needing the Länder's consent, two different delegate counts side by side, "knapp" for a bill 332 votes short | One month convention, one outlook word, one count, the right procedure everywhere |
| Difficult yet rewarding | The month report hid a failure in neutral grey and cheered "Es geht voran" after it; routine noise drowned the moves that mattered | A failure reads as one and is named; success is named; routine collapses |
| Unnecessary clicks | Vorhaben repeated the whole legislation panel under both views; the Chronik was one flat 8,000 px list | Each thing once; the Chronik opens three months, older on demand |

## Fixed in this pass

| Screen | Finding | Fix |
|---|---|---|
| Vorhaben | The full legislation panel under both views (government and party); the status twice ("gescheitert gescheitert"); stage labels clipped; a bill at 149 of 481 votes called "knapp"; the party view's own-move box stretched to full height | One row per bill: where it stands (or where it failed) and one outcome word from the gate's missing votes (`bill-outlook.ts`: Mehrheit / knapp / keine Mehrheit / blockiert; "knapp" within 5 % of the required votes or 3 votes). Details (who gains, Bundesrat map, voices, votes) open in the row; opposition motions, court and broadcasting once, under the government view. Lage's focus card uses the same word |
| Kalender | A bill's next vote one month later than on Lage; the party conference and the TV slot missing; weekly cabinet meetings and a holiday crowded "Was ansteht"; on the phone the term line's labels collided and overflowed | The engine's month convention (start + months − 1); party-conference vote, chair election and "Klartext um zehn" appear; routine entries stay in the month grid; the term line staggers its labels (desktop) or says the next state election in one sentence (phone) |
| Presse | "Satz der Woche" quoted a Jusos motion as the player's line; "Deine Auftritte" stayed empty after a TV interview played as a card | The line comes only from the player's own acts; appearances include the player's card and course stories |
| TV interview | The host said an objection law "braucht noch die Länder"; "&" read aloud; quotes nested in quotes; no word on what the answers do | Consent wording only for consent stages; "und" spoken; single quotes inside leads; the end card lists each answer's expected effect |
| Parteitag | "statt heute 406" next to "312 dafür" (forecast and today's count, unlabelled) | One sentence names the forecast; each option's effect compares the same final count |
| Monatsbilanz | A failed own bill in neutral grey; the chief of staff said "Es geht voran" after it without naming it; party members repeating the party line filled "Personen"; the notes said "haben die Regeln des Spiels entschieden (keine KI erreichbar)" | Failures in red with the bill's name; the chief of staff names what failed and what advanced; routine statements collapse into one line (dissent and statements on the player's bills stay); the note only when the Game Master played |
| Wording | "Grüne bringt ein", "1 Enthaltungen" | "Die Grünen bringen ein", "1 Enthaltung" |
| Team | Warnings named a risk with nothing to do (`teamWarnings` dropped the person); a vacant office was an empty box; the Nachwuchs note and a figure's background still spoke of real persons; sub-tabs scrolled out of sight on the phone; long names overflowed in Beziehungen | Each warning leads to the person ("Zu Haddad") or the wing ("Mit den Jusos reden"); a vacant office is filled from its tile or warning (new dialog: the party's best fits first, consequences before deciding); texts updated; sub-tabs wrap |
| Analyse | Poll chart: ticks 0/9/18/27, English decimals, a fake "Aktuell / seit 2024" header, no emphasis on the own party; Chronik as one flat list with "Runde N"; "Warum?" said "Runde 9"; "−0,0" gaps; the Greens' dot red | Ticks every 10 %, German decimals, the player's party strong and ringed, the others muted; Chronik by month; months instead of rounds; "±0,0"; colours from `PARTY_COLORS` |
| Atlas, Team › Struktur | An objection law (Einspruchsgesetz) counted like a consent law: "die Länder müssen zustimmen" | Counted as votes without objection against the threshold for an objection; an abstention is said to be no objection |
| Deine Bilanz | "−0,0 Punkte" for a balance that rounds to zero | "±0,0" |
| Einstellungen, Warum? | Long button labels overflowed on the phone | They wrap |
| Mehrheit des Tages | Four talks marked "Ändert heute an keiner Station etwas" offered at the same weight as the useful ones, each costing 3 points | Idle talks wait under "N weitere Gespräche ändern heute nichts" and return when the package makes them count |

## Open, by weight

| Where | Finding | Next step |
|---|---|---|
| Analyse | ~~The sub-tabs differ from the concept: Atlas has a world level and "Welt" is a second world view; Akteure, Warum? and Chronik are extra; "Zahlen" lacks the concept's economy and household cards~~ **Done the same day** (board 2e: Übersicht · Umfragen · Wirtschaft · Haushalt · Haushalte · Atlas, then Lagebild · Warum? · Chronik) | Later: Warum? as a drawer on any number rather than a tab |
| Vorhaben › Partei, Analyse › Akteure | ~~The same findings appear in both~~ **Done**: only in Vorhaben › Partei, with a link to the Lagebild | – |
| Deine Linie bis 2029 | Goals show model values ("Problemdruck … höchstens 0,5") | Say the target in words, like the failure reasons. **Done December 22** (goals, findings, briefing and the goal editor in words, the number on tap) |
| TV interview | "Kurs halten" states the party's ideal even when it contradicts the player's own bill (e.g. "mehr öffentliche Ausgaben" while the bill cuts) | Derive the answer from the bill's direction, not only from the party's ideal. **Done December 22** („Zum Gesetz stehen“; answers and statements on the bill's issue start from the bill) |
| Presse | Two ways onto TV: the card "Fernsehinterview geben" and the slot "Klartext um zehn"; without a model the headlines are the log's titles; the media-climate indicators look like sliders but are read-only | One TV door (the slot); authored headline templates; a read-only gauge. **One TV door and the read-only gauge done December 22** (the team's „Fernsehinterview“ goes into the slot's studio; the card became „Bilanz vorstellen“, a press conference). **Also December 22:** on a phone the headline no longer sits under the voice pill; one story per bill's campaigns; a campaign on an opposition motion is its author's story, not the government's |
| Month report | Still often three phone screens | Lead with the two lines that changed the month; the rest behind "Alles aus dem Monat". **Done December 22** (at „Einfach“ the player's sections and the lines that changed the month in front, the rest right below behind „Alles aus dem Monat“; campaigns on one bill in one line; phone 3,306 → 2,136 px). The party lines' bill descriptions in words since December 22 too |
| Mehrheit des Tages | On a desktop the right column stays empty and the levers sit below the fold | A two-column layout: track left, levers right. **Done December 22** for both daily challenges and the opposition's wedge in the game (track or coalition left and always in view, levers right; the bottom bar aligned with the content); the share control and the wedge's index rules speak in words („Verbindlichkeit viel höher“, „heute gering“), the numbers on tap |
| Atlas | Bundesrat tiles in low contrast on the dark map | Raise tile contrast. **Checked December 22** on a 390 px phone and a desktop: hatch, sage and labels read well since the softer map palette, so no change. Found instead: an objection law showed "69/35" (votes without objection against 35), which read as more than needed; it now counts the objection, „0/35 Stimmen für Einspruch“, in red when it fills |
| Engine | A vacant party chair stays vacant until the player fills it (self-play left it empty for months) | Decide whether a vacancy calls an extraordinary party conference |
| Late game | Month 40, the end of term and the era were only spot-checked | **Done December 22** on a 390 px phone with the month-40 and month-70 (second term) self-play saves: every tab without console errors; the agenda's lines and count add up (decisions with a default listed, muted); a simple Bundestag majority needs half of the yes and no votes plus one („nötig: 315“, not 481 against 480 no votes); Vorhaben shows the latest eight decisions (4,730 → 3,574 px); stage rules under their body; household names wrap; a vacant party chair first. Found: the 2029 election sits in September instead of January–March 2029 (G59, next) |
| Cosmetic | "Amir Haddad" in the game, "Amira Haddad" in the concept art | Align when the cast is next touched |

## What carries

- Every number still opens its causes, every gate its decider, every failure a lever.
- Screens now agree with each other: the same month for the same vote, the same word for the same outlook, the same count in the same dialog.
- Team, Presse and Parteitag ask for decisions whose price is named; the warnings now lead to the move that answers them.

## Checks

Typecheck, lint, Vitest (all files, including the new `bill-outlook.test.ts` and `AemterView.test.tsx`), the Game Master eval, the production build, Playwright 10/10, the month-turn benchmark and the self-play suite passed on the branch before the merge. The self-play fingerprints do not include texts, so the wording changes leave them unchanged.
