# Product Vision Script
**Project Title:** Progressive Politics Sandbox
**Last Updated:** December 26, 2025

---

## 0. MVP Game Timeline & Scope

**Implementation Focus**: Round-based political strategy game set in contemporary Germany

**Game Timeline**:
- **Start**: February 2025 (post-Bundestagswahl, post-Ampel collapse)
- **End**: September 2029 (next Bundestagswahl)
- **Duration**: 55 rounds (1 month per round, 4 years 7 months)

**Starting Scenario**:
- Ampel coalition collapsed (November 7, 2024)
- New Bundestagswahl held (February 23, 2025)
- Player begins Round 1 (Feb 2025): Coalition formation phase
- Goal: Navigate 4+ years of governance, prevent AfD takeover, achieve stable progressive government

**Key Milestones**:
- **Round 1** (Feb 2025): Coalition negotiation (immediate test of core mechanics)
- **Round 12** (Jan 2026): First year in government assessment
- **Round 24** (Jan 2027): Mid-term challenges
- **Round 36** (Jan 2028): Pre-election year begins
- **Round 48** (Dec 2028): Election campaign phase
- **Round 55** (Sep 2029): Bundestagswahl 2029 - Final judgment

**MVP Scope**: Single-player game with iterative action card development. Workshop mode (multiplayer) architecture kept in mind but implemented later.

---

## 1. Summary
The "Progressive Politics Sandbox" is a AI-driven simulation platform designed for a trusted inner circle of political decision-makers. Its core purpose is to move beyond professional human "gut-feel" and historical expert knowledge to reveal the non-obvious, second-order effects of political decisions.

The product is a collaborative dashboard (the "Digital Decision Room") used in blended workshop settings. It allows teams to "wargame" policy rollouts and political maneuvers, navigating public discourse, economic consequences, lobbying efforts and complex behavioral reactions before they happen.

The simulation is powered by a core Agent-Based Model based on motivations (e.g., Media is driven not only by journalistic standards but also by Engagement). After the simulation is completed, a "Leadership Debrief" that translates the simulation into an actionable strategy is produced for seamless integration into existing workflows of staffers and political leadership.

The long-term vision is a modular platform offering everything from election simulations to legislative rollouts, with the immediate hackathon MVP being a "Vertical Slice" to prove the core Dashboard -> Agent -> Dashboard loop.

## 2. Core Problem & Market Need
Political decision-making is often blind to 'second-order effects' that cause well-intentioned decisions to fail. A room of experts, relying on experience-based intuition, cannot computationally scale to model the "messy real world."

This is not a failure of intelligence, but of capacity. The political environment is defined by:

*   **Short-term Thinking:** Busy schedules, tight deadlines, and constant "fire-fighting" leave no room for deep, creative, long-term strategic analysis.
*   **Political Reflexes:** Training and experience create "political reflexes" that favor standard, "safe" responses over innovative but "risky" ideas.
*   **Stifled Creativity:** Traditional decision rooms are high-stakes, formal environments. Participants are locked into their official roles, making it "risky" to explore unconventional "what-if" scenarios.

As a result, the key "problems from practice" are missed:

*   **Narrative Crises:** A seemingly rational policy is derailed by biased, high-emotion media narratives that spiral out of control.
*   **Hidden Financial Loopholes:** Rational, bad-faith actors (e.g., HNWIs, corporations) discover and exploit unforeseen loopholes, turning a policy's intent against itself.
*   **Complex Behavioral Reactions:** The public, or specific segments, react to a policy in ways that are emotionally driven but are predictable if their core motivations are modeled.
*   **Internal Faction Misalignment:** A decision made to win public support (or pass a bill) accidentally alienates a critical internal party faction, threatening the leader's authority or a key future vote.
*   **Resource Misallocation:** During an election, spending heavily on a demographic that seems persuadable (based on gut-feel) is proven by the simulation to have zero return, whereas a less obvious group was the true "swing" demographic.

### 2.1. Target Audience
*   **Primary Audience:** Progressive political parties, their leadership, and their staffers. This tool is designed for their core strategic and policy-drafting workflows.
*   **Testing & Beta Audience:** Political youth groups, allied advocacy groups, and low-level staffers. These groups are ideal for testing, feedback, and building early adoption.
*   **Long-Term Audience:** The platform has the potential to expand to include public servants (for non-partisan policy simulation) and private companies (for political and regulatory risk analysis).

## 3. The Solution & Core Value Proposition
The solution is the "Political Sandbox," a collaborative simulation tool that models the real-world motivations and levers of key societal actors.

The Sandbox breaks the cycle of reactive, short-term thinking by providing a "safe-to-fail" digital environment. It empowers staffers and politicians to explore a wide range of creative, non-linear strategies without career risk, leading to more robust and innovative outcomes. It is the "creativity and strategy space" that does not currently exist.

### Unique Value Proposition (UVP)
*   **SIMULATE:** The full rollout of a complex policy, an entire election program, or a critical strategic maneuver in a consequence-free environment.
*   **IDENTIFY:** Non-obvious narrative crises, breakdowns in public support, and hidden financial loopholes before they go public.
*   **BUILD:** A robust, viable policy or political strategy that is prepared to survive contact with the real world.

