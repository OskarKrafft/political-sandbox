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

## 7a. October 26: the new depth, measured again, and access

Two days added EU legislation, trade and energy, Länder and municipal budgets, norm-breaking, civil society, public broadcasting and a calibrated electorate. Re-measured with the same script on the same path (seed 42, desktop 1440 × 1000 and phone 390 × 844):

| | October 25 | October 26 |
|---|---:|---:|
| Month 1 at "Einfach": words | 650 | 650 |
| Month 1 at "Einfach": controls | 49 | 50 |
| Month 1 at "Einfach": screens (desktop / phone) | 2.7 / 6.3 | 2.7 / 6.4 |
| Month 1 at "Fortgeschritten": words | 1,125 | 1,123 |

The depth does not reach a newcomer's first month: it appears when the world makes it matter. The briefing's "Im Blick" names a trade dispute or an energy shock that has not faded, Länder and municipal budgets under stress, a broadcaster that lost its independence or its audience, and norm-breaking — the player's own or a rival's — only once they are unusual; four situational lessons ("Zur Lage", apart from the course of ten) explain a shock, stressed budgets, a power question and the EU's procedure the first time one arises.

**Access (11.5, criterion 5):** axe-core on the whole path found no violations up to the first month; there, one contrast failure at "Einfach" and 24 at "Fortgeschritten" (small text in primary and success on their own light tints, 4.1–4.2 against 4.5), no `main` landmark, a nested `aside` and content outside landmarks; on the team screen, a heading level skipped. Fixed: the light theme's primary, success, warning and destructive are darker (Ja-Blau #1D58BF, success #1A6B3C, warning #855400, Nein-Rot #B52C37), the cockpit has one `main`, the situation at a glance is a region and a lesson a note, the team screen's cards are second-level headings. Now clean in the light and the dark theme, with reduced motion, on every screen of the path and in every area of the cockpit; `e2e/accessibility.spec.ts` keeps it so. What axe cannot judge — keyboard flow through a term, a screen reader through the talks — stays for observed tests.

## 7. Later the same day: delegation, built and measured

The last open item above was built first, because the vision names it twice: pillar 8 ("stay high-level (delegate to advisers, play cards, read the briefing)") and 9.1 ("Delegation and useful summaries should reduce repetitive administration while preserving strategic control"); pillar 10 asks that "a newcomer following advisers" has "a coherent way to play".

**What it is.** "Den Beratern übergeben" beside ending the month: how long (3, 6, 12 months at most) and whether own bills may go in. Each month the advisers use the player's three budgets separately — the best recommended card that more speaks for than against, a draft to a goal with a majority today, one talk for a bill a decider rejects — and the Game Master answers for the other actors as on any month. They hand back where the player's judgement is needed: a political decision or a challenge for the chair, a failed bill of the player's, a goal first reached, a shock, the coalition below 35 or down 10, the members near the statute's threshold, six months to the election. The digest leads with the reason, then the four headline numbers, then each month (the advisers' moves, goals reached or slipped, laws and events). Every move is the player's own move in the log; replays are exact.

**Measured over whole terms** (rules only, seeds 42, 7, 4, 11; the three suggested goals; at each political decision the first choice, for both players):

| | Idle player | Advisers |
|---|---:|---:|
| SPD in the polls at the election | 13.1–13.8 % | 19.0–19.9 % |
| Approval of the government | 16.5–19.1 | 27.4–32.7 |
| Members | 54.5–58.9 | 70.3–74.3 |
| Coalition stability | 35.8–42.4 | 48.8–55.1 |
| Own bills enacted / failed | 5 / 11–15 | 14–26 / 6–11 |
| Goals met (of 3) | 1 | 1 |
| Hand-backs per term | — | 27–34 (decisions 15–18, failed bills 5–11, goals 2–3, crises 1–3, the election, the end) |

A month takes about one second of computation without a model; on the screen, two months with the browser took four seconds.

**Against the vision:**

- *Delegation reduces administration (9.1):* a term of 55 months comes back to the player 27–34 times instead of 55 month ends and every move; half of the returns are political decisions, which stay the player's by design. The first version returned 36–40 times, mostly because a bill had passed — good news that needs no judgement — and a goal near its threshold flipped back and forth; both now go into the digest instead.
- *Strategic control (9.1):* the player sets the goals the advisers follow, the span and whether own bills may go in, and takes every political decision. Whether the advisers may take such decisions by a standing instruction is the owner's call (today: never).
- *A player directing at a high level can pursue their goals (11.5, criterion 3):* pursue, yes — every number moves the player's way, and the SPD ends six points higher. Reach, no — the advisers get within a point of 20 % and reduce the housing pressure to 0.68–0.78 against a target of 0.5. The heuristic they act on (G28) does not plan across months; that, not delegation itself, is the next limit.

**Open:** whether players trust it and whether the digest keeps them oriented (observed playtest, G27); advisers who plan (G28, M3); the owner's thresholds for handing back.
