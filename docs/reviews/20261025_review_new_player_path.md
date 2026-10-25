# The new player's path: measured, and a first focus

**Date:** October 25, 2026
**Agent:** Claude Code
**Build:** `main` @ `701f40e` (before), `claude/funny-brahmagupta-5qoqyh` (after)
**Type:** Experience review against the product vision (pillar 8, pillar 10, Sections 9.1 and 11.5), with measurements
**Trigger:** the owner's short playtest of October 24 ("so much text, so overwhelming, so much to read and so many things to adjust"), read as one observation among the vision's criteria, not as the brief (owner: "operate from the product vision", "do not overindex on my immediate feedback")

---

## 1. Summary

The game is deep, and the vision wants that: "the complexity itself is not optional for the game". What it does not want is that a newcomer has to take the complexity in before playing: "Understanding the complexity is optional for the player" (pillar 8); "introduce concepts when they become relevant" and "prioritise decisions over undifferentiated statistics" (9.1); a newcomer makes a first deliberate choice "using the game's guidance" (11.5, criterion 1).

Measured on the path a newcomer takes, the build asked for the opposite: about 4,400 words and a 22-control form before the first month, and a first month of 931 words, 74 controls and four screens (nine on a phone), identical at the simple detail level. This review records the measurement and a first, deliberately small focus: the month at the simple level, a mandate of two decisions, and lessons by the chief of staff. The world, its rules and its depth are unchanged; the advanced and expert levels show what they showed.

## 2. Method

A Playwright script walked the path a newcomer takes on a production build without a model (seed 42): landing page, election night (five scenes), the Union's invitation, the mandate, the choice of who negotiates, the agreement, the team, the goals, the welcome (first option, "Einfach") and the first month at each detail level. Per screen it counted the words of visible text (all, and on the first screen), the visible controls and the adjustable ones (inputs, sliders, radios), and the page's length in screens; desktop 1440 × 1000 and phone 390 × 844. The month was also split by headings. The script lives in the session's scratchpad, like the live evaluations; it can be rebuilt from this description.

Limits: words and controls measure load, not understanding. Whether players orient, choose and enjoy is for observed playtests (G27); this review prepares them, it does not replace them.

## 3. Before

| Screen (desktop) | Words | On the first screen | Controls (adjustable) | Screens |
|---|---:|---:|---:|---:|
| Landing | 361 | 156 | 14 (3) | 2.0 |
| Election night, five scenes | 253–305 each | 205–257 | 4–6 | 1.0 |
| Invitation | 244 | 239 | 12 (3) | 1.1 |
| **Mandate** | 313 | 211 | **40 (22)** | 1.8 |
| Who negotiates | 61 | 61 | 4 | 1.8 |
| Agreement | 426 | 179 | 5 | 1.1 |
| Team | 343 | 227 | 44 (13) | 1.4 |
| Goals | 168 | 158 | 11 (1) | 1.2 |
| Welcome | 126 | 126 | 4 | — |
| **Month 1, "Einfach"** | **931** | 328 | **74** | **4.1** (phone 9.1) |
| Month 1, "Fortgeschritten" | 1,120 | 346 | 74 | 4.4 |
| Month report | 187 | — | 2 | 0.9 |

Before the first month's decision a newcomer read about 4,400 words — some twenty minutes — and the first decision with stakes of their own was a form: five ministries to order, five sliders against a budget, five guidelines, five negotiators, a strategy text, a line.

The first month at the simple level, by section: the header and ticker (137 words), two opposition motions as ballots (136; one of them with a single option, because the SPD refuses any AfD motion), the briefing (56), then the move: the chief of staff's "Ich möchte …" (68), three suggestions, a grid of eleven people with free assignments (57), and all eight actions laid out (about 240), beside a column with polls, the Bundesrat map and the team on duty.

Against the vision:

- **Orientation (9.1):** everything is introduced at once in the first month — motions, the Bundesrat, the team, the Game Master, the workshop and its capacity, the action menu. Nothing is introduced when it becomes relevant.
- **Decisions over statistics (9.1):** a motion without a choice was presented as a ballot; the full menu and the team grid repeated what the suggestions and the side column already offered.
- **Depth by choice (pillar 8; 11.5, criterion 3):** the simple level, the newcomer's default in the welcome, changed the first month by nothing (931 words either way).
- **First meaningful decision (11.5, criterion 1):** the mandate asked for 22 settings before the player had seen what any of them does. The owner's own aim for the redesign (October 14) was "die ersten Minuten sollen Spannung, Spaß und eine Geschichte bieten statt Formulare" — election night delivers that; the mandate fell back into a form.

## 4. What changed

Kept, by the owner's earlier decisions: the depth of the engine, election night first, the month opening with the decision ("Jetzt entscheiden"), every level above "Einfach" as it was.

1. **The month at "Einfach" leads the eye.** The advisers' three suggestions open the move; "Ich möchte …" follows; the team waits behind one line ("Aufträge vergeben", its results always shown) and the full menu behind another ("Alle 8 Aktionen ansehen"). The move's first sentence says where things are instead of explaining capacity.
2. **A motion without a choice is one line.** At every level a motion the SPD refuses anyway (a firewall) is no longer a ballot with a single option and no "Jetzt entscheiden"; the reason stays at the advanced level (the owner's October 15 rule — "stehen kleiner dahinter" — taken to its end).
3. **The chief of staff teaches one thing at a time** (`lib/game-engine/onboarding.ts`, `Lesson`): nine short lessons, each shown next to what it explains, the first time the situation makes it matter — the month's move, a waiting decision, the opposition's motions, the month report, the team as budget, "Ich möchte …", the workshop, the goals, the detail levels. At most one new lesson a month; "Verstanden" and "Keine Hinweise mehr". Presentation only: kept per browser, never in the save; months are counted from the first month the player acts.
4. **The mandate is two decisions.** "Das Ressort, auf das Sie bestehen" (the heavy ministries and those in the mandate, each with what it holds and its weight) and the negotiating line; the rest is the delegation's tried mandate, summarised in one sentence, and "Mandat im Detail anpassen" opens the full form as before.

## 5. After

| | Before | After |
|---|---:|---:|
| Month 1 at "Einfach": words | 931 | **650** |
| Month 1 at "Einfach": controls | 74 | **49** |
| Month 1 at "Einfach": screens (desktop / phone) | 4.1 / 9.1 | **2.7 / 6.3** |
| Month 1 at "Fortgeschritten": words | 1,120 | 1,125 (unchanged by design) |
| Mandate: controls (adjustable) | 40 (22) | **19 (15)** |
| Mandate: screens (desktop / phone) | 1.8 / 3.8 | 1.3 / 3.2 |

## 6. Open, in order of what the vision asks next

- **Observed playtests (G27):** newcomers on the new opening and month (11.5, criteria 1, 2 and 4); this review predicts, it does not establish, that the month is easier to read.
- **The team at formation** still asks 13 settings (44 controls); "Team vorschlagen" exists — a focus like the mandate's is the obvious next step.
- **The way in:** about 4,000 words still come before the first month (election night, the agreement's 426 words). The night is a story by the owner's decision; the agreement could lead with what it means for the player and fold its terms.
- **The month's remaining load:** the header's ticker and the side column (about 300 words together) are the same at every level.
- **Delegation (9.1, pacing):** "Delegation and useful summaries should reduce repetitive administration while preserving strategic control" — advisers who can carry out a month's routine on request would be the next step beyond showing less.
