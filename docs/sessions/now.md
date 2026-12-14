# Now

One page, always current. Every agent (Claude, Codex, ChatGPT …) reads this and `git log --oneline -20 origin/main` first and updates it before stopping. Last update: **December 13, 2026, Claude** (the majority builder and the daily challenge).

## Handoff (December 13, 2026, Claude)

**State.** PR #25 (the government answers opposition moves) and PR #26 (**the majority builder and "Mehrheit des Tages"**) are merged. PR #26 was merged on local checks with the owner's approval because GitHub Actions did not start (the account's billing blocks CI): Vitest 118 files, lint, types, Playwright 8/8 and the bench were green locally; no world mechanic changed, so self-play fingerprints are untouched. **While CI is blocked, run the full local checks before every merge.**

**Third slice (December 14): talks in the builder.** "Wen schickst du ins Gespräch?": one card per decider with the team's best free negotiator, its effect on the gates shown live, −3 points, at most two; held as ordinary talk assignments when the package goes in. Branches from now on: `feat/`, `fix/`, `chore/`, `docs/` + kebab-case (owner, December 14). The repo is public since December 14, so GitHub Actions runs again.

**Second slice (same day, own PR): "knapp" is a real risk.** The coalition committee now decides with each partner's *form on the day* (`legislation.dayForm` ±0.1, seeded per party and month, in every mode). The builder shows each tight coalition gate's chance as a meter and the package's odds ("Zitterpartie: 74 %", "im Schnitt 74"); the best package is chosen by expected score; the debrief and the share text say "🎲 Zitterpartie gewonnen/verloren". Tight Bundestag/Bundesrat gates are still certain in their month (G49).

