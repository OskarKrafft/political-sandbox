# Can players change tomorrow's majority?

December 24, 2026. Review of main at 6c40b89 and the L10 follow-up in this change.

## Decision

Run an observed, small phone playtest now. Test whether a player can explain a refusal, choose a costly response and see a change outside parliament. Leave G60 open. No human session was observed for this review. A municipal budget game is outside the present scope.

## What the simulation demonstrates

- Ownership and control persist. The housing stock, rights, organised groups, electoral learning and reversal can outlast the government that initiated a reform. Learning is narrow, including whether promised homes were delivered. The model does not yet test a general shift in political convictions.
- Tenants and workers can organise, spend and counter-mobilise. A party can seek an alliance in opposition. In model 14, a party also anticipates the influence a participation right could create. A stronger allied organisation and a stronger adversary need not be valued alike. This is a forecast at today's ties, not proof of a later majority.
- Trade and security show dependencies and separate costs for states, firms and people. The accounts for cheap imports, industrial jobs, military position and civilian harm are useful examples. Regional and within-group losses remain coarse.
- In the existing pension comparison the junior partner's proposed VAT increase clears the committee after a costly pension law in the tested case. Removing that law changes the outcome. The tax red line moves under fiscal pressure. This does not demonstrate a majority won through organising.

## The stronger housing comparison

The original regression introduces intermediate bills before the first rent bill, in one month. Its programme can be enacted and deliver no homes under provisional spending. Keep it as a regression. The added test in `lib/game-engine/without-law.test.ts` forks **after** the same defeat (SPD, seed 4, rent strictness 0.4 to 0.7, CDU/CSU partner). Each branch introduces the same 2026 budget through the normal procedure. After 28 months it retries the original bill. These are engine scenarios with a common test coalition and no discretionary player moves in between. They are not full campaigns with a human player.

| Intervening policy beyond the budget | Additional homes completed | Households in the tenants' association | Actual second committee vote by CDU/CSU |
|---|---:|---:|---|
| A · None | 0 | 1,250,000 | No |
| B · €4bn a year for housing | about 16,700 | 1,250,000 | No |
| C · Same funding plus councils | about 16,700 | about 1,348,000 | No |

The partner comes closer to yes in C than B while remaining below the threshold. This comparison varies a whole law, including its politics and other actors' reactions. It cannot attribute the margin to recruitment alone. The tenants' association has no direct tie to the partner. Do not tune a vote to flip. A useful next experiment holds the bill fixed and varies only the recruitment assumption, tracing funding, campaigns and the pivotal actor.

## A city facing a shortfall

The Atlas knows the selected district geographically. The municipal accounts in `world/mechanics.ts` aggregate the whole country. The cycle, unemployment, social spending and a share of changes in tax receipts feed into fiscal stress. The Länder have a consolidation path. Cities have no comparable independent decisions. A federal change in the combined business tax burden cannot stand in for a city's local rate.

A useful next case starts every branch with the same cash gap and service commitments. Compare service cuts, local receipts and fees, debt maturity and investment timing, and a request for state or federal support that may be refused. Trace operating cash after interest and principal separately from borrowing for investment, service access, incidence, future tax base and political resistance. Give businesses, providers and residents their own responses. A city can balance a year while losing capacity for later years. First expose this through the federal player's decisions and local actors. A playable mayor would be a separate scope decision. G8 and G52 remain open.

## Observation protocol

On a fresh phone, load the shared post-defeat scenario. Give the player one instruction in German.

> Dein Mietgesetz ist gescheitert. Du willst weiter an deinem Ziel arbeiten. Zeig mir, was du jetzt tun würdest und was dich das kostet.

Let them explore unaided. Before they confirm anything, ask what they expect the other actor to do. After the move, ask what has changed and what is still uncertain. Then alternate the order of B and C across participants. Ask who gained influence, what happened to homes, what the partner would decide and how the player could check. Ask whether they want another month and why. Use A to check whether they distinguish funding from rights.

Record build, device, player experience, first unaided move, forecast, explanation, help, frustration and desire to continue separately from interpretation. Recruit players with different levels of political and strategy-game experience. A refusal is a valid result. Treat a promise mistaken for votes or a law mistaken for occupied homes as a concrete comprehension problem. Use the existing feedback loop and vision §11.5.
