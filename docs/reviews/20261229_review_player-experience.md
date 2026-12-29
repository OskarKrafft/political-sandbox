# What a UX expert and a game developer would say about playing Mehrheiten

December 29, 2026. Asked for by the owner: the game must become more accessible, „woher Sachen kommen, was so die Handlungsoptionen sind“, without compressing the complexity or the adaptability behind it. Review of `main` at 9871480 and what the same change improves.

**Method.** One evaluator (an AI agent) walked the game on a phone (390 × 664) at „Einfach“, the level a new player gets: start page, election night, talks, contract, goals and four months as the SPD in government; two months as the Left in opposition; every tab. Screens were measured in heights, buttons and words. No person was observed and no model was called, so this is an expert's judgement, not a playtest. The earlier reviews (December 15, 16 and 24) fixed screens one by one; this one looks at how the month hangs together.

## The verdict

The world is deep, the texts are good, the first ten minutes pull a player in. Then the month arrives, and the game stops staging and starts listing. **Lage laid out everything it knew at the same volume.** In May 2025, with one decision to make, the screen was 9.1 phone screens long, with 50 buttons and 861 words.

- **The UX expert:** the screen is sorted by the system's parts (briefing, decision, advisers, menu, motions, bills, team), not by the player's question: *what is on, who wants it from me, what can I do about it, what happens if I don't?*
- **The game developer:** the core loop is there (choose, see the world answer, choose better) but its two strongest beats are hidden. The choice is not felt, because one tap plays a card whose consequence was never shown. And the pay-off is not felt, because nobody tells the player that they won.

## Findings, by impact

| # | Finding | Why it matters | Now |
|---|---|---|---|
| 1 | **No order of importance.** All matters stood unfolded below one another; „Erst entscheidest du …“ appeared up to four times, with three buttons „Zur Entscheidung“. | A player who cannot rank things reads everything or nothing. | **Done.** One desk, one row a matter, one open at a time. What holds the month opens by itself; after it, the move does. |
| 2 | **Nothing said where a matter came from.** Situations and motions simply were there. | The owner's own question on December 27. Without a sender there is no opponent and no story. | **Done.** Every row names its sender: „Antrag der Grünen“, „Dein Gesetz vom März 2025“, „Weil ein Thema drängt: Wirtschaft & Industrie“, „Aus deiner Partei“. |
| 3 | **What happens without me?** was left open, so every motion felt like homework. | The fear of missing something makes a month heavy. | **Done.** „Ohne dich stimmt deine Partei dagegen“, „Er scheitert so oder so“; the summary says how many matters do without the player. |
| 4 | **Governing meant fifteen cards sorted by office**, played by one tap. | A player thinks in aims. A choice without a preview is a guess, and a guess teaches nothing. | **Done.** Aims first („Ein Gesetz durchbringen“, „Für etwas Großes kämpfen“, „Die Koalition zusammenhalten“ …), each with where it stands; then the moves; then one move with „Kommt das durch?“, the advisers' expectation and its own button. |
| 5 | **A no was a dead end.** A bill that would fail said so, and that was it. | „How do I find a majority?“ is the game. The refusal is where it starts. | **Done.** „So ändern, dass es durchkommt“ opens the workshop with exactly this bill. |
| 6 | **The preview was wrong for the coalition's own card.** „Infrastruktur-Kompromiss“ was announced as failing in the coalition committee and carried once it was played: the forecast left out the gesture the same card makes. | One false forecast costs more trust than ten right ones earn. | **Done** (`play-preview.ts`), also for decisions, the full menu and the advisers. A test compares every playable card with what playing it shows. |
| 7 | **Winning was silent.** In the month the player's first law cleared the Bundesrat, the report was headed „Ein ruhiger Monat.“; the law stood on its third screen. | Four months of work ended in a list item. | **Done.** The report opens with the law: picture, stamp, the stations it took, the vote, what holds now. A goal reached and a bill lost lead it too. |
| 8 | **The goal was far away**, at the bottom of the briefing, and its bar began at zero (17 of 21 per cent looked like four fifths of the way). | A move without a goal in sight is only a move. | **Done.** „Dafür spielst du“ stands on top of the desk, measured from the last election; moves that bear on a goal say so. |
| 9 | **The first button of a new month ended it.** | It invites players to skip the game. | **Done.** On a phone it sits below the desk and comes up once the move is made. |
| 10 | **Reference beside decisions.** Briefing, calendar and legacy had the weight of a choice. | | **Done.** One line each with its most important point, open on a tap; on a wide screen beside the desk as before. |
| 11 | **The way in is long:** contract 3.6 and goals 3.1 phone screens before the first month; the player's own goal stands below eight suggestions. | Players drop out before the game begins. | **Done** the same day: contract 3.6 → 2.3, goals 3.1 → 1.8, mandate 2.8 → 2.3 phone screens; the goal and the own words first. |
| 12 | **The options of a decision still read as paragraphs** (cause, procedure, forecast in one block). | Comparing three takes reading three. | **Done** the same day: all choices in view, each with who it brings closer, who it costs and whether its bill carries. |
| 13 | **Other people hardly look at the player.** Rows name a sender, but there is no face and no sentence from them. | Politics is people. The portraits exist and are used in Team only. | **Done** in the next change of the same day: the person behind each matter, with one line from them (`desk-voices.ts`). |
| 14 | **The world's change is told in figures and lists.** | The owner wants to see it (a visible world, the Ruhr first; G66). | Open, own thread. |
| 15 | **Two layouts of the month.** From „Fortgeschritten“ on the old open layout remains. | Two ways to maintain, and a jump for a player who changes the level. | Open on purpose until the owner has judged the desk. |

## What is good and should stay

Election night and the phone call; the figures that step nearer or away; the bill's way through its rooms; the month report's figures on tracks; Kalender, Team and Presse, short and clear; that every number can explain itself.

## Before and after

SPD, May 2025, „Einfach“, phone, with a decision waiting (the longest month of the walk):

| | Before | After |
|---|---:|---:|
| Length in phone screens | 9.1 | 4.0 |
| Buttons | 50 | 41 |
| Words | 861 | 411 |

Nothing was taken out: every action, motion, bill, assignment and explanation is still there, at full depth behind its row. The simulation, its numbers and saves are unchanged.

## What this review cannot say

Whether a person now understands the month. The test is one question to someone who has never played, after the first month: *What did you want, what did you do for it, and why did it turn out as it did?*
