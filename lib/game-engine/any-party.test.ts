import { describe, expect, it } from 'vitest';
import type { Party } from '../types/enums';
import type { World } from '../types/world';
import { createInitialState } from './GameState';
import { openingWorld } from './world/start';
import { formationEntry, formationPlan, formWithoutPlayer, governmentFromTalks, governmentOf, talksFor } from './formation';
import { GameLoop } from './GameLoop';
import { openingState } from './government';
import { dilemmaFor } from '../game-data/campaign-events';
import { negotiationContext, runDelegation, toAgreement } from './negotiation';
import { defaultMandateFor } from '../game-data/scenario-2025/negotiation';
import { applyFormation } from './world/formation';
import { checkInvariants, stepWorld } from './world/engine';
import { rebuildWorld } from './world/counterfactual';
import { wingsOf } from './world/model';
import { SCENARIOS } from '../game-data/scenarios';
import { PLAYABLE_PARTIES, scenarioId2025 } from '../game-data/scenario-2025';

/*
 * Level 5 (owner, October 27: "Yes, all Bundestag parties"): the world can be
 * any Bundestag party's. A player who leads a party other than the SPD starts
 * on election day 2025 with the caretaker government in office and plays the
 * formation the world computes.
 */

const opening = (party: Party, seed = 42) => openingWorld({ ...createInitialState(), gameStarted: true, party }, seed);

/** The formation the player would take: lead with the first choice, accept an invitation, or stay out. */
function formed(world: World): World {
  const plan = formationPlan(world);
  if (!plan.player.leads && !plan.player.invited) return formWithoutPlayer(world);
  const { government, agreement } = governmentOf(world, plan.player.choices[0]);
  return applyFormation(world, formationEntry(world, government, agreement));
}

describe('playing any Bundestag party (Level 5)', () => {
  it('offers the five parties with wings and people of their own, each with its own scenario id', () => {
    expect(PLAYABLE_PARTIES).toEqual(['SPD', 'CDU', 'GRUNE', 'LINKE', 'AFD']);
    // The SPD keeps the id saved games know.
    expect(scenarioId2025('SPD')).toBe('germany-2025');
    for (const party of PLAYABLE_PARTIES) expect(SCENARIOS[scenarioId2025(party)]?.player).toBe(party);
  });

  it('opens on election day: the caretaker government in office, the formation pending, only the player\'s wings as actors', () => {
    for (const party of ['CDU', 'GRUNE', 'LINKE', 'AFD'] as Party[]) {
      const world = opening(party);
      expect(world.meta.player).toBe(party);
      expect(world.meta.formationPending).toBe(true);
      expect(world.meta.governingParties).toEqual(['SPD', 'GRUNE']);
      expect(world.meta.partner).toBe(party === 'GRUNE' ? 'SPD' : null);
      const wings = Object.values(world.actors).filter(actor => actor.kind === 'wing');
      expect(wings.length).toBeGreaterThan(1);
      expect(wings.every(wing => wing.party === party)).toBe(true);
      // The player's people are its own; the SPD's leading people appear as figures.
      expect(Object.values(world.people!.persons).every(person => person.party === party)).toBe(true);
      expect(world.people!.figures!['spd-lorenz']?.leads).toBe(true);
      expect(Object.values(world.people!.figures!).some(person => person.party === party)).toBe(false);
      checkInvariants(world);
    }
  });

  it('lets the Union lead the talks with the SPD, and leaves the Greens, the Linke and the AfD out of the government', () => {
    const union = formationPlan(opening('CDU'));
    expect(union.formateur).toBe('CDU');
    expect(union.player.leads).toBe(true);
    expect(union.player.choices.map(option => option.parties)).toEqual([['CDU', 'SPD']]);
    // Without the Union, no majority is left that anyone would form: a minority of the centre-left bloc.
    expect(union.without.parties).toEqual(['SPD', 'GRUNE', 'LINKE']);
    expect(union.without.minority).toBe(true);
    for (const party of ['GRUNE', 'LINKE', 'AFD'] as Party[]) {
      const plan = formationPlan(opening(party));
      expect(plan.player.leads || plan.player.invited).toBe(false);
      expect(plan.chosen.parties).toEqual(['CDU', 'SPD']);
    }
  });

  it('seats the Union\'s chair in the Chancellery and the incumbents in their party offices', () => {
    const world = formed(opening('CDU'));
    expect(world.meta.governingParties).toEqual(['CDU', 'SPD']);
    expect(world.meta.chancellorParty).toBe('CDU');
    expect(world.meta.partner).toBe('SPD');
    const offices = world.people!.offices;
    expect(offices.party_chair.holder).toBe('cdu-berger');
    expect(offices['minister:Kanzleramt'].holder).toBe('cdu-berger');
    expect(offices.general_secretary.holder).toBe('cdu-hesse');
    // A minister-president stays in the Land unless the player calls them.
    expect(Object.values(offices).some(office => office.holder === 'cdu-lohmann' || office.holder === 'csu-huber')).toBe(false);
  });

  it('runs 24 months as each party within the world\'s bounds, and replays exactly', () => {
    for (const party of PLAYABLE_PARTIES.filter(entry => entry !== 'SPD')) {
      let world = formed(opening(party, 7));
      for (let month = 0; month < 24; month++) world = stepWorld(world);
      checkInvariants(world);
      expect(world.meta.round).toBe(25);
      const polls = Object.keys(world.variables).filter(id => id.startsWith('poll.')).reduce((sum, id) => sum + world.variables[id], 0);
      expect(polls).toBeCloseTo(100, 6);
      expect(world.variables[`members.${party}`]).toBeGreaterThan(0);
      for (const wing of wingsOf(world, party)) expect(world.variables[`wing.${wing.id}`]).toBeGreaterThan(0);
      // The player's party acts through the player; every other party, including the SPD, acts on its own.
      expect(world.log.some(entry => entry.kind === 'decision' && entry.actor === 'SPD')).toBe(true);
      if (party === 'GRUNE') {
        const rebuilt = rebuildWorld(world, SCENARIOS[scenarioId2025(party)])!;
        expect(rebuilt.variables).toEqual(world.variables);
        expect(rebuilt.people!.offices).toEqual(world.people!.offices);
      }
    }
  }, 120_000);
});

