# Game Master performance: measurement and recommendation

**Date:** October 22, 2026
**Agent:** Claude Code
**Measured build:** `feature/m3-game-master` @ `c30e1b4` (now merged into `main`)
**Type:** Live measurement against OpenAI, interleaved design
**Scope:** 48 latency runs and 77 token records over four payloads captured from a running game

---

## 1. Summary

The Game Master sets no `reasoning_effort`. As a result **86 % of the tokens it
generates are reasoning tokens**, for JSON answers of 119–650 tokens. A month end
blocks for **23 s in the median**.

`reasoning_effort: 'low'` halves that to **8.5 s** with behaviour that tracks the
default. `'minimal'` would be 6.3× faster but **changes what the Game Master
does** and is not recommended (Section 4).

Against pillar 10 this is an experience defect, not only a cost one. It hits two
of the five acceptance criteria in vision Section 11.5 directly: criterion 2
("consequences and a next move" — the month report sits behind the wait) and
criterion 4 ("a rewarding stretch of play" — 56 months × 23 s is about 21 minutes
per campaign).

## 2. What was already known

The gap register records: *"Calls take seconds; ending a month waits for due
judgements (up to the 60 s timeout, shown on the button). Identical requests are
not cached by their hash, there is no cost limit per session."*

That the calls take seconds was known. **How long**, **where the time goes** and
**that a tested lever exists** were not. This measurement closes those three gaps.

## 3. Method

**A first attempt was discarded.** A block-wise sweep (all runs of one level
together, server restarted per level) first suggested `minimal` ≈ 3–11 s against
`default` ≈ 17–24 s. Its repeat run gave 19–58 s for the same configuration, and
`default` was twice as slow as before. The environment drifts enough over time
that a block-wise design confounds configuration with time of day. Those numbers
are not used here.

**The design used.** Four real payloads, captured at the route during play and
frozen (3× `persons` with 38 persons and 4 parties, 1× `judge`). The level is set
**per request** by header rather than by a server restart. For each repeat and
payload all four levels run back to back, order rotating, so drift hits every
level alike. 3 repeats × 4 payloads × 4 levels = 48 runs, no failures. Token usage
is logged per call; reasoning-token counts are effectively noise-free and carry
the finding, the wall clock does not.

## 4. Results

### 4.1 Tokens

| Level | Reasoning avg | Completion avg | Useful share |
|---|---:|---:|---:|
| default | 2,267 | 2,630 | **14 %** |
| minimal | 0 | 393 | 100 % |
| low | 629 | 996 | 37 % |
| medium | 2,318 | 2,692 | 14 % |

`default` and `medium` measure the same: for `gpt-5-mini` the API default *is*
effectively `medium`. There is no frugal default being preserved — the route runs
the most expensive sensible setting today.

### 4.2 Latency, paired against `default` on the same payload

| Level | Median | Mean | Range | Factor (median) |
|---|---:|---:|---:|---:|
| default | 23,287 ms | 23,938 ms | 10.9–54.5 s | 1.00× |
| minimal | 3,548 ms | 4,128 ms | 1.4–7.4 s | **0.16×** |
| low | 8,482 ms | 8,894 ms | 5.5–14.1 s | **0.43×** |
| medium | 20,967 ms | 21,674 ms | 9.0–49.7 s | 0.87× |

The ranges overlap heavily, so the paired comparison governs, not the per-level
mean.

### 4.3 Behaviour: decisions returned per payload

| Payload | default | minimal | low | medium |
|---|---|---|---|---|
| #0 persons | 3, 3, 3 | 3, 3, 2 | 3, 3, 3 | 3, 3, 3 |
| #1 persons | 3, 3, 4 | 3, 3, 2 | 4, 3, 4 | 3, 4, 3 |
| #2 judge | 0, 0, 0 | **2, 1, 0** | 0, 2, 0 | 0, 0, 1 |
| #3 persons | 2, 2, 2 | **8, 3, 5** | 2, 2, 2 | 2, 2, 2 |

