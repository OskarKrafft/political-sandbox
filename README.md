# Mehrheiten

**English** · [Deutsch](README.de.md)

**Find a majority for any political idea, and see what it really takes.** Mehrheiten ("majorities") is a political sandbox set in Germany after the 2025 Bundestag election. Type an idea in your own words, such as *"lower the voting age to 16"*, and the game turns it into a bill, sends it through coalition committee, cabinet, Bundestag and Bundesrat, and shows who is for it, who is against it, and what they want in return. Or lead a whole party through four years of government or opposition.

> **Status: early alpha.** The game is playable and changes fast. The interface is German first; English is in progress.

<p align="center">
  <img src="docs/images/daily-card.jpg" width="300" alt="Start page with the daily challenge &quot;Mindestlohn auf 15 Euro&quot;">
  &nbsp;&nbsp;
  <img src="docs/images/builder-odds.jpg" width="300" alt="The majority builder: each step of the legislative process turns green, amber or red">
</p>

## Features

- **Any idea, in your own words.** An AI Game Master reads the idea and drafts the bill. If the world has no rule for it yet, it drafts a new one, which then plays like any other.
- **The majority builder.** Choose how much of the idea to keep, which concessions to offer and whom to talk to. Every step of the procedure turns green, amber ("tight") or red as you tap, and a tight vote really can fail on the day.
- **Daily challenge ("Mehrheit des Tages").** One idea a day in the same seeded world for everyone, scored, with a shareable result and no AI calls.
- **An ending with weight.** Step down whenever you like, or stop after an election: your era is told in scenes (what changed, for whom, at what price, what the papers write) with a verdict and a text to share. 32 milestones give a long game direction and are collected across games.
- **Opposition daily ("Keil des Tages").** Lead the Greens or the Left against the governing coalition: table one motion, send your people to the junior partner's group, and see whether it votes with you, against its own wish, or not at all. Scored from the real vote, then play on in that world.
- **Full campaigns.** Play the SPD, CDU/CSU, Greens, Die Linke or AfD from election night: coalition talks, your team, budgets, crises, Länder and Landtag elections, the Federal Constitutional Court, and the next election in 2029.
- **The world outside.** The United States, Russia, China and Ukraine act on the state of the world: offensives, sabotage, tariffs, an aid stop, export controls, ceasefire talks. You answer with Taurus or money, defence spending and the NATO summit, EU counter-tariffs or de-risking, and every answer has a price at home.
- **A world model, not a script.** Effects flow through laws, actors, voter groups and the economy. Every change can be traced to its cause ("Warum?"), and contested assumptions are settings you can change.
- **Even the rules are rules.** Electoral law, the Bundesrat's veto or the two-thirds majority for constitutional amendments can be changed in play, with the actors deciding whether it works.

Real parties, institutions and politicians appear as they were at the start of the scenario (February 2025). What they do in the game is fiction.

## Quick start

Requirements: Node.js 22 and npm.

```bash
npm install
npm run dev
```

Open [http://localhost:3000/de](http://localhost:3000/de) (or `/en`). Add `?seed=<number>` to the URL to make a world reproducible.

The game runs without any API key. The AI features (the Game Master reading free text, drafting new rules, translating your own goals, the press office) use the OpenAI API. To enable them, create `.env.local` (never committed):

```text
OPENAI_API_KEY=...
# optional: model for all AI roles (default gpt-5.4-mini)
GM_MODEL=gpt-5.4-mini
# optional: reasoning effort (minimal, low, medium, high; default low)
GM_REASONING=low
```

Restart the dev server after changing it. In the game, "KI-Verbindung testen" checks the connection, and the AI settings let you choose a model per role. Without a key the Game Master falls back to keyword matching and says so.

## Development

```bash
npm run lint
npx tsc --noEmit
npm run test:run       # unit and engine tests (Vitest)
npm run test:e2e       # browser tests on a production build (Playwright)
npm run bench          # month-turn benchmark
```

## Tech stack

Next.js 16, React 19 and TypeScript; Tailwind CSS 4; Zustand for client state; next-intl for German and English; Vitest and Playwright for tests. Game state is written only by a deterministic, seeded engine (`lib/game-engine/`); model output is validated against a contract and logged so that a game can be replayed exactly. Saves live in the browser (IndexedDB).

## Documentation

- [Product vision](docs/ai_context/product_vision.md): what the game aims to be, and the benchmark for all work
- [Roadmap](docs/ai_context/roadmap.md), [architecture](docs/ai_context/architecture.md) and [data model](docs/ai_context/data_model.md)
- [Current status and next steps](docs/sessions/now.md)

## Contributing

Feedback and ideas are welcome as [issues](https://github.com/OskarKrafft/political-sandbox/issues). Much of the code is written with AI coding agents; their working rules, which apply to human contributors too, are in [AGENTS.md](AGENTS.md). Please read the product vision before proposing a mechanic.

## License

No license has been chosen yet, so all rights are reserved. The 2025 election manifestos in `docs/assets/` belong to their parties.
