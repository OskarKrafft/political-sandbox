/**
 * The ideas the start page puts to the vote (December 22, 2026): how each parliamentary group judges the bill in the
 * world the idea mode opens in (`quickGovernment`, the SPD brings it in). The verdicts are the engine's own
 * (`judgeProposal`), written down here so that the start page stands at once instead of building a world first;
 * `opening-ideas.test.ts` recomputes every one of them and fails when the world judges differently.
 *
 * It is each group's own judgement, not the vote after coalition discipline: that is the majority the player has to
 * find. The order mixes topics and outcomes, and ideas from different camps.
 */
import type { WorldChange } from '@/lib/types/world';

export type OpeningVote = 'yes' | 'no' | 'abstain';

export interface OpeningIdea {
  id: string;
  label: string;
  /** The idea as the player would say it, for the idea mode. */
  text: string;
  changes: WorldChange[];
  votes: Record<string, OpeningVote>;
  /** A change of the Basic Law takes two thirds of all members; any other bill more yes than no votes. */
  twoThirds?: boolean;
}

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });

export const OPENING_IDEAS: OpeningIdea[] = [
  { id: 'wealth-tax', label: 'Eine Vermögensteuer einführen', text: 'Ich möchte die Vermögensteuer wieder einführen.', changes: [set('wealth_tax', 'ratePct', 1)],
    votes: { SPD: 'yes', GRUNE: 'yes', LINKE: 'yes', SSW: 'yes', CDU: 'no', AFD: 'no' } },
  { id: 'coal-2030', label: 'Kohleausstieg 2030', text: 'Ich möchte den Kohleausstieg auf 2030 vorziehen.', changes: [set('coal_exit', 'endYear', 2030)],
    votes: { SPD: 'yes', CDU: 'yes', GRUNE: 'yes', LINKE: 'abstain', SSW: 'no', AFD: 'no' } },
  { id: 'minimum-wage', label: 'Mindestlohn auf 15 Euro', text: 'Ich möchte den Mindestlohn auf 15 Euro erhöhen.', changes: [set('minimum_wage', 'hourlyEur', 15)],
    votes: { SPD: 'yes', GRUNE: 'yes', LINKE: 'yes', SSW: 'yes', CDU: 'no', AFD: 'no' } },
  { id: 'soli', label: 'Den Soli ganz abschaffen', text: 'Ich möchte den Solidaritätszuschlag ganz abschaffen.', changes: [set('solidarity_surcharge', 'ratePct', 0)],
    votes: { SPD: 'yes', CDU: 'yes', GRUNE: 'no', LINKE: 'no', SSW: 'no', AFD: 'no' } },
  { id: 'referendum', label: 'Volksentscheid zum Grundgesetz', text: 'Ich möchte, dass das Volk über Grundgesetzänderungen abstimmt.', changes: [set('federal_referendum', 'required', 1)], twoThirds: true,
    votes: { SPD: 'yes', CDU: 'yes', GRUNE: 'abstain', LINKE: 'abstain', SSW: 'abstain', AFD: 'abstain' } },
  { id: 'threshold', label: 'Sperrklausel auf 3 Prozent', text: 'Ich möchte die Sperrklausel bei Bundestagswahlen auf 3 Prozent senken.', changes: [set('electoral_law', 'threshold', 3)],
    votes: { SPD: 'yes', SSW: 'abstain', CDU: 'no', GRUNE: 'no', LINKE: 'no', AFD: 'no' } },
];

/** The votes a bill needs: two thirds of all members, or one more than half of the yes and no votes cast. */
export function votesNeeded(idea: OpeningIdea, tally: { yes: number; no: number }, members: number): number {
  return idea.twoThirds ? Math.ceil((members * 2) / 3) : Math.floor((tally.yes + tally.no) / 2) + 1;
}