## 5. Why `minimal` is not recommended despite 6.3×

Payload #3 allows **at most 2 statements**. `default`, `low` and `medium` return
exactly 2 in all nine runs. `minimal` returns 8, 3 and 5.

This is **not a rules violation**: `monthlyCaps().admit()` in
`lib/game-engine/world/persons.ts` is a sequential gate that admits in list order
until the cap and drops the rest.

It is a loss of quality at exactly the point the Game Master exists for. Its own
system prompt asks for a selection: *"Die meisten Personen tun in einem Monat
nichts. Wähle nur, was zu der Person und der Lage passt."* The eight answers are
not a selection but an enumeration of every person with a motive — Reichinnek,
Weidel and Wüst side by side. Which two actually act is then decided by list
position, not by the Game Master's judgement. The curation the design asks for
disappears.

Second signal: on the `judge` payload `default` abstains in all three runs
(0, 0, 0) while `minimal` returns judgements twice (2, 1, 0). For red lines,
inventing is worse than abstaining.

`low` shows neither pattern: identical to `default` on #0 and #3, inside
`default`'s own spread on #1, one deviation on #2 that `medium` also shows. The
`judge` payload is noisy in general.

**Limit:** three repeats per cell is little. The token finding is solid; the
behaviour finding is a strong signal, not a proof. A bot run over several seeds
should confirm that the figures do not move against `default` before the setting
is changed.

## 6. Recommendation

### 6.1 Now: `reasoning_effort: 'low'` on the Game Master route

```diff
--- a/app/api/game-master/route.ts
+++ b/app/api/game-master/route.ts
@@
+const VALID_EFFORTS = ['minimal', 'low', 'medium', 'high'] as const;
+type Effort = (typeof VALID_EFFORTS)[number];
+
+/**
+ * How much the model deliberates before answering. Unset, gpt-5-mini runs at
+ * `medium`: measured 2,267 reasoning tokens for an answer of 119-650 tokens and
+ * a month end of 23 s in the median. `low` halves that with unchanged
+ * behaviour; `minimal` is faster but stops choosing
+ * (docs/reviews/20261022_measurement_game_master_performance.md).
+ */
+const effort = (): Effort =>
+  VALID_EFFORTS.includes(process.env.GM_EFFORT as Effort) ? (process.env.GM_EFFORT as Effort) : 'low';
+
@@
     const completion = await new OpenAI({ apiKey, timeout: 60_000 }).chat.completions.create({
       model,
       messages: [{ role: 'system', content: job.system }, { role: 'user', content: job.user }],
       response_format: { type: 'json_object' },
+      reasoning_effort: effort(),
     });
```

`GM_EFFORT` keeps it adjustable, as `GM_MODEL` already is. The level belongs in
the provenance next to `model` and `hash`, so a replay stays traceable.

The same check is still open for `/api/goals` and `/api/simulate`; they were not
measured.

### 6.2 The larger lever is structural

Even at `low`, 8.5 s × 56 months is about **8 minutes of blocking per campaign**.
Getting below perception is not a model setting but a question of when the call
happens. Three options, all owner decisions:

1. **Ask earlier.** The persons' decision depends on the situation, not on the
   player's move. The call could start when "Ihr Zug" opens and usually be back
   by the time the month ends.
2. **Do not block the month report.** Show it at once and fill in the Game
   Master's acts as they arrive.
3. **Cache by hash.** Already noted as missing in the gap register. Little help
   in normal play (every month differs), much in replays and bot runs.

Options 1 and 2 together would bring the player's wait to roughly zero without
touching judgement quality.

## 7. Reproduction and limits

Raw data stayed in the session scratchpad and is not committed:
`gm-interleaved.ndjson` (48 latency runs), `gm-usage.ndjson` (77 token records),
`fixed-payloads.ndjson` (the four frozen payloads).

No gameplay code was changed for this measurement. The instrumentation (payload
capture, header-driven level, usage log) ran in a separate worktree and was
reverted. The patch in 6.1 is a proposal and awaits the owner's approval.
