# Mehrheiten

**English** · [Deutsch](README.de.md)

**Find a majority for any political idea, and see what it really takes.** Mehrheiten ("majorities") is a political sandbox set in Germany after the 2025 Bundestag election. Type an idea in your own words, such as *"lower the voting age to 16"*, and the game turns it into a bill, sends it through coalition committee, cabinet, Bundestag and Bundesrat, and shows who is for it, who is against it, and what they want in return. Or lead a whole party through four years of government or opposition.

> **Status: early alpha.** The game is playable and changes fast. The interface is German first; English is in progress.

<p align="center">
  <img src="docs/images/daily-card.jpg" width="300" alt="Start page with the daily challenge &quot;Mindestlohn auf 15 Euro&quot;">
  &nbsp;&nbsp;
  <img src="docs/images/builder-odds.jpg" width="300" alt="The majority builder: each step of the legislative process turns green, amber or red">
</p>

## On your phone

Open [Majorities](https://political-sandbox-virid.vercel.app/en) and tap the phone icon for installation instructions. Launch the installed web app online and wait for “Ready offline” before disconnecting. A campaign and the Atlas work offline. AI, feedback and unseen photos need a connection. Saves are local. If your browser and app use separate storage, export a campaign in the browser and choose “Load a saved game” in the app.

## Features

- **From a city to a bill.** In a new game, open Analyse → Atlas → Duisburg or Leipzig. Split funding between a fictional port railway and a freight yard, choose the operator’s share and compare the two places with and without your bill. Send it to the workshop and return after a few months. “Today” shows what was actually built. Earlier campaigns keep the federal comparison.
- **Inspect both sites in 3D.** Select 3D in either site view. Drag to rotate, then tap the yard to test the operator's minimum grant. For an offline comparison with Unity, run `npm run compare:yard` and follow the [comparison guide](scripts/yard/README.md).

- **Any idea, in your own words.** An AI Game Master reads the idea and drafts the bill. If the world has no rule for it yet, it drafts a new one, which then plays like any other.
- **The majority builder.** Choose how much of the idea to keep, which concessions to offer and whom to talk to. Every step of the procedure turns green, amber ("tight") or red as you tap, and a tight vote really can fail on the day.
- **Daily challenge ("Mehrheit des Tages").** One idea a day in the same seeded world for everyone, scored, with a shareable result and no AI calls.
- **An ending with weight.** Step down whenever you like, or stop after an election: your era is told in scenes (what changed, for whom, at what price, what the papers write) with a verdict and a text to share. 32 milestones give a long game direction and are collected across games.
- **Opposition daily ("Antrag des Tages").** Lead the Greens or the Left in opposition: table one motion, send your people to the junior partner's group, and see whether it votes with you, against its own wish, or not at all. Scored from the real vote, then play on in that world.
- **After a defeat.** Open a failed bill in “Vorhaben” to compare the reasons, explore an alliance with a willing group or try again. In new games, parties weigh who could gain members through participation rights. Load save files at the foot of the start page.
- **Full campaigns.** Play the SPD, CDU/CSU, Greens, Die Linke or AfD from election night: coalition talks, your team, budgets, crises, Länder and Landtag elections, the Federal Constitutional Court, and the next election in 2029.
- **Who decides tomorrow?** In new games the other 26 EU members hold model elections. Rotate the globe in the Atlas. Pick “Konflikte & UNO” for Gaza, Ukraine and the Baltic states or “KI & Konzerne” for three fictional AI labs. The federal government can build public computing capacity and set access rules. Open a draft from the map and compare interest assumptions in the budget. Foreign election dates, votes, conflict paths and market shares are simulated.
- **The world outside.** The United States, Russia, China and Ukraine act on the state of the world: offensives, sabotage, tariffs, an aid stop, export controls, waves of cheap goods from China, ceasefire talks, and perhaps an attack in the Baltic states. Kyiv and Moscow decide for themselves whether to sign. You answer with Taurus, money or civil aid, defence spending, civil protection and the NATO summit, EU tariffs or de-risking, and every answer has a price at home.
- **A world model, not a script.** Effects flow through laws, actors, voter groups and the economy. Every change can be traced to its cause ("Warum?"), and contested assumptions are settings you can change.
- **Even the rules are rules.** Electoral law, the Bundesrat's veto or the two-thirds majority for constitutional amendments can be changed in play, with the actors deciding whether it works.

Real parties and institutions appear as they were at the start of the scenario (February 2025). Every person is invented: names, faces and biographies. What happens in the game is fiction.

## How to play

Without any prior knowledge, from the start page to the end:

1. **Start page: 630 members vote on an idea.** Call a preliminary vote on an example or type your own idea and choose „Durchspielen“. If the game asks what you meant, check its suggestion or edit your words. For a broad goal like system change, name one rule you would change first. Where votes are missing, „Hol sie dir“ takes you into the game with that idea: a round of a few minutes. Below it *Mehrheit des Tages* and *Antrag des Tages*, then the ballot paper for the full term; „Weiterspielen“ stands at the very top once a game runs. For the full game, pick a party („Ganze Wahlperiode spielen“ at the top leads there) and press „Als SPD beginnen“ or your party's button.
2. **An idea in one round.** In the majority builder you choose how much of the idea to keep, which concessions to make and whom to talk to. Every gate (coalition, cabinet, Bundestag, Bundesrat, court) turns green, amber or red. „Einbringen“ plays the real procedure; you get points and a text to share.
3. **The full game starts on election night 2025.** A few scenes (result, seats, Länder, a phone call), then the Union's invitation with your delegation's mandate on the same screen (which ministry matters most, how hard to negotiate): „Delegation schicken“ or „Selbst verhandeln“. The signed contract shows the team your leadership proposes; „Regierung vereidigen“ takes it, „Team ändern“ lets you restaff. Then pick at least one goal for the 2029 election (a suggestion or your own words).
4. **Every month has three steps.** *Read the situation*: your gauges at the top (polls, approval, party base, coalition); tap one and it explains itself. *Decide*: „Jetzt entscheiden“ lists what needs you; a decision marked „hält den Monat an“ must be taken, everything else has a default. *One move*: a card (the advisers recommend three), your own bill, or your „Eigener Zug“ in your own words. Then „Monat beenden“: the month report shows what moved and why.
5. **The tabs at the bottom** can wait: *Kalender* (what comes when), *Vorhaben* (your bills and where they are stuck), *Analyse* (Warum?, actors, Atlas), *Team* (assignments for your people), *Presse*. The gear at the top switches the detail level; a new game starts at „Einfach“.
6. **The end.** After 50 months comes election night in March 2029, when the Basic Law requires it. Then you stop or go on into the next term. You can step down at any time under „Dein Vermächtnis“ › „Alle Meilensteine“. The game ends with your era in seven scenes: what changed, for whom, at what price, which of your laws still stand and what outlasts them, what the papers write and which milestones you reached. „Neue Kampagne starten“ begins again.

The game saves in the browser. `?seed=42` in the address makes the world reproducible.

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
# optional: one model for every AI task (default: gpt-6-luna reads ideas and drafts rules, gpt-5.4-mini does the rest)
# GM_MODEL=gpt-5.4-mini
# optional: reasoning effort (minimal, low, medium, high; default low)
GM_REASONING=low
```

Restart the dev server after changing it. On a deployment (Vercel) `OPENAI_API_KEY` is ignored: set `OPENAI_API_KEY_TESTING` and `AI_ACCESS_CODE` (at least 16 characters) and redeploy. The AI then answers only on devices unlocked with that code under Settings → AI settings, so visitors and test browsers cannot spend your key. In the game, "KI-Verbindung testen" checks the connection, and the AI settings let you choose a model per role. Without a key the Game Master falls back to keyword matching and says so.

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

- [Product vision](docs/product_vision.md): what the game aims to be, and the benchmark for all work
- [Roadmap](docs/ai_context/roadmap.md), [architecture](docs/ai_context/architecture.md) and [data model](docs/ai_context/data_model.md)
- [Current status and next steps](docs/sessions/now.md)

## Contributing

Feedback and ideas are welcome as [issues](https://github.com/OskarKrafft/political-sandbox/issues). Much of the code is written with AI coding agents; their working rules, which apply to human contributors too, are in [AGENTS.md](AGENTS.md). Please read the product vision before proposing a mechanic.

## License

No license has been chosen yet, so all rights are reserved. The 2025 election manifestos in `docs/assets/` belong to their parties.
