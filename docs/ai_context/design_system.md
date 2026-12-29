# Design System — Political Sandbox

**December 26, 2026 · Yard camera.** Keep 2D and 3D interchangeable at the same location and time. Retain the camera when adjusting terms or switching cities. Allow horizontal touch rotation and vertical page scrolling. Pair a tap on the yard with a keyboard-accessible financing action. The 2D image retains the same text description if WebGL fails.

**December 26, 2026.** In Analyse → Atlas a place keeps its viewing angle as time, funding and the comparison change. Today always uses saved stock. Mark conditional images, operator response and progress in text, including an accessible image label. Use the same controls for both cities. Keep the visual and offer side by side on desktop. On narrow screens link from the offer back to the scene and show projected progress on that link.

**December 25, 2026.** In Analyse › Atlas › Welt the vector globe rotates by drag at base zoom and east/west buttons. Zoomed views pan. Day and night textures retain their original centre. The conflict and AI themes repeat map targets as keyboard-accessible buttons. The selected place offers editable proposals and the player's own move. The capital market comparison in Haushalt opens on demand. Distinguish model dates and projections from recorded votes.

**December 24, 2026.** A failed proposal offers a read-only review of a possible alliance beside the retry action. Label counteroffers explicitly. Only the normal team dialog commits a person. Keep promise text wrapping on mobile. File import is also reachable in the landing footer, even on an empty device.

**Current Version**: Palette v5 and the app shell (December 15, 2026); older sections below are history where they differ
**Status**: Active Design System
**Origin**: Ported from a Loveable.ai prototype in December 2025 (prototype source removed in October 2026; see git history).

---

## Design Vision

Political Sandbox combines the gravitas of German political institutions with the clarity of modern data journalism, the strategic depth of grand strategy games like Crusader Kings III and Europa Universalis IV, and the squad management of Football Manager.

The design is intentionally **neutral and institutional** - the player's chosen party should inform accent colors, not dominate the base palette. This allows the interface to feel like a professional political simulation rather than partisan propaganda.

---

## Palette v5 and the app shell (December 15, 2026) — current

The owner approved concept art round 5 (`docs/concept-art/`, target UI in `docs/product_vision.md` Section 9.4) and asked for the game to follow it. This section overrides older colour and type notes below where they differ.

**Calm by default.** A dark neutral base is the default theme (`lib/theme.ts`: nothing stored means dark; light and "wie das System" are explicit choices). One accent, sage. Colour only carries meaning: **yes / done** sage, **open** amber, **no** rose, **own party** a small party-colour dot. Paper (a light card on the dark base) is used sparingly, for a document or a decision; the owner found strong light/dark contrast tiring.

| Token (Tailwind) | Dark (default) | Light | Use |
|---|---|---|---|
| `background` | #11161B | #EDEBE5 | page |
| `card` | #171E24 (s1) | #F8F7F3 | panels |
| `card-elevated`, `popover`, `raised` | #1D252C (s2) | #FFFFFF | inner surfaces, menus |
| `border` / `input` | #252C33 / #303841 | #D8D3C8 / #C9C4B8 | hairlines (≈ white 7.5 % / 13 %) |
| `foreground` / `muted-foreground` / `dim` | #E4E8EB / #97A1AA / #6B757F | #1D252C / #4F5861 | ink, mute, dim |
| `primary`, `success`, `ja` | #8CCFC1 | #235F57 | the accent; yes and done |
| `warning`, `signal`, `majority` | #DDAE66 | #8A5A12 | open, tight, "knapp" |
| `destructive`, `nein` | #DB8086 | #A8424B | no |
| `paper` / `paper-foreground` / `paper-muted` / `paper-accent` / `paper-line` | #DCD8CE / #1D252C / #4A535B / #235F57 / #C9C4B8 | same | the paper card |
| `party-spd` | #D9443A | #C8362D | own-party dot only |

**Type.** Titles in **Newsreader** (`font-serif`, also `font-display`, h1 and h2), with one italic sage accent word (`<Accent>`). Everything else in **Archivo** (`font-sans`; h3–h6 stay Archivo so cards read as interface). Numbers condensed and tabular (`font-numeric`). Uppercase eyebrow labels (`.eyebrow`, 10.5 px, tracking .16em) above titles and panels.

**Shape.** Panels radius 16 with one hairline (`rounded-2xl border bg-card`); buttons radius 10, the primary button sage with dark ink; segmented switches with a sage-tinted active segment.

**Logo.** The first mark (October 13, 2026): two whole arcs of the chamber and the gold majority line, drawn freely in the text's own ink (inner arc at 45 %), beside the name in wide semibold Archivo (`components/common/Mark.tsx`, `Logo`; favicon `app/icon.svg`). No tile, no flag colours: the Schwarz-Rot-Gold tile of December 15 was reverted after the owner's playtest note #88. Whole arcs, never a chamber cut into seats.

**The app frame.** Desktop: a top bar with the logo, six tabs (Lage · Kalender · Vorhaben · Analyse · Team · Presse), the own-party dot, the month and a gear for Einstellungen. Phone: the same six tabs as a bottom bar, the gear in the top bar. TV interview and Parteitag stay their own event screens. The building blocks are in `components/shell/` (see `docs/sessions/now.md` for the API): `Eyebrow`, `Accent`, `PageHeader`, `Panel`, `PanelLink`, `Segmented`, `Meter`, `GateIcon`, `GmMove`.

**"Eigener Zug".** Every list of options ends with a dashed sage option that hands the player's own words to the Game Master (`GmMove`): "Beschreib es in deinen Worten. Der Game Master übersetzt es ins Spiel." The Game Master translates it into moves of this game; the world computes the effects (no metric deltas).

### Interface principles from the product vision

- **Player experience is a design constraint.** Apply vision pillar 10 and Sections 9/11.5 to mechanics and flows: identify the intended player, meaningful choice, stakes, feedback and reason to engage. The patterns below are implementation tools; their success is judged in observed play.
- **Decisions before detail.** Give the player a clear situation, relevant choices and feedback, with deeper data nearby. Guidance and detail levels serve different experience levels and play styles in the same world.
- **Reward reflects the world.** Show real progress, relationships, discoveries and setbacks in relation to the player's goals; distinguish announcement, decision and implementation. Do not invent metric bonuses to make feedback feel satisfying.
- **Cards are views, not rules.** A card presents an action in the world model. It never shows authored effect numbers as facts; expected consequences appear as adviser estimates from the model, labelled as estimates with their uncertainty.
- **"Why?" on every number.** Any value that changes can be opened into its causal trace.
- **Assumptions are visible.** Contested assumptions have a settings panel and are named wherever they drive an outcome.
- **Free text is always available.** Next to the cards, the player can always type "I want to…".
- **Briefing first.** Each round opens with an adviser-style summary with drill-down.
- **Party-neutral.** The interface never takes a side; see principle 4 below.

### The redesign: benchmark and direction (October 14, 2026, in progress)

The owner, after playing: the opening "gives a really bad first impression", the game screen is overwhelming, and the game should be "state of the art, easy to read, easy to play" without losing depth, with the excitement of an election night, maps of Germany and Europe, good charts and animation, humour, and a second way in for players with one idea (the idea mode, vision Section 10). Kept: the name, the logo, the landing's first screen and the hemicycle animation. A clickable prototype on a design canvas (election night, the idea mode, the month) shows two visual directions with numbers computed by the world model; the owner chooses before the real screens are rebuilt.