**What changed for the player.** The owner asked for ambition, design and playability ("creative, out of the box"). Finding the majority is now the thing you do:
- **The builder** (`lib/game-engine/majority.ts`, `components/idea/MajorityBuilder.tsx`) replaces the three route cards of the idea mode. Share of the idea (100/75/50/25 %), concessions the naysayers want (`priceMenu`: the bargain search's own asks), and the whole procedure as a track of gates that turns green, amber ("knapp") or red as you tap. A sticky bar shows the verdict, the score and „Einbringen“. The routes are one-tap presets.
- **The score** (100 × enacted share, minus concessions, own red lines, a party conference that would not follow) counts only what the world later enacts; it never touches the world. Below zero is a Pyrrhic victory.
- **Mehrheit des Tages** (`lib/game-engine/daily.ts`, `lib/game-data/daily-challenges.ts`): one idea a day (no. 1 = December 13), seeded world, **no model calls** (free and fair), score card with 🟩🟥⬜ gates, the best package the board knew, a share text without spoilers and a streak (`lib/daily-results.ts`, browser only). Its card sits on the start page under the idea field.

**Next steps, by priority** (owner: "feel over breadth", "out of the box"):
1. **Owner's taste check on the phone:** the builder screen and the daily card (one ballot card each, live link after the merge). Then a quick persona check of the daily (Lena or Murat, ~$0.10).
2. **More moves in the builder** (G49): the party conference as a gate you can see; what the Länder want in the Bundesrat as offers of their own.
3. **"Knapp" in the chambers:** the coalition committee's day form and talks in the builder are done. Next: show who could tip a tight Bundestag/Bundesrat gate (named dissenters, a Land coalition at odds).
4. **Daily for the opposition:** a wedge or alliance puzzle ("Bring die Koalition ins Wanken") with the same board.
5. Earlier items still open: idea mode's plain-sentence blocker, rule-smith text leaks, court challenge and constructive vote of no confidence as moves (G48).

**How to test the new parts.** `npx vitest run lib/game-engine/majority.test.ts` (includes all 18 dailies solvable, ~6 s). e2e: `e2e/idea-mode.spec.ts` (fixed clock on December 13 → challenge no. 1, minimum wage).

## Earlier handoff (December 7, 2026, Claude → ChatGPT/Codex)

Claude's weekly budget is nearly spent; ChatGPT/Codex leads from here with the same rights (`AGENTS.md`, Decision rights). Start cold with this section, then `git log --oneline -20 origin/main`.

**State.** `main` is green after PR #22 (December 7); PR #23 (nearest pressure) is merged; PR #24 (strongest pressure) is merged; PR #25 adds the government's answers to the opposition's moves. Nothing is in flight: no open PRs from Claude, no uncommitted work, and branch `claude/project-thread-xf16kp` is merged. Vitest 730 tests, lint, types, e2e, perf: all green.

**Done recently (December 4).** Opposition as a full role, playable from the start page:
- Opposition situations are found in the world: wedge, firewall, alliance, Bundesrat, general debate, government crisis.
- Three opposition moves from month 1 (`lib/game-data/opposition-cards.ts`). They appear as big buttons under „Druck auf die Koalition“ at the top of „Dein Zug“ (`components/game/OppositionMoves.tsx`).
- The chain to a coalition break (`breakChain` in `lib/game-engine/opposition.ts`): what bothers the junior partner, then its satisfaction, then stability, then the exit threshold and an early election.
- „Streit in der Koalition“ in the month report, and a cockpit KPI for the junior partner's mood.
- The advisers weigh from the opposition's side (`adviserWeights`).
- Set vote lines stay set.
- The workshop names a rule already in the procedure („Regel herausnehmen“).
- A shorter way in: election night can be skipped from the countdown, the goal setup has a sticky start button, and the opposition tour has two steps.
- The persona harness can operate `<select>`.

**Persona quick checks (Selin, opposition).** Scores went 5 → 6 → 7 → 5 → 7 → 5 across checks 8–13 (digests in `docs/playtesting/personas/2026-12-04_*`). Check 13 shows the big buttons work: she played the wedge at once. Its 5/10 came from the workshop clash, which is fixed but not re-checked yet.

**Next steps, by priority** (vision Sections 3 and 11; owner: "feel over breadth"):
1. **Opposition motions bind half: done December 7 (calibration estimate).** Quick check 14 found the wedge bound 42 of 60 capacity and blocked Selin's own bill. Since December 7 `billCost` multiplies by `oppositionMotionShare` (0.5, `constants.ts`, a player setting) when the player is not governing: the Greens' wedge binds 21, the Linke's about 25, and a second bill fits. Self-play suite green (24/24). Open: whether seats should scale opposition capacity too; re-check with Selin in the next quick check.
2. **Numbers on the moves: done December 7.** The big buttons now carry the advisers' forecast („Gewinn und Preis“, reused from the cached `adviceFor` per state, so the moves add no extra computation). After a move, „Was dein Zug auslöst“ shows that same forecast for the move played. There is one limit: only moves among the advisers' top three get numbers. Since check 14, „Was dein Zug auslöst“ stands above the chain after a move (it had been below the fold). The chip colours were checked on December 7: in opposition the forecast inverts its metrics (`sign: −1` in `oppositionMetrics`, forecast.ts), so „+“ is always a gain for the player and green is right, also for „Unmut der SPD +2,7“.
3. **The way in: re-measured December 7 (quick check 15, Selin, $0.12, 6/10, [digest](../playtesting/personas/2026-12-07_2046/digest.md)).** The first decision now comes at step 12 (it was 13–14). The goal setup took one tap („Oppositionsarbeit beginnen“). She reached her goal. New finding: she decided the month's situations (an alliance vote with the Linke, „Dagegen – und laut“ on the budget) and ended each month without playing a move, so the big buttons further down never came into view. She said consequences come too late. Since December 7 the decided card says where the coalition stands now and links to the open move („Jetzt Druck machen: dein Zug ist noch offen ↓“). Quick check 16 (Selin, December 7, $0.11, 7/10, [digest](../playtesting/personas/2026-12-08_0025/digest.md)) confirms it: after the first situation she tapped „Jetzt Druck machen“ (step 13) and played the wedge at step 14. Her findings now: name after each move who it hits and who reacts („SPD reagiert“), mark the moves as escalation steps (Antrag → Spaltantrag → Krise → Bruch), and offer the next move right after the month report. Situation choices in opposition often forecast „Kaum messbare Wirkung“: a single vote moves the coalition by less than 0.1 in six months (measured: budget „Dagegen – und laut“ +0.08 pressure, an alliance vote −0.01). Since December 7 the choice that clearly presses most, compared with the others, is marked („Im Vergleich der meiste Druck auf die Koalition“, `strongestPressure` in forecast.ts), and an empty forecast in opposition explains why a single vote shows little. The numbers were not inflated (no metric deltas).
4. **Owner's ballot:** cards c12–c14 wait for his judgement. New screens he could judge are „Druck auf die Koalition“ on the phone and the election-night skip.
5. **Reactions to every move: started December 7.** The government answers the opposition's offer, wedge motion and Aktuelle Stunde the month after (`PartyAction.respond`, at most every 4 months per party): an unhappy SPD leaves the door open or shows sympathy for the motion, and the Union holds it against her; otherwise the SPD rebuffs. The Union strikes back at an attack. „Wer antwortet“ shows right after the move; the answer appears in the month report. Next: answers to the player's own bills, and other opposition parties joining or distancing themselves. The Game Master can already choose between the answers; its prompt could explain them. Quick check 17 (Selin, December 8, $0.12, 6/10, [digest](../playtesting/personas/2026-12-08_0134/digest.md)): she now plays a move every month (wedge, Aktuelle Stunde, again after the budget decision), and she saw „Wer antwortet: Die SPD wird nächsten Monat antworten …“. She still wants the reaction on the same screen rather than next month, a clearer path to the break (levels of escalation), and fewer tour pop-ups before the first decision („Zur Entscheidung“ twice). Fixed the same day: the tour's last button reads „Zur Entscheidung“ and goes there, and a tap on the spotlit element passes through to it.
6. **Opposition depth:** court challenge (Normenkontrolle) and the constructive vote of no confidence as moves (G48; rare in self-play, so low priority).
7. **Idea mode:** open items are the plain-sentence blocker at the top and the rule-smith text leaking to players. See the persona findings below.

**Known bugs and gaps.**
- G48 in `technical_debt.md`: coalition calibration is self-play-tuned, not fitted to history. A played wedge card does not count towards the wedge situation's cooldown. The break chain names pressures but not their size.
- Fixed December 7: in the first months „Was die SPD gerade stört“ read „noch nichts“ because no coalition group was below −0.02 yet. It now names the nearest pressure („noch kaum etwas; am ehesten …“, `breakChain.nearest`).
- The persona „would return“ score is noisy (±2 between identical builds). Read the findings, not the score.

**How to run and test.** Commands are in `AGENTS.md` §7. Additionally:
- Self-play suite, ~8 min: `npx vitest run --config vitest.playtest.config.ts` (24 targets). A display-only change does not need it; an engine change does.
- Fingerprints: `selfPlay({ party, seed: 3, months: 18 }).fingerprint` must stay unchanged for pure speed-ups and must change only for the parties you meant to change.
- Persona quick check (needs `OPENAI_API_KEY`): `PERSONAS=selin PERSONA_STEPS=28 PERSONA_BUILD=1 npm run playtest:personas`. Publish the digest with `node playtest/personas/run.mjs --render=playtest-output/personas/<dir> --publish`. In a sandbox behind a proxy, also set `NODE_USE_ENV_PROXY=1` and `NODE_EXTRA_CA_CERTS=<ca bundle>`. Obey the cost rules below.

## Direction (owner, December 3, 2026)

Treat Mehrheiten like a startup: move fast, user-centred, appealing design that keeps people playing and exploring political ideas — "a political vision machine" for young and older people across Germany, to understand where politics breaks and what is possible, and to have fun. The [product vision](../ai_context/product_vision.md) stays the benchmark. The AI lead decides and merges on green CI (`AGENTS.md`, Decision rights); the owner reviews later and gives taste through the [ballot](../playtesting/feedback-loop.md).

## Live

- Hosted on Vercel (owner's account, Hobby plan): latest `main` at https://political-sandbox-git-main-oskar-kraffts-projects.vercel.app/de (branch alias, follows every push). The link the owner first shared (`…-cvnseybmb-…`) is pinned to one old deployment: never use it for feedback. Branch previews: `political-sandbox-git-<branch-slug>-oskar-kraffts-projects.vercel.app`. Model routes need `OPENAI_API_KEY` in the Vercel project; keep Vercel Authentication on so the key is not open to the world. `maxDuration` must stay ≤ 300 on Hobby.
- Ballot cards take an optional `link` (https) that shows a „Live ausprobieren“ button: point it at the screen the card asks about.

## Model cost — read before any persona run (December 4)

The owner's OpenAI bill passed $10 in two days (~6.3 M tokens, almost all uncached input): nine persona runs in one night plus the Game Master each run drives. Per run, measured with `gpt-5.4-mini`:

| What | Cost |
|---|---|
| One persona step (~2,300 input + ~170 output tokens; the screenshot goes at phone size since December 4, before ~3,700 tokens) | ~0.25 ct |
| Quick check: 1–2 personas, `PERSONA_STEPS=15` | ~$0.10–0.20 |
| Full run: six personas, ~160 steps, Game Master included | ~$0.80–1.00 |

Rules for every agent:
1. **Quick check first.** To verify a fix, run only the personas it concerns: `PERSONAS=selin PERSONA_STEPS=15 npm run playtest:personas`.
2. **At most one full run per experience change**, never the same build twice, never runs in a loop or overnight without a new change. One thread runs personas at a time.
3. **About $3 a day across all threads.** Every run prints its cost and writes it into the digest (personas and Game Master apart); add it to the comparison table. `PERSONA_BUDGET_USD` (default 1.50) stops a run's personas once spent; raise it only on purpose.
4. A smoke run that only checks the runner may set `GM_MODEL=gpt-5.4-nano PERSONA_MODEL=gpt-5.4-nano` (~4× cheaper); its findings are noisier (measured: nano Lena tapped „Durchspielen“ before typing her idea), so never use it for a digest that steers work.
5. CI and the tests never call OpenAI (no key in CI; `npm run eval:live` is opt-in).
6. Prompt caching does not help here (measured: calls that share only a system prompt get 0 cached tokens); the lever is the size of a request and the number of runs.

## Priorities

1. **Feel over breadth.** The simulation is deep (maturity level 4–5); the experience reads like a policy tool. Next work goes into the first ten minutes, language, characters and pacing, not new world systems.
2. **Self-testing.** Self-play for every party; screenshot tours; AI playtester personas on a phone with the live Game Master (`npm run playtest:personas`, [first digest](../playtesting/personas/2026-12-04/digest.md)). Run the personas after every experience change and compare the themes.
3. **Performance.** Done for now (December 3): a month turn ~0.4 s in Node (was ~1.0–1.3 s), the advisers compute in a Web Worker so the screen never freezes, `npm run bench` guards it in CI. A speed-up must keep self-play fingerprints identical.

## Findings from the first self-play (December 3)

- A month costs 1.3–1.5 s (p50) because `adviserMoves` → `recommendations` forecasts cards; the world step itself is ~50 ms.
- In opposition (Greens) the player meets **no political decisions** in 24 months: only 3 stops a year. Opposition is empty as a game. **Addressed December 4** (opposition as a full role, below): 3.3–5.0 decisions a year in opposition (48 months, Greens, Linke, AfD), and the government the opposition presses can fall.
- As the SPD: about 5–6 decisions a year, budget situations dominate.

## Findings from the first persona playtest (December 4)

Five personas (Lena 17, Katrin 46 budget expert, Murat 29 impatient, Gisela 68, Jonas 23 strategy gamer), 122 actions on a 390 px phone, live Game Master, build `c78ede5`. Every persona: "would return" 6/10. [Digest with screenshots](../playtesting/personas/2026-12-04/digest.md). Themes and what the lead checked on the screenshots:

1. **The greyed "Bis zur nächsten Entscheidung" is tapped again and again.** While a decision card waits, the big button at the bottom stays visible and disabled; three of five personas tapped it 4–7 times without effect ("dieser Weiter-Knopf macht mich grad wahnsinnig"), and three tapped the greyed "Idee lesen lassen" while the idea was being read. Fix: replace it with "Erst entscheiden ↑" that scrolls to the card, or hide it.
2. **Waiting without progress.** Reading an idea takes ~25 s with the default model ("Die Regierung wird gebildet, und Ihre Büroleiterin liest Ihre Idee …"), the Game Master's turn again; a third of all actions were waits or had no visible effect. Fix: show the steps as they happen (the world's reading first, the model's text after), a faster default for the reading, never a silent spinner.
3. **Why it fails is too technical.** The decision card shows model values as numbers ("Rote Linie · Festigkeit 0,85 (Lücke unter der Schuldenbremse ×0,85)") — against the ballot answer "in words". Gisela and Lena want one plain sentence: who blocks, why, what would change it. The talk options say "Danach: Zustimmung bei 100 % des Vorhabens" (how much of the draft survives); Lena read it as 100 % approval and was surprised when the draft failed anyway.
4. **The idea mode says "Sie".** The start page says du, the idea mode switches at once ("Bringen Sie eine Idee mit", "Ihre Büroleiterin"). Part of "du im ganzen Spiel".
5. **Nobody reached the campaign.** In 122 actions no persona left the idea mode, Jonas (who wanted to lead a party in opposition) included; the second way in sits below the fold.
- **What carries:** the own idea taken seriously and turned into a real draft, talks with named people as moves, Katrin found the blocking points (coalition committee, Art. 79 GG) plausible.
- **Status:** 1, 2 (a progress bar while the idea is read), 3 (numbers folded behind „123“), 4 and 5 were addressed on `main` the same night (`fc23f64`, `f1a3c82`). Still open: the plain-sentence reason, "Zustimmung bei … % des Vorhabens", the Game Master's silent turn. Second run on `main` with these fixes ([digest](../playtesting/personas/2026-12-04_0052/digest.md), 124 actions):
  - Taps without any effect (greyed or dead buttons): 21 → 3. The dead fast-forward is gone as a theme.
  - **Waiting is now theme 1 for all five personas:** every persona sat 25–45 s at least once (reading the idea, then "Der Game Master entscheidet, was die anderen tun …"), Jonas spent 20 of 32 actions waiting. The progress bar explains the wait but does not shorten it. Next: let the world answer first and the models fill in behind (the Game Master's turn must not block the next screen), and a faster default model for the reading.
  - Rule-smith text leaks to the player: Lena saw "keine vorhandene Regel/Variable für Autobahn-Tempolimits" and an empty rule (Tempolimit 130 example).
  - "Would return" 4–6/10 (was 6 for all): within the noise of a model's self-report, not a regression signal on its own.

**Persona runs compared** (same five personas, seed 42, phone, live Game Master):

| Run | Build | Actions | Taps without effect | Goal reached | Would return (mean) | Longest waits |
|---|---|---|---|---|---|---|
| [1](../playtesting/personas/2026-12-04/digest.md) | `c78ede5` | 122 | 21 | 3/5 | 6.0 | ~25 s reading the idea |
| [2](../playtesting/personas/2026-12-04_0052/digest.md) | `b576124` + personas | 124 | 3 | 2/5 | 5.0 | 25–45 s |
| [3](../playtesting/personas/2026-12-04_0356/digest.md) | `1169e54` (worker, narrator) | 96 | 1 | 3/5 | 5.8 | 40 s reading the idea, ~30 s per fast-forward |
| [4](../playtesting/personas/2026-12-04_0422/digest.md) | `gpt-5.4-mini` default, GM asked ahead | 113 | 3 | 2/5 | 5.6 | 10 s (waits 55 → 22) |
| [5](../playtesting/personas/2026-12-04_0532/digest.md) | `360c485` (words first, next idea, share) | 120 | 5 | 1/5 | 6.2 | GM turn ~20 s (25 waits) |
| [8](../playtesting/personas/2026-12-04_1017/digest.md) | `6745044` (ballot c12/c13, faster GM turn; six personas with Selin) | 158 | 10 | 3/6 | 6.5 | waits 19; theme 1 now the cockpit tour before the first move |

Run 3: Lena and Katrin stopped early because they had their answer ("nicht einfach nur weil Politik halt nein sagt, sondern wegen Geld und Regeln"); Murat quit at a spinner ("auf so 'nem Lade-Kringel warten"); Gisela waited six actions after "Bis zur nächsten Entscheidung" with nothing visible, gave up on her first idea and typed her own only at action 20. **Waiting on the models is the one theme left for all five**: the Web Worker made the month cheap, but the idea's reading (~40 s) and the Game Master's turn (~30 s) still block the next screen. Next: the world's answer first (the rules know within a second whether the idea touches the coalition, the Bundesrat or the Basic Law — show that), the model's reading and the Game Master filling in behind, and a faster default model for the reading.

Run 4 (December 4, after switching the default model to `gpt-5.4-mini` and asking the Game Master ahead in the idea mode): the longest wait fell from 40–45 s to 10 s, wait actions from 55 to 22. Waiting is no longer what makes personas quit. The themes now are content: **say the blocker in one sentence at the top** and show the procedure's stations (coalition, Bundestag, Bundesrat, two-thirds) for constitutional ideas; **quiet months** that bring nothing new should be skipped or summarised; numbers before the plain sentence still overwhelm Gisela and Lena; after a talk, show what changed in the draft.

Run 5 (December 4, after the phone pass and the retention hooks): "would return" 6.2, the best mean so far (Lena and Jonas 7). Jonas used „Eigene Idee schreiben“ after the debrief and played a second idea. Found and fixed the same night: the „123“ button for numbers read as a broken value (now „wie viel?“); a failure for reasons other than a red line read as a raw list („denn gegen ihre Linie, Druck von …“; now `reasonWords`: „der Inhalt passt nicht zu ihr, Druck von außen (…) und Friedrich Merz ist dagegen“); the stamp said „Offen“ over „Gescheitert …“; an example on the start page opened the old debrief while the new idea was read. The Game Master's turn after the bill is tabled measured 3–6 s (the persona's „20 s“ counts its own thinking); now minimal effort (~3 s) and a 10 s cap.

## The owner's ballot answers (December 3)

- **The idea as the main entrance:** Ja. The start page asks first what the player would change; the campaign is the second way.
- **Du or Sie:** Du.
- **Model values in decisions:** in words ("fest entschlossen"), numbers only on tap.
- **Faces and voices** (portraits, short AI-written quotes marked as fiction): Ja.
- **Election-night scene with countdown:** Ja, more scenes with this mood.
- **Mandate screen in minute two:** Nein, "Überfordernd als Spieler". Redesign as one sentence (c12, Dec 4): Nein, „iwas dazwischen“ → proposal plus two chips.
- **Routes in words (c13, Dec 4):** Nein, „kann ich nicht sehen, sollte besser aussehen“ → redesigned. **Debrief with stamp (c14):** Ja. **Opposition wedge (c12-opposition-keil):** „Ja, genau so“.
- **Idea mode's three routes:** Nein (not clear at a glance what to do).
- **Idea mode's debrief:** Nein (could not read the screenshot; show phone shots).
- **Ministers speaking against their own government:** allowed, with a noticeable price in coalition and party.
- **Worte statt Zahlen live (c10):** Nein, but he judged the old pinned deployment ("deployment has failed apparently"); retired, ask again on the live link.
- **Price of a deal (c11):** "Wie im Vorschlag, Zahlen auf Antippen" — built (December 4).
- He wants to give feedback by voice, not typing: the ballot takes voice memos (uploaded audio, transcribed by the lead).

## Experience pass on the phone (December 3–4, on `main`)

- Du everywhere; model values in words with numbers on tap (`lib/text/model-numbers.ts`, folded by `GlossaryText`; `parameterChangeWords` for a deal's prices); glossary terms open on a tap.
- Idea mode: plain routes („Wie willst du es versuchen?“; after ballot c13 the idea in the player's words leads, each route carries its verdict as a coloured band, the recommended one first), the debrief opens with a stamp and three big numbers, failure in one sentence (`failureSentence`), quiet months folded and passed in 350 ms, the model's gap notes behind a tap.
- Campaign: a clear jump from the start page; the mandate opens with the delegation's proposal and the two decisions as chips under it (ballot c12: „iwas dazwischen“), the full mandate behind a tap; quotes as speech bubbles marked „Erfundenes Zitat · Spiel“.
- Ballot: cards c12–c14 (mandate, routes, debrief, phone shots, live link) wait for the owner.
- Next for experience: faces and quotes in the campaign feed and on election night; the wedge's outcome as a scene; a persona run as an opposition player.

## In flight

- Branch `claude/lead-and-feedback-loop` (Claude, main thread): decision rights, self-play, tours, this page; forecast cache and shared definitions (step 40 → 31 ms); **AI-led budgets** drafted on the coalition's seat-weighted line and moving towards the partner after each failure (before: an AI government never passed a budget); **opposition situations** (`oppositionBillDilemma`, `governmentBillToVote`): a government bill in the Bundestag asks the opposition player how to vote and fight. Parallel threads on opposition and performance: build on these, do not redo them.
- Branch `claude/project-thread-ox9xqk`: AI playtester personas (`playtest/personas/`), merged with their first digest.
- **Opposition as a full role** (branch `claude/project-thread-xf16kp`, merged December 4): a government without the player is a coalition with a mood of its own (`coalitionPair`; offers from outside, the coalition committee conceding, Koalitionszwang) that breaks into an early election below the partner's exit line; AI governments only table what their partner accepts (no more self-blocking); five situations found in the world for any party (`lib/game-engine/opposition.ts`: wedge motion, Bundesrat, alliance, general debate in September, government in crisis); the cockpit reads a weak government as good news („Regierung hält“, `Kpi.inverse`). Self-play 48 months: Greens 4.5–5.0, Linke 4.5–5.0, AfD 3.3–3.8 decisions a year; in three of four Greens runs the Union–SPD government fell and the Greens governed after the election. Gaps in G48.
- **Opposition playable from the start page** (follow-up, December 4): the wedge vote told as a scene („Koalitionszwang: Die SPD stimmt gegen den eigenen Wunsch“); the start page names the opposition; the tour never traps a tap; „Wie möchtest du Opposition machen?“, „Oppositionsarbeit beginnen“, the first deck „Parlament“ with government-only plans folded away; card texts party-neutral.
- **Persona runs as an opposition player** (new persona Selin, with Jonas; [digest](../playtesting/personas/2026-12-04_0424/digest.md)): run 1 nobody found the opposition (both ended in the idea mode); run 2 Selin got in but was trapped by the tour; run 3 (fixes) she got through the tour, then spent the month on team assignments and called them „tote Hebel“ — in opposition the group chair has nothing to do (talks need an own draft, ministries are closed, the members already mobilised). Nobody reached month 3, where the wedge and alliance situations start.
- **Opposition team assignments** (December 4, follow-up): the team has opposition work — talks with another group (courting the SPD lowers its mood in the coalition by ~10–14 points over a year of monthly offers, saturating, no fall on its own) and Kleine Anfragen by the group chair (a critical press story on the government's course; ~1–3 points of government approval, +0.5 poll for the Greens over two years in self-play). The Game Master and the advisers use both. The first opposition situation now comes in month 2 (Greens, Linke: an alliance motion; AfD still from month 4).
- **Persona run 6, opposition** (Selin and Jonas on `b453ecd`; [digest](../playtesting/personas/2026-12-04_0911/digest.md)): Selin found the new lever at once („den Juniorpartner weichklopfen“) and then tapped a dead „Auftrag erteilen“ fifteen times: the month-2 situation was waiting and the dialog only said „Zuerst die politische Entscheidung treffen“. Fixed: while a decision waits, the dialog names it and offers „Zur Entscheidung“ instead of a form. Jonas (idea mode) 7/10, goal reached; Selin 5/10.
- **The AfD's opposition** (December 4): firewall motions („Die CDU/CSU beim Wort nehmen“) — a rule the Union demands and the SPD rejects; the Union votes against its own demand, told as a scene and a press story. 5 → 8 situations in two years.
- **Persona run 7, opposition** (Selin alone on `ec3d933`; [digest](../playtesting/personas/2026-12-04_0934/digest.md)): the team dialog no longer trapped her, but she went through the Büroleiterin into the bill workshop, built a wealth-tax motion and stopped at a greyed „Gesetzentwurf einbringen“ („Zuerst die politische Entscheidung treffen.“), 5/10. She also tapped a greyed „Übersetzen“ twice, reading the placeholder as her own text. Fixed: every move a waiting decision blocks names it („Erst entscheidest du: „…“ – die Karte steht oben im Monat.“), the workshop offers „Zur Entscheidung“ and keeps the draft, the placeholder starts „zum Beispiel:“.
- **The firewall is the player's assumption** (December 4): „Hält die Brandmauer?“ in „Lage & Akteure“ — holds (default) / bends / gone; the AfD's firewall motion tells which happened.
- **Persona run 8, opposition** (Selin on `6f235b0`; [digest](../playtesting/personas/2026-12-04_0957/digest.md)): the month-2 situation waited while she read the Länder dossier; she tapped a greyed „Monat beenden“ four times although the bar named the decision, because no button led there. Fixed: while a decision waits, the month's button is „Zur Entscheidung ↑“ and switches to the month from any dossier. Also found: the tour (6 steps) felt long before the first political move → three steps in opposition; the „Warum?“ dossier was empty in the first month → it now explains the first month as the move towards the level the situation implies.
- **Quick check 9, opposition** (Selin, 28 steps, $0.11; [digest](../playtesting/personas/2026-12-04_1103/digest.md)): 6/10 (was 5). „Zur Entscheidung“ carried her from the tour to the first situation; she voted with the Linke and drafted her own wealth-tax bill. The tour's last step still said „Monat beenden“ while a decision waited → it now names the waiting situation and ends at its card. Her remaining wish (show what a move sets off right after the vote) → a card „Was das auslöst“ after every decision: the vote as it stands today by group, and the forecast with „Druck auf die Koalition“ and „Unmut der SPD“ in opposition; votes in the month report name who voted how.
- **Quick check 10, opposition** (Selin on `96c745c`, 28 steps, $0.11; [digest](../playtesting/personas/2026-12-04_1211/digest.md)): 7/10 (was 6), goal reached. She joined the Linke's wealth-tax motion, then the vote panel asked again „Wie stimmen die Grünen?“ under „Jetzt entscheiden“ and she flipped to „Ablehnen“; the card „Was das auslöst“ said only „Kaum messbare Wirkung erwartet“. Fixed: a line once set shows as „Deine Linie: …, heute …“ with „Linie ändern“; a decision that sets a line previews the vote by group („Abstimmung im Mai 2025: heute abgelehnt (150 Ja, 480 Nein). Dafür: Grüne, Die Linke …“), on the choice and on the card after it. Her other wishes: more direct opposition tools early, visible coalition conflict.
- **Opposition from the first month** (after quick check 10): three cards computed from the world at the top of the parliament's deck (Spaltantrag, Aktuelle Stunde, offer to the junior partner); the month report gathers the government's quarrels under „Streit in der Koalition“; the cockpit shows the junior partner's mood. Quick check 11 (Selin, $0.09; [digest](../playtesting/personas/2026-12-04_1301/digest.md)): 5/10. The advisers did not recommend the new moves (a failing motion counted as a risk; ties went alphabetically), and she was stuck on the workshop's list, which the persona harness could not operate. Fixed both; the harness now lists a select's options and chooses with `type`.
- **Quick check 12, opposition** (Selin on `f002fc4`, 28 steps, $0.12; [digest](../playtesting/personas/2026-12-04_1411/digest.md)): 7/10. She played the advisers' „Gesprächsangebot an die SPD“, set a talk with the Union on pensions, and read „Die SPD wird unzufriedener“ in the month report („da ist wenigstens sichtbar etwas passiert“). Remaining wishes: the concrete opposition moves as big buttons right at „Dein Zug“ (not only via the advisers), a shorter way from election night to the first move, and a visible chain from small levers to a coalition break.
- **Druck auf die Koalition** (after quick check 12): the three opposition moves as big buttons at the top of „Dein Zug“, each naming its lever, with the chain to a break above them (`breakChain`: what weighs on the junior partner → its satisfaction and the conciliation line → the stability and the exit line → early election). A shorter way in: election night skippable from the countdown, the goal setup's start button stays at the screen's foot, the opposition tour has two steps. Quick check 13 (Selin, $0.11; [digest](../playtesting/personas/2026-12-04_1443/digest.md)): 5/10. First decision after 14 steps (was 18), and she played the wedge from the big button at once. Then she spent ten steps in the workshop on a draft for the same rule, blocked by her own pending motion without understanding why. Fixed: the rule names the clash with its next decision and offers „Regel herausnehmen“. Her next wish: right after a move, show what it sets off in the coalition (the wedge's vote, the SPD's Koalitionszwang to come).
- **Court challenge as a move:** not built for now. Self-play: 1 abstract review in 18 opposition games of 48 months (Greens, Linke, AfD; seeds 1–3), so the move would almost never come up.
- **Next for the opposition:** within the model-cost budget (one Selin run is ~150k persona tokens plus the live Game Master), run Selin again (does she now reach a decision, a wedge and a group talk in one session?); a court challenge and the constructive vote of no confidence as moves.
