# Feedback loop (from December 3, 2026)

The owner contributes taste and player experience; the agents test the game. Three channels, cheapest first.

## 1. The owner's ballot: „Geschmackstest“

A private page on claude.ai: https://claude.ai/artifact/BWRq2Tjs5dSPRSrDPcU3th — built for the phone.

- Each card shows **one** screen, scene, text sample or design question, and asks one question. The owner answers Ja / Nein / Egal (or picks an option) and may add a note, typed or spoken.
- Cards live in the page's database (`cards`, one document per card: `order`, `batch`, `kicker`, `title`, `context`, `image` (an uploaded asset url), `sample`, optional `link` (an https URL into the live game, shown as „Live ausprobieren“), `question`, optional `options`, optional `retired`). Answers land in `answers/<cardId>` (`verdict`, `note`, `at`); free notes in `notes`.
- **Claude** reads and writes the database with its artifact tools. **Other agents** (Codex, ChatGPT) cannot reach it: they ask the owner to paste the answers, or read the digest in `now.md`, where the lead records every answer it acted on.
- Good cards are small and concrete: a before/after of one screen, a narration sample, a wording choice, a direction with a picture. Never a whole playtest.

## 2. Self-play (`npm run playtest`)

`playtest/selfplay.ts` leads every playable party through a term and more with the advisers and answers every stop with a strategy (first option, last option, varied). It measures what a player would live through: compute time per month, decisions per year, months in which nothing happens, elections, broken invariants and crashes. Output: `playtest-output/selfplay.{json,md}` (not committed). It fails on a crash, an invariant violation or a month slower than 2 s at the 95th percentile (target 1.5 s). Narrow a run with `PLAYTEST_MONTHS`, `PLAYTEST_SEEDS`, `PLAYTEST_PARTIES`.

This measures pacing, stability and performance, not comprehension or fun (vision 11.5).

## 3. Screenshot tours

`node playtest/tour.mjs` and `node playtest/tour-idea.mjs` (a production server on port 3100; in cloud sessions `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium`) capture the first minutes of the campaign and the idea mode on a phone and a laptop into `playtest-output/tour/`. The lead looks at them before and after experience work and turns the interesting ones into ballot cards.

## Still to build

- AI playtester personas (newcomer, policy expert, young first-time voter) that play in a real browser with the live Game Master and write a short report per session.
