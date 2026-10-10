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
  /** Fading honeymoon: approval logit lost per month in office. */
  approvalAttrition: 0.006,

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
    /** Opposition parties are reluctant to hand the government a success. */
    oppositionReluctance: 0.05,
    /** Scores within ± this band mean abstention. */
    abstainBand: 0.05,
    /** Party conference: wing mood 100 vs. 50 adds this much loyalty to the leadership. */
    conferenceMoodWeight: 0.5,
  },
} as const;