**Category benchmark, by player task** (vision 9.3; the owner's list of state-of-the-art political games, compared by what each solves for the player):

| Player task | Who solves it best | What we take | What we avoid |
|---|---|---|---|
| Understand my situation and care about it | *Suzerain*: a political novel over a simulation; ministers speak, every decision arrives as a scene with people and stakes | The opening and each month as scenes: people talk to you, the press reacts, consequences come back as story; a narrator with dry wit (the office manager) | Fixed branching content: our scenes are generated from the world's state, never scripted outcomes |
| Feel an election | German election-night television (18:00 projection bars, seat semicircle, gains and losses) and live data journalism (the "needle" of uncertainty) | The election as a broadcast: countdown, bars that rise, seats that fill, a map that colours in; uncertainty shown honestly | Fake suspense: numbers are the scenario's or the model's |
| See why things happen | *Democracy 4*: policies and outcomes as a visible causal web, hover to see what feeds what; *Crusader Kings III*: nested tooltips that explain every number | "Warum?" on every number as a web of drivers; our mechanics already declare what they read and write, so the graph exists | A wall of icons; the web opens on demand from the number the player cares about |
| Get a law through | *Lawgivers II* and *The Political Process*: parliaments of individual lawmakers, committees, editable bills and electoral systems | The procedure as a visible path; every vote as Stimmkarten (blue yes, red no, white abstain, as in a roll-call vote in the Bundestag); individual dissenters as their own row | Spreadsheet presentation (*The Political Process* is "government software from 2004") |
| Read a country | *Victoria 3* and *Lawgivers II*: map modes (results, governments, economy) | Germany as a map with modes: election results, Länder governments and the Bundesrat, problem pressure, household incomes; Europe for treaty votes; later the 299 Wahlkreise | Decorative maps: each mode answers a question the player has now |
| Power comes from society | *Victoria 3*: interest groups whose power follows the economy; laws need coalitions of groups | Interest groups and wings shown with their stake and strength on every bill | — |
| Manage a squad | *Football Manager*: an inbox of decisions, a squad with faces, chemistry and growth | One decision in focus, the rest queued; people as cards with portraits and history | The FM data wall |
| Short, satisfying decisions | *Reigns* (one card, two choices, humour) | Forks in the idea mode: few options, each previewed, often funny | Binary oversimplification |

**Where we go beyond the category:** free text that becomes a real move in the world (no game in the list can be asked "why doesn't the SPD just introduce a wealth tax?"); German institutions as they are (Bundesrat, Karlsruhe, debt brake, coalition committee); every number traceable to its cause; contested assumptions as settings.

**Principles for the redesign:**
1. **A scene, not a form.** Every screen has one stage, one focus and one primary action; the rest waits in a queue or a drawer.
2. **People and press carry the story.** Persons, parties, outlets and a narrator speak; numbers back them up.
3. **Data as broadcast.** Bars, seats and maps animate once, with purpose, like election-night graphics; reduced motion shows the end state.
4. **Votes look like votes.** Stimmkarten for every decision on a bill; a fork shows each option with today's outcome and who would remember it.
5. **Maps answer questions.** Map modes for the Bundesrat, election results and problems; Europe when the EU decides. The **Atlas** (Analyse › Atlas, December 15) is one dark, framed map from the world to the Kreis, kept soft (slate `#141B21` rather than black, off-white ink `#D9DEE2`, lines at a third of their old weight; owner: the black and white was too strong): Ja in sage, open as a hatch, the selected place outlined in warm gold, label pills that never overlap, satellite or night only as a muted layer under the vector map.
6. **Why is one tap away.** The causal web behind a number, the factors behind a situational value, the assumption behind a driver.
7. **Humour as relief.** Dry, believable lines (owner: "wry, but believable"); real people are never ridiculed and never quoted.
8. **Honest reward.** Progress, milestones and shareable debriefs come from what happened; no dark patterns, no fabricated bonuses.

**Two directions on the canvas:** *Plenum* (light: ground #EDF1F6, ink #13213A, Ja-Blau #1D58BF, Nein-Rot #B52C37, signal amber #855400 for live moments; since October 26 primary, success, warning and destructive are dark enough that their text on their own 10–15 % tints reaches 4.5:1, measured with axe-core) and *Lagezentrum bei Nacht* (dark: ground #0B1422, panels #121E31, ink #EAF0F8, brighter party colours). Both use one typeface, Archivo, with its width axis as the voice: expanded and heavy for headlines, condensed with tabular figures for numbers, normal for text.

**Map data:** the Atlas uses the Kreise and Länder of BKG VG250 (Stand 1 January 2026, © GeoBasis-DE / BKG, dl-de/by-2-0; attribution on the map), Natural Earth countries and NASA Blue/Black Marble imagery (`scripts/geo/`); the small maps elsewhere use the Länder outlines from *deutschlandGeoJSON* (public domain, Unlicense); the strongest party per Land and the Wahlkreise won by Zweitstimmen in 2025 from the Bundeszentrale für politische Bildung; the results from the Bundestag's report of the provisional official result. For the 299 Wahlkreise the game needs the Bundeswahlleiterin's geometry and results (Datenlizenz Deutschland, attribution required).

**Found on the way (fixed October 14):** the coalition screen hardcoded FDP 3.5 % and BSW 4.9 % (now from `election-2025.ts`: 4.3 % and 4.97 %); the stage tracker of an opposition motion showed the coalition committee and the cabinet as passed although a motion skips them (now it starts in the Bundestag).

**The owner's feedback on the prototype (October 14):** both themes, light and dark ("dark mode and regular mode both"); the cockpit must scale to the full game; the trend lines in the header were odd (trends only where there is history); playful is right, but less silly (no "Mama schreibt"); more dynamic elements: drag and drop to put people into positions, portraits of politicians, animation; a desktop app is welcome; the idea mode must let the player explore every path, including a grand bargain (built: "Tauschgeschäft").

### The idea mode (October 14, 2026, first version)

The first screens built on the redesign's tokens, following the prototype on the design canvas. One header for all four steps: the mark, "Eine Idee durchspielen", the steps as a short ordered list (Idee, Wege, Durchspielen, Bilanz; the current one bold, `aria-current="step"`), the theme switch and the way back.

| Step | Pattern |
|---|---|
| Idee | One question as the headline ("Was soll die SPD durchsetzen?"), a large field "Ich möchte …" with a strong border, examples as chips that start the idea at once on their own rule (December 23, 2026: as a suggestion does in a chat; the first tap had only filled the field), one primary button for the player's own words; beside it, how it works in four numbered steps and whether a model answers. While the office works, the bottom bar says what it does (and, while the model reads own words, its progress); the button steps aside, never a greyed button that looks as if the game hung. |
| Wege | The reading as the headline (the model's summary, or the player's own words when only the keyword search read them), the procedure and the change as facts, the Game Master's note as a quote. Each route is a card: kicker ("Wie gedacht", "Der halbe Schritt", "Tauschgeschäft"), the idea as it goes in, today's verdict in success or warning colour, a bargain's prices as a list per party and stage, what it costs the SPD; the route that passes gets the filled button. Beside: who is for and against (party chips on Ja or Nein surfaces with the party's colour as a stripe) and who wins or pays (bars in Ja or Nein colour, euros per household and month). |
| Durchspielen | Three columns that collapse to one on a phone: the law's path (stages with check, cross, current, open), the feed and the comparison. The feed reads like a live ticker: a month rule, people with monogram rings in their party's colour, groups, the narrator in italics, steps on tinted surfaces, votes as **Stimmkarten** (`VoteCards`: segments weighted by seats or Land votes, Ja blue, Nein red, abstention white, the voter's colour as a stripe on top; the label reads the vote in words). A fork is a card with a signal border: "Ihre Entscheidung", the question, the situation, the options as large buttons with today's outcome and details underneath, and a field "Oder in eigenen Worten" for the Game Master; a fork comes into view title first, just below the feed's head, and takes the focus without a second scroll (December 22). A fork is only asked where something can be weighed against the vote: a card whose one option would be "Abstimmen lassen" is not shown, the stage decides and the defeat's card follows (December 22). The feed's head sticks to the top of the screen with the month and the controls; its first button keeps its place, running to the next decision and, once one waits, leading to it ("Deine Entscheidung ↓"); on a phone the pause is its icon and the fast-forward reads "Zur Entscheidung", so the head is one row. While the feed runs, its newest line stays at the bottom of the screen, never the panels beneath it. Reduced motion shows items without animation. The comparison column shows each number with and without the idea and the difference in success or destructive colour. |
| Bilanz | The outcome as the headline ("Beschlossen nach 6 Monaten"), the changes rule by rule, then panels: with and without, the law's path, why it went as it went, what it would take, the player's decisions; the primary action continues in the same world. |

**The narrator and the press (October 14):** the chief of staff's line closes a month in the feed (italic, muted) and sits in the right column as "Ihre Büroleiterin", with a small "KI" mark and the model's name in its title when the Game Master wrote it, and three pulsing dots while she writes. On a phone the right column shows only the comparison: her line stands in the feed, where it carries its own "KI" mark (December 22), and the panel "Gerechnet, nicht erzählt" is left out. Headlines appear as a **Pressespiegel**: one bordered strip, three cells side by side (stacked on a phone), each paper in its own register — BILD in the display face, black and in capitals; taz in italics; FAZ narrower and plain — with a footnote that they are fiction written by the Game Master and not read by the world. The debrief opens with her last word and keeps the whole story ("Der ganze Verlauf") one click away.

**Election night in scenes (October 15; owner: "best of both worlds" with the design canvas, replacing the one-page broadcast of October 14):** the 2025 opening and the end of the term tell the evening as scenes (`ElectionNight`), each one statement, one picture, one voice and one way on. Left: the kicker (place or time, with a gold dot), the statement as a large headline ("16,4 Prozent.", "Ohne Sie geht es nicht.", "Ein Land, vier Farben.", "Ihr Telefon klingelt."), one paragraph, and a voice card (the campaign manager, the chief of staff). Right, in a large rounded card: the picture — the countdown ring to 18:00, the result as columns (the player's party outlined, a dashed five-percent line; rows on a phone), the chamber filling with the majorities as cards (Mehrheit in Ja blue, zu wenig muted, ausgeschlossen in Nein red), the Länder by their strongest party (map mode `result`), and on the 2025 night the phone with the party's messages. At the bottom a bar with "Wahlabend live", the evening's lines as a ticker (a list for screen readers), the scene dots, Zurück, Überspringen and the way on. The header carries the formation steps (Wahlabend first) and the clock of the scene. The 2025 night ends with the call: "Rangehen" or "Erst die Partei hören", then "Weiter zur Einladung". The end of the term tells countdown, result and seats, then "Zur Bilanz der Legislatur". Every sentence is computed from the result (`nightStory`, `landStory`) or the official record; reduced motion starts at the result; focus moves to each scene's statement.

**Portraits and drag and drop (October 14):** every person has a `Portrait` in a ring of their party's colour, in three kinds and never a made-up likeness of a real person: a photo when `lib/game-data/portraits.json` lists one (author and licence in its title; since December 15, 2026 every person of the starting cast has an AI-generated studio headshot, `scripts/images/generate-portraits.py`; since December 23 about three in ten have roots outside Germany, in office as among the talents, and crowds in the scenes are mixed: visible, never a checklist in one picture), otherwise for a real person a monogram of their initials in the party's colour (a grey silhouette until October 28), and for a fictional talent an illustrated bust whose skin, hair, glasses and collar follow from their id, marked by a dashed outer ring. People are placed by drag and drop (`OfficeBoard`, dnd-kit): forming the team, a person is dragged from "Ihre Leute ohne Amt" onto an office (whoever held it swaps into the dragged person's old office) or back to the bench; while someone is carried, every office shows how well they would fit it ("passt sehr gut, kennt das Amt, kennt das Fachgebiet" in success, "fachfremd" in warning). In the game's team, a grip on each card picks a person up; dropping them on an office opens "Umbesetzen" with them chosen and the consequences shown, and nothing happens until the player confirms. Pointer, touch and keyboard (Space, arrows, Space, Escape) work, with German announcements for screen readers; every office keeps its select as the plain alternative.

**Maps (October 14):** `GermanyMap` shows the sixteen Länder as one SVG (outlines from deutschlandGeoJSON, public domain) in three modes: by government (the leading party's colour mixed 70 % into the card colour), by the Bundesrat's arithmetic (Länder of the coalition parties alone in the majority gold, mixed governments hatched gold, the rest muted — never the Ja blue, so a map of blocs cannot be mistaken for a vote) and by a vote (Ja blue, Nein red, abstention hatched white — the Stimmkarten colours). Each Land carries its Bundesrat votes as a number; Bremen, Hamburg and Berlin get their label outside with a thin line. Every Land is focusable (Tab) and hoverable: the caption then reads its government, votes and, for a vote, its reason; otherwise the caption is the legend with the vote totals. The same sentences are each Land's accessible name. Used for today's Bundesrat on a draft (idea routes; "Die Länder heute" on a pending bill), for a decided Bundesrat vote (feed, debrief, a bill's record).

Category references: live election tickers and data journalism for the feed and the comparison; *Reigns* and *Suzerain* for a single decision in focus with its stakes; the Bundestag's own voting cards for votes. What we do not copy: a timeline that narrates outcomes the world did not compute — every feed item comes from the log, the bills' records and the persons' and parties' acts.

### The game screen: the cockpit (October 14, 2026)

Rebuilt on the redesign's tokens so that it scales to the full game (owner: "the cockpit must scale to the full game"; "trends only where there is history"). The loop below stays; the layout changed:

- **Header** (sticky from tablet width): the mark, the month in the display face with its count to the election, the **key numbers** (`KpiStrip`: the player's poll, the government's approval, the members, the coalition, the partner's satisfaction — each with its change against last month, a trend line only from the third month on; the poll opens the history of all parties), the theme, reset and the primary **Monat beenden**. On a phone the button sits in a bar at the bottom, at the thumb.
- **Areas** in a rail on the left (`role=tablist`, vertical; a scrolling row on a phone): Ihr Monat (with the number of things on the desk), Gesetzgebung (bills in procedure), Team (free assignments), Haushalt & Wirtschaft, **Länder** (the map: Bundesrat arithmetic or governments, and how the Länder would vote today on each of the player's bills), Lage & Akteure, Warum?, Chronik, Spielregeln, Modellwerte for experts. The detail level sits under the rail (in the header on wide screens).
- **Ihr Monat** is one stage: the papers' headlines and the chief of staff first (`MonthVoice`; written by the Game Master after the month ends, the game's own line otherwise), then the Lagevortrag, then Ihr Zug (decision, Game Master, advisers, the desk: challenge, motions, assignments; all actions; end of the month). **At "Einfach"** (since October 25) the move is focused: the advisers' three suggestions first, then "Ich möchte …", then the team behind one line ("Aufträge vergeben"; this month's results always shown) and the full menu behind another ("Alle 8 Aktionen ansehen"); the move's first sentence says where things are. A motion the SPD refuses anyway is one line at every level, never a ballot with one option. **Lessons:** the chief of staff explains one thing next to it, the first time it matters (`Lesson`, a note "Hinweis: …" with "Ihre Büroleiterin · Hinweis n von 10", or "Zur Lage" for the four lessons that only a situation calls for — a shock, budgets of the Länder under stress, a power question, the EU's procedure, "Verstanden" and "Keine Hinweise mehr"); at most one new lesson a month; kept per browser. **Delegation** (since October 25): "Den Beratern übergeben" sits at the left of the move's last line, opposite "Monat beenden", disabled with the reason while a decision is the player's. Its dialog (`DelegationDialog`) asks two things — how long (3, 6, 12 months as a radio row, "höchstens so lange") and whether own bills may go in (one checkbox) — and says when the advisers hand back before anything is handed over. While they play, a progress bar, the months as they come ("Ihre Berater: …" and what the month report says) and only "Anhalten" (the month under way is finished). The digest "Während Sie delegiert haben" leads with why they hand back (a primary-tinted callout), then the four headline numbers with their change, then the months; "Monatsbilanz …" opens the last month's report. Beside it, from wide screens, **the situation at a glance** (`PollsCard`, `BundesratCard` with the gold Länder of the coalition, `TeamOnDuty` with portraits and free assignments as dots that open an assignment).
- Ending the month brings the stage back and opens the Monatsbilanz, which also starts with the papers and the chief of staff.

### The polish round (October 28, 2026)

The owner before the playtest: "this game looks great, it feels great, animations are great; the stats on the home screen are intuitive and easy to read; the language is easy to read, concise; the game introduces you to the different dynamics nicely." Vision 9.2 now names look and feel as part of done. What changed, and the patterns to reuse:

- **Gauges, not bare numbers** (`KpiStrip`, `cockpitKpis`): every key number in the header has a plain label ("Parteibasis", not "Mitglieder"), its value with the change against last month, a small gauge and a word for its reading ("stabil", "hält", "wackelt", "vor dem Bruch"; "zufrieden", "unruhig", "Aufstand droht"). The gauge hatches the zone in which the world acts — the partner's exit threshold, the party's leadership threshold, both read from the actors' traits — and the poll's gauge carries the last election as a tick. A tap opens the explanation (popover): what it means, the danger line and the distance to it, the change, the trend, what moves it, "Warum hat es sich bewegt?" (to the "Warum?" dossier) and, for the poll, the history of all parties. Words and bands are a presentation of the number; nothing in the world reads them. The strip sits in the header row from 1400 px and in its own row below.
- **Motion with a purpose** (`lib/motion.ts`, `app/globals.css`): numbers count to their new value (`useCountUp`, optionally from last month's value) and glow green or red for a moment when they move (`useChangeFlash`); the month turns full-screen while the world computes (`MonthTurn`: the month leaves upwards, the next arrives; 0.875 s at least, the compute runs behind it; no progress bar since December 23, 2026, because it read as loading); a report's parts arrive one after another (`.rise-in` with `--i`); a dossier fades in when its tab is chosen (`.tab-in`); cards that can be chosen lift under the pointer (`.lift`); buttons give way a little when pressed. Everything shows its end state at once with reduced motion, and nothing in the game waits for an animation there (`canAnimate`: tests and jsdom never wait).
- **The month report as a scene** (`MonthReportDialog`): "Monatsbilanz" as a small kicker over the month, a verdict in one line read from how the key numbers moved together ("Ein guter Monat für Sie.", "Ein Monat mit Licht und Schatten.", "Ein schwerer Monat." — `monthVerdict`, a reading of the world's numbers, never a score) with the biggest mover, the numbers as figures on tracks, each with its reason behind a tap (since December 22; tiles before), then the chief of staff and the sections. **At „Einfach“** (since December 22) it leads with what changed the month: the player's own sections (decisions, bills, the coalition's quarrels, the team, rules now in force) and, of the world's sections, only the lines marked `pivotal` (a shock, a Landtag election, a voice on the player's bill, a rebel in the own party, a party's answer to the player's move, a goal reached or lost); the rest waits right below behind „Alles aus dem Monat · N weitere Punkte“, which opens in place (a disclosure button, `aria-expanded`), so nothing moves above the reader's eye. No numbers section there (it repeated the tiles). From „Fortgeschritten“ everything stands in place.
- **A tour, on request only** (`CockpitTour`): a spotlight glides from the gauges to the month's decisions, the move, the dossiers, the situation and "Monat beenden", each with two or three sentences; skippable at every step, keyboard (arrows, Escape). Since December 16 it no longer starts by itself: it opens from Einstellungen › Spiel („Rundgang starten“). See *A start that explains itself* below.
- **Readable context:** the Bundesrat is a bar of its 69 votes — gold for the Länder the coalition governs alone, hatched for those it shares, the majority as a line — with one sentence ("22 sichere Stimmen, 35 nötig …"); the team's dots are explained ("Jeder Punkt ist ein Auftrag in diesem Monat"); at "Einfach" the budget dossier shows the six headline numbers, the debt brake and who wins and loses, and folds the rest behind one line.
- **People:** real persons without a licensed photo are shown as a monogram of their initials in the party's colour (no grey silhouette); the team screen opens with the leadership's suggestion in every office, ready to change by drag and drop.
- **Language:** the advisers' cards say "Ihr Monatszug", the negotiation says "Die CDU/CSU prägt Wirtschaft, Arbeit & Finanzen stark" instead of "führt (hoch)", the mandate's rest reads as a sentence, a goal's measure is labelled "Messlatte".
- **The playtest note** is a slim tab at the left edge (no longer a button over the bottom bars).

### The start page (December 22, 2026)

The owner: the design *"schreit zu sehr: made by claude"*; not new colours and fonts again and again, but *"kreativere und interaktivere darstellungen"*, and the start page above all should *"mit dem erwarteten Claude design brechen und modern kreativ sein ohne dabei die zielgruppe zu verfehlen"*. It replaces the dimmed photo hero with the serif title, the three equal cards and the list of facts.

- **The first screen is a vote.** An idea stands in the field (type your own, or turn to the next). The 630 members, drawn as game figures in their group's colour (`components/landing/VoteCrowd.tsx`, places in `crowd.ts`), sit in the chamber until the visitor calls the vote („Abstimmen lassen“), then walk to the side they vote for and stand there as high as they are many. The result is told when everyone stands. The black line is the votes needed; empty outlines are the votes missing („Es fehlen 46 Stimmen.“ → „Hol sie dir“). With a majority the yes camp cheers. A pointer parts the crowd.
- **Big movements belong to the hand** (owner's playtest, December 22: *"die animation ändert sich zu schnell und … lässt sich auch nicht mehr umdrehen"*). Nothing large starts by itself on arrival; it is slow enough to follow (3.2 s from seat to side), and a handle takes it there and back at any pace (`WalkSlider`, `useWalk`; also in a bill's Bundestag room).
- **The votes are the world's own** (`lib/game-data/opening-ideas.ts`): each group's judgement, recomputed by a test. An idea in the visitor's own words gets no invented vote: the chamber sits down and waits.
- **Things from a voter's life instead of cards:** the two dailies are sheets of a tear-off calendar (`CalendarHead`), the party choice is a ballot paper with one cross, „Weiterspielen“ is a strip above everything.
- **A ground of its own:** the majority line's gold, black, one paper white, in both themes (`.start-gold`, `.start-ink`, `.start-paper`, `.start-title` in `globals.css`). Titles in the logo's wide Archivo. This is the start page's exception; the game's screens keep their tokens.
- **Everything the picture says is also text** (counts, groups with their seats, the verdict); the canvas is `aria-hidden`. Reduced motion shows the figures in place.

### Things to handle on Lage (December 22, 2026)

The owner's *"kreativere und interaktivere darstellungen … mit effekten"*, in the game's own colours and fonts. One motif carries over from the start page: a game figure (`components/common/Figure.tsx`) is one voice.

- **A decision is tried before it is taken** (`components/game/DecisionTable.tsx`): the choices lie side by side; on a phone they lie below one another, all in view, and the one in front unfolds (a hand to swipe showed one at a time). Each says in two lines who it brings closer and who it costs, and in three words whether its bill carries today. Whichever is in front, a figure per forecast row steps towards the player or away, on one scale for all rows; outlines keep the places the other choices would give them. It is the advisers' forecast, labelled as an estimate, nothing of its own. One tap on „So entscheiden“ takes the choice; a stamp marks the card that follows, in the same place.
- **A bill has rooms** (`components/screens/BillRooms.tsx`): each stage of „Dein Gesetz“ is a door. Behind it stand those who decide: partners with their vote and reason, the Bundestag as figures running to their side (`VoteCrowd`), the Länder on the map with the line to the majority. Behind the bill: how it went (its record). Ahead: how it would go today (`previewEveryStage`).
- **A motion reads as a wedge** (`FocusBill`, December 23, 2026): in opposition the focus card is „Dein Antrag“, and its outlook word is what the vote does to the coalition in the wedge builder's words („Wechselnde Mehrheit“, „Koalitionszwang“ in the accent colour, „Die Koalition steht“ in warning colours; behind a firewall „Brandmauer hält“ or „Die Brandmauer steht“), with one line in today's terms; a motion rarely passes, so the votes it lacks are the rooms' detail, not the card's verdict.
- **A talk shows where it moved the partner** (`FocusBill`, December 23, 2026): the card of a motion draws the builder's picture of the coalition it presses (`CoalitionRift`: the bridge, the player's wedge, a crack for Koalitionszwang, a break for a split) with the junior partner's edge bar under it (`EdgeBar`, the builder's meter) in place of the issue's photo, so that a talk moves something on screen; behind a firewall the photo stays. One picture, one bar, no numbers beside them (the per cent is the meter's label on tap). Party names inside party colours are in the card's colour, since the party colours are light in the dark theme and dark in the light one. A motion's room says the votes it lacks without the warning colour.
- **A move answers first what the player asks next** (`PlayedNote`, December 23, 2026): after „Spielen“ the note under „Dein Zug“ says whether the card's bill carries and when it is decided (`billVerdict`, one sentence that Lage's card and Vorhaben use too), then what the card contains, without „Vorschlag (…):“ before each part, and „Zum Gesetz“ scrolls to the bill's card above. A bill that would fail turns the note to the warning colour. A month named for a decision is the month of the vote, as the stage track shows it (`finalVoteRound`), never a duration („in 5 Monaten“ read as a month later).
- **The month's headline names what moved** (`monthVerdict`, December 23, 2026): the month report opens with the best and the worst move of the key numbers in their own words („Die SPD legt zu, die Koalition knirscht.“, „Ein guter Monat: Die Regierung verliert Zustimmung.“), never a verdict that fits every month. A move that goes on from last month says so („legt weiter zu“) and a big one too („legt kräftig zu“, „in der Koalition kracht es“), so that a trend reads as a story and not as one line three times. The words say what the number did; the colour says whether that is good for the player.
- **The month report's numbers stand on tracks** (`components/game/MonthStage.tsx`, `lib/game-engine/month-course.ts`): each key number is a figure that steps from last month's place (outline) to this month's; every track is equally long in points, so a step is as wide everywhere. The hatched edge is where the world acts (the partner leaves, the members revolt), the tick the last election. A tap on a row opens its reason; the biggest mover stands open. The handle below takes all figures back through the months to the start, and says what the player decided then.
- **Bills lie as sheets where they stand** (Vorhaben, `components/screens/BillBoard.tsx`, `lib/game-engine/bill-course.ts`): one column per station, a sheet per bill with its author's colour (a figure is a voice, a sheet is a bill). What was refused lies below the line, under the station that refused it; a dashed outline shows where the selected bill would end today. A tap opens the bill's row, with its rooms; the filter lets the other sheets step back; the handle (`components/common/MonthHandle.tsx`, shared with the month report) takes them back through the months. The list below holds the same in words and is what assistive technology and the keyboard use.
- **A reshuffle is tried before it is made** (Team, `components/screens/team/TeamBoard.tsx`, `TrialPanel.tsx`; `tryAppointment` in `lib/game-engine/team-screen.ts`): people are faces, offices are seats, the reserve sits on the bench below the line. While someone is moved, every seat's rim says how well they fit; a tap on a seat (or a drop with the mouse) lets the faces change places, ▲ and ▼ mark who is pleased and who bears a grudge, and the wings' share of the offices moves along. It is the engine's own `appoint` on a copy; „Zurück“ keeps nothing. Below the board the trial stays at the foot of the screen, so the seats stay in sight. Nachwuchs leads to the same trial.
- **The month is a sheet of a tear-off calendar** (Kalender, `components/screens/CalendarScreen.tsx`, `components/screens/calendar/`; `lib/game-engine/calendar.ts`): a swipe or an arrow tears it off, going back lays the one before on again; the term above it is one line with a handle, elections as marks. The bills' sheets of paper lie on the day their body votes: upright once through, tipped over where refused, an outline where it depends on the stages before. The days are cards beside each other, and the card in the middle and the day on the sheet follow each other. „Wahlperiode“ is the wall of all sheets.
- **A statement is tried before it is made** (Presse, `components/screens/press/Newsroom.tsx`, `FrontPages`, `ToneLine`, `Reaction`; `tryStatement` in `lib/game-engine/press-screen.ts`): the stories are front pages on paper, one per story, the points below as large as the attention each gets. Under them the five outlets stand between critical and favourable, each on its own row; a tap prints that outlet's headline on the page, „Insgesamt“ shows them over all stories about the player. Whoever answers is a face; the line goes from bridge to sharp. While it is tried the outlets walk to where the statement takes them, their outline stays, and the page prints the draft; „Zurück“ undoes it, „Abschicken“ says it. On a phone the page, the line and the choices come together on one screen while a statement is tried. Mastheads are set in the game's two typefaces, never a real logo.
- **Wings are figures, one for a tenth of the members** (`WingsView.tsx`), standing as near as their mood.
- **A law takes effect on a track** (`components/game/LawEffects.tsx`, December 23, 2026): an enacted law's months run from the month it was decided to the next election: a wedge while its rules phase in, a band once they work in full („voll“ marks the point), the part behind today lit. Above it the timing in words („Wirkt zu 13 %, voll ab August 2026“), a warning where it works in full only after the election or a rule waits for a budget; below it what it does at full effect: the budgets in € bn a year, the household group that gains most and the one that pays most in € a month, the problems in words; gains `text-success`, costs `text-destructive`. The idea's debrief shows all of it under the stamp; Lage shows the player's laws while they take effect under „Das läuft gerade“, three lines each (budget, the most affected households, a problem).
- **The same effects before and after the decision** (`EffectLines` in `components/game/LawEffects.tsx`, December 23, 2026): what a package would do speaks the words an enacted law speaks, so the player recognises after „Beschlossen“ what she chose. The builder's track ends in the law and then „Wenn es voll wirkt“: the three weightiest lines (budget, the most affected households, a problem), when it works in full, „– erst nach der Wahl“ in the warning colour; every lever recomputes it and a changed value springs in (`animate-scale-in`). „Alle Wirkungen, wer gewinnt, wer zahlt“ is a disclosure with the rest and the households' bars. A choice card shows the same three lines boxed inside its button (`inline`: spans, a value too long for the row wraps under its label, right-aligned).
- **A model's reading stands where its button stood** (`components/common/ReadingProgress.tsx`, December 23, 2026): while the model reads the player's words (the idea field, a goal, the chief of staff), the button gives way to what happens, in steps of plain words, over a thin bar in `bg-primary` that approaches its end without reaching it; the button returns with the answer. Never a grey button with a spinner: it reads as a broken one. A disabled button says beside it, in the text colour, what it needs (the workshop: „Noch gilt überall der heutige Wert: Schieb oben einen Regler …“, and on the rule itself in `text-primary`).
- **What works already** (`EffectLines`, December 23, 2026): while a law phases in, every line on Lage carries a thin bar under its label, in the line's colour on a muted track, one length for all lines so they compare at a glance; under the full amount „jetzt 23 Mrd. €“ in small muted text. A problem has no amount: its bar alone says how far it works. Before the first rule moves and once the law works in full there are no bars. The month report names the law in „Dein Gesetz wirkt“ with today's money against the full amount.
- **A move's reaction at once** (`components/game/OppositionMoves.tsx`, December 23, 2026): after an opposition move, „Was dein Zug auslöst“ shows what already happened before what will: „So berichten die Zeitungen“ as slips of the front pages (paper background, each outlet's name in the game's own type from `FrontPages`, the headline in its voice; no tone word, the verdict is in the headline), the persons who speak up this month, then „Wer antwortet“ next month with the face, name, party and role of the answering party's leader. A line said with a face is not repeated in the text above.
- **A move gets faces at once** (`OppositionMoves.tsx`, December 23, 2026): right after a wedge, „Wer sich nach heutigem Stand meldet“ lists the persons who will speak on the motion this month (`moveVoices`, by the persons' own rule; a forecast, said as one): portrait, name · party, role below in small muted text, then what they do („wirbt für deinen Antrag“). Whoever crosses their own party's line carries it in `text-warning` („– gegen die Linie der SPD“): the crack the move is for. At most four.
- **A move's topic as a choice** (`OppositionMoves.tsx`, December 23, 2026): the debate shows today's three sorest points as a radio group of pills (since December 28 inside its opened preview; „Thema“, the sorest checked); a pick renames the card and puts that topic's own „Gewinn und Preis“ under it (computed in the engine worker; „Die Berater rechnen das Thema durch …“ until it comes), and the card plays the picked topic. The card itself stays one big button: options never go inside it.
- **Motion shows the change, the text says it:** numbers and names stand beside every picture; reduced motion shows the end state; the figures are hidden from assistive technology, which reads the forecast in words on each choice.

### Words before numbers (December 28, 2026)

The owner after his playtest (issue #169): model values like „+3,2 Druck Koalition“ are too mathematical; they belong in the settings. The rules at the simple level:

- **What people count in real life stays a number:** polls in per cent, votes, seats, euros, rents, dates. **What only the model counts becomes a word:** satisfaction, stability, approval, pressure, capacity, levers. From „Fortgeschritten“ on every number is there. The words come from `lib/game-engine/plain-words.ts` and use the key numbers' bands; a component never invents its own.
- **A forecast is a sentence** (`ForecastView`): „Die Spannungen in der Regierung dürften spürbar zunehmen.“ with an arrow for gain or cost. Three steps (etwas, spürbar, deutlich); what is too small to matter is not said. In a decision the figures keep their places and a word stands where the number stood.
- **An action is an aim, and it opens before it plays** (`OppositionMoves`, at every level). Closed: the aim and one line on why now. Open: „Was passiert“, „Was du gewinnen kannst“, „Was du nicht erwarten solltest“, what the advisers expect, then one button named by the act. One preview at a time. The third line is honest about what the move will not do.
- **Terms of parliament come second.** „Die Regierung zur Rede stellen“ is the title, „eine Aktuelle Stunde: eine Debatte im Bundestag“ the explanation; the glossary holds the term.
- **A preview answers the player's questions in their order** (the workshop): does it carry, what does it cost, who gains and who pays, who steps in, what follows. The answer to the first also stands beside the button that acts, because on a phone the preview lies below the fold.
- **A setting reads as what it is** (`settingWords`): a quantity keeps its unit, an index is a word plus „deutlich höher als heute“, a yes-or-no rule is two answers to tap, never a slider from 0 to 1.
- **A bill says where it comes from** before how far it is: one line on who introduced it, when and how, one line on what it would change (`billOrigin`, `billContent`).

### Opposition is the player's to play (December 29, 2026)

The owner: „der spieler entscheidet wie ers spielt“. A text that says what opposition is about names more than one way (own ideas, allies, the Bundesrat, challenging the government) and leaves the choice to the player. Confrontation is one way among others, never the purpose. A move is named by what the player asks for, not by whom it hurts; its preview still says plainly what it can set off. The government's numbers carry no good or bad colour in opposition and never decide whether a month was good.

### The month on one desk (December 29, 2026)

The rules of Lage at „Einfach“ (`LageDesk`, `Desk`; review of December 29):

- **One row a matter, one matter open.** A row says who put it there, its title, where it stands, what happens without the player, and its state in a word. What holds the month opens by itself, then the move. Nothing is removed: the full card opens inside the row, without a second frame or heading (`embedded`).
- **A person speaks for the matter** (`desk-voices.ts`): portrait in the party's ring, one or two short sentences to the player, the name. The line says only what the world holds (how the votes stand, a decider's reason, the line set). Nobody fits: no voice, only the party's colour.
- **Aim, move, act.** A choice among many starts with what the player wants (at most five aims, each with where it stands today), then the few moves that lead there, then one move with its consequence and the only button that plays it. A way back stands on top of every step.
- **A no comes with a way on.** Where a preview says that a bill fails, the button beside it opens the place to change it.
- **Something to look up is one line** with its most important point (`LookUp`), open on a tap; beside the desk on a wide screen it stands open.
- **What the player got leads** (`MonthMoments`): a law, a goal, a loss come before the key numbers, with picture, stamp and the way it took. Only facts of the world, and only in the month they happened.
- **The button that ends the month comes after what the month is about**; it is primary once the move is made.

### A start that explains itself (December 16, 2026)

The owner: *"es muss den Weg nicht aktiv zeigen sondern es sollte so gut sein das man es direkt versteht … Intuitiv design"* (vision 9.4). The rules for every screen from the start page to the end:

- **No layer over the game.** No welcome dialog, no tour that starts by itself, no step-by-step card, no locked tabs, no course of interface hints. A new game starts at the simple detail level; the level is a setting. What the chief of staff still says on her own explains the world (a shock, a fight over the rules), never the buttons (`lib/game-engine/onboarding.ts`).
- **One obvious next action per screen,** named by what it does: „Als SPD beginnen“, „Delegation schicken“ / „Selbst verhandeln“, „Regierung vereidigen“ / „Team ändern“, „Regierungsarbeit beginnen“, „Monat beenden“. The alternative stands beside it as a secondary button, never behind a dialog. On a phone the action stays in reach at the foot of a long screen (sticky bar).
- **The start page plays the game's one question** (see *The start page*, December 22, below). „Ganze Wahlperiode spielen“ in the header leads to the party choice from anywhere.
- **Proposals are defaults you can accept in one tap:** the delegation's mandate, the leadership's team on the signed contract. Changing them is the second way, not a required step.
- **If a screen needs a text to be understood, fix the screen.**
- **Money for people, in euros, with its cause** (Analyse, December 16): gains per household in sage, losses in muted red, the amount in text colour beside the bar; bars start at a middle line only when some gain and some lose, otherwise at the left edge. A card about a bill names the bill and, if it moves no income, says what it does instead (the problem it eases, when it works in full). Budget room is the stricter of this year's and next year's, as the parties judge it.
- **Goals in words, the number on tap** (December 22): a value without a unit of its own (problem pressure, a course between two poles, a rule's 0–1 setting) is said as a word or as a change from the start („Druck deutlich geringer als zu Beginn“, „näher an „starker Mieterschutz““, „Strenge: mittel“), an index as „50 von 100“; the model number follows behind „wie viel?“ (`numbers()` in the engine, `GlossaryText` or `ModelText` on screen). Percent, euros and years stay numbers. Where a player sets such a value, the input uses the Lagebild's 0–100 scale with the word beside it.
- **The effect beside the lever** (December 22): a builder whose levers change a reading (the daily challenge's track, the wedge's coalition and break line) puts the reading left and sticky and the levers right from desktop width (`lg`), so each pull shows its effect without scrolling; the bottom bar with the verdict and the one button is as wide as the content. Phones keep one column, the reading first.
- **Every lever says what it does** (December 22): each offer and talk card in a builder carries one line on what it does to the package before it is chosen (`leverEffect`), between its name and its price: what carries or opens a gate in `text-success`, a step closer in `text-foreground`, a lost count or nothing in `text-muted-foreground`, a turn against the package in `text-warning`. A chosen card says what taking it out would lose. The price stays below in its own line, so a card reads gain, then cost.
- **The bar's button follows the verdict** (December 23, persona quick check: a failing package offered „Einbringen“ while its remedy stood out of view, and players lost on it): where the package fails for certain and the office has a remedy, the bottom bar's primary button is „Übernehmen“, the line above says what it sets and what it is worth („Was hilft: das Paket deiner Büroleiterin · 45 Punkte“), and „Trotzdem einbringen“ stands below as a quiet text button; while the office searches, the primary waits with a spinner and the line says so. Where nothing carries, „Trotzdem einbringen“ is the outlined button beside „0 Punkte, solange es scheitert“. The doomed move stays possible (a defeat can be a move of its own), but it is never the obvious one.
- **A defeat opens the puzzle again** (December 22): the defeat card offers „Selbst ein Paket schnüren“ after the routes that carry today, then stop. A route that would fail today too is no option on the card (December 23): it stays a preset in the builder, where its gates show what blocks it. It opens the builder at its top on the world after the defeat, „Neuer Anlauf“ as the eyebrow and the defeat's reason in one line on a warning surface above the explanation, so the player sees why before choosing what to give. In the day's challenge the builder's line and the result add „Für den Tag zählt dein erstes Paket.“: a new attempt plays on, the day's score stays.
- **A promise the decision keeps** (December 22): where the Game Master's reading of a red line could decide a stage, „Einbringen“ asks it first. Meanwhile the verdict in the bottom bar gives way to a spinner and „Die CDU/CSU prüft deinen Entwurf …“ (role status), the button is disabled and the package holds still (inert, dimmed). A reading that turns the verdict keeps the builder open; it scrolls into view as a note under the head: the AI pill (title „Von der KI eingeschätzt (model)“), „Die CDU/CSU liest ihre rote Linie „…“ härter als nach den Regeln“ in words with the factor on tap, and the model's reason in quotes below, on a warning surface when harder. Every board then judges with it, and a second tap puts the package in without asking again. A new attempt after a defeat shows the partner's readings the same way, so the gate's answer has its why.
- **The gate's answer, also over a red line** (December 23): where no single lever carries the failing gate, the chief of staff searches a package that carries the whole way while the player reads. Meanwhile the gate says „Was hilft: Deine Büroleiterin sucht ein Paket, das trägt …“ and the office's own packages wait, so that the answer does not change under the player's eyes (about two seconds on a slow phone). Then „Deine Büroleiterin findet ein Paket, das trägt (45 Punkte):“ with one line per card it takes, in the cards' own heads („Deine ganze Idee“, „Preis der CDU/CSU: Asyl- und Grenzpolitik, Verteidigungsausgaben …“, „Stefan Lorenz spricht mit der CDU/CSU“), the numbers on the cards, and one button, „Übernehmen“; a gamble says „ein Paket mit Chance (27 % Chance, 18 Punkte)“. Where none carries the gate says so honestly, with what bringing it in costs there and the other way out: „Deine Büroleiterin findet heute kein Paket, das trägt. Bringst du es so ein, sagt die CDU/CSU im Koalitionsausschuss Nein – das merkt sie sich, und die Presse schreibt von deiner Niederlage. Oder versuch eine andere Idee.“ Never a promise the game cannot keep. The bottom bar of a failing package says „0 Punkte, solange es scheitert“. The day's puzzle keeps its answer: there the gate says „Kein einzelner Hebel trägt es heute. Kombiniere Angebote und Gespräche.“ The office names the best way it knows, not the nearest (December 23, after the next quick check: a talk had turned the committee into a 13 % long shot, a quarter of the pension level stayed a 16 % one): where one lever passes the gate but the package is worth more, the gate offers the package; while the search runs, a lever that would not carry the whole way for certain waits with it. A gate opened for its reasons scrolls them into view above the bar.
- **The goal in the head** (December 23): on a phone the story's sticky head carries the bill's way under the month and the controls: one segment per station (passed solid, the one under way lighter and breathing, since accent and success share a colour; failed red; open muted) ending in the word „Gesetz“, and one line, „Station 1 von 4: Koalitionsausschuss im April“ (the year only when it is not this one), „Gescheitert im Koalitionsausschuss“, „Beschlossen: Deine Idee ist Gesetz“. The panel „Der Weg des Gesetzes“ stays beside the story from `lg` on and is not shown above it on a phone. Story lines and vote results fold model numbers behind „wie viel?“ like every other text; a package's line names the idea in full and its concessions once by name, their numbers behind one tap; a builder package is titled after the idea („… und weiterer Regeln“). On a card before a stage the option to vote says what follows („Danach: …“), since the card's text already says why it would fail.
- **Lines and counts add up** (December 22, late-game pass): a list beside a count shows every item the count leaves undone. „Jetzt entscheiden“ lists open decisions (gold) and those with a default (muted, „Standard gilt“, what holds without a choice); only decided ones are left out. A count says what the reader can reach: a simple majority needs half of the yes and no votes plus one (never „481 nötig“ against 480 no votes). A list that grows with the term shows what is in play and the latest few, the rest behind „… ältere zeigen“, never cut without a word. Labels wrap rather than end in „…“ where the name is the content (household groups); a stage's rule sits under its body.
- **Screens agree, and every warning has its move** (second audit, December 16): the same vote sits in the same month on Lage and in Kalender (`calendar.ts` follows the engine: start + months − 1); a bill has one outlook word everywhere (`bill-outlook.ts`); a count is labelled when a forecast stands beside it. A warning that names a risk offers the move that answers it (to the person, a talk with the wing, „Besetzen“ for an empty office); an option that changes nothing steps aside instead of costing the player.

### Actionable analysis and the AI settings (October 28, 2026)

The owner: "if I look at screens, I should know what I can do … not necessarily that you can immediately click on something, but that the analysis is actually pointing you towards a certain political action … the data analysis and data presentation should be really top-notch." Every screen starts from the player's question and ends in a move:

| Screen | The player's question | What answers it |
|---|---|---|
| Ihr Monat | What does the situation ask of me now? | "Was die Lage von Ihnen verlangt": the four most urgent findings |
| A key number in the header | Is this good or bad, and what do I do about it? | The gauge's popover: the word, the danger line and the finding about this number with its lever |
| Monatsbilanz | What now? | "Als Nächstes": the most urgent finding at „Einfach“, the two most urgent from „Fortgeschritten“ |
| Gesetzgebung | Will my bill pass, and what would save it? | Where each own bill fails today, the votes, the talk that counts there |
| Haushalt & Wirtschaft | What can I afford? | The gap under the debt brake (borrowing against what is allowed) or the room, and the draft that answers it |
| Länder | Do I have the Bundesrat? | The safe votes against the 35 needed, the shared Länder that decide |
| Lage & Akteure | Where can I win? | Strengths and weaknesses on pressing issues; per issue a dumbbell of the party's competence against the rival trusted most |
| Warum? | Why did it move, and what moves it now? | After the decomposition, "Was diese Zahl jetzt bewegt": the findings on that number and the card the forecast rates best |

Patterns (`components/cockpit/Insights.tsx`, `lib/game-engine/insights.ts`):

- **A finding** is a card: the tone as icon and word over a coloured edge (Gefahr, Handlungsbedarf, Chance, Auf Kurs — never colour alone), one sentence that says what the numbers mean, one or two sentences on what follows, a small picture, and the moves as buttons (the first primary; a link to another dossier as a quiet button with an arrow; a link to the screen the list stands on is left out). Most urgent first; one finding takes the full width.
- **Three small pictures**, each a single, honest scale: a *track* (bullet chart: start as a tick, the way so far green towards the target or red away from it, the target as a line, and below the pace needed against the pace so far — "zu langsam" in words), a *line* (a meter against the line at which the world acts, the zone beyond it hatched; for the budget the danger lies above), *votes* (the yes votes in the Ja colour against the majority line, "es fehlen N").
- **A card is recommended only by the forecast**: at most three relevant candidates are played six months ahead against doing nothing (two such searches per assessment), and the button says the expected effect ("laut Prognose +0,6 Punkte in sechs Monaten"). The findings come at once (a few milliseconds); the forecasts are made after the screen has painted, one per tick (`assess` returns the next missing one), and kept per world, so no click waits more than a tenth of a second and the levers reuse them.
- **The dumbbell** in the Lagebild: on the 0–1 competence scale the player's dot and the strongest rival's dot in party colours, the gap between them green or red, and both named with their values and a verdict ("AfD vorn", "gleichauf") so the colours never carry identity alone.

**AI settings** (`components/settings/AiSettings.tsx`): a dialog behind the processor icon in the cockpit header, on the landing page and as "Modelle wählen" beside the Game Master's connection line. Per role a card with the model (a select: the server's default, the models the key unlocks, "Anderes Modell …" for any name), the thinking effort as a segmented row (disabled with a sentence for models that do not think) and "Testen" with the answer in words ("Verbunden: gpt-5, Denkaufwand hoch – Antwort nach 7,4 s."); below, how long a model may answer (2, 5, 10, 15 minutes). While the month end waits for the Game Master, the button counts the seconds and "Nicht länger warten" lets the rules decide this month.

### The coalition phase (October 15, 2026)

Rebuilt after the owner's playtest ("dont like this screen … how is this all the same???"): the old options and invitation screens repeated election night's arithmetic twice and offered a choice that was none. The phase now reads as one way to a government:

- **Frame** (`CoalitionFrame`): the mark, the steps in words — Wahlabend · Einladung · Mandat · Verhandlung · Vertrag · Team (`aria-current="step"`; on a phone the row scrolls to the current step) —, the theme and a restart. Every scene opens with `SceneHead`: place and time as a kicker, a headline in the display face, one paragraph of what is at stake. Content sits in `Panel`s with small-caps titles, as in the cockpit.
- **Einladung** (`InvitationScene`): "Die Union lädt ein". The chamber stays playable (`MajorityHemicycle`), and below it the majorities that add up but do not count, with the reason; beside it what the Union brings (seats, the SPD's bargaining weight, its top issues and red lines) and what the SPD's wings expect, with the member-vote hurdle. The chief of staff closes.
- **Mandat, Verhandlung**: the same panels; the offer on the table (or the player's counter-offer) beside its value for the mandate and the member-vote forecast (`VoteSummary`: a bar with the threshold marker, the wings below). Packages show each ministry with a party stripe.
- **Delegation** (`DelegationReplay`): the computed protocol as a feed, each turn with its party's colour on the left, the round track and the forecast beside it. The animation only reveals what was computed.
- **Vertrag** (`AgreementScene`): a result, not a form: what the player's party gets, as the faces that take the offices; what goes to the others in one sentence; the chief of staff on whether the deal beat a fair compromise; the member vote; three moods in words (`moodWord`, the bands of the key numbers; the figure beside them from „Fortgeschritten“). Who shapes which field and the course of the talks wait behind one line each (`Fold`).
- **Ziele** (`GoalSetup`): what the player plays for stands first, then the field for an own goal, then the suggestions as one line each. The yardstick is one sentence; its target opens on a tap. The button that sends an own goal comes with the first words.
- **Team**: the cabinet board (drag and drop) under the same head.

What we do not do: invent a choice the 2025 result does not offer, or show any number the negotiation, the seat calculation or the scenario did not produce.

**A new term (October 25; vision Section 8):** after an election the game does not end. `NewTerm` shows the night and the term's balance full-screen, then reuses the coalition phase's frame (its steps from Einladung to Team, the title "Regierungsbildung {Jahr}").

- **Wahlabend**: the same scenes as in 2025, but every number comes from the world's own election record (shares, seats, the threshold of the law then in force) against the one before.
- **Bilanz** ("Ihre Regierungsbilanz" / "Ihre Bilanz in der Opposition"): the term's goals with their balance and the result, and two ways on: "Wer regiert jetzt?" and "Das Spiel hier beenden" (a quiet secondary button: stopping is a choice, not a defeat).
- **Regierungsbildung**: the headline says where the SPD stands — "Sie haben den Auftrag" (it leads and chooses the partner), "{Partei} lädt ein" (the formateur's proposal) or "Es geht ohne Sie" —, then the options as panels (the parties as chips in their colours, the seats, each member's verdict: joins or prefers its outside option), the majorities a firewall rules out, and a region "In die Opposition" with what forms without the SPD and its seats. A government without a majority says so ("Minderheitsregierung", "ohne eigene Mehrheit", the votes it lacks), never "Mehrheit".
- **Mandat to Team**: the 2025 scenes with the world's scenario (the partner, today's seats and course), the agreement's kicker with the month and year and the coalition's name from its parties; the team board prefilled with today's holders.
- **Opposition**: the cockpit is the same; its header reads "2. Legislatur · in der Opposition · noch N Monate bis zur Wahl", the motions card becomes "Abstimmungen im Bundestag" (every bill at the Bundestag stage, the government's included), and government-only actions say why they are closed.

What we do not do: offer a coalition the formation did not produce, or call a minority a majority.

**The month's lead (October 15; owner: the canvas's "Jetzt entscheiden"):** what must be decided now opens "Ihr Monat", above the press and the briefing: a pending decision (blocking the month) or, when none waits, the opposition's motions with a real choice. One card with a gold border: "Jetzt entscheiden · …" as kicker, the question as headline ("Antrag der Linken: Vermögensteuer — Wie stimmt die SPD?"), the stakes (what changes, which wings are for and against, what happens without a decision), and the options — for motions as voting cards (red square: with the coalition, blue: yes, white: free vote) with today's outcome on the right. The briefing then reads "Auch auf dem Tisch" and does not repeat the lead. Motions the SPD rejects anyway (a firewall) follow smaller; with only those, the card is not a lead.

**The world grows (October 15; M4, first slice):** a gap in a reading ("Was diese Welt noch nicht kennt") offers "Regel entwerfen lassen". The draft is a card with a dashed gold border ("Neue Regel für diese Welt · Entwurf der KI (model)"): the name and description; procedure with basis, policy field, time to full effect; the parameters with range, today's value and the idea's value; "Was sie bewirkt, wie gemeint" in four tiles (Politik, Probleme, Haushalt, Einkommen), with the reminder that the world computes what follows; an approximation in the warning tone; uncertainty, sources and the validation's notes behind a disclosure; "In die Welt aufnehmen" / "Verwerfen" and the line that today's rule stays until a law changes it. Once taken in, the card shrinks to a green-bordered summary and the idea's routes on the new rule follow as ordinary bill cards. In the idea mode the same card ends in "Aufnehmen und durchspielen". In the fiction the "Grundsatzreferat" drafts; out of it, every draft says it is the AI's.

**The idea mode's start (October 15, as in the design canvas):** the question as a large statement, the "Ich möchte …" field with the examples (ideas the world has no rule for carry a hammer and appear only with a model), "So läuft es ab" in a large card, and a bottom bar with the status and "Idee lesen lassen" (hidden while the office works, December 23, 2026).

### The game screen: Lagezentrum (October 2026, superseded in layout by the cockpit)

Built after the owner's playtest ("noch nicht ausreichend spielbar") and his choices of October 13. The screen follows the loop of vision 9.1 from top to bottom; each step answers one question.

| Step | Question | Pattern |
|---|---|---|
| Orient | What is going on, what matters this month? | **Lagevortrag** (`MonthBriefing`): month as the headline, phase and months to the election; "Auf dem Tisch" numbered by urgency, "Im Blick", the state of every goal. Lines carry a tone icon with a text alternative and a one-line reason. |
| Choose | What could I do, and what would it do? | **Ihr Zug**: a pending decision first (it blocks the month's end, with the reason next to the button); up to three suggestions with reasons, risk and forecast (`AdviserPanel`); then **every action** by theme (`ActionMenu`) with the procedure it starts and how it would fare today; blocked actions say why. Forecasts are computed on request. |
| Act | Did it work? | A status strip confirms the card played and each bill introduced, with the stage that decides next; once the card is played the menu folds away. |
| See consequences | What did my month do, and why? | **Monat beenden** (header and end of the move) opens the **Monatsbilanz** (`MonthReportDialog`): laws, numbers with their largest drivers, events, rules now in force, goals; "Was jetzt?" after a setback. Focus starts on "Weiter", so Enter continues. |
| Reflect | Where can I dig deeper? | Dossiers as tabs: Gesetzgebung, Team, Haushalt & Wirtschaft, Lage & Akteure, Warum?, Chronik, Spielregeln, and for experts Modellwerte. |

Cross-cutting: **detail levels** (simple, advanced, expert) change what is shown and what can be set, never what the world computes; a welcome dialog asks once. **Terms** from the glossary (`lib/game-data/glossary.ts`) are explained on hover and keyboard focus (`GlossaryText`), the first time they appear in a text. On phones the header does not stick, and nothing scrolls sideways at 390 px.

**Category references (as of October 2026, from design knowledge rather than new market research; patterns, not looks):**

- *Football Manager* — the inbox and a single "Continue" that refuses to advance while something needs an answer: our pending decision blocks "Monat beenden" and says why.
- *Civilization VI/VII* — the end-turn button that names what is still open, and advisers that suggest a next step with a reason: "Monat beenden", the suggestions.
- *Crusader Kings III* — nested tooltips that explain every term where it appears: `GlossaryText` (one level so far).
- *Democracy 4* — policies as a web of visible causes and effects, changes that take time, political capital as the scarce resource: "Warum?", implementation queue, Gestaltungskraft.
- *Into the Breach* — the consequence of a move is shown before it is made: procedure previews and adviser forecasts on every action, labelled as estimates.
- *Frostpunk 2* — council votes whose support can be read before the vote: "how it would fare today" on cards and drafts.
- *Suzerain* — dense political text kept readable through a consistent register and term explanations; our briefing lines are one sentence plus one reason.

What we deliberately do not copy: points, currencies or bonuses that the world does not compute (vision: reward reflects the world). Whether the loop is engaging is a question for observed play (G27), not for this list.

### The Game Master (October 2026)

Built for M3's first slice: the player says what they want, in their own words, at the top of "Ihr Zug" — the most direct path from an idea to a move (vision pillar 1, and for newcomers the shortest way past a menu of dozens of rules). The panel follows the loop rather than adding a chat:

| Step | Pattern |
|---|---|
| Say it | A labelled textarea "Ich möchte …" with three example chips (they fill the field; nothing is sent until the player chooses "Übersetzen"); Ctrl/⌘ + Enter sends. The hint says whether a model answers or only the keyword search. |
| Understand | **"So verstehe ich Sie"** (focus moves there when the answer arrives; a live region announces it): the GM's reading in one or two sentences; for advanced players the legal level and the anchors, told apart by source — "Rechtsgrundlagen: Art. 127 AEUV, … (im Recht der Welt hinterlegt)" for articles the world's law cites, "laut Büroleiterin: …" for the rest (the chief of staff voices the Game Master) ("Das Verfahren selbst bestimmt die Welt"). An ambiguous intent gets one **question with answers as buttons**. |
| Choose | **Moves as cards**, the same grammar as the advisers' suggestions: kind and route ("Gesetzentwurf · Kompromiss"), title, the GM's reason, then what the **world** computes — the changes, the procedure's verdict today, who loses most, capacity and timetable; for a talk the decider's answer before and after; for a reshuffle its consequences. A move that cannot be taken now says why (the same block reasons as everywhere). "Annäherung" marks a route that only approximates the idea. |
| Red lines | A quiet box under a bill: the line that can decide first, with its firmness by the rules; the rest in one line. "Game Master einschätzen lassen" — the answer shows the factor and the GM's reason, and the preview recomputes. Where a judgement could not tip the vote, the box says so before the player asks ("… sie zeigt aber, wie fest die Linie hier ist"). |
| Act | "Einbringen" / "Spielen" / "Beauftragen" / "Umbesetzen …" (two steps) — the move is confirmed in place ("Eingebracht – das Dossier Gesetzgebung verfolgt den Entwurf"); "In der Werkstatt anpassen" opens the workshop with the route. |
| Remember | "Was diese Welt noch nicht kennt" (a dashed box: gaps are kept for the world's growth); the footer names the model or "Ohne KI … Stichwortsuche" and that the reading is in the log; "Frühere Ideen" lists earlier readings with their gaps. |

The GM is asked in the background when the month opens and after the player's moves; while an answer is on its way a quiet status line next to the bottom "Monat beenden" says "Der Game Master wägt im Hintergrund ab." (a `role="status"` region, so screen readers hear it once; ending the month stays possible). At month end the buttons read "Game Master wägt ab …" only while answers still on their way are awaited (0.4 s in the median, measured live); the month report lists them under Gesetzgebung ("Game Master zu CDU/CSU: …"), and after a blocked bill "Was jetzt?" suggests asking the GM for a face-saving route.

Category references (October 2026, patterns, not looks): *command palettes* (Raycast, VS Code) — intent in words, then concrete actions to choose from, never an action taken silently; *Into the Breach* — the consequence of a move is shown before it is taken; *Crusader Kings III* — a clear "why" next to every opinion, here the GM's reason next to its factor; *Suzerain* — politics in plain language, answers as choices. What we do not copy: a chat that narrates outcomes. The GM proposes; the world decides.

### The team (October 2026)

Built for the owner's request of October 13: personnel "like a Football Manager game, but for politics", with "your people are your budget" between the cards. The pattern follows the loop above rather than adding a separate game.

| Where | Pattern |
|---|---|
| Forming the government (`CabinetSelectionView`) | One tile per office (ministries, Fraktionsvorsitz, Generalsekretariat) with a select whose options say "im Amt", "kennt das Fachgebiet" or "fachfremd", and the chosen person's card below. A **Teamcheck** beside it: offices filled, the ministers' expertise with the capacity factor it gives (×0,80–1,20), wings represented. "Team vorschlagen" fills only empty offices and keeps the player's choices. Skills stay visible on phones: they are what the choice is about. |
| A person (`PersonCard`) | A monogram ring (party colour; a dashed outer ring and the label "fiktiv" for invented talents), name, office or "ohne Amt", background, then **four skills as five pips plus a word** (schwach, solide, stark, herausragend; experts also see the number and the growth since the start), then mood with a tone icon, popularity and months in office. No portraits of real people, no invented private matters. |
| Between the cards (`TeamMoves` in "Ihr Zug") | A grid of buttons, one per office holder with assignments left ("Stefan Lorenz · Fraktionsvorsitz · 2 frei"), and this month's results with their tone; a talk's price can be paid from there ("Entwurf auf 60 % abschwächen"). |
| The assignment (`AssignmentDialog`) | Who? (a select with free assignments) → What? (four radio cards; closed ones say why, e.g. "Die Sendeplätze dieses Monats sind vergeben") → the details (bill and decider, issue by salience, wing or members) → a **preview** computed from the world → the answer at once, with "Entwurf so ändern" when a decider names a price. Neutral lines use an info icon, never an empty circle (it read as a radio button). |
| The press screen (`PresseScreen`, tab "Presse", concept art round 5) | "Was über dich *berichtet* wird". Theme of the week as a share bar of all running coverage. The stories, loudest first: outlet, headline (the narrator's when it wrote one; otherwise the loudest outlet's in its own voice, `press-headlines.ts`: BILD's capital kicker „MIET-ATTACKE!“, the taz's wink „Geht doch:“, the FAZ's judgement „Mit Risiken:“, ARD/ZDF's topic first, the networks' reaction; a move is told as what its actor does, never as the option's label; another party's bill as a compound, „Linken-Antrag „Vermögensteuer““; an election result, a group's campaign or a person's statement straight, BILD shouting without a verdict), the outlet's voice beside its masthead (BILD aufgeregt, taz spöttisch, FAZ skeptisch, ARD/ZDF sachlich, Soziale Medien empört, from the computed tone); the groups' campaigns on one bill are one story, with who is for and against under the headline. Since December 23 the stories are front pages to swipe, the outlets stand on a tone line, and a reaction is tried before it is sent (see *Things to handle on Lage*). Right: the month's TV request („Wer geht?“: a tap on a face opens the studio), the line of the week, "Eigenen Auftritt planen". |
| The party conference (`ConferenceScreen`, event screen) | Full screen over the app (portal) on the conference photo (AI-generated, `public/events/parteitag.jpg`). Left: the motion as a serif headline with the italic question ("„Sozialwohnungen“. *Keine Abstriche?*"), what adoption would mean, the speakers' list (mover at the lectern). Right: "Wenn jetzt abgestimmt würde" with for, against, undecided and the votes missing; one bar of 600 delegates (paper = for, hatch = undecided, grey = against) with the majority line; one row per wing; who decides; "Dein Zug": 01 Selbst ans Pult, 02 Änderungsantrag, 03 An den Parteivorstand überweisen (each with the forecast after it, or why it is blocked), 04 Eigener Zug. Bars, never a hemicycle. Opened from `MotionCard` on the Lage tab. |
| The TV interview (`TvInterview`, event screen) | Full screen over the app (a portal, so the tab's animation does not pin it): the studio photo (AI-generated, no person, `public/events/tv-studio.jpg`), show badge, LIVE, the guest's portrait with a paper lower third. The host's question in serif with the guest's name in italic sage; three numbered lines with a quote and what the outlets, wings and the counterpart make of it; 04 "Eigene Antwort" dashed. The paper note from the general secretary recommends a line. No countdown: calm for beginners. Nothing happens until "Abschließen"; "Absagen" keeps the slot. Labelled "Fiktive Sendung". **One door onto TV** (since December 22): the Presse slot and the team's „Fernsehinterview“ („Ins Studio“) open the same studio; there is no appearance without its questions. |
| The team screen (`TeamScreen`, tab "Team", concept art round 5) | "Wer trägt *was?*" with five sub-views. **Ämter:** top and cabinet as faces on their seats, the reserve on the bench below (*A reshuffle is tried before it is made*, above); selecting a person dims the rest and draws only their links (trust solid sage, tension dashed amber, rivalry dashed red) with a label pill; the pill opens Aussprache, Versetzen and the dashed "Eigener Zug". The person's card on the right: what they want and the two moves first (Rolle wählen, Auftrag geben), then abilities as bars with numbers and links. On a phone the card follows below and comes into view no further than its head. **Struktur:** matrix of government, group, party and youth by level, each cell with faces and a 3 px wing bar; levels the model does not hold yet are dashed and say so. **Flügel** as figures on tracks, **Beziehungen** as a list with its moves, **Nachwuchs** as a list whose „Ausprobieren“ opens the trial on the seats. |

**Persons as actors (M3, second slice).** People act on their own, and the screen shows it where it matters, never as a separate feed:

| Where | Pattern |
|---|---|
| Month report | A section **"Personen"** after "Ihr Team": one line per act ("Maximilian Huber stellt sich gegen „…“"), the party and the person's reason in quotes; a note under the heading says who decided ("Wer handelt, hat der Game Master entschieden; was daraus folgt, berechnet die Welt." or the rules, when no model answered). Reasons are shown at every detail level. |
| A bill | Under the GM's notes: "Öffentlich: Maximilian Huber (CDU/CSU) dagegen · Jana Lehmann (Die Linke) dafür" (a megaphone icon) and, in the warning colour, members who break ranks ("… und 11 weitere Abgeordnete der SPD stimmen mit Nein"). In the vote record they are their own row ("… und Gefolgsleute"). |
| A person's card | "Überzeugungen (Schätzung des Spiels aus dem öffentlichen Profil): Sicherheit & Verteidigung: deutlich näher an „…“ als der Flügel" — words, never offsets; the source changes for talents ("vom Game Master gesetzt", "nach den Regeln des Spiels"). |
| A challenge (`ContestCard`, in "Ihr Zug") | A warning-tinted card: the chair and the challenger with monograms and popularity, "Parteitag im Mai 2025", the forecast in one sentence ("Nach heutigem Stand behält … den Parteivorsitz (knapp)") as a status line, for advanced players what moves the delegates with signs, then three choices as buttons, each with its consequence underneath (back the chair, back the challenger, stay neutral) and the hint that an office ends the challenge. Once chosen, one line says where the manager stands. The briefing puts the contest on the desk. Football Manager's board meetings and CK3's factions — a threat announced with time to respond — are the pattern; no hidden dice. |
| Opposition motions (`MotionsCard`, in "Ihr Zug") | A plain card titled "Anträge der Opposition" with the default in one line ("Ohne Ihre Entscheidung lehnt die SPD mit der Koalition ab."). Per motion: its title, what it changes and when the Bundestag votes, for advanced players which SPD wings want it; then the three lines as equal tiles (reject with the coalition, vote with the opposition, free vote), each with "Heute: abgelehnt (270 Ja, 360 Nein)" — green when it would pass — and who would remember it. The line in force is the filled button in a primary-tinted tile (it does not fade like a disabled button). A firewall leaves one tile and says why and where it can be changed. One column on a phone. Like the challenge: a decision with its consequences before choosing, not a dialog that stops the month. |
| Unrest | The team's warnings put what persons might do first: a challenge for the chair ("… könnte gegen Miriam Kessler um den Parteivorsitz kandidieren"), a defection, a resignation, a vacant office, a dissent on a coming vote, criticism; the briefing shows the first two. |
| The other parties | **"Köpfe der anderen Parteien"** at the end of the team tab, by party (the largest first): compact cards with a monogram ring in the party's colour, "führt die Partei", role at the start, popularity, ambition in a word, convictions in words and the latest act. The note says roles are as of the start, what they do is fiction, ambition and convictions are estimates. |

Category references (October 2026, patterns, not looks): *Football Manager* — attributes on a fixed scale in words and pips, development over time, the squad's mood and players who go to the press when left out; *Crusader Kings III* — people with traits whose opinions follow how they are treated, and vassals who plot when the ruler is weak (our challenges); *Suzerain* — politicians as people with records, not stats only. What we do not copy: overall ratings, star scores or a "chemistry" bonus the world does not compute.

### The landing page: Mehrheiten (October 2026)

The owner renamed the game "Mehrheiten" and asked for a landing page that is "viel ansprechender", state of the art and user-centred. The hero is the subject itself: the 2025 Bundestag as a hemicycle of 630 seats (`MajorityHemicycle`). After a short intro the seats of a coalition fill from the left; a gold line marks 316. Visitors pick parties (chips with `aria-pressed`), the count runs up and a live region says whether the majority holds. Below: how one month plays (four steps in order, so numbered), the honest facts about the model, a closing call to action ("Mit dem Wahlergebnis beginnen") and a note that real people appear in fiction.

- Tokens: `--color-majority` (gold dark enough for 3:1 on the background), `--color-majority-ink` (its text), `--color-landing-idle` (empty seats).
- One orchestrated moment (the chamber filling); no scroll-triggered fades. The headline scales with `clamp()` so it never overflows at 390 px.

## Core Principles

### 1. Institutional Clarity
The interface should feel like a well-designed government document or quality newspaper infographic. Clean, readable, authoritative. No unnecessary decoration.

### 2. Data-Forward
Political data (polls, resources, timelines) should help players make decisions and understand consequences. Give relevant charts clear, immediate readability; place supporting detail behind progressive disclosure when it competes with the current choice.

### 3. Strategic Depth
Players choose how deeply to inspect the world. Every panel serves a player task; density follows that task and the chosen detail level. Support both adviser-led play and detailed experimentation without making expert knowledge a prerequisite.

### 4. Party-Neutral Foundation
The base theme uses German national colors (gold, black, white) subtly and elegantly. Party colors appear only where contextually relevant (player's chosen faction accent).

### 5. Accessible & Professional
High contrast, clear typography, consistent spacing. The interface should work for hours of gameplay without eye strain.

---

## Color Palette

Two themes from one set of tokens (`app/globals.css`, since October 14, 2026): **Plenum** (light) and **Lagezentrum bei Nacht** (dark). The theme is the attribute `data-theme` on `<html>`, set before the first paint from the player's choice or the system (`lib/theme-script.ts`, `lib/theme.ts`); the switch "Darstellung" (Hell, Dunkel, Wie das System) sits in the headers of the landing page, the coalition talks and the game. Tailwind's `dark:` variant follows the attribute. Components use tokens only (`bg-card`, `text-muted-foreground`, `bg-party-spd`); a hard-coded colour breaks one of the two themes.

### Foundation

| Purpose | Token | Plenum | Nacht |
|---|---|---|---|
| Page ground | `--color-background` | `#EDF1F6` | `#0B1422` |
| Ink | `--color-foreground` | `#13213A` | `#EAF0F8` |
| Panels and cards | `--color-card` | `#FFFFFF` | `#121E31` |
| Raised surface, tracks | `--color-muted` / `--color-raised` | `#F5F7FA` | `#192840` |
| Secondary text | `--color-muted-foreground` | `#4F5F79` | `#A3B2C8` |
| Lines | `--color-border` | `#D3DAE5` | `#27385A` |
| Primary (Ja-Blau) | `--color-primary`, `--color-ja` | `#1F5FCC` | `#5C9BFF` |
| Nein-Rot | `--color-destructive`, `--color-nein` | `#C42F3C` | `#FF6474` |
| Signal (live moments, warnings) | `--color-warning`, `--color-signal` | `#9C6200` | `#FFC24A` |
| Success | `--color-success` | `#1E7A45` | `#5CC98A` |
| Vote surfaces | `--color-ja-surface`, `--color-nein-surface`, `--color-signal-surface` | `#E3ECFA`, `#F9E3E5`, `#FFF8EA` | `#16305A`, `#3A1A24`, `#1E2A3C` |
| Majority line (landing) | `--color-majority`, `--color-majority-ink` | `#B07A0B`, `#7A5208` | `#F2B544`, `#FFC24A` |

Text contrast is at least 4.5:1 in both themes for ink, secondary text, primary, warning, success and destructive on cards and ground (checked when the tokens were set). Legacy HSL triples (`hsl(var(--border))`) are defined for both themes for the few inline styles that use them.

### Party colours

`PARTY_COLORS` (`lib/types/enums.ts`) holds token references (`var(--color-party-spd)`), so a party keeps its identity and stays legible on either ground: brighter in the dark theme (the Union light grey instead of near-black). Mix transparency with `color-mix(in srgb, <colour> 25%, transparent)`, never by appending hex digits.

| Party | Token | Plenum | Nacht |
|---|---|---|---|
| CDU/CSU | `--color-party-cdu` | `#23272E` | `#C9CFD8` |
| SPD | `--color-party-spd` | `#E3000F` | `#FF3341` |
| Grüne | `--color-party-greens` | `#3E9B2F` | `#5CC24A` |
| Die Linke | `--color-party-linke` | `#9B2F94` | `#CC72CC` |
| AfD | `--color-party-afd` | `#0E9FDB` | `#27B2EC` |
| BSW | `--color-party-bsw` | `#7D2A57` | `#B65488` |
| FDP | `--color-party-fdp` | `#D9B800` | `#F2D53C` |
| SSW | `--color-party-ssw` | `#1F4FA0` | `#5A86D6` |

The German national colours (`--color-german-gold`, `-red`, `-dark`) remain for the coalition talks' accents; new screens do not use them.

---

## Typography

One typeface, **Archivo** (variable: weight 100–900, width 62–125 %), self-hosted from `@fontsource-variable/archivo` (no request to a font service; works offline and in a desktop app). Its width axis is the voice:

| Role | How | Where |
|---|---|---|
| Headlines | `font-display` or h1–h6: width 108–112 %, weight 700 | Screen titles, months, election night |
| Text | Archivo at normal width, 400–500 | Everything that is read |
| Numbers | `font-numeric`: width 88 %, tabular figures | Votes, seats, polls, money |
| Code-like text | `font-mono`: the system's monospace | Press release drafts |

---

## Component Patterns

### Cards

The foundation of the UI. Every major content block is a card.

**Tailwind Classes**:
```tsx
<Card className="bg-card border border-border shadow-sm hover:shadow-md transition-shadow">
  {/* content */}
</Card>
```

**Variants**:
- **Standard**: `bg-card border border-border shadow-sm`
- **Elevated**: `shadow-lg`
- **Interactive**: `hover:shadow-md transition-shadow cursor-pointer`
- **Glass**: `bg-card/80 backdrop-blur-lg` (used for sticky headers)

### Buttons

**shadcn/ui Button Variants** (from `components/ui/button.tsx`):

| Variant | Usage | Example |
|---------|-------|---------|
| `default` | Primary actions | "Start Game", "Confirm" |
| `destructive` | Dangerous actions | "Delete", "Reset" |
| `outline` | Secondary actions | "Cancel", "Back" |
| `ghost` | Tertiary actions | Icon buttons, menu items |
| `link` | Text links | Navigation |

**Custom Variants** (Loveable-specific):
- `power`: High-impact primary actions with glow effect
- `gold`: German gold accent buttons
- `glass`: Translucent buttons for overlays
- `action`: Action card activation buttons

### Data Visualization

**Charts** (`components/game/PollTrendChart.tsx`):
- Use Recharts library
- Apply party colors for each party's data
- Neutral gray for grid lines (10% opacity)
- Tooltips with white background, clean formatting

**Parliament Hemicycle** (`components/visualizations/Hemicycle.tsx`):
- Custom SVG component
- Seats arranged in semi-circle
- Colored by party using official party colors
- Responsive sizing

**Winners and losers** (`components/game/BudgetPanel.tsx`, region "Wer gewinnt, wer verliert"):
- Diverging bars from a centre line, one row per household group, sorted from the biggest gain to the biggest loss
- Gains in `primary/70`, losses in `foreground/40` – deliberately not green and red, because a loss for one group is often the point of a policy, not a failure
- Euros per household and month first, the share of net income in muted text; the exact figures and the group's income in the row's `title`

### Status Indicators

- **Positive changes**: Green `▲` + `text-success`
- **Negative changes**: Red `▼` + `text-destructive`
- **Neutral changes**: Gray `-` + `text-muted-foreground`

---

## Layout & Spacing

### Global Container Padding

Defined in `app/globals.css`:
```css
@layer components {
  .container {
    padding-left: 1.5rem;  /* 24px */
    padding-right: 1.5rem; /* 24px */
  }
}
```

**Page-Level Padding**: All page headers and main content use `px-6` (24px horizontal padding)

### Spacing System

Based on 4px grid (Tailwind defaults):

| Token | Pixels | Usage |
|-------|--------|-------|
| `2` | 8px | Tight spacing within components |
| `4` | 16px | Standard element spacing |
| `6` | 24px | Section spacing, card padding |
| `8` | 32px | Large section gaps |
| `12` | 48px | Major section separation |

### Card Padding Standards

- **Default**: `p-6` (24px all sides)
- **Large Cards**: `p-8` (32px all sides)
- **Compact**: `p-4` (16px all sides)

---

## Animations

### Principles
- Subtle and purposeful
- Never blocking user interaction
- Faster for feedback (200ms), slower for content (400-600ms)
- Respect `prefers-reduced-motion`

### Custom Animations (from `tailwind.config.ts`)

| Animation | Duration | Usage |
|-----------|----------|-------|
| `float` | 3s | Subtle floating effect for badges |
| `slide-in` | 0.5s | Content appearing from below |
| `fade-in` | 0.4s | General content fade-in |
| `ticker` | 30s | News ticker continuous scroll |

**Usage**:
```tsx
<div className="animate-float">...</div>
<div className="animate-fade-in">...</div>
```

---

## Accessibility

### Contrast & Readability
- Minimum 4.5:1 contrast ratio for all text
- High contrast mode supported via CSS variables
- Large click targets (min 44x44px)

### Keyboard Navigation
- All interactive elements focusable
- Visible focus indicators (ring)
- Logical tab order

### Screen Readers
- Semantic HTML throughout
- ARIA labels where needed
- Alt text for all images/charts

### Access across player needs

- Never convey essential status or choices by colour alone
- Preserve the critical path at enlarged text and browser zoom
- Explain unfamiliar political terms in context, with deeper detail available
- Verify these requirements with supported assistive technologies and observed play; the list is a target, not evidence that today's implementation passes

### Motion
- A global `prefers-reduced-motion: reduce` rule in `app/globals.css` shortens every animation and transition to near zero; the landing's chamber then shows its end state at once
- Motion answers the player's action or marks one moment (the landing's chamber); no decorative loops in the game screen

---

## Responsive Design

### Breakpoints

Using Tailwind defaults:

| Name | Min Width | Layout |
|------|-----------|--------|
| **Mobile** | < 640px | Single column, stacked cards |
| **Tablet** | 640-1024px | 2 columns where appropriate |
| **Desktop** | > 1024px | Full 3-column layout with sidebars |

### Responsive Patterns

**Dashboard Grid**:
```tsx
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
  {/* Responsive 1/2/3 column layout */}
</div>
```

**Mobile-First Approach**: Design for mobile, enhance for larger screens

---

## Component Library

### shadcn/ui Components Used

**Active** (integrated into game):
- `Button`, `Card`, `Dialog`, `Progress`, `Tabs`, `Tooltip`, `ScrollArea`, `Select`

**Available** (not yet used, candidates for cleanup):
- 40+ additional components imported from Loveable project

**Reference**: `components/ui/` folder

### Game-Specific Components

**Active**:
- `MajorityHemicycle` (landing), `PersonCard`/`Monogram`/`SkillMeter`, `TeamMoves`, `AssignmentDialog`, `TeamScreen` (with `AemterView`, `StructureView`, `RoleDialog` and the shared screen parts), `PresseScreen`/`TvInterview`, `ConferenceScreen`/`MotionCard`, `SettingsScreen`, `MonthBriefing`, `AdviserPanel`, `ActionMenu`, `MonthReportDialog`, `DetailLevelSwitch`, `GlossaryText`, `ReportList`/`ToneIcon`, `ModelSettingsPanel`, `BillWorkshop`, `LegislationPanel`, `BudgetPanel`, `WorldPanel`, `WhyPanel`, `MetricsSidebar`, `EventFeed`, `NewsTicker`, `PollTrendChart`, `Hemicycle`, `ElectionNight`, `GermanyMap`, `Portrait`, `OfficeBoard`/`DraggablePerson`/`DropZone`/`DragHandle`, `KpiStrip`/`Sparkline`, `PollsCard`/`BundesratCard`/`TeamOnDuty`, `LaenderPanel`, `MonthVoice`, `PressReview`/`Narrator`

**Reference**: `components/game/` folder

---

## Implementation Guidelines

### When Building New Components

1. **Start with shadcn/ui base**: Check if a base component exists in `components/ui/`
2. **Apply design tokens**: Use CSS variables (`--color-*`) for consistency
3. **Follow spacing rules**: Use standard padding/margin tokens
4. **Add animations sparingly**: Only when they serve a purpose
5. **Test accessibility**: Keyboard navigation, screen readers, color contrast

### Color Usage

**DO**:
```tsx
// Use Tailwind utilities for theme colors
<div className="bg-card text-foreground border-border">

// Use party color utilities for political data
<div className="bg-party-spd text-white">

// Use inline hex for React charts (Recharts compatibility)
<Bar fill="#E3000F" />
```

**DON'T**:
```tsx
// Don't use hardcoded hex in Tailwind classes
<div className="bg-[#E3000F]">  // Use bg-party-spd instead

// Don't use CSS variables in inline React styles
<Bar fill="hsl(var(--color-party-spd))" />  // Won't work! Use hex.
```

---

## File References

| File | Purpose |
|------|---------|
| `app/globals.css` | Global styles, `@theme` directive, color definitions |
| `tailwind.config.ts` | Tailwind configuration, animations, fonts |
| `app/[locale]/layout.tsx` | Archivo (self-hosted), the theme script before the first paint |
| `components/ui/` | shadcn/ui base components |
| `components/game/` | Game-specific components |
| `components/cockpit/Insights.tsx` | Findings with tone, picture and moves (`InsightCard`, `InsightList`) |
| `components/settings/AiSettings.tsx` | The AI settings dialog and its buttons |

---

## Design Evolution

### v0.1 - v0.2: Original Design
- Simple, minimal UI
- Focus on press release module
- Basic Tailwind styling

### v0.3: Loveable UI Integration (Dec 28, 2025)
- **Added**: Premium Loveable design system
- **Added**: German gold accent colors
- **Added**: Complete component library (shadcn/ui)
- **Added**: Custom fonts (Sora, DM Sans, JetBrains Mono)
- **Updated**: Tailwind v4 with `@theme` directive
- **Status**: Active design system

### v0.5: The Game Master (Oct 13, 2026)
- **Added**: the Game Master panel in "Ihr Zug" (intent, reading, clarifying question, moves with the world's previews, red lines with judgements, gaps, earlier ideas); "Game Master wägt ab …" at month end; two glossary terms (Game Master, Annäherung)

### v0.6: Two themes and one typeface (Oct 14, 2026)
- **Added**: the light theme "Plenum" and the dark theme "Lagezentrum bei Nacht" from one set of tokens, with a switch (Hell, Dunkel, Wie das System) set before the first paint
- **Changed**: Archivo (self-hosted, width axis) replaces Sora, DM Sans and JetBrains Mono; party colours are theme tokens
- **Fixed**: the election result on the coalition screen comes from `election-2025.ts` (FDP 4.3 %, BSW 4.97 %); an opposition motion's stage tracker starts in the Bundestag
- **Added**: the grand bargain cards ("Tauschgeschäft") in the workshop and under the Game Master's bill moves

### v0.7: The Game Master in the background (Oct 22–23, 2026)
- **Added**: in the cockpit's month, a status line "Der Game Master wägt im Hintergrund ab." beside the month-end button under "Ihr Zug" while an answer is on its way; the month end waits only for what is still on its way
- **Changed**: the reading's anchors are told apart by source — cited in the world's law, or named by the chief of staff ("laut Büroleiterin")
- **Fixed**: tooltips render through a portal (no `<div>` inside a paragraph, not cut off by a container)

### v0.8: A first month a newcomer can read (Oct 25, 2026)
- **Changed**: at "Einfach" the move leads with the advisers; the team and the full menu fold behind one line each (month 1: 931 → 650 words, 74 → 49 controls, 4.1 → 2.7 screens; [review](https://github.com/OskarKrafft/political-sandbox/blob/dcd748f52a43283db91f018c631ca3597881bd32/docs/reviews/20261025_review_new_player_path.md))
- **Changed**: a motion without a choice is one line, not a ballot
- **Added**: lessons by the chief of staff, one at a time, next to what they explain
- **Changed**: the mandate asks two decisions first ("Das Ressort, auf das Sie bestehen" as cards with what each ministry holds and its weight; the line); the full mandate behind "Mandat im Detail anpassen" (40 → 19 controls)

### v0.9: Handing the routine to the advisers (Oct 25, 2026)
- **Added**: "Den Beratern übergeben" next to ending the month; the delegation dialog (how long, own bills, when they hand back), progress with "Anhalten", the digest "Während Sie delegiert haben" (why they hand back, the numbers, the months)
- **Added**: a tenth lesson, "Routine abgeben", next to the month's last line

### v1.5: The month as decisions (Oct 27, 2026)
- **Added**: "Ihre Entscheidungen im <Monat>" at the top of the month — a numbered list (a `nav` of links) of what waits: a political decision, the motions, a challenge for the chair, the move; each with its state (offen, entschieden, "Standard gilt"), what happens without a choice, and "offen – hält den Monat an" for what blocks the month
- **Changed**: the decisions follow the list in that order; the motions and a challenge for the chair no longer hide while a dilemma waits (they show, blocked until it is decided); the briefing and the statistics come after them
- **Changed**: every adviser option shows its trade-off at every level — at "Einfach" the largest expected gain and the largest expected cost ("Gewinn und Preis"), at the others every forecast; the vague "hilft laut Prognose" gives way to the numbers
- **Added**: the month report opens with "Ihre Entscheidungen" (course, card, lines, backing, bills introduced), so the numbers below read as their consequences

### v1.4: Land politics (Oct 27, 2026)
- **Changed**: "Nächste Landtagswahlen" shows the election as it would end today, with each Land's head of government, their approval and what they bring (personal votes, a rally against a front-runner all others refuse); the team screen marks minister-presidents and warns when one is taken out of their Land

### v1.3: The opposition in the Bundesrat (Oct 25, 2026)
- **Changed**: in opposition the votes card is "Abstimmungen in Bundestag und Bundesrat" when a government bill waits at the Bundesrat; its question is "Wie stimmen die Länder, in denen die SPD regiert?", with the Länder and their votes, and the options "Im Bundesrat blockieren", "Die SPD-Länder zustimmen lassen", "Den Ländern überlassen" (the default)

### v1.2: Landtag elections (Oct 25, 2026)
- **Added**: "Nächste Landtagswahlen" in the Länder area (the next four: Land, month, Bundesrat votes, the three strongest parties in the Land today); the briefing's "Im Blick" names Landtag elections three months ahead
- **Changed**: the Länder area no longer says the governments are fixed

### v1.1: The rules of competition (Oct 25, 2026)
- **Added**: in the legislation panel, below the motions, one line "Bundesverfassungsgericht · Richterwahl mit {Zweidrittelmehrheit | einfacher Mehrheit} · {alle 16 Richter über die Lager hinweg gewählt | N von 16 Richtern hat eine Regierungsmehrheit mit X allein gewählt}", in the destructive tone once the court can no longer void the government's laws
- **Added**: "Zurückhaltung in Machtfragen" under "Verhalten nach Lage" (every party but the player's: disposition, value now, factors)

### v1.0: Several terms (Oct 25, 2026)
- **Added**: `NewTerm` — the election night from the world's record, the term's balance with the choice to stop, the formation (lead, invitation or "Es geht ohne Sie"; options with each member's verdict; "In die Opposition"), talks, agreement and team for the new term
- **Changed**: the header's clock reads "N. Legislatur · noch N Monate bis zur Wahl" instead of "Monat X von 56"; the coalition frame and the agreement scene take their title, kicker and coalition name from the world
- **Added**: the opposition's cockpit ("in der Opposition", "Abstimmungen im Bundestag", closed government actions with their reason); the goal setup offers the last term's unmet goals first

### v0.4: Lagezentrum, the team and "Mehrheiten" (Oct 13, 2026)
- **Added**: the Lagezentrum loop (briefing, the player's move, month report, dossiers), detail levels, terms in context
- **Added**: the team (person cards with skills as pips, assignments, reshuffles with previews)
- **Renamed**: the game is "Mehrheiten"; a new landing page with a live majority hemicycle
- **Added**: majority tokens, a global reduced-motion rule

---

## Future Considerations

### Party-Themed Modes
When player selects a party, consider dynamic accent theming:
- SPD: Red accent highlights
- CDU: Black/dark gray accents
- Grüne: Green accent highlights

This should be an overlay on the neutral base, not a replacement.


---

**Last Updated**: October 25, 2026
**Status**: Active, comprehensive design system for all new components
