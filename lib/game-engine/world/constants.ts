/**
 * Coefficients of the core mechanics (Level 1 causal core).
 *
 * These are model parameters, not effects of any action. Contested
 * relationships live in the scenario's assumptions instead, where the player
 * can change them. All values are first estimates tuned with the seeded
 * long-run simulations in `world.simulation.test.ts`.
 */
export const MODEL = {
  /** Party utility: loss per squared distance between a segment's ideal and a party's perceived stance. */
  proximityWeight: 4.5,
  /** Party utility: gain per point of perceived competence above neutral, weighted by salience. */
  competenceWeight: 2,
  /** Party utility per unit of media tone a segment experiences about the party. */
  partyMediaWeight: 0.4,
  /** Party utility per unit of mobilisation among segments with positive affinity. */
  mobilisationWeight: 0.5,

  /** Government approval: weight of the policy course relative to segment ideals. */
  approvalPositionWeight: 8,
  /** Government approval: weight of problem pressure. */
  approvalProblemWeight: 5,
  /** Government approval per unit of experienced media tone. */
  approvalMediaWeight: 0.5,
  /** Fading honeymoon: approval logit lost per month in office at the start of a term. */
  approvalAttrition: 0.006,
  /**
   * The honeymoon is over after about this many months: the loss per month
   * shrinks with e^(−months/this), so wear levels off at attrition × this
   * instead of growing without end (G58, December 15, 2026). Governments lose
   * most of their standing in the first two years (Mueller 1970; Stimson 1976).
   */
  approvalHoneymoonMonths: 24,

  /** Share of a governing party's perceived stance that reflects the government record. */
  accountability: 0.5,
  /** Responsibility share of the party that runs the issue's ministry in a two-party coalition. */
  ministryResponsibility: 0.65,
  /**
   * Credibility gap: a governing party's messages count less the further they
   * are from what its government actually does ("talk is cheap").
   */
  credibilityGap: 1.5,
  minimumCredibility: 0.2,

  /** Salience multiplier = base + problem pressure. */
  salienceProblemBase: 0.5,
  /** Additional salience per unit of media exposure. */
  salienceMediaBoost: 2,

  /** Monthly fiscal stress per € bn of annual programme cost. */
  fiscalCostPressure: 0.0004,
  /** Relief tapers as a problem approaches zero (and burdens as it approaches one). */
  problemTaper: 0.25,

  /** Competence of governing parties: change per unit of problem relief in their responsibility. */
  competenceProblemSensitivity: 1.5,
  /** Competence change per unit of media tone about the party on the issue. */
  competenceMediaSensitivity: 0.03,
  /** Monthly pull back towards the starting competence. */
  competenceReversion: 0.02,

  profileHalfLife: 6,
  memoryHalfLife: 6,
  mobilisationDecay: 0.85,
  narrativeFloor: 0.03,
  /** Repeating a story that is still running reaches fewer people. */
  saturation: 1.5,
  /**
   * A party outside the government holds it to account on an issue (an
   * Aktuelle Stunde, a TV appearance against its course; December 23, 2026,
   * G55): how the government comes off in an outlet is a base tone plus a
   * share of the outlet's agreement with the step the critic demands, from
   * today's course to the critic's stance. A paper that wants the step covers
   * the government harshly, one against it calls the attack cheap. Before,
   * each outlet's candour alone, the same for every debate whoever asked and
   * on whatever issue. Authored estimates; the mean tone stays near the old
   * one (about 0).
   */
  criticTone: 0,
  criticToneAgreement: -0.4,

  wingPositionWeight: 10,
  wingProfileWeight: 1.5,
  wingPollWeight: 1.5,
  wingInertiaFactor: 1.4,

  partnerPolicyWeight: 12,
  partnerInertiaFactor: 1.6,
  stabilityPartnerWeight: 3,
  stabilityMembersWeight: 1.2,
  stabilityInertiaFactor: 1.4,

  shockProbability: 0.05,
  shockMin: 0.06,
  shockMax: 0.14,

  intensity: { low: 0.25, medium: 0.45, high: 0.7 },
  profileShift: { low: 0.3, medium: 0.5, high: 0.7 },
  profileMaxStrength: 0.8,
  mobilisation: { low: 0.25, medium: 0.4, high: 0.6 },

  /**
   * Legislative decisions (legislation.ts). Scores in decision units: a party
   * supports a proposal when the score is positive. Authored estimates.
   */
  legislation: {
    /** Decision units per unit of policy utility gained. */
    policyWeight: 100,
    /** Decision units per unit of anticipated campaign strength, adjusted for relative ties (estimate, L10). */
    organisingWeight: 4,
    /** Partners pass small items by default (coalition routine). */
    coalitionBase: 0.05,
    /** Partner satisfaction 100 vs. 50 adds this much willingness. */
    goodwillWeight: 0.3,
    /** Weight of remembered concessions and conflicts with the author. */
    memoryWeight: 1,
    /**
     * Pacta sunt servanda: a bill in a field the coalition agreement gives the
     * author is covered by the contract (authored estimate; the agreement does
     * not record a direction, so this approximates "what we agreed on").
     */
    commitment: { high: 0.3, medium: 0.15, low: 0.05 },
    /**
     * How far a single bill may move the field's main issue and still count as
     * covered by the agreement (the size of the reforms a priority unlocks).
     * Beyond it the partner is not bound (authored; narrows gap G12).
     */
    agreementBand: { high: 0.2, medium: 0.12, low: 0.06 },
    /** Opposition parties are reluctant to hand the government a success. */
    oppositionReluctance: 0.05,
    /** Scores within ± this band mean abstention. */
    abstainBand: 0.05,
    /**
     * The partner's form on the day in the coalition committee (December 2026):
     * a judgement this close to zero can tip either way when it is taken, by a
     * seeded draw per party and month (uniform in ± this band). Beyond it the
     * verdict is certain; a red line never bends. Equal to the bargain search's
     * coalition cushion, so "with a cushion" means "certain". Authored; 0 turns
     * it off.
     */
    dayForm: 0.1,
    /** Party conference: wing mood 100 vs. 50 adds this much loyalty to the leadership. */
    conferenceMoodWeight: 0.5,
    /**
     * Fiscal discipline (a party trait) turns into decision units per percent
     * of GDP a bill would leave unfinanced under the debt brake.
     */
    fiscalWeight: 1,
    /** Share of the fiscal weight applied even when the budget has room: nothing is free. */
    fiscalBaseShare: 0.2,
    /** A Land's parties hold back their support when the Länder would lose more than this much revenue (€ bn per year). */
    laenderRevenueTolerance: 2,
    /** Decision units per € bn of annual revenue the Länder gain or lose (for parties in a Land government). */
    laenderRevenueWeight: 0.02,
    /**
     * The press on a bill's fate (December 22, 2026; `world/law-stories.ts`):
     * the attention a passed law's story starts with and how far its tone
     * follows the outlet's agreement (no bonus for getting something done: a
     * law an outlet rejects reads badly); a governing party's failed bill's
     * attention, larger, since bad news travels further (Soroka 2014,
     * Negativity in Democratic Politics), and how the defeat reads, a base
     * tone and how far an outlet that wanted the bill softens it (agreement
     * +1 → −0.15, −1 → −0.45). Authored estimates, calibrated with the reward
     * test: 0.45 lifted good governing by six points in the first year, 0.2
     * by about two (reward-cal runs, December 22).
     */
    lawStory: 0.2,
    lawToneAgreement: 0.8,
    defeatStory: 0.3,
    defeatTone: -0.3,
    defeatToneAgreement: 0.15,
  },

  /** Interest groups (lobbying mechanic and legislation.ts). Authored estimates. */
  lobby: {
    /** A group campaigns when a bill moves its channels by at least this much (€ per average household and month, weighted by its interests). */
    threshold: 3,
    /** What control over all public homes weighs for a tenants' or owners' group, in the threshold's units: the right to have a say in them, or their sale within four years. Authored estimate. */
    controlStake: 25,
    /** Decision units per unit of campaign strength × the party's tie to the group. */
    weight: 0.15,
    /** Attention a campaign draws, plus this much per unit of strength. */
    intensity: 0.12,
    intensityPerStrength: 0.15,
  },

  /** Interest groups as organisations (organisations.ts; L10, T1). Authored estimates; they bound the feedback from members to campaigns. */
  organisation: {
    /** Membership changes by at most this share a month, up or down. */
    maxMonthlyChange: 0.02,
    /** However small or large a group grows, its members scale its campaigns within these factors. */
    minFactor: 0.25,
    maxFactor: 2,
    /** Below this share of a full campaign's cost a group sits a bill out. */
    minFunding: 0.25,
    /** With a full say, how many times more households the same outreach reaches: a council knows its neighbours. Authored estimate. */
    sayReach: 3,
    /** With a full say, by how much taking part costs less in time and dues. Authored estimate. */
    sayCostCut: 0.5,
    /** A right outside homes is a full fight over ground once it covers this share of those its group could organise (all public homes: about 14 % of the tenants). Authored estimate. */
    sayGround: 0.15,
    /** The most of its outreach a group puts where people have a say; the rest stays with everyone else. Authored estimate. */
    maxFocus: 0.5,
    /** How much of its outreach a group shifts in a month. */
    focusStep: 0.05,
    /** A law won or lost changes joins by at most this share (scaled by the assumptions `threat_mobilisation` and `victory_effect`). Authored estimate. */
    lawResponse: 0.5,
    /** Months until half of that has worn off. */
    lawHalfLife: 8,
  },

  /** Alliances between parties and interest groups (alliances.ts; L10, T3). Authored estimates. */
  alliances: {
    /** Months the group organises and the party has to bring the law. */
    term: 12,
    /** What the group puts in, in campaigns its fund could have paid for. */
    campaigns: 2,
    /** What it keeps for a fight of its own, in campaigns. */
    reserve: 1,
    /** What the law must be worth to it (the units of `lobby.threshold`), from a governing party with a full tie to it. */
    worth: 3,
    /** How much the word of a party outside the government counts: it can bring a law, not pass it. */
    opposition: 0.5,
    /** How much more the word of a party counts that kept its last one. */
    kept: 1.25,
    /** Months a group remembers a broken word. */
    grudge: 24,
    /** Months before the deadline from which a party acting on its own brings the law it promised. */
    delivery: 4,
  },

  /** How parties follow their own voters (voters.ts; L10, T4). Authored estimates; how far they follow is the assumption `voter_responsiveness`. */
  voters: {
    /** Months in which a party hears half of what has changed among its voters. */
    halfLife: 6,
    /** What their voters' gain weighs for a party that follows them fully, as its own policy gain (`legislation.policyWeight`). */
    weight: 100,
    /** The most their voters move a party's judgement of one bill (decision units, before how far it follows). */
    max: 0.25,
    /** How much louder a wish gets when those who organise for it have twice their members of the start (0: not at all). */
    voice: 1,
    /** Months a course must be in force until half of it counts as the one people live with. */
    livedHalfLife: 24,
  },

  /** What people learn from public building (experience.ts; L10, T3). Authored estimates. */
  experience: {
    /** The share of the distance to what a month showed that a group touched like the average moves (× the assumption `lived_experience`). */
    learning: 0.04,
    /** Months until half of what was learnt has faded. */
    halfLife: 96,
    /** Months an announced amount is held against what is built. */
    promiseMonths: 48,
    /** With full trust or none, how far what a group wants moves on the issue's 0–1 scale. */
    positionShift: 0.08,
    /** With full trust or none, by how much joins change at the ends of the assumption `relief_organising`. */
    joins: 0.5,
    /** The log tells when average trust has moved this far from undecided. */
    notice: 0.12,
  },

  /** Homes as a stock (housing.ts; L10, T2). */
  housing: {
    /** Homes (thousands a year) builders can add without driving up prices: about what completions fell by from 2020 (306,000) to 2024 (252,000). */
    spareCapacity: 50,
    /** Homes per euro fall with (years bound ÷ reference) to this power: a longer binding needs a larger grant. Authored estimate. */
    bindingCost: 0.25,
    /** The share of a home's relief that rests on its bound rent and is lost when the binding ends; the rest is that it exists. Authored estimate. */
    affordableShare: 0.5,
  },

  /**
   * Macroeconomy and public finances (fiscal.ts). Authored first estimates in
   * the spirit of small semi-structural models; contested elasticities
   * (multiplier, risk premia, tax avoidance) are assumptions instead.
   */
  fiscal: {
    /** Monthly persistence of the output gap (half-life about 17 months). */
    gapPersistence: 0.96,
    /** Points of output gap lost per unit of an economic shock (shocks are 0.06–0.14). */
    shockOutput: 8,
    /** Points of output gap lost while energy prices stand 100 % above the start (L6: through the energy price index). */
    energyShockOutput: 3,
    /** Points of inflation a 100 % rise of energy prices adds when it happens (it then fades with inflation's adjustment). */
    energyShockInflation: 10,
    inflationTarget: 2,
    /** Phillips curve: inflation per point of output gap. */
    phillips: 0.25,
    /** Monthly adjustment of inflation towards its target. */
    inflationAdjustment: 0.06,
    /** Okun's law: unemployment per point of output gap. */
    okun: 0.5,
    unemploymentAdjustment: 0.15,
    /** Bond yields per point of inflation above the start. */
    inflationYieldPassThrough: 0.4,
    /** Average remaining maturity of federal debt in years (refinancing speed). */
    averageMaturityYears: 6.5,
    /** Budget semi-elasticity of the federal budget used by the debt brake's cyclical component. */
    cyclicalSemiElasticity: 0.21,
    /** Monthly change of the budget problem per percent of GDP by which borrowing exceeds the debt brake. */
    gapPressure: 0.003,
    /** Monthly change of the budget problem per point of revenue spent on interest above the start. */
    interestPressure: 0.0006,
    /** Monthly relief of the economy problem per point of output gap above the start. */
    outputGapRelief: 0.0015,
    /** Monthly change of the labour problem per point of unemployment above the start. */
    unemploymentPressure: 0.002,
    /** Weight of the Länder's additional revenue in relieving the budget problem (relative to the Bund). */
    laenderRevenueWeight: 0.5,
    /** Monthly change of the money problem (cost of living) per point of inflation above the start. */
    inflationPressure: 0.004,
    /** Monthly change of the money problem per point of long-term inflation expectations above the start. */
    expectationsPressure: 0.002,
  },

  /**
   * Behaviour that depends on the situation (situation.ts): how far budget
   * pressure, crises, the coming election and the coalition climate scale a
   * disposition. Authored first estimates (owner's design rule, Oct 2026).
   */
  situation: {
    /** The last months before an election count as "election near", rising to full weight in its month. */
    electionWindow: 12,
    /** Fiscal discipline per point of the budget problem above the start. */
    budgetPressure: 1,
    /** The party running the finance ministry insists more on financing. */
    financeMinistry: 1.2,
    /** Fiscal discipline while an EU excessive deficit procedure runs (×; L3, October 28). */
    excessiveDeficit: 1.3,
    /** In a crisis deficits are accepted ("whatever it takes"). */
    crisisDiscipline: 0.6,
    /** Share of fiscal discipline lost in the election month. */
    electionDiscipline: 0.3,
    /** Tolerated tax increase per percent of GDP of gap under the debt brake (multiplier increment). */
    gapTolerance: 1,
    crisisTaxTolerance: 1.5,
    /** Share of the tolerated tax increase lost in the election month. */
    electionTaxTolerance: 0.5,
    /** Agreement band per unit of goodwill (satisfaction above 50, normalised) and of remembered concessions. */
    bandClimate: 0.3,
    bandReciprocity: 0.4,
    /** Share of the agreement band lost in the election month. */
    electionBand: 0.4,
    /** Losses weigh about twice as much as gains (Kahneman & Tversky 1979; Soroka 2006). */
    lossAversion: 2,
    /** Pocketbook weight per point of the cost-of-living problem above the start. */
    costOfLiving: 2,
    /** Additional pocketbook weight in the election month. */
    electionPocketbook: 0.5,
    /** The government's capacity to carry bills at once (Gestaltungskraft), before the situation. */
    capacity: 100,
    ministryBase: 0.6,
    ministryWeight: 0.9,
    stabilityBase: 0.6,
    stabilityReference: 70,
    /** What a bill binds of the capacity, by procedure, plus its size (per unit of the largest course change, capped). */
    procedureCost: {
      executive: 15, party_statute: 15, federal_law: 25, budget_law: 25, emergency_budget: 30, consent_law: 35, constitutional_amendment: 50, eu_treaty: 60,
    },
    sizeCost: 100,
    sizeCostCap: 30,
    /** In opposition a motion binds this share of what the same bill binds a government (estimate, December 7). */
    oppositionMotionShare: 0.5,
    /**
     * Red lines are firm, not absolute (owner, October 2026: "parties are more
     * flexible than one thinks"). Crossing one costs this many decision units
     * times its firmness; a crisis and a budget gap (for fiscal lines) soften
     * it, the coming election hardens it.
     */
    redLineCost: 1,
    crisisFirmness: 0.6,
    /** Firmness of a fiscal line divided by (1 + this × gap in percent of GDP). */
    gapFirmness: 0.5,
    /** Additional firmness in the election month. */
    electionFirmness: 0.5,
    /** A tax increase far beyond the tolerated one costs up to this multiple of a red line. */
    taxOvershootCap: 2,
    /** A crossed line rankles less if the party carried the law itself (it owns the decision; the cost falls on its standing with its voters). */
    consentedResentment: 0.5,
  },

  /**
   * The ECB and the euro area (monetary_policy mechanic, fiscal.ts). A Taylor
   * rule whose weights come from the `ecb_mandate` institution; credibility and
   * inflation expectations in the spirit of Barro–Gordon. Authored first
   * estimates; how much credibility rests on independence is an assumption.
   */
  monetary: {
    /** The ECB's target (strategy review 2021: 2 % over the medium term, symmetric). */
    inflationTarget: 2,
    /** Rate response to inflation above target by an independent bank (Taylor principle: above one). */
    inflationResponse: 1.5,
    /** Rate response a bank steered by governments keeps (below one: inflation is accommodated). */
    dependentInflationResponse: 0.9,
    /** Rate response to the euro-area output gap at full weight of growth and employment (× the mandate's output weight). */
    outputResponse: 1,
    /** Points by which a bank steered by governments keeps rates below its rule (cheap money before elections, cheap debt). */
    politicalDiscount: 1.5,
    /** Points of inflation people expect on top when the bank takes instructions (Barro–Gordon inflation bias). */
    inflationBias: 2,
    lowerBound: -0.5,
    /** The ECB moves in steps of 25 basis points, up to 75 when the rule is far away. */
    step: 0.25,
    largeStepGap: 1.5,
    largeSteps: 3,
    /** Smallest distance to the rule that triggers a move (points). */
    deadband: 0.2,
    /** Output gap per point of real policy rate above neutral, per month (about −0.5 % after two years for a sustained point). */
    rateChannel: 0.03,
    /** Ten-year yield per point of the policy rate above the start (expected path of short rates). */
    yieldPassThrough: 0.35,
    /** Ten-year yield per point of long-term inflation expectations above the start. */
    expectationsYield: 1,
    /** Ten-year yield points per unit of credibility lost (inflation risk premium). */
    credibilityPremium: 2,
    /** Monthly adjustment of long-term expectations towards their anchor. */
    expectationsAdjustment: 0.08,
    /** Credibility is gained slowly and lost quickly (monthly adjustment towards its level). */
    credibilityGain: 0.03,
    credibilityLoss: 0.2,
    /** Euro-area inflation may miss the target by this much before credibility suffers, and the loss per further point. */
    trackRecordTolerance: 1,
    trackRecordPenalty: 0.15,
    /** Weight of doubts about independence (a pending or failed attack) relative to lost independence itself. */
    doubtWeight: 0.5,
    /** Monthly decay of the markets' memory of an attack on independence (half-life about a year). */
    doubtDecay: 0.94,
    /** Share of German economic shocks that hit the rest of the euro area as well (energy shocks hit everyone). */
    restShockShare: 0.5,
  },

  /**
   * People, offices and assignments (pillar 5; people.ts). Authored first
   * estimates; every value is adjustable. A person's abilities run 1–20.
   */
  people: {
    /** What one talk can add to a decider's assessment of a bill, at the best negotiator (decision units). */
    talkWeight: 0.2,
    /** Share of that a weak negotiator still achieves. */
    talkFloor: 0.3,
    /** A bill in the person's own fields: the talk counts this much more. */
    fieldBonus: 1.25,
    /** Each further talk with the same decider on the same bill counts this share of the one before. */
    repeatDecay: 0.5,
    /** Growth of a skill used in an assignment, as a share of the room up to the person's potential. */
    practiceGrowth: 0.06,
    /** Monthly growth of the skill an office trains, as a share of the room up to the potential. */
    officeGrowth: 0.02,
    /** New office holders work themselves in: their expertise counts this much for the first months. */
    settlingFactor: 0.85,
    settlingMonths: 3,
    /** Capacity per point of the SPD ministers' average expertise above the centre (Gestaltungskraft factor 1 ± this × points / 8); a fitting experienced team sits near the centre. */
    capacitySpread: 0.3,
    capacityCenter: 14,
    /** Media skill needed for an appearance of medium and high intensity. */
    appearanceMedium: 9,
    appearanceHigh: 15,
    /** Prominent TV slots the party gets per month beyond routine coverage: one, so the choice is whom to send. Further appearances find no airtime. */
    appearancesPerMonth: 1,
    /** The members can be mobilised once a month; a second call in the same month adds nothing. */
    mobilisationsPerMonth: 1,
    /** Popularity gained by an appearance at the best media skill, and the monthly drift back towards the start. */
    popularityGain: 4,
    popularityDrift: 0.08,
    /** Organisation skill needed for a medium and a large consultation of a wing. */
    baseMedium: 9,
    baseLarge: 15,
    /** Months an assignment to push implementation brings an enacted rule forward. */
    ministryPush: 1,
    /** Satisfaction: monthly gain in office (towards the target), loss per ambition point above 10 when without office. */
    satisfactionInOffice: 2,
    satisfactionTarget: 70,
    passedOver: 0.4,
    /** Satisfaction lost when dismissed and gained when appointed. */
    dismissal: 25,
    appointment: 15,
    /** Below this satisfaction a person with loyalty below the second value criticises the leadership in public, at most once per cooldown. */
    criticismThreshold: 25,
    criticismLoyalty: 12,
    criticismCooldown: 6,
    /**
     * A party chair who also runs a ministry (where the party's statute allows
     * it): the share of their expertise the ministry still gets, and how much
     * more their talks with the coalition partner count — they speak for the
     * party and sit at the cabinet table. Authored estimates of a contested
     * trade-off (owner, October 15); each office also allows one assignment fewer.
     */
    doubleOfficeFocus: 0.85,
    cabinetChairWeight: 1.25,
    /**
     * People with history (October 27): grudges and bonds from events, as
     * shifts of a relation (−1 … 1); estimates, adjustable.
     */
    relationHalfLife: 36,
    /** Dismissed for someone; passed over for an office one could fill as well; challenged or challenging for the chair; criticised in public. */
    grudgeReplaced: 0.45,
    grudgePassedOver: 0.25,
    grudgeContest: 0.35,
    grudgeCriticism: 0.15,
    /** Standing by the chair in public when it is under fire. */
    bondSupport: 0.15,
    /** At or below this relation two persons are rivals. */
    rivalryThreshold: -0.3,
    /** An Aussprache: the shift towards trust at the mediator's best negotiation skill (20), both ways; months before the same pair talks again. */
    reconcileGain: 0.3,
    reconcileCooldown: 3,
    /** TV interview (press screen): how far a bridging answer moves from the platform towards the partner (0 = not at all, 1 = all the way). */
    bridgeShare: 0.5,
    /** TV interview: how far a sharpened answer stakes out a position beyond the platform, away from the partner (0–1 scale of the issue). */
    sharpenStep: 0.15,
    /** A rival as chair: weight on the motive to criticise and to challenge; satisfaction lost each month while a rival holds higher office. */
    rivalryCriticism: 1,
    rivalryChallenge: 0.6,
    rivalrySatisfaction: 0.6,
    /** Capacity lost per pair of rivals in office together, at most the second value. */
    rivalryCapacity: 0.04,
    rivalryCapacityMax: 0.15,
    /**
     * Scandals, for fictional talents only (owner, October 27): the chance a
     * month at popularity 50, twice that in office; what it costs in standing
     * now and for good; months before the next; how strongly it presses an
     * office holder to resign in the two months after. Estimates.
     */
    scandalRate: 0.004,
    scandalPopularity: 20,
    scandalLasting: 5,
    scandalCooldown: 24,
    scandalResign: 1.2,
  },
  /**
   * Persons as actors (G29): when people act on their own, and how much it
   * weighs. Decision units as in the legislation (policy gain × policyWeight).
   * Authored estimates, tuned by bot runs; every value adjustable.
   */
  persons: {
    /** A person speaks on a bill when it moves their convictions by at least this many decision units. */
    statementStake: 0.1,
    /** Decision units a statement adds to (or takes from) their party's or wing's judgement, at popularity 50 (× 0.5 + popularity/100; chairs ×1.5). */
    voiceWeight: 0.06,
    /** Statements per month across all persons with one contested bill (the situation scales it), and months between two statements of one person. */
    statementsPerMonth: 2,
    voiceCooldown: 2,
    /** Attention of a statement's story, at popularity 50. */
    statementIntensity: 0.12,
    /** Stake against the party's line (decision units) before a person breaks ranks in a vote. */
    dissentStake: 0.25,
    /** Each point of loyalty above 10 (of 20) costs this many decision units when going against the party. */
    loyaltyCost: 0.02,
    /** Breaking ranks in a governing party costs this much more (coalition discipline). */
    disciplineCost: 0.15,
    /** A wing below this mood (or, without a wing, the members) finds a voice against the leadership (being passed over: see people.criticism*); in a governing party, rebels in a vote need their wing below this mood + 10. */
    criticiseMood: 40,
    /** Public criticisms of a leadership per month at the members' starting mood (one per wing or party; the situation scales it). */
    criticismsPerMonth: 2,
    /** An office holder resigns below this satisfaction, or over a law that costs them more than this stake. */
    resignSatisfaction: 12,
    resignStake: 0.6,
    /** A challenge for the chair: ambition and popularity needed, and member approval within this margin above the leadership threshold. */
    challengeAmbition: 14,
    challengePopularity: 35,
    challengeMargin: 12,
    /** A challenge also when the challenger is this much more popular than the chair (points), even with content members. */
    challengeLead: 15,
    /** A chair who sits in the cabinet carries the coalition's compromises: with unhappy members, a challenger's motive grows by this (decision units). */
    cabinetChairExposure: 0.5,
    /** At the party conference: how much the manager's public backing moves the delegates (decision units). */
    backingWeight: 0.15,
    /** Satisfaction a challenger loses with a defeat. */
    contestDefeat: 20,
    /** At the vote on a challenge: how far the challenger's own wing leans to them (decision units). */
    challengerWing: 0.3,
    /** At the vote on a challenge: decision units per 100 points of popularity between holder and challenger. */
    challengerPopularity: 0.5,
    /**
     * A party office the manager leaves vacant (December 22, 2026; a chair stood empty for 38 months of a
     * self-play term): after `vacancyMonths` the party fills it itself — the conference elects the chair, the
     * group in the Bundestag its leader, the board the general secretary. They weigh a candidate's wing
     * (`challengerWing` × the wing's share; the board: the chair's wing), popularity (`challengerPopularity` per
     * 100 points) and fitness for the office (`vacancyFit` per 20 points of `officeFit`).
     */
    vacancyMonths: 2,
    vacancyFit: 0.3,
    /**
     * Party-conference motions (December 2026): a wing files one on the party's own pending bill when the bill
     * gains it at least `motionGain` decision units and its mood is below `motionMood`; not again within
     * `motionCooldown` months, and once per bill. The delegates: `delegates` in all, split by the wings' weights.
     * A wing's support for binding the leadership: what the bill gains it (× `motionPolicy`), its distrust
     * ((50 − mood)/50 × `motionMoodWeight`), `motionOwnWing` for the movers, through a logistic of steepness
     * `motionSteepness`; `motionOpen` of a wing's delegates are undecided at an even lean (fewer at a clear one).
     * The chair's speech moves every wing by `speechWeight` × media skill/20 (half for the movers); an amendment
     * that keeps the goal adds `amendBonus` for every wing.
     */
    motionGain: 0.05,
    motionMood: 55,
    motionCooldown: 6,
    delegates: 600,
    motionPolicy: 1,
    motionMoodWeight: 0.6,
    motionOwnWing: 0.6,
    motionSteepness: 2.5,
    motionOpen: 0.5,
    speechWeight: 0.6,
    amendBonus: 0.5,
    /** Other parties: a challenge or a chair's resignation needs the party's poll this share below its start. */
    pollDrop: 0.25,
    /** Leaving the party: loyalty below this, satisfaction below the second value, and another party closer to the person's convictions by the third (salience-weighted distance). */
    defectLoyalty: 8,
    defectSatisfaction: 20,
    defectMargin: 0.05,
    /** A party one leaves for must poll at least this (%): it plays a role nationally. */
    defectMinPoll: 2,
    /** A wing below this mood follows a person who leaves, with the followers' seats (a split). */
    splitMood: 25,
    /** Founding a party (vision L5): the founder's ambition and popularity at least these, and this many followers. */
    foundAmbition: 15,
    foundPopularity: 40,
    foundFollowers: 5,
    /** Months before the same party splits again. */
    foundCooldown: 36,
    /** Share of the source party's voters who would follow at once: × the wing's weight, × up to 2 with its revolt, × popularity / 50 (3–50 %). */
    splitVoters: 0.6,
    /** Months between two acts of the same person (statements excepted). */
    cooldown: 4,
    /** Dramatic acts (resignation, challenge, leaving) per month in a calm month; the situation scales it. */
    dramaticPerMonth: 1,
    /** Attention for statements per contested bill (factor 0.5 + this × bills, 0.5–2.5). */
    attentionPerBill: 0.5,
    /** How much more public conflict the coming election brings (× 1 + this × closeness). */
    attentionElection: 0.5,
    /** How much more speaking out a crisis brings (× 1 + this). */
    attentionCrisis: 0.25,
    /** Points of member approval below the start that double public criticism (factor 0.5–2.5). */
    unrestScale: 20,
    /** Dramatic acts when the members' approval is near the statute's threshold (×). */
    turmoilFactor: 2,
    /** 1: the Game Master sets the convictions of talents who come up; 0 (or without a model): the rules, deterministic offsets from the wing (owner: "Game Master entscheidet für Nachwuchs (einstellbar)"). */
    talentsByGm: 1,
    /** How far a talent's conviction may lie from the wing's ideal (0–1 scale), for the Game Master and the rules. */
    talentSpread: 0.2,
  },
  /** Parties as actors (M3, third slice): what the other parties do on their own initiative, and how much. */
  parties: {
    /** A governing party votes for an opposition motion only if it gains more than this (decision units, × its willingness to cooperate with the author) — against coalition discipline. */
    breakRanks: 1.5,
    /** A party tables a bill when it gains at least this much (decision units). */
    billStake: 0.3,
    /** How much an opposition party values a motion that splits the coalition: × the gain of the player's most sympathetic wing. */
    wedgeWeight: 0.5,
    /** What keeping its word adds to a party's motive for taking back exactly the law it did not carry (L10, T6; estimate: about as much as it takes to table a bill at all). */
    reversalMotive: 0.3,
    /** Months before a party tables another bill (the partner: before its next initiative). */
    billCooldown: 6,
    /** Months before a party tables a bill on the same rule again. */
    retryCooldown: 18,
    /** The partner's first initiative comes no earlier than this round. */
    initiativeStart: 6,
    /** A party campaigns against the government's course on an issue when the distance × salience exceeds this. */
    campaignStake: 0.08,
    /** Months between two campaigns of the same party. */
    campaignCooldown: 3,
    /** Attention of a campaign's story. */
    campaignIntensity: 0.15,
    /** A party answers the player's move of last month before anything else it would do (rules' motive; estimate, December 7). */
    responseMotive: 10,
    /** What the word given to an ally adds to a party's motive for the bill it owes (alliances.ts; below an answer to the player). */
    owedMotive: 6,
    /** Below this satisfaction the junior partner leaves the door open to an opposition offer; above it, it closes ranks (estimate). */
    respondOpenBelow: 50,
    /** Months before a party answers the player again: answers wear out like offers (a year of monthly offers must not topple a government alone). */
    responseCooldown: 4,
    /** Acts of all parties together in a calm month; the situation scales it (election, crisis, coalition climate). */
    actsPerMonth: 1.5,
    /** How much more the coalition partner acts when it is unhappy (× when its satisfaction is below 40). */
    partnerTension: 1.5,
    /** A wing that gains at least this much from an opposition motion remembers it when the SPD votes it down (decision units). */
    wingStake: 0.15,
    /**
     * How much an offer from outside the government unsettles a coalition partner (an outside option, logit units per
     * remembered cooperation, December 2026: opposition as a full role). Estimate of the lead, adjustable.
     */
    courtingWeight: 0.8,
    /**
     * How much of that an offer keeps when the partner and the courting party have no majority without the partner's
     * senior, neither in this Bundestag nor by today's polls (December 22, 2026: talk without arithmetic). Estimate.
     */
    courtingFloor: 0.35,
    /** … and when they would have one only after an election by today's polls (the way out leads through an early election). Estimate. */
    courtingPolls: 0.65,
    /** A governing party remembers a vote against an opposition motion it wanted (coalition discipline) from this gain on (decision units). */
    disciplineStake: 0.6,
    /** In a government without the player: the chancellor's party comes towards an unhappy partner below this satisfaction (0–100). */
    conciliateBelow: 45,
    /** … at most once in this many months. */
    conciliateCooldown: 4,
    /** A partner in a government without the player does not leave in the last months before a regular election (the election comes anyway). */
    exitHorizon: 6,
    /**
     * A partner's fear of the early election its exit would cause (G13, December 22, 2026): its exit threshold falls by
     * this much per relative loss of its seat share by today's polls (0.2 fewer seats lower the line by 30 % at 1.5).
     * Only a loss counts: a partner polling above its result gains no office by an election, and a popular government
     * must not lose its partner for being popular. Estimate of the lead, adjustable.
     */
    electionFear: 1.5,
    /** … but never below this share of the threshold: a coalition grown unbearable breaks whatever the election costs. */
    exitFloor: 0.5,
  },
  /**
   * Trade, the exchange rate and energy prices (L6, G8; October 26): estimates in the spirit of small open-economy
   * models, adjustable. Exports deviate from their trend towards what US tariffs, the euro and foreign demand
   * allow; the deviation feeds the output gap with the value added in exports.
   */
  trade: {
    /** The share of German exports going to the United States (2024: about 10 %). */
    usShare: 0.1,
    /** Exports to the US lost per point of tariff (percent). */
    tariffElasticity: 2,
    /** Exports lost per percent of the euro's appreciation against the dollar. */
    fxElasticity: 0.4,
    /** Exports gained per point of output gap in the rest of the euro area. */
    foreignElasticity: 0.6,
    /** Monthly adjustment of exports towards what the conditions allow. */
    adjustment: 0.15,
    /** The value added in exports as a share of GDP: how much an export deviation moves output. */
    valueAddedShare: 0.25,
    /** The euro's appreciation (percent) per point of the ECB's rate above the start … */
    fxRate: 2.5,
    /** … and its depreciation per point of lost credibility (0–1 scale). */
    fxCredibility: 30,
    /** Monthly adjustment of the exchange rate. */
    fxAdjustment: 0.2,
    /** Points of inflation per percent of depreciation (import prices), when it happens. */
    importPassThrough: 0.1,
    /** Monthly fading of US tariffs towards the start (talks, deals; half-life about two years). */
    tariffDecay: 0.03,
    /** Monthly fading of energy prices towards the start (half-life about eight months). */
    energyDecay: 0.08,
    /** Monthly rise of the industry problem per percent of exports below trend. */
    industryPressure: 0.0005,
    /** Monthly rise of the energy problem per 100 % of energy prices above the start. */
    energyPressure: 0.004,
  },
  /**
   * The world outside (December 14, 2026; vision pillar 6 and L6): the United States, Russia, China and Ukraine
   * act on their own motives, and Germany's rules and diplomacy shape what they do. Every value is a game
   * estimate in the spirit of simple models of deterrence, coercion and alliance burden sharing, adjustable;
   * the scale is 0–1 for each state of the world, measured from the start (February 2025).
   */
  geo: {
    /** Military aid to Ukraine from the rest of Europe, bn € a year (Kiel Institute's Ukraine Support Tracker, 2024–25: about 30). */
    otherEuropeAidBn: 30,
    /** US military aid at the start's commitment (0.5), bn € a year; it scales with the commitment (Kiel Institute, 2024: about 20). */
    usAidBn: 20,
    /** How much more a euro of aid achieves with long-range weapons (Taurus) delivered. */
    longRangeWeight: 0.4,
    /** Ukraine's position: towards the start plus this per 100 % more Western support than at the start … */
    ukraineSupport: 0.35,
    /** … minus this per unit of Russian pressure above the start. */
    ukraineRussia: 0.3,
    /** Monthly adjustment of Ukraine's position. */
    ukraineAdjust: 0.06,
    /** Russia presses harder the weaker Ukraine is (per unit below the start) … */
    russiaWeakness: 0.5,
    /** … the less the United States stand behind Europe (per unit of commitment lost) … */
    russiaUs: 0.3,
    /** … and less the stronger Europe's deterrence (per unit of deterrence above the start). */
    russiaDeterrence: 0.2,
    /** Monthly adjustment of Russia's pressure. */
    russiaAdjust: 0.08,
    /** Hybrid pressure on Germany (sabotage, drones, cyber): up per 100 % more German aid than at the start … */
    hybridAid: 0.08,
    /** … up when long-range weapons go to Ukraine … */
    hybridLongRange: 0.12,
    /** … down with deterrence above the start … */
    hybridDeterrence: 0.15,
    /** … and down with a better relation between Moscow and Berlin (per unit, −1 to 1). */
    hybridRelation: 0.1,
    /** Monthly adjustment of hybrid pressure. */
    hybridAdjust: 0.1,
    /** The defence spending (% of GDP) the alliance and Washington ask of Germany: NATO's Hague summit, June 2025, 3.5 % core defence. */
    natoDemandPct: 3.5,
    /** US pressure on Germany falls per unit of deterrence above the start (spending towards the demand) … */
    usDefence: 0.6,
    /** … with a better relation (per unit) … */
    usRelation: 0.15,
    /** … and moves with EU counter-tariffs at 25 %, in the direction the assumption on Washington's response gives. */
    usCounter: 0.15,
    /** Monthly adjustment of US pressure. */
    usAdjust: 0.1,
    /** Points of US tariff added (or taken off) per month per unit of pressure above (below) the start. */
    usTariffStep: 1.5,
    /** US commitment to Europe's security falls per unit of pressure above the start … */
    commitmentPressure: 0.5,
    /** … and rises with a better relation. */
    commitmentRelation: 0.1,
    /** Monthly adjustment of US commitment. */
    commitmentAdjust: 0.05,
    /** China's tension with Germany rises per unit of de-risking above the start … */
    chinaDerisk: 0.5,
    /** … and falls with a better relation. */
    chinaRelation: 0.15,
    /** Monthly adjustment of tension with China. */
    chinaAdjust: 0.08,
    /** Monthly fading of China's export controls on critical raw materials. */
    controlsDecay: 0.06,
    /** Points of output gap lost at full export controls (supply chains stall). */
    controlsOutput: 0.8,
    /** Share of the hit from export controls that full de-risking (stockpiles, other suppliers) avoids. */
    resilience: 0.6,
    /** The share of German exports going to China (2024: about 6 %). */
    chinaShare: 0.06,
    /** Exports to China lost (percent) per unit of tension above the start. */
    tensionExports: 40,
    /** Monthly rise of the felt threat (security problem) per unit of threat above the start. */
    threatPressure: 0.015,
    /** Monthly rise of the war's problem per unit of Russian pressure above and Ukrainian position below the start. */
    warPressure: 0.015,
    /** Monthly rise of the migration problem per unit Ukraine's position falls below the start (refugees). */
    refugeePressure: 0.01,
    /** Months over which interactions with a foreign government fade to half in its relation with Berlin. */
    relationHalfLife: 6,
    /** Crises: the chance of each per month is scaled by this (about one and a half crises a year at the start's world). */
    crisisRate: 1.3,
    /** Points of inflation per point of EU counter-tariff when it comes in (import prices, once). */
    counterTariffInflation: 0.02,
  },
  /**
   * Ukraine, Russia and China with separate accounts (T5.3, December 24, 2026; `abroad.ts`). Anchored: the civilian toll and its causes
   * (UN human rights monitors), displacement (UNHCR, IOM), the pace of the front in 2025. The coefficients are game estimates: they
   * set directions and rough sizes, not forecasts.
   */
  abroad: {
    /** € bn a year beyond the start at which civil aid reaches three quarters of what it can do. */
    civilScaleBn: 4,
    /** Share of civilian casualties from long-range weapons (UN human rights monitors, 2025: 35 %; 63 % near the front). */
    farShare: 0.35,
    /** Casualties near the front rise by this share per unit of position Ukraine loses. */
    frontHarm: 2,
    /** Casualties from long-range weapons fall by this share per 100 % more military support (air defence). */
    airDefence: 0.6,
    /** Casualties fall by this share with all that civil aid can do (shelters, evacuation, hospitals). */
    protection: 0.15,
    /** Monthly adjustment of the civilian toll. */
    harmAdjust: 0.5,
    /** Points of territory lost a month while the front stands as in early 2025 (about 0.7 % of the country in 2025). */
    groundPct: 0.06,
    /** How much faster land is lost per unit of position below the start; above it by a tenth, the front stands still. */
    groundSlope: 10,
    /** Share of what is still to be cleared that Russian troops leave a month after agreeing to withdraw. */
    withdrawalAdjust: 0.2,
    /** Points of services lost per 100 % more fighting; a truce gives them back. */
    strikeServices: 30,
    /** Points of services that civil aid can add. */
    civilServices: 12,
    /** Points of services saved per 100 % more military support (air defence over power plants). */
    airServices: 6,
    /** Monthly adjustment of services. */
    servicesAdjust: 0.08,
    /** Displaced people move by this share per 100 % more (or less) harm … */
    displacedHarm: 0.35,
    /** … per 100 % of services lost … */
    displacedServices: 0.5,
    /** … and per 100 % of the country newly occupied. */
    displacedOccupied: 1.5,
    /** People leave within months … */
    fleeAdjust: 0.1,
    /** … and return over years. */
    returnAdjust: 0.02,
    /** How much of a truce people and firms trust without a guarantee. */
    unguaranteed: 0.5,
    /** Ukraine's economy per point of services … */
    economyServices: 0.35,
    /** … per percent more people displaced … */
    economyDisplaced: 0.4,
    /** … and in a guaranteed truce, points. */
    trucePayoff: 10,
    /** Monthly adjustment of the economies. */
    economyAdjust: 0.04,
    /** Points of state capacity that civil aid can add (it pays pensions and salaries). */
    civilState: 10,
    /** … per 100 % more military support … */
    armsState: 5,
    /** … per point of the economy (Ukraine and Russia) … */
    stateEconomy: 0.3,
    /** … and lost per point of territory occupied. */
    stateOccupied: 1.5,
    /** Monthly adjustment of state capacity. */
    stateAdjust: 0.06,
    /** Ukraine's position per 100 % of state capacity: a state that works carries the front. */
    stateFront: 0.3,
    /** Points of people's safety and lives lost in Ukraine per 100 % more harm … */
    peopleHarm: 25,
    /** … per point of services … */
    peopleServices: 0.3,
    /** … per point of territory under occupation … */
    peopleOccupied: 1.5,
    /** … and per percent more displaced. */
    peopleDisplaced: 0.2,
    /** Monthly adjustment of how people live, and of China's industry. */
    peopleAdjust: 0.12,
    /** Points Russia's civilian economy loses per 100 % more war effort … */
    warDrain: 30,
    /** … per 100 % more Western support for Ukraine … */
    supportDrain: 10,
    /** … and gains when sanctions fall. */
    reliefPayoff: 10,
    /** Points of control Moscow gains per 100 % more war effort. */
    warControl: 15,
    /** Points of safety and living conditions Russians lose per 100 % more war effort … */
    warBurden: 30,
    /** … and per point of the economy. */
    peopleEconomy: 0.3,
    /** Russia's war effort in a truce (it keeps arming). */
    truceEffort: 0.6,
    /** Russia's pressure lost per 100 % its economy falls below the start. */
    economyPressure: 0.5,
    /** Russia's pressure in a truce, below what the situation would give. */
    trucePressure: 0.2,
    /** Violence that a truce leaves (mines, shelling at the line). */
    truceIntensity: 0.06,
    /** Points China's industry gains in a full wave of exports … */
    surgeIndustry: 10,
    /** … less this share per 100 % EU duties … */
    tariffBite: 1.5,
    /** … and per unit of tension with Germany. */
    tensionIndustry: 10,
    /** Points China's state loses to subsidies in a full wave. */
    surgeSubsidies: 4,
    /** Points Chinese households lose in a full wave (weak wages, falling prices, thin social security; IMF, Article IV 2025). */
    surgeWages: 8,
    /** Talks open with this chance a month (before the crisis rate) … */
    talksBase: 0.02,
    /** … and more often the less Washington stands behind Ukraine. */
    talksUs: 0.1,
    /** Months from the opening of talks to the two answers. */
    talkMonths: 2,
    /** What a European guarantee is worth by itself … */
    guaranteeBase: 0.4,
    /** … per unit of Germany's deterrence … */
    guaranteeDeterrence: 0.6,
    /** … and per 100 % more military support. */
    guaranteeSupport: 0.6,
    /** Kyiv: willingness to sign anything … */
    kyivBase: 0.1,
    /** … per unit of position lost … */
    kyivExhaustion: 1.5,
    /** … and less to sign per unit gained: an army that advances hopes for more, but not as much as one that breaks despairs … */
    kyivConfidence: 0.5,
    /** … per 100 points people's lives fall … */
    kyivSuffering: 0.8,
    /** … against leaving land occupied … */
    kyivLand: 0.3,
    /** … for getting it back … */
    kyivReturn: 0.3,
    /** … for a credible guarantee … */
    kyivGuarantee: 0.4,
    /** … against none … */
    kyivAlone: 0.25,
    /** … and against lifting sanctions. */
    kyivRelief: 0.05,
    /** Moscow: willingness to sign anything … */
    moscowBase: -0.1,
    /** … for keeping what it took … */
    moscowLand: 0.2,
    /** … against leaving it … */
    moscowLoss: 0.6,
    /** … against stopping while it advances (per unit) … */
    moscowWinning: 1,
    /** … per 100 points its economy falls … */
    moscowExhaustion: 1.2,
    /** … against Western troops … */
    moscowGuarantee: 0.3,
    /** … and for an end of sanctions. */
    moscowRelief: 0.15,
    /** Monthly chance that a truce breaks by itself … */
    breakBase: 0.005,
    /** … per unit of Russia's pressure … */
    breakPressure: 0.03,
    /** … per unit of position Ukraine lost … */
    breakWeakness: 0.08,
    /** … and the share of it a fully credible guarantee takes away. */
    breakGuarantee: 0.75,
    /** Position Ukraine loses in the surprise. */
    breakFront: 0.06,
    /** The migration problem follows displaced people (per 100 %, times `geo.refugeePressure`). */
    displacedMigration: 1,
    /** How far ahead a preview of aid looks (months). */
    forecastMonths: 12,
  },
  /**
   * A possible Russian attack in Europe (T5.3, second half, December 24, 2026; `attack.ts`). Nobody has measured any of this: the values
   * are game estimates that set directions and rough sizes. Anchors are named where there are any.
   */
  attack: {
    /** The defence on the spot: what the attacked country and other allies bring (0–1) … */
    strengthBase: 0.2,
    /** … per unit of Germany's deterrence … */
    strengthArmy: 0.4,
    /** … per unit of the United States' commitment … */
    strengthUs: 0.3,
    /** … and with many more German troops already there. */
    strengthPresence: 0.2,
    /** € bn a year beyond the start at which troops in the region reach three quarters of what they can do. */
    presenceScaleBn: 3,
    /** How much troops in the region count as arming, against the way from no to full deterrence. */
    presenceArms: 0.5,
    /** Chance of an attack a month at the start, before the crisis rate (about 2 % a year; analysts call a limited attack more plausible than a large one, nobody has a figure). */
    riskBase: 0.0012,
    /** The risk rises by this share per unit of defence missing on the spot … */
    riskOpportunity: 3,
    /** … per unit of Russia's pressure above the start … */
    riskPressure: 2,
    /** … when a truce in Ukraine frees Russian forces … */
    riskFreedForces: 0.5,
    /** … and per unit of arming, times the assumption on how Moscow reads it. */
    riskSpiral: 1.5,
    /** Civil protection that stands at the start, 0–1. */
    readinessStart: 0.15,
    /** € bn a year beyond the start at which civil protection reaches three quarters of what it can do. */
    protectionScaleBn: 3,
    /** Monthly building of civil protection: half after two years. */
    readinessAdjust: 0.03,
    /** People living in the borderlands, million (Lithuania alone plans for about 400,000, half of those within 40 km of the border; Reuters, October 2025). */
    peopleMillion: 1,
    /** Share of the region occupied in the first strike, % (for previews; the crisis itself takes 18 to 30). */
    firstStrike: 24,
    /** Points of the region that change hands a month per unit of momentum. */
    ground: 15,
    /** What an attack at the start's pressure pushes with. */
    grab: 0.55,
    /** Share of those behind the line who cannot leave. */
    trapped: 0.7,
    /** Share of those still to leave who get out a month … */
    leaveAdjust: 0.15,
    /** … and more with civil protection ready. */
    leaveReadiness: 0.6,
    /** Civilians killed or injured a month if everyone stayed and the fight were as fierce as fighting back makes it. */
    harmFighting: 3000,
    /** Share of them full civil protection spares. */
    shelter: 0.5,
    /** Civilians killed or injured a month under full occupation (raids, arrests, violence). */
    harmOccupation: 600,
    /** The attacked country: willingness to end the fighting at today's line … */
    attackedBase: 0.1,
    /** … against giving up land (per share of the region) … */
    attackedLand: 0.9,
    /** … per 1,000 civilians killed or injured … */
    attackedToll: 0.04,
    /** … and less while it wins land back. */
    attackedHope: 0.8,
    /** Moscow: willingness to stop … */
    russiaBase: -0.05,
    /** … for what it holds … */
    russiaLand: 0.6,
    /** … less while it advances, more while it loses ground. */
    russiaHope: 1,
    /** How far an answer's outlook looks (months) … */
    outlookMonths: 12,
    /** … how much better or worse the defence could turn out … */
    outlookSpread: 0.2,
    /** … and the harm with it (times the same share). */
    outlookHarm: 1,
    /** How far ahead a preview of preparations looks (months). */
    forecastMonths: 24,
    /** Months after which Berlin decides on its course again while the fighting goes on. */
    askAgain: 4,
    /** How hard each course pushes back. */
    effort: { defend: 1, evacuate: 0.75, negotiate: 0.6 },
    /** The share of people each course gets out in the end. */
    leave: { defend: 0.5, evacuate: 0.9, negotiate: 0.3 },
    /** How fierce the fight is for those who stay. */
    intensity: { defend: 1, evacuate: 0.55, negotiate: 0.45 },
  },
  /**
   * Trade with China (T5.2, December 24, 2026; `china-trade.ts`): prices, branches, second suppliers. Anchors: Destatis (trade 2024),
   * IW-Kurzbericht 2026 on China's part in deindustrialisation (1.4 % of GDP and about 400,000 industrial jobs, 2019–2025; the authors call it
   * rough), the ECB's blog of July 30, 2025 (diverted Chinese goods lower inflation by about 0.15 points at the peak). The rest are game estimates.
   */
  chinaTrade: {
    /** Imports from China, bn € a year (Destatis, 2024: about 157; 2025: 170.6). */
    importsBn: 157,
    /** How much cheaper a full wave makes them (%). */
    surgePricePct: 15,
    /** Monthly ebbing of the wave (half-life about three years). */
    surgeDecay: 0.02,
    /** Monthly adjustment of import prices. */
    priceAdjust: 0.08,
    /** The share of the imports that ends in what households buy … */
    consumerShare: 0.5,
    /** … and of a price change that reaches them. */
    passThrough: 0.6,
    /** Private consumption, bn € a year (to turn savings into inflation). */
    consumptionBn: 2250,
    /** Industrial jobs a full, lasting wave costs (%; IW 2026: 5.2 % of 7.77 million, 2019–2025) at the assumption's middle reading. */
    industryLossPct: 5.2,
    /** Points of GDP per percent of industry lost this way (industry's 21.6 % of value added, four fifths of the whole loss). */
    outputPerIndustry: 0.27,
    /** Monthly adjustment of competition to the wave: customers and orders move over years. */
    competitionAdjust: 0.04,
    /** Monthly adjustment of jobs to orders. */
    jobsAdjust: 0.15,
    /** Jobs lost (%) in a branch of average need while raw materials stop entirely; short-time work bridges part. */
    supplyLossPct: 1.5,
    /** Net income a household loses with an industrial job, € a month on average (benefits and new, often worse paid jobs counted). */
    netLossEur: 1200,
    /** Tension with China added by duties of 100 % on its goods. */
    tariffTension: 1,
    /** Months until a second supplier delivers (mines take longer, processing and magnets about this). */
    supplierMonths: 24,
    /** Monthly loss of suppliers nobody pays for any more: they cannot match China's price. */
    supplierFade: 0.03,
    /** How far ahead a preview of duties looks (months). */
    forecastMonths: 24,
  },
  /** The Länder and the municipalities as budgets (G8, October 26): estimates, adjustable. */
  subnational: {
    /** Revenue per point of output gap (percent; the cycle of the tax base, about proportional to output). */
    cycle: 1,
    /** The municipalities' share of what federal rules shift to the Länder (the tax system passes part on). */
    municipalShare: 0.2,
    /** Municipal social benefits per point of unemployment above the start (percent). */
    socialSensitivity: 5,
    /** Monthly rise of the infrastructure problem per point of the municipal deficit ratio above the start (they make most public investment). */
    investmentPressure: 0.0004,
    /** Monthly rise of the education problem per point of Länder spending cut under their debt brake (they run the schools). */
    schoolPressure: 0.0003,
    /** Months over which the Länder close a gap above what their debt brake allows (budgets are set once a year). */
    consolidationMonths: 12,
    /** How much less revenue loss a Land tolerates in the Bundesrat per point of the Länder deficit ratio above the start (share). */
    stressTolerance: 0.15,
  },
  // Fictional operators. Annual operating surplus as a percentage of build cost,
  // and the return required on top of the Bund yield in percentage points.
  freight: { duisburgMargin: 2, leipzigMargin: 1.6, premium: 4 },
  /** The EU's legislation (owner October 26): when the Commission takes up an initiative, and how indifferent a vote may be. */
  international: {
    mediation: 0.35,
    compliance: 0.22,
    breakdown: 0.045,
    access: 0.38,
    race: 0.65,
    finance: 0.09,
    depreciation: 0.018,
    substitution: 0.1,
  },
  eu: {
    electionEconomy: 0.45,
    electionSwing: 0.35,
    /** The Commission proposes an initiative that brings it closer to its goals by more than this (decision units). */
    commissionThreshold: 0,
    /** Member states and groups abstain when a regulation moves them by less than this (decision units). */
    band: 0.05,
  },
  /** Mechanics the Game Master wrote (architecture B.7): the self-test before attachment. */
  generated: {
    /** An expected direction holds only if the idea moves the output by more than this over the ten-year test. */
    directionEpsilon: 1e-6,
  },
  /** Bodies the world grew (M4): how their members decide at their stage. */
  bodies: {
    /** A member abstains when the bill moves their segment's (or party's) ideals by less than this (decision units). */
    deadband: 0.05,
  },
  /**
   * New issues on the agenda (M4, third slice): how voters' attention for a policy dimension the rule smith opened
   * follows the agenda. A rule on it in force draws all of it; these are the rest.
   */
  agenda: {
    /** Attention while a bill on the issue is pending (share of full attention). */
    pending: 0.6,
    /** Attention from coverage: × the summed intensity of stories on the issue (at most 1). */
    media: 0.6,
    /** Share of the gap to the agenda's level closed per month when attention rises … */
    rise: 0.3,
    /** … and when it falls (issues stay in memory longer than they take to arrive). */
    decay: 0.05,
  },
  /**
   * Landtag elections (G32, G38): what a Land's own politics adds to the national swing, and how Land coalitions form.
   * The personal vote and the rally are calibrated on the Landtag elections of 2024 in Saxony, Thuringia and Brandenburg
   * (before the scenario's start), each against the Land's 2025 Bundestag result moved back to the national polls of
   * August 2024; the 2026 elections are the test, not the fit.
   */
  laender: {
    /** Points a head of government's personal vote brings their party at full approval, counted above `standingFloor` (Thuringia 2024: Ramelow at 50 % added about 8). */
    personalVote: 34,
    /** Approval (percent) at or below which a head of government brings no personal vote. */
    standingFloor: 35,
    /** Approval of a head of government nobody knows yet: after a change of government, or a successor not declared. */
    newHeadStanding: 45,
    /** Share of other parties' voters who rally behind the head's party when a party all others refuse leads level with it (Brandenburg 2024). */
    rally: 0.29,
    /** Points behind that front-runner beyond which no rally forms (Thuringia 2024: the Linke 20 behind, none). */
    rallyReach: 20,
    /** A Land coalition's value to its leader for the share of offices (as in the federal formation). */
    officeValue: 0.036,
    /** Bonus for continuing the incumbent coalition when it still has a majority. */
    continuity: 0.01,
    /**
     * A head's standing moves with their record (October 27; estimates): points of approval per point their party gains or
     * loses in the national polls, points lost per year in office, points per percent of the Länder's spending they must cut;
     * standing follows over this many months.
     */
    standingMood: 0.8,
    standingWear: 1.5,
    standingCuts: 3,
    standingMonths: 6,
  },
  /**
   * The rules of competition (vision L7): how parties weigh rules that decide who holds power — how votes become
   * seats, who elects the constitutional judges — and what restrains them (forbearance, Levitsky & Ziblatt).
   */
  power: {
    /** Decision units per percentage point of the Bundestag's seats a party gains or loses at today's polls. */
    seatWeight: 0.5,
    /** Decision units of being able to elect the constitutional judges without the opposition (or of losing that protection to the government). */
    courtWeight: 3,
    /** How heavily a party's forbearance (0–1) weighs a change that gives the bill's author an advantage (× that advantage). */
    normWeight: 1,
    /** Decision units of the Bundesrat's veto: × the share of its votes the federal majority does not hold (governing), or × the party's own share (Länder it co-governs). Level 5, an estimate. */
    vetoWeight: 3,
    /** Decision units of being able to amend the constitution without the opposition (or of losing the blocking minority). Level 5, an estimate. */
    amendWeight: 4,
    /** A gain the court would void counts only this share: parties anticipate Karlsruhe. */
    voidedShare: 0.2,
    /** Months of a constitutional judge's term (twelve years, Art. 94 Abs. 1 GG since December 2024). */
    judgeTerm: 144,
    /** Forbearance after a rival changed the rules of competition against the party (×, for the months below). */
    hardballFactor: 0.7,
    /** Months a party remembers a rival's hardball. */
    hardballMemory: 24,
  },
  /** The EU's fiscal rules (L3, October 28): when the Commission assesses, and what a procedure does through markets. */
  euFiscal: {
    /** Calendar month of the Commission's assessment (its spring package, the Council's decision follows). */
    assessmentMonth: 6,
    /** Points on the yield of federal bonds while an excessive deficit procedure runs (an estimate: Germany is a safe haven). */
    edpPremium: 0.1,
  },
  /** Greenhouse gas emissions (October 28): how fast rules work through, when the year's data come out. */
  emissions: {
    /** Months over which people and capital stocks follow a rule's effect on emissions (a partial adjustment; an estimate). */
    adjustMonths: 36,
    /** Calendar month of the Umweltbundesamt's emissions and projection data for the year before. */
    releaseMonth: 3,
    /** Emissions left at greenhouse gas neutrality that sinks absorb, percent of 1990 (an estimate). */
    residualPct: 5,
  },
  /** The statutory pension insurance as a fund (October 26): demography fitted to the official rate projection, the rest from the law. */
  pensions: {
    /** Growth of the number of pensions a year (percent; the baby boomers retiring). */
    pensionerGrowth: 1.15,
    /** Growth of the number of contributors a year (percent; demography, before the cycle). */
    contributorGrowth: -0.3,
    /** The reserve the formula keeps at the end of a year, in monthly spending (§ 158 SGB VI). */
    corridorLow: 0.2,
    corridorHigh: 1.5,
    /** The federal grants move by this share of the rate's relative change (§ 213 SGB VI). */
    grantRateElasticity: 0.5,
    /** The formula sets the rate in steps of this many points. */
    rateStep: 0.1,
    /**
     * Each year of a later retirement age in force: fewer pensions (a cohort's entry is about 4.5 % of the stock, less those who
     * leave early with deductions or on a disability pension) and more contributors (the share of a cohort still at work).
     * Authored estimates: about 0.8 rate points a year of age.
     */
    agePensioners: 0.025,
    ageContributors: 0.012,
    /** Years the retirement age in force moves each January towards the rule's: two months, as the 2007 law raised it from 2024 on. */
    agePhaseIn: 1 / 6,
    /** Monthly rise of the economy's problem per point of the rate above the start (labour costs). */
    laborCostPressure: 0.0004,
    /** € a year per household and rate point: the employees' half and the employers' half of contributions. */
    employeeEurPerPoint: 199,
    employerEurPerPoint: 199,
    /** € a year per household and year of a later retirement age in force: pension years lost near retirement (authored estimate). */
    ageEurPerYear: 400,
  },
  /** Health and long-term care insurance as funds (October 28): what drives their spending beyond wages; estimates. */
  health: {
    /** Health spending's growth above the wage bill, percent a year (ageing and medical progress; 2025 rose by about 7 % against about 3 % wages). */
    healthExcessPct: 1.8,
    /** Care spending's growth above the wage bill, percent a year (more people in need of care). */
    careExcessPct: 2.5,
    /** The care insurance's reserve may not fall below this many months of spending; below it, the Bund lends (§ 64 SGB XI: half a month). */
    careMinReserveMonths: 0.5,
    /** The additional contribution is set in steps of this many points. */
    rateStep: 0.1,
  },
  /** Public broadcasting as a rule that shapes an outlet (L7, October 26): estimates, adjustable. */
  broadcasting: {
    /** Up to this share of state and party members the boards stay pluralist (the court's line of 2014); above it the outlet depends on whoever sends them. */
    independenceLine: 1 / 3,
    /** How far a fully captured outlet tilts its stories towards the parties that hold its boards (tone, × their share of the boards). */
    captureTone: 0.6,
    /** Reach per share of the starting fee (elasticity; a cut first trims, abolition closes the outlet). */
    reachElasticity: 0.5,
    /** Reach at most this multiple of the start (a much higher fee buys only so much audience). */
    maxReach: 1.3,
    /** Decision units a party gains from full control of an outlet that reaches the whole public (× its share of the boards × the outlet's audience). */
    powerWeight: 6,
  },
  /**
   * The government's record (G58, December 15, 2026): what its laws did
   * against the problems people feel, as voters credit it (× the
   * `credit_for_results` assumption). Authored estimates, tuned with
   * self-play so that a strong term ends a few points above a weak one.
   */
  record: {
    /** Months until half of a law's monthly relief has turned into credit (and half of a repealed law's credit is forgotten). */
    halfLife: 6,
    /** Government approval (logit) per unit of the record, weighted by the issue's salience. */
    approvalWeight: 20,
    /** Share of an issue's credit that goes to the parties whose bills set the rules; the rest follows the ministries. */
    authorShare: 0.5,
    /** Party utility (logit) per unit of the record, × the party's claim on the issue and its salience. */
    partyWeight: 20,
    /**
     * Share of a rule's relief that counts while it is enacted but not yet in
     * effect (credit claiming at enactment, Mayhew 1974): voters see the law
     * passed before they feel it. Results then take over as it ramps in.
     */
    announcedShare: 0.5,
  },
  /**
   * A coalition seen fighting loses standing (G58, December 16, 2026): voters
   * punish governments and parties that appear divided (Greene & Haber 2016,
   * Electoral Studies; the Ampel's slide in 2022–2024). Approval logit per 100
   * points the coalition's stability lies below (or above) where it began, ×
   * the `disunity_punishment` assumption. Estimate, tuned with self-play.
   */
  unity: {
    approvalWeight: 0.6,
  },
  /** Norm-breaking as voters and civil society see it (L7, October 26): estimates, adjustable. */
  /** Broken promises (October 27): what voters hold against a party that crosses its own red lines. Authored estimates. */
  promises: {
    /** Months after which voters remember half of a broken promise. */
    halfLife: 30,
    /** Utility (logit) a voter fully attached to the party withdraws per broken promise (× the promise-punishment assumption). */
    voterWeight: 0.25,
    /** Voters with no attachment to the party hold this share of it against the party too. */
    othersShare: 0.25,
  },
  norms: {
    /** An attempt (a bill pending or failed) counts this share of the advantage it sought; an enacted one in full. */
    attemptShare: 0.5,
    /** Months after which voters remember half of a party's norm-breaking. */
    halfLife: 36,
    /** Utility (logit) a voter with full commitment to democratic norms withdraws per decision unit of a party's record (× the norm-punishment assumption). */
    voterWeight: 0.06,
    /** Civil society protests a bill that gives its author at least this advantage in the rules of competition (decision units). */
    protestThreshold: 0.25,
    /** A protest's strength grows by this share of the group's weight per decision unit of the advantage. */
    protestScale: 1,
  },
  /**
   * The grand bargain search (October 14; owner: "yes" to making it adjustable): what it offers, not what the
   * world does — the procedure still decides what passes.
   */
  bargains: {
    /** A package is offered only if the coalition partner's verdict is at least this far above a yes (decision units). */
    cushionCoalition: 0.1,
    /** … and the Bundestag has this share of all seats to spare. */
    cushionBundestag: 0.02,
    /** … and the Bundesrat this many Land votes to spare. */
    cushionBundesrat: 3,
    /** The largest price, as a share of a rule's range. */
    maxShare: 0.75,
    /** The most prices in one package. */
    maxPrices: 4,
    /** Prices the search weighs per blocking party and step. */
    pricesPerBlocker: 6,
  },
  /** The Game Master (M3): how far its judgements may move the model, and when it judges again. */
  gm: {
    /** Bounds of the GM's factor on a red line's rule-based firmness (owner, October 2026: ×0.25 to ×2). */
    minFactor: 0.25,
    maxFactor: 2,
    /** A judgement is renewed before a decision when the rule-based firmness has moved by more than this share since (or the bill was amended). */
    rejudgeShift: 0.25,
    /**
     * 1: the GM judges every red line a bill crosses at a stage that is decided, also where its judgement could not change
     * the decision (owner, October 13: "öfter fragen" – more reasons, more calls); 0: only where it could matter.
     */
    judgeAll: 1,
  },
} as const;
