# The world against reality: a first backtest, February 2025 to October 2026

**Date:** October 26, 2026
**Agent:** Claude Code
**Build:** `claude/funny-brahmagupta-5qoqyh`
**Type:** Measurement (G14: "nothing is validated against time series"; vision 7: "calibrated on real data where data exists"; vision 9.2: "a comparison between your world and the real one")

---

## 1. Question

The scenario starts with the 2025 Bundestag election. Twenty months later reality has moved on. Left to itself — no player input, the rules deciding for every actor — does the world move the way reality did? This is not a test of prediction (the game forecasts nothing, vision 12): the real government acted, the idle world's SPD does nothing, and reality is one history among many. It is a test of whether the world's dynamics have the right direction and order of magnitude.

## 2. Data

Collected through web search on October 26, 2026, each with a status (`lib/game-data/scenario-2025/reality.ts`):

| Point | Source | Status |
|---|---|---|
| Bundestag election, 23 Feb 2025 | Bundeswahlleiterin | official |
| Polls, March 2025 (Union, AfD) | bundestagswahl-2029.com, mean of institutes | secondary |
| Polls, July 2026 | DAWUM trend of 20 July 2026, via statistiken-aktuell.de | average |
| Polls, October 2026 | mean of INSA (24.10.), Verian (23.10.), YouGov (20.10.), pollytix (20.10.), via DAWUM | average |
| Landtag Baden-Württemberg, 8 Mar 2026 | preliminary official result | preliminary |
| Landtag Rheinland-Pfalz, 22 Mar 2026 | bundestagswahl-2029.com | secondary |
| Landtag Sachsen-Anhalt, 6 Sep 2026 | bundestagswahl-2029.com | secondary |
| Landtag Mecklenburg-Vorpommern, 20 Sep 2026 | Landtag MV, preliminary official result | preliminary |
| Landtag Berlin, 20 Sep 2026 | bundestagwahlumfrage.de, preliminary | secondary |

Secondary figures should be replaced with the Landeswahlleitungen' official results when they are reachable from the build environment.

## 3. Method

`governmentState(1, seed)` (the government of February 2025), stepped to round 21 (October 2026) with no input; seeds 42, 7, 4, 11, 3. The world's polls share the votes among the modelled parties (no "others"); for October 2026 the real shares are normalised to the same base where noted. Landtag results are the world's logged shares at the election round.

## 4. Results

**National polls, October 2026** (world: mean of five seeds, range):

| | Start (world) | World, Oct 2026 | Real, Oct 2026 (normalised) | Real change | World change |
|---|---:|---:|---:|---:|---:|
| CDU/CSU | 29.9 | 27.4 (26.4–28.0) | 19.6 | −10.3 | −2.5 |
| AfD | 21.7 | 23.2 (22.9–23.7) | 30.1 | +8.4 | +1.5 |
| SPD | 17.1 | 15.5 (15.2–15.7) | 14.6 | −2.5 | −1.6 |
| Grüne | 12.1 | 13.2 (13.0–13.6) | 15.7 | +3.6 | +1.1 |
| Linke | 9.2 | 10.0 (9.9–10.2) | 11.0 | +1.8 | +0.8 |
| FDP | 4.5 | 4.8 | 4.4 | −0.1 | +0.3 |
| BSW | 5.2 | 5.6 | 3.4 | −1.8 | +0.4 |

Every large move has the right sign; the world moves about a quarter as far. The small parties' decline (BSW) is missed.

**Contested assumptions** (sum of absolute errors over seven parties, mean of three seeds): defaults 21.3; strong cost of ruling 19.4; strong retrospective voting 19.0; both 17.4; the pocketbook assumption changes nothing here. The assumptions move the world towards reality but explain a fifth of the gap at most.

**Landtag elections 2026** (world: seed 42):

| | Real | World |
|---|---|---|
| Baden-Württemberg | Grüne 30.2, CDU 29.7, AfD 18.8, SPD 5.5 | CDU 31.3, AfD 21.1, Grüne 17.0, SPD 13.2 |
| Rheinland-Pfalz | CDU 31.0, SPD 25.9, AfD 19.5, Grüne 7.9 | CDU 30.5, AfD 21.5, SPD 21.0, Grüne 10.8 |
| Sachsen-Anhalt | AfD 43.8, CDU 17.2, SPD 9.3 | AfD 38.0, CDU 21.0, SPD 9.9 |
| Mecklenburg-Vorpommern | AfD 38.2, SPD 35.5, CDU 4.9 | AfD 36.9, CDU 16.7, SPD 13.9 |
| Berlin | Linke 25.7, CDU 18.8, AfD 16.3, Grüne 14.3, SPD 12.1 | Linke 21.7, CDU 20.2, Grüne 18.0, AfD 15.7, SPD 13.8 |

Rheinland-Pfalz, Sachsen-Anhalt and Berlin come out in the right order with errors of a few points. Baden-Württemberg and Mecklenburg-Vorpommern miss what their own politics did: a Green candidate who kept his party first, and a minister-president who took the SPD from 14 to 35 % (and the Union out of the Landtag).

## 5. Reading

- **The world's opinion dynamics are too inert for a period like this one.** The Union lost a third of its vote while governing; the world's cost of ruling and retrospective voting together produce a quarter of that. Part of the gap is what the idle world never sees — the real government's decisions and broken expectations, debates the world has no issue for — and part is the model: the opinion inertia, the cost of ruling and the retrospective weight are authored estimates, and their option values were not chosen against a period of fast realignment.
- **Land politics of their own are missing (G38).** A Land's vote is its Bundestag result swung with the national polls plus a small incumbent's bonus; candidates and minister-presidents, the main reason Baden-Württemberg and Mecklenburg-Vorpommern went as they did, are not in the world.
- **Nothing here should be fitted to reality.** Tuning the world until the idle run reproduces October 2026 would build one history into the engine (vision 11.2, shortcut 9). The useful consequences are named options (a "fast realignment" reading of the opinion assumptions, sourced from this period), persons as Land candidates, and a periodic re-run of this backtest.

## 6. In the game

The polls dialog now shows "Zum Vergleich: die echte Welt": every real point the player's world has reached, its status and source, beside the world's own number (`lib/game-engine/reality.ts`, `components/game/RealityComparison.tsx`). The world never reads it.