## 4. The Simulation Engine: An Exemplary Agent-Based Model
The "magic" of the Sandbox is its Agent-Based Engine. The simulation's depth comes from modeling the motivation and actions of each agent, which dictates their actions.

The following 6 agents are the exemplary "core engine" for the Legislative Module. Other modules (like the "Election Module") will feature a different primary set of agents (e.g., "Rival Candidates," "Local Party Chapters").

### 4.1. Policymakers & Legislators
*   **Motivation:** Re-election and/or Legacy. A trade-off between ideological goals and political survival.
*   **German Context Examples:** A cabinet minister (Minister), a state-level Ministerpräsident, a specialized member of parliament (MdB), a city mayor (Bürgermeister).
*   **Levers (Actions):** Propose: Bill, Propose: Amendment, Engage: Media (Press Conference), Vote: Yes/No, Negotiate: Backchannel.
*   **Triggers (Reactions):** Public Opinion drops 5%, Media Narrative Hijacked, Election < 6 months away, Advocacy Group launches ad campaign.

### 4.2. Political Parties & Factions
*   **Motivation:** Party Cohesion & Power Consolidation.
*   **German Context Examples:** The party leadership (Parteivorstand), influential internal factions (e.g., Seeheimer Kreis (SPD)), the coalition committee (Koalitionsausschuss).
*   **Levers (Actions):** Enforce: Party Line, Offer: Concession (to faction), Leak: Damaging Info (to media), Form: Coalition.
*   **Triggers (Reactions):** Rival Faction gains influence, Key Policy fails in vote, Public Opinion (Party) drops, Key Donor threatens to pull funding.

### 4.3. Financial Agents (e.g., HNWIs, Tax Professionals)
*   **Motivation:** Generational Wealth Preservation.
*   **German Context Examples:** High-Net-Worth Individuals (HNWIs), family-run Mittelstand enterprises, wealth management firms, tax lawyers (Steuerberater).
*   **Levers (Actions):** Execute: Tax Avoidance Strategy, Restructure: Assets, Relocate: Domicile (e.g., to Switzerland), Fund: Lobbying/Advocacy, Engage: Tax Professionals.
*   **Triggers (Reactions):** Proposed Tax Law tabled, Media Narrative becomes negative (forces covert action), Tax Professional advises new loophole.

### 4.4. Advocacy Groups & Think Tanks
*   **Motivation:** Narrative Dominance.
*   **German Context Examples:** Industry lobbies (e.g., VDA - automotive, BDI - industry), NGOs (e.g., BUND - environment, AWO - social), foundations (Bertelsmann Stiftung, Rosa-Luxemburg-Stiftung).
*   **Levers (Actions):** Craft: Narrative (e.g., "Death Tax"), Launch: Ad Campaign, Publish: "Research", Brief: Journalists, Engage: Policymakers (Lobbying).
*   **Triggers (Reactions):** Policymaker proposes bill, HNWI provides funding, Opposing Advocacy Group launches campaign.

### 4.5. Media Outlets
*   **Motivation:** Engagement (Clicks, Views, Shares) & Influence.
*   **German Context Examples:** Public broadcasters (ARD/ZDF), national newspapers (FAZ, Süddeutsche Zeitung), tabloids (BILD), weekly magazines (Der Spiegel, Die Zeit), influential X (Twitter) journalists.
*   **Levers (Actions):** Run: Story, Frame: Headline, Feature: "Victim", Ignore: Pitch, Host: Debate.
*   **Triggers (Reactions):** Advocacy Group briefs journalist, Policymaker holds press conference, Competing Media Outlet runs story, Public Sentiment (social media) spikes.

### 4.6. The General Public (Segmented)
*   **Motivation:** A mix of Fear, Aspiration, and Fairness. This agent is the "terrain" on which the narrative battle is fought.
*   **Segments (Defined for the Inheritance Tax Case Study):**
    *   **A: The "Aspirational" Middle Class:** (Internal Logic: "This is a tax on success.")
    *   **B: Potential Beneficiaries:** (Internal Logic: "This is a 'system fairness' issue.")
    *   **C: The "Fearful" Heirs (Non-HNWI):** (Internal Logic: "I'll be forced to sell the family home/farm." This is the key emotional "victim" segment.)
*   **Levers (Actions):** Update: Opinion (feeds polls), Amplify: Narrative (feeds social media), Vote.
*   **Triggers (Reactions):** Media story resonates with internal logic, Ad campaign targets their segment, Personal economic situation changes.

### 4.7. World Variables (The "Stage")
This is not an "agent" but the data-driven system that provides the context for the simulation. It is the "stage" on which the agents act.

*   **Description:** A non-agent model that simulates global and national variables. Agents are triggered by this system.
*   **Examples:** Economic Forecast (Inflation, GDP), Global Events (Supply Chain Crisis, Pandemic), Environmental Data (Climate Event), Base-level Public Mood.
*   **Function:** It creates the realistic "headwinds" and "tailwinds" that ground the simulation, and can introduce Stochastic "Wildcard" Events (see Sec 5).