describe('the opening for a party other than the SPD (Level 5)', () => {
  const loop = new GameLoop();

  it('goes from election day into opposition as the Greens: the Union and the SPD govern, the month runs', () => {
    const opened = openingState(createInitialState(), 'GRUNE', 42);
    expect(opened.party).toBe('GRUNE');
    expect(opened.world!.meta.formationPending).toBe(true);
    // The moods are the Greens' wings, not the SPD's.
    expect(Object.keys(opened.factionApproval).sort()).toEqual(['gruene_jugend', 'gruene_parteilinke', 'realos']);
    // No month passes before a government is formed.
    expect(loop.advanceRound(opened)).toBe(opened);
    let state = loop.formOpposition(opened);
    expect(state.coalition?.playerRole).toBe('opposition');
    expect(state.world!.meta.governingParties).toEqual(['CDU', 'SPD']);
    // The opposition meets its first situation in its second month (December 2026); each is answered.
    const seen: string[] = [];
    for (let month = 0; month < 3; month++) {
      const pending = state.campaign.pendingDilemma;
      if (pending) {
        seen.push(pending.dilemmaId);
        state = loop.resolveDilemma(state, pending.instanceId, dilemmaFor(pending, state.world)!.choices[0].id);
      }
      state = loop.advanceRound(state);
    }
    expect(state.round.number).toBe(4);
    expect(seen.length).toBeGreaterThan(0);
    // Situations written for the SPD's position do not arise for the Greens.
    expect([...seen, state.campaign.pendingDilemma?.dilemmaId]).not.toContain('first-hundred-days');
  }, 60_000);

  it('governs as the Union after its talks with the SPD: Berger chancellor, the SPD the partner', () => {
    const opened = openingState(createInitialState(), 'CDU', 42);
    const plan = formationPlan(opened.world!);
    const talks = talksFor(opened.world!, plan.player.choices[0]);
    expect(talks.partner).toBe('SPD');
    const context = negotiationContext(defaultMandateFor('CDU', Object.values(opened.world!.people!.persons)), talks.scenario);
    const session = runDelegation(context);
    expect(session.status).toBe('agreed');
    const agreement = toAgreement(context, session, { wings: opened.factionApproval }, opened.round);
    const government = governmentFromTalks(opened.world!, plan.player.choices[0], talks, agreement.ministryAllocation);
    const coalition = { isActive: true, partners: plan.player.choices[0].parties, leadingParty: 'CDU' as const, playerRole: 'chancellor' as const, ministryAllocation: government.ministryAllocation, stability: agreement.stabilityAtSigning };
    let state = loop.formGovernmentAfterElection(opened, coalition, { ...agreement, ministryAllocation: government.ministryAllocation }, []);
    expect(state.world!.meta.chancellorParty).toBe('CDU');
    expect(state.world!.meta.partner).toBe('SPD');
    expect(state.world!.people!.offices['minister:Kanzleramt'].holder).toBe('cdu-berger');
    // The talks gave the SPD a share of the ministries.
    expect(Object.values(government.ministryAllocation).filter(party => party === 'SPD').length).toBeGreaterThan(2);
    for (let month = 0; month < 3; month++) state = loop.advanceRound(state);
    expect(state.round.number).toBe(4);
    expect(state.coalition?.stability).toBeGreaterThan(0);
  }, 60_000);
});
