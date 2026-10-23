# The Game Master live: background calls, effort and free text

**Date:** October 22, 2026
**Agent:** Claude Code
**Build:** `claude/funny-brahmagupta-5qoqyh` (from `main` @ `fa51f5a`), commits `a8eee4b` (effort), `110afc7` (background calls), `25c9299` (the fourth slice); campaigns ran on `110afc7`, the free-text runs after the slice on `25c9299` and its working tree
**Type:** Live evaluation against OpenAI (`gpt-5-mini`), scripted campaigns and free-text intents
**Scope:** 4 campaigns of 24 months with the model (2 seeds × 2 effort levels), 2 of 12 months after a prompt change, 2 without a model; 10 free-text intents in 5 runs; about 1.30 USD of model calls in all (list prices)

---

## 1. Summary

Three questions were open since Sessions 35, 36 and 39: does the model choose plausibly and in character, what does a month cost, and does `reasoning_effort: 'low'` keep the Game Master's behaviour while halving the wait. A fourth followed from Session 39: can the month end stop waiting for the model at all.

- **The month end no longer waits.** Asked in the background when the month opens and again only for what the player's moves open, the month end waits **0.4 s in the median** at `low` (p90 3.6 s, max 6.8 s; under 1 s in 32 of 48 months). The same request made at the month end takes 9.3 s at `low` and 25 s at `medium` (the API's default for this model, as measured on October 22). Over 48 months: 61 s of waiting instead of about 8 minutes at `low` or 30 minutes at `medium`.
- **`low` keeps the outcomes.** After 24 months the SPD stands at 17.0–17.2 % at `low`, 16.6–17.0 % at `medium` and 16.4 % with the rules alone; stability 78 for all, 14–15 bills passed for all. Replays rebuild every run exactly.
- **`medium` cannot be hidden in the background.** Its calls take 25 s in the median (p90 89 s with the client's retries) and failed six times out of 95 (timeouts); with 20 s of player time per month the month end still waits 20.5 s in the median.
- **The model chooses selectively and in character**, with a formulaic voice. It lets fewer persons act than the rules (82 at `low` and 98 at `medium` against 114 over 24 months), the parties about as often (45, 43, 46). At `low` it often named two voices of one party on the same side of a bill, and a third of its statements fell to that limit; since the prompt states the limit as a rule, none did in a 12-month re-run (Section 6).
- **Free text was weak where the world was not consulted.** Anchors came from the model's memory, gaps named what the world models, and a third of the proposed moves were dropped for their layout. The fourth slice of M3 (the Game Master reads with the world's law) fixes all three: 10 of 10 readings by the model, 52 moves kept and 3 dropped (34 and 18 before), and for the ECB the anchors the vision's L1 asks for (Art. 127 and 130 AEUV, Art. 48 EUV, Art. 88 GG) from the world's data.
- **Cost:** about 0.005 USD per month at `low` (0.012 at `medium`), i.e. about 0.30 USD per 56-month campaign at list prices.

## 2. Method

The route handler `app/api/game-master/route.ts` was called in-process with the real model through the environment's proxy; the client and the coordinator (`lib/game-master-month.ts`) ran as in the dashboard. The scripts stayed in the session's scratchpad and are not committed; they are described here so they can be rebuilt.

**Campaigns.** A scripted cooperative player (as in `simulation.test.ts`): each month one card from the economy, government or media deck, political decisions by the cooperative preference, a wealth tax of 1 % in month 2 and a minimum wage of 15 € in month 6 where the workshop allows them. Each month: the coordinator asks when it opens; the player "thinks" 15 s, moves, the coordinator asks for what the moves opened, 5 s later the player ends the month and the coordinator settles. Seeds 3 and 8, 24 months, arms `low` and `medium` (`GM_REASONING`) and a rules-only baseline (no model). Every call was logged with its phase, start, latency, request size and answer; token usage was read from the API's responses.

