# Session Log

Latest handoffs between sessions and agents. Only recent sessions are kept here; the full history up to Session 18 is in git: `git show efdba4e:docs/sessions/session_log.md`; Sessions 20–33 (vision as benchmark, Milestone 1 causal core, coalition talks, own goals, M1 closure, the legislative process, the fiscal core, distribution and Karlsruhe, money and Europe, the bill workshop, disposition × situation, Codex's review of the M2 alpha, player experience in the vision, the Lagezentrum and model values) Sessions 34–43 (up to the cockpit, election night, the rule smith, office and mandate, and the measurement of the Game Master) Sessions 44–45 (the Game Master in the background, one branch for everything) and Sessions 46–48 (a first month a newcomer can read, delegation, elections as milestones) are in the history of this file. Sessions 39–42 ran on `feature/experience-redesign`, Sessions 43–44 on `main` and `claude/funny-brahmagupta-5qoqyh` in parallel (both lines numbered from 39 at first; renumbered when they were merged on October 23).

---

## Session 49: The Rules of Competition (L7, First Step) (Oct 25, 2026)
**Status**: COMPLETED
**Agent**: Claude Code
**Goal**: With several terms in place, the next distance to the vision was L7 ("the fear scenario"): a party in government changes the rules, and checks hold or fail through their actors. No party had a motive for the rules of competition, and the court ruled the same whoever had elected it.

### Work Log

*   Researched the court's law after the December 2024 amendment (the two-thirds rule remains in §§ 6, 7 BVerfGG; the BVerfGG change was an objection law; § 15 Abs. 4 BVerfGG).
*   `lib/game-engine/world/power.ts`: seats under a changed electoral law at today's polls, the judges' election, forbearance × situation (hardball), every party's power stake; the `court` mechanic (phase 96) and `courtView`. The institution `constitutional_court`, the variables `court.partisan.*`, the trait `forbearance` (0.85; the AfD 0.35), the model values `power.*`.
*   The stake enters party bills, the coalition committee, Bundestag and Bundesrat; `courtVoids` respects § 15 Abs. 4 BVerfGG; the legislation panel shows the court; "Verhalten nach Lage" shows forbearance.
*   Measured a right-wing coalition over three terms (changelog): partners with forbearance stop the AfD five times; without it the judges' majority falls, yet after twelve years only 4 of 16 judges are partisan and the threshold stays at 5 %.
*   Docs: changelog, data model, architecture, gap register (G36), roadmap, design system v1.1, testing strategy, README, playtest guide.

### Verification

*   `npx tsc --noEmit`, `npm run lint` clean; Vitest 432 (71 files); eval 8/8; production build; Playwright 4/4.

### Context Handoff

*   **Branch**: `claude/funny-brahmagupta-5qoqyh`, pushed; `main` is at `f78aaa1` (the owner merges).
*   **Owner decisions needed**: the forbearance estimates (every party 0.85, the AfD 0.35, with their grounds) and the new instances (recorded "noch zu bestätigen"); the open items of Sessions 47 and 48.
*   **Next Step**: L5 (a wing that splits into a new party, from the existing defection machinery), then voters and media that react to norm-breaking and Landtag elections (G32, G36); the observed playtest remains the most valuable evidence.

---

## Session 50: A New Party out of a Wing in Revolt (L5, First Step) (Oct 25, 2026)
**Status**: COMPLETED
**Agent**: Claude Code
**Goal**: L5 — a split, a new party or a coup out of actor motives alone. Coups and defections with followers existed; the world could not take in a new party. The same capability (an actor that enters during play, with all its variables, replayable) is what Level 4 needs.

### Work Log

*   `lib/game-engine/world/founding.ts` (`foundingFor`, `addParty`), the persons' `found` action, `ctx.foundParty` with the capability `actors`, model values `persons.found*` and `splitVoters`, the team's warning, German articles for party names in person events.
*   Tried with a save in the browser: the new party polls 4.5 % after six months, tables its own motion, SPD MPs break ranks for it; no console errors.
*   Measured: no wing falls below 47 in idle terms or 54 under a hard course against the left; splits need sustained conflict (calibration question, G37).
*   Docs: changelog, data model, architecture, gap register (G37), roadmap, testing strategy, README.

### Verification

*   `npx tsc --noEmit`, `npm run lint` clean; Vitest 436 (72 files); eval 8/8; production build; Playwright 4/4.

### Context Handoff

*   **Branch**: `claude/funny-brahmagupta-5qoqyh`, pushed; `main` is at `f78aaa1` (the owner merges).
*   **Owner decisions needed**: the `found` action and `actors` capability; whether wings should react more strongly (splits are rare); the items of Sessions 47–49.
*   **Next Step**: the observed playtest across the new arc (delegation, several terms, opposition); then voters and media that react to norm-breaking, Landtag elections, or the Game Master creating actors (Level 4) on the founding machinery.

---

## Session 51: Landtag Elections (Oct 25, 2026)
**Status**: COMPLETED
**Agent**: Claude Code
**Goal**: The owner: "Continue working!! Keep pushing". With several terms, the frozen Länder (G32) kept the Bundesrat, the court's Bundesrat half and Karlsruhe's applicants fixed. The Länder should elect and govern on their own calendar.

### Work Log

*   Researched the 2025 Bundestag second-vote results by Land (official sources where the search reached them; the rest marked as estimates in `lib/game-data/scenario-2025/laender-elections.ts`); the Landtag calendar; the BSW's 2024 refusal to govern with the AfD.
*   `lib/game-engine/world/laender.ts`: the swing, the Land coalition (majorities without refusals; the decisive ballot), the `laender` mechanic (phase 86), `ctx.setLandGovernment`; the trait `coalition_<party>` read by every formation and election night.
*   Screens: "Nächste Landtagswahlen" in the Länder area, a briefing line three months ahead.
*   Tried two seeds over the first term: Union-led coalitions in the west, anti-AfD minority governments in the east, the Linke leading Berlin.
*   Opposition through the Länder (vision 4.2): the SPD's line binds its Land branches in the Bundesrat (a split Land abstains; the Länder's revenue comes first), the votes card offers it for the government's bills in opposition, a blockade is remembered; a refused government consent law goes once to the mediation committee; blockades and rule changes in one's own favour become news (the outlets' lines and watchdog dispositions set the tone).
*   Delegation in opposition: failed motions no longer hand back (they are the rule), the digest drops the others' coalition, the dialog's list fits the role. Observed: after the first term the SPD co-governs up to 15 of 16 Länder.
*   Walked an opposition save in the browser: the Bundesrat card now words objection laws as objections (with the Bundestag's override), and party names and years read correctly.

### Verification

*   `npx tsc --noEmit`, `npm run lint` clean; Vitest 450 (75 files); eval 8/8; production build; Playwright 4/4.

### Context Handoff

*   **Branch**: `claude/funny-brahmagupta-5qoqyh`, pushed; `main` is at `f78aaa1` (the owner merges).
*   **Owner decisions needed**: the estimated Land values (verify against the Bundeswahlleiterin), the `coalition_<party>` trait and the BSW's value, the new variables; the items of Sessions 47–50.
*   **Next Step**: voters and media that react to norm-breaking (L7), Landtag elections that feed back into federal moods (G38), or the Game Master creating actors on the founding machinery (Level 4).

## Session 52: The World Grows with Its Assumptions and Issues (Oct 25, 2026)
**Status**: COMPLETED
**Agent**: Claude Code
**Goal**: The owner: "Continue working!! Keep pushing". Vision Section 5 (rule smith): "every extension states its assumptions, its evidence and its uncertainty". A grown rule's contested effect was a fixed number of the model; it should be a setting of the player (pillar 4, L8).

### Work Log

*   `lib/modules/rule-smith.ts`: `RuleDraft.assumption` — 2–4 options as factors (0–2) on problem, revenue and incidence effects, effects bounded under the strongest option, an invented name read as the draft's own, the default named or closest to 1; the prompt says what a factor means.
*   `lib/game-engine/world/extensions.ts`: the catalog offers only factor assumptions; the assumption enters `World.assumptions` with the extension; `describeRule` shows effects under the preset option. `counterfactual.ts`: a replay can hold a grown assumption fixed from its extension on. Mechanics declare `gen_*`; the runtime matches declared assumptions as patterns.
*   Screens: "Strittig – eine neue Annahme" on the draft card; the World panel says which rule an assumption came with.
*   Eval: a new case (four-day week). Live runs against the model: two findings fixed (invented names, factors contradicting labels).
*   L4, third slice: a new policy dimension (`lib/game-engine/world/grown-issues.ts`): `RuleDraft.newIssue` with the parties' estimated positions, every other actor projected from the related issues, the issue's variables, neutral entry (contrast references shifted, voters' attention starting at 0), the `agenda` mechanic (phase 45). The rule smith estimates each party's support first; `issueFit` checks the chosen issue against it, and the route asks once more when it does not carry the conflict. Screens: the draft card's "Ein neues Thema", the World panel's attention.
*   Live: the model opened "Beteiligung & Vetorechte" for the citizens' council after the second ask; without the check it never used the field, and asked after the issue it bent its estimates to the axis (now asked first).

### Verification

*   `npx tsc --noEmit`, `npm run lint` clean; Vitest 463 (77 files); eval 10/10 recorded, live runs as above; production build; Playwright 4/4.

### Context Handoff

*   **Branch**: `claude/funny-brahmagupta-5qoqyh`, pushed; `main` is at `f78aaa1` (the owner merges).
*   **Owner decisions needed**: `RuleDraft.assumption` and the `gen_*` pattern; `RuleDraft.newIssue`, `IssueDefinition.provenance`, `support`, `attention.*` and the `agenda` mechanic; the items of Sessions 47–51.
*   **Next Step**: L4's remaining parts need grammar the owner approves — a body that votes (a citizens' chamber as a new procedure stage), new procedures, and the sandbox runtime for generated code (B.7). Within the grammar: interest groups and Länder with positions on new issues, a revision dialogue for drafts.

---

## Session 53: The Fear Scenario's Checks, a Richer Economy, the EU and a Calibrated Electorate (Oct 26, 2026)
**Status**: COMPLETED
**Agent**: Claude Code
**Goal**: The owner: "Merge and then be ambitious about the next steps": finish L4 (a body that votes, the sandbox decision B.7), EU legislation, a richer economy (trade, the euro, energy, Länder and municipal budgets), deepen L7 (public broadcasting, civil society, voters who punish norm-breaking), calibration (G14).

### Work Log

*   Merged the branch into `main` at the owner's word (`f69ba64`); everything below is on the branch only.
*   L4: bodies that vote (`assembly` actors, `body` stage, `suspensive` delay; the owner approved the grammar); B.7 decided — generated mechanics as formulas the engine interprets, with ports into problems and course and a ten-year self-test (`formula.ts`, `generated.ts`).
*   EU legislation (owner approved the grammar): Commission, Parliament by groups, Council by qualified majority (`europe.ts`, `legislation.ts`).
*   L6/G8: trade, the euro and energy prices as persistent shocks; the Länder and the municipalities as two aggregate budgets at their 2024 accounts (spending with potential output, municipal social spending with unemployment; stress raises infrastructure and education problems and shrinks the Länder's patience in the Bundesrat).
*   L7: a norm-breaking record per party (bills stamped with their author's gain in the rules of competition), voters who punish it by their own commitment × a contested assumption, civil society that protests such bills; public broadcasting as Länder law (a state treaty all sixteen Land governments sign) whose boards and fee shape the ARD/ZDF outlet (capture, reach), a power question, with Karlsruhe's lines as review rules. The rule smith routes Länder matters through the state treaty (live: a school phone ban).
*   G14: segment weights from the electorate (pensioners 0.30), twelve cells of the 2025 vote by group fitted with the national polls at the start.

### Verification

*   `npx tsc --noEmit`, `npm run lint` clean; Vitest 509 (86 files); eval 12/12 recorded (one live recording); production build; Playwright 4/4 (with the session's local config: the project's Playwright wants a browser build the container lacks).

### Context Handoff

*   **Branch**: `claude/funny-brahmagupta-5qoqyh`, pushed; `main` at `f69ba64` — the commits since need the owner's approval to merge.
*   **Owner decisions needed**: the new fields and values listed under "Noch zu bestätigen" in today's changelog entries (among them `Proposal.powerGain`, `Institution.media`, the `state_treaty` procedure as a `bundesrat` stage with `unanimity`, `ScenarioDefinition.segmentVotes`, the new segment weights, `FiscalSetup.subnational`, `ShockTemplate.persistent`); the forbearance and commitment estimates.
*   **Next Step**: playtest (owner). Then: the press and the Federal President as checks, Landtage that break with their governments; single Länder budgets and their debt brake; the remaining calibration (media diets from the Reuters Digital News Report, the residual cells, time series); more ports for generated mechanics (budget, incomes, opinion).

