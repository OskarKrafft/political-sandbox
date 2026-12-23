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

## 4. AI playtester personas (`npm run playtest:personas`)

**Off since December 23, 2026** (the owner's budget: the OpenAI key is capped at $15; `docs/sessions/now.md`, *Model cost*). What follows describes the harness for the record.

`playtest/personas/` lets five personas play the real game in a phone-sized Chromium (390×844) against a production build with the live Game Master: Lena (17, first-time voter), Dr. Katrin Weiß (46, budget expert), Murat (29, impatient, on the train), Gisela (68, occasional voter) and Jonas (23, strategy gamer). Each round a model (`PERSONA_MODEL`, default `gpt-5.4-mini`) sees the screenshot, the visible text and the numbered controls with where they are (visible, below, above), and answers as the persona: what it sees, its thought, a feeling, a finding when something happens (`verwirrt`, `gelangweilt`, `begeistert`, `festgefahren`, `fehler`, `wunsch`, severity 1–3) and one action. Afterwards each persona tells how it was (would return 0–10, goal reached, moments, wishes); one more call clusters everyone's findings into themes for the backlog.

- **Run:** `npm run playtest:personas` (builds if there is no build, starts `next start` on port 3200; the key from `OPENAI_API_KEY` or `.env.local` goes to the server too). `-- --publish` writes the digest and the screenshots it cites to `docs/playtesting/personas/<date>/`. Narrow with `PERSONAS=lena,murat`, `PERSONA_STEPS=8`; `PERSONA_BASE_URL` plays a running server. In cloud sessions add `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium`.
- **Output** (`playtest-output/personas/<stamp>/`, not committed): `digest.md` (the table, themes with screenshots, each persona, technical errors, lines for `now.md`), `index.html` (every step with its screenshot, for a phone), `run.json`, `calls.jsonl` (every model call with its raw answer and validity), the screenshots.
- **Cost:** about 3,500 tokens and 2–3 s per action with `gpt-5.4-mini`; a full run of five personas is ~130 actions, about 0.5 M tokens and 10 minutes.
- **What it is not:** simulated players, not observed play (vision 11.5; gap G47). The personas find friction — wording, dead ends, waiting, jargon, what a screen promises — cheaply and often. Whether people understand and enjoy the game only people show. The lead runs them after experience work, copies the themes it acts on into `now.md`, and turns the striking screens into ballot cards.
- **Add a persona** by adding an object to `playtest/personas/personas.mjs` (who, what they know and want, how they read, when they quit, the way in, patience).

## 5. Playtest notes during play, and the report afterwards

Every playtest — the owner's own runs and observed sessions — records its observations **inside the game**, at the moment they arise (vision 11.5). The owner asked for a channel during play; this is it, and it replaces loose notes and separate voice memos because each note keeps the world it was taken in.

- **Taking a note:** the slim **Notiz** tab at the left edge (on every screen) or **Alt+N**. Write a sentence, or record a voice note (the browser asks for the microphone once); tag the moment — *Verwirrend, Fehler, Zäh, Unrealistisch, Stark, Idee* — and keep "Speicherpunkt dieses Moments anhängen" ticked. The note stores the game, the month, the role, the screen (e.g. "Cockpit: Gesetzgebung"), the detail level, the seed and the last entries of the chronicle. With `OPENAI_API_KEY` set, a voice note is transcribed in the background (German, `TRANSCRIBE_MODEL`, default `gpt-4o-mini-transcribe`); the recording is kept either way. "Knopf ausblenden" hides the button for screenshots; Alt+N still works.
- **What to note:** what you expected and what happened, a number you did not believe, a moment you wanted to stop or to go on, a choice you looked for and did not find. One thought per note; a voice note of 20–60 seconds is plenty. Observers note the player's words and their own interpretation as separate notes (tag the interpretation *Idee*).
- **Where a note lives:** on „Notiz speichern“ the note is kept at once in the browser's library (IndexedDB; the game asks the browser to keep it, since Safari may clear a site's storage after days without a visit) and then **filed as a GitHub issue** labelled `playtest-note` in this repository (`app/api/feedback/notes/route.ts`, client `lib/feedback/sync.ts`): the words, the tags, the moment, the seed and, when it arrives, the transcript (the same issue is updated). Recordings and save points stay on the device. „Alle Notizen“ shows per note „Gesichert als #N“ or „Nur auf diesem Gerät“; a note that could not go is sent again when the page loads or the notes open. Needs `FEEDBACK_GITHUB_TOKEN` on the server (fine-grained token, this repository only, „Issues: Read and write“; `FEEDBACK_GITHUB_REPO` overrides the repository). Without it, notes stay local and the export below is the way out. The issues are public, like the reports.
- **Agents collect the notes** with `gh api 'repos/OskarKrafft/political-sandbox/issues?labels=playtest-note&state=open&per_page=100'` (each body ends with the raw note as JSON and `<!-- playtest-note-id: … -->`), act on them, and close an issue with a comment naming the change once it is answered.
- **After the session:** in the note dialog, **Alle Notizen → Alle exportieren** (with recordings and save points) writes `mehrheiten-notizen-<date>.json` (the dialog then keeps a "Datei speichern" link and says if the export failed); **Als Text kopieren** puts the notes on the clipboard to paste into a chat (without recordings and save points). Then `npm run feedback:report -- <file> [folder]` writes `bericht.md` (the notes in order of play, with their moments and transcripts) and beside it the recordings (`notiz-NN.webm`) and the moments' save files (`spielstand-NN.json`). The folder defaults to `docs/playtesting/notes/<date>/`: keep the report there for the agents (it is read in the next session); the recordings stay local (`.gitignore`), the transcripts in the report are what agents read.
- **Reproducing a moment:** open **Spielstände → Spielstand aus Datei laden** with a `spielstand-NN.json`; the game opens as an imported copy at that very month, with "Wo Sie stehen" first. Agents load the same file in tests through `readSaveFile` and `loadState`.
- **Saves during a playtest:** every game saves itself; "Zur Startseite" keeps it, and the landing page offers **Weiterspielen**. Set a save point (Spielstände → "Speicherpunkt setzen") before a decision you want to try both ways. To test the return after a break (criterion 5), load a game from the landing page: the recap "Wo Sie stehen" opens as it would after three hours away.