**Free text.** Ten intents in month 4 of seed 3: the litmus scenarios L1–L4 (the ECB's independence, a wealth tax, the debt brake, a citizens' chamber by lot with a suspensive veto) and six others (voting at 14, a minimum wage of 15 €, rail and schools without new debt, "Reichensteuer!", leaving the euro, re-engaging the party's left). Each reading was checked by the live game (`resolveReading`) and every bill previewed by the world. Runs: `low` and `medium` before the fourth slice, three runs at `low` after it (the third with anchors resolved).

**Limits.** Two seeds and one scripted player are a narrow base; 20 s of player time per month is a quick player, a slower one waits less. Plausibility was judged by the agent reading the reasons, not by players. The model is `gpt-5-mini`; another model may behave differently, and replays reuse the logged answers either way.

## 3. Latency and cost

| | `low` | `medium` |
|---|---:|---:|
| First call of a month (the old design's wait), median | 9.3 s | 25.0 s |
| First call, p90 | 14.8 s | 89.2 s |
| Follow-ups (after moves), median | 5.9 s | 17.9 s |
| Persons calls per month | 1.71 | 1.75 |
| Month-end wait, median | **0.4 s** | 20.5 s |
| Month-end wait, p90 / max | 3.6 s / 6.8 s | 83.6 s / 162.6 s |
| Failed calls | 0 of 92 | 6 of 95 (timeouts) |
| Tokens per call: prompt / completion / reasoning | 3,829 / 925 / 604 | 3,786 / 2,622 / 2,307 |
| Cost per month (list prices) | 0.0054 USD | 0.0115 USD |

Judgements were asked ten or eleven times in 48 months (the scripted player's bills and the partner's initiatives). The model returned a factor for 5 of 12 crossings at `low` and 3 of 13 at `medium`; it mostly abstains, as in the October 22 measurement.

## 4. Behaviour

### 4.1 Outcomes after 24 months

| Arm | SPD (seeds 3 / 8) | Approval | Stability | Bills passed | Person acts | Party acts | Replay |
|---|---|---:|---:|---:|---:|---:|---|
| Rules only | 16.4 / 16.4 % | 38 / 36 | 77 / 78 | 14 / 15 | 114 / 113 | 46 / 46 | exact |
| `low` | 17.2 / 17.0 % | 37 / 37 | 78 / 78 | 15 / 14 | 82 / 82 | 45 / 46 | exact |
| `medium` | 17.0 / 16.6 % | 38 / 36 | 78 / 79 | 14 / 15 | 96 / 100 | 41 / 45 | exact |

`low` does not move the figures against `medium`. Both let fewer persons act than the rules, which take every motive above zero up to the month's limits; the model's selection costs the SPD less (about half a point to a point after two years).

### 4.2 How often anyone acts

Someone acts in every month (5.2 acts a month at `low`, 5.8 at `medium`), but per call the model chose 2.9 of about 25 persons offered (4.3 when the month opens), and follow-ups usually chose nobody: "Die meisten Personen tun nichts" holds.

### 4.3 Reasons

Read in a random sample of 22 acts (seed 3, `low`): in character and politically coherent — Söder against the wealth tax ("fiskalische Stabilität"), Weidel against the retrofit programme ("Klimaideologie"), Günther against the AfD's migration motion with a humanitarian profile, the Juso chair against AfD motions, Wagenknecht for the Union's migration compromise, Reichinnek for housing and the Deutschlandticket. The register is formulaic ("Als Vorsitzende … unterstütze ich …, weil …") and German slips occur ("Parteiflügelin", "Klimschutz"): a voice worth improving (G16), not a correctness problem. No private matters, no quotes of real persons.

**For the owner:** the engine offers persons in office public statements against their own government's bills. In the sample Saskia Esken, as party chair, spoke against the coalition's 2026 consolidation budget and for the Left's wealth tax motion, "gegen die Linie der eigenen Partei". Office holders are bound in votes (dissent), not in what they say. Whether a chair or a minister should be able to oppose the government publicly — and at what cost — is a design question, not changed here.

### 4.4 Choices that fall to the limits

At `low` a third of the statements (75 of 230) were dropped when the month was computed, nearly all by the rule that one voice per party and side speaks on a bill (Miersch and Klingbeil both for the same bill: the first counts). `medium` lost 12 % (25 of 207). The limit is right and the engine holds it; the model was told it only in a parenthesis. The persons' prompt now states it as a rule of its own and asks for the list in order of importance; in a 12-month re-run at `low` no statement fell to the limit (Section 6).

## 5. Free text

### 5.1 Before the fourth slice

| | `low` | `medium` |
|---|---|---|
| Read by the model | 9 of 10 (one answer unreadable) | 9 of 10 (one timeout) |
| Moves kept / dropped | 34 / 18 (one reading kept no move) | 28 / 17 (three readings kept no move) |
| Latency per reading | 12–17 s | 26–60 s |

Three failures, none of them in the world's computation:

1. **Anchors from memory.** For the ECB `low` named Art. 23 and 79 GG and "EU-Vertragsänderungsverfahren", not Art. 127 or 130 AEUV, Art. 48 EUV or Art. 88 GG — although the world's institution and its procedure carry exactly these. `medium` read voting at 14 as a federal law; it needs a constitutional amendment (Art. 38 Abs. 2 GG).
2. **False gaps.** Both levels reported as missing what the world models: the member states' unanimity and ratification, the Constitutional Court's review of the wealth tax, the Bundesrat's Länder.
3. **Moves lost for their layout.** The model nested moves under their type (`{"type": "card", "card": {"ref": …}}`, `{"type": "bill", "bill": {"changes": …}}`), wrote the task as an object (`{"task": {"task_type": "ministry"}}`) and the rationale as `description`; the validator dropped them. A note over 800 characters, or a seventh gap, made the whole reading unreadable (the debt brake at `low`). Ministry work was proposed where no implementation runs.

### 5.2 After it

The vocabulary now carries the law as the world holds it (procedures with stages and legal basis, rules' bases, the court's review standards) and which actors and processes it models; the prompt cites from it and shows each move's layout; the parser accepts the layouts seen and cuts long texts; anchors given as references are resolved to the world's citations.

| Run (`low`) | By the model | Moves kept | Blocked | Dropped |
|---|---|---:|---:|---:|
| Before | 9 of 10 | 34 | 4 | 18 |
| After, run 1 | 10 of 10 | 48 | 5 | 8 |
| After, run 2 | 10 of 10 | 48 | 2 | 5 |
| After, run 3 (anchors resolved) | 10 of 10 | 52 | 1 | 3 |

Anchors in run 3: the ECB — Art. 127 AEUV, Art. 130 AEUV, Art. 48 EUV, Art. 88 GG; the wealth tax — Art. 105 Abs. 3, Art. 106 Abs. 2 and Art. 3 Abs. 1 GG (the court's 1995 standard); the debt brake — Art. 79 Abs. 2, Art. 109 Abs. 3, Art. 115 Abs. 2 GG; voting at 14 — a constitutional amendment, Art. 38 GG. No reading reported the EU procedure, the court or the Bundesrat as missing. Rail and schools without new debt now gets three bills (spending with revenue) instead of one card. The citizens' chamber and leaving the euro remain gaps with approximations, as they should until the rule smith (M4).

## 6. The persons' prompt after the change

Re-run at `low` on `25c9299` (the prompt states "one voice per party and side" as a rule and asks for the list in order of importance), seeds 3 and 8, 12 months, otherwise as in Section 2; compared with the first 12 months of the earlier `low` run:

| First 12 months, `low` | Statements kept | Dropped | Acts per month | Month-end wait (median / p90) | Failed |
|---|---:|---:|---:|---|---:|
| Before the prompt change | 79 | 27 (25 %) | 5.3 | 0.08 s / 3.2 s | 0 |
| After it | 99 | **0** | 6.0 | 0.02 s / 4.7 s | 0 |
| `medium`, for reference | 88 | 7 (7 %) | 5.6 | 20.4 s / 72.4 s | 3 |

No choice fell to the limit after the change, so the model's own ranking decides who speaks, not list position. The SPD stood at 17.0 and 17.1 % after 12 months (stability 76, 77); both replays were exact. More statements now count (6.0 acts a month instead of 5.3), still below the rules-only baseline's statements; whether that is the right amount of public conflict is for the observed playtest.

## 7. Decisions and recommendations

- **Taken (owner: "just keep pushing towards the product vision"):** `reasoning_effort: 'low'` on the Game Master's route (adjustable by `GM_REASONING`, logged with every answer), the background calls, and the fourth slice. `minimal` stays excluded (Session 39).
- **For the owner:** the office holders' public statements (Section 4.3); whether the readings' 13 s should get a streaming or a progress view (the player waits for them).
- **Next measurements:** the persons' prompt over more seeds and a full term; `/api/goals` and `/api/simulate` still run without an effort setting.
