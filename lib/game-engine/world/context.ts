/**
 * Mechanic runtime: every mechanic declares what it reads and writes, and the
 * context enforces it. A mechanic that touches undeclared state throws
 * (data model, Section 2.6).
 */

import type { InternationalState, MemberElection, ElectionRecord, HousingState, SupplierProject, WarState, AttackState, Alliance, VotersState, LandHead, LogEntry, MemoryEntry, MetricExplanation, Narrative, PeopleState, Proposal, World, WorldChange } from '@/lib/types/world';
import type { Party } from '@/lib/types/enums';
import { nextRandom } from './rng';
import { definitionFor } from './model';
import { applyChange } from './changes';
import { addParty, type PartyFounding } from './founding';

export type Capability = 'narratives' | 'institutions' | 'log' | 'trace' | 'termCache' | 'meta' | 'proposals' | 'memory' | 'people' | 'actors' | 'housing' | 'alliances' | 'voters' | 'suppliers' | 'war' | 'attack' | 'international' | 'freight';

export interface MechanicContext {
  readonly world: World;
  get(id: string): number;
  set(id: string, value: number): void;
  assumption(id: string): number;
  random(): number;
  setNarratives(narratives: Narrative[]): void;
  setEffective(institution: string, parameter: string, value: number): void;
  /** Postpones a parameter's implementation by one month (e.g. under a provisional budget). */
  delayRamp(institution: string, parameter: string): void;
  appendLog(entry: LogEntry): void;
  explain(explanation: MetricExplanation): void;
  setTermCache(metric: string, data: Record<string, number[]>): void;
  /**
   * A party leaves the coalition: the rest governs as a minority until the
   * early election, which is called for `earlyElection` unless the regular
   * one comes sooner.
   */
  endCoalition(by: Party, earlyElection?: number): void;
  /** Records a general election, sets the next regular one and makes the world wait for a new government. */
  /** A new party enters the world (vision L5): its actor and its variables, from a founding the persons mechanic decided. */
  foundParty(founding: PartyFounding): void;
  /** A Land's new government after its Landtag election (G32): it decides the Land's Bundesrat votes; with its head (G38). */
  setLandGovernment(land: string, parties: Party[], head?: LandHead): void;
  holdElection(record: ElectionRecord, nextElection: number): void;
  /** Replaces the proposals (legislation). */
  setProposals(proposals: Proposal[]): void;
  /** Enacts structural changes of a passed proposal; returns what changed. */
  enact(changes: WorldChange[], sourceLogId: string): string[];
  /** Adds an interaction to an actor's memory (e.g. a dispute that a failed proposal leaves behind). */
  remember(actor: string, entry: MemoryEntry): void;
  /** Replaces the squad (careers and moods of the player's people). */
  setPeople(people: PeopleState): void;
  /** Replaces the housing projects and what they are funded at. */
  setHousing(housing: HousingState): void;
  /** Replaces the alliances between parties and interest groups. */
  setAlliances(alliances: Alliance[]): void;
  /** Replaces what the parties have heard from their own voters. */
  setVoters(voters: VotersState): void;
  /** Replaces the second suppliers being built. */
  setSuppliers(suppliers: SupplierProject[]): void;
  /** Replaces the state of the war in Ukraine (fighting, truce, talks). */
  setWar(war: WarState): void;
  /** Replaces the state of a Russian attack in Europe. */
  setAttack(attack: AttackState): void;
  setInternational(state: InternationalState): void;
  setFreight(state: NonNullable<World['freight']>): void;
  setMemberGovernment(id: string, election: MemberElection, analogue: Partial<Record<Party, number>>): void;
}

export interface MechanicDefinition {
  id: string;
  label: string;
  phase: number;
  reads: string[];
  writes: string[];
  assumptions: string[];
  capabilities?: Capability[];
  usesRandom?: boolean;
  run(ctx: MechanicContext): void;
}

export class MechanicViolation extends Error {}

const matchesPattern = (patterns: string[], id: string): boolean =>
  patterns.some(pattern => pattern === '*' || pattern === id || (pattern.endsWith('*') && id.startsWith(pattern.slice(0, -1))));

const permissionCache = new WeakMap<string[], Map<string, boolean>>();
const matches = (patterns: string[], id: string): boolean => {
  let cache = permissionCache.get(patterns);
  if (!cache) { cache = new Map(); permissionCache.set(patterns, cache); }
  let result = cache.get(id);
  if (result === undefined) { result = matchesPattern(patterns, id); cache.set(id, result); }
  return result;
};

/**
 * Runs one mechanic on a mutable working copy of the world. The caller owns
 * the copy; the original world passed to the engine is never mutated.
 */
export function runMechanic(world: World, mechanic: MechanicDefinition, trace: Record<string, MetricExplanation>): void {
  const allowed = (capability: Capability) => {
    if (!mechanic.capabilities?.includes(capability)) {
      throw new MechanicViolation(`${mechanic.id} lacks capability ${capability}`);
    }
  };
  const ctx: MechanicContext = {
    world,
    get(id) {
      if (!matches(mechanic.reads, id) && !matches(mechanic.writes, id)) {
        throw new MechanicViolation(`${mechanic.id} reads undeclared variable ${id}`);
      }
      const value = world.variables[id];
      if (value === undefined) throw new MechanicViolation(`${mechanic.id} reads unknown variable ${id}`);
      return value;
    },
    set(id, value) {
      if (!matches(mechanic.writes, id)) throw new MechanicViolation(`${mechanic.id} writes undeclared variable ${id}`);
      const definition = definitionFor(world, id);
      if (!definition || world.variables[id] === undefined) throw new MechanicViolation(`${mechanic.id} writes unknown variable ${id}`);
      if (!Number.isFinite(value)) throw new MechanicViolation(`${mechanic.id} wrote a non-finite value to ${id}`);
      world.variables[id] = Math.min(definition.max, Math.max(definition.min, value));
    },
    assumption(id) {
      if (!matches(mechanic.assumptions, id)) throw new MechanicViolation(`${mechanic.id} reads undeclared assumption ${id}`);
      const assumption = world.assumptions[id];
      if (!assumption) throw new MechanicViolation(`unknown assumption ${id}`);
      const option = assumption.options.find(candidate => candidate.id === assumption.current)
        ?? assumption.options.find(candidate => candidate.id === assumption.defaultOption);
      if (!option) throw new MechanicViolation(`assumption ${id} has no valid option`);
      return option.value;
    },
    random() {
      if (!mechanic.usesRandom) throw new MechanicViolation(`${mechanic.id} draws randomness without declaring it`);
      const draw = nextRandom(world.meta.rng);
      world.meta.rng = draw.state;
      return draw.value;
    },
    setNarratives(narratives) { allowed('narratives'); world.narratives = narratives; },
    setEffective(institution, parameter, value) {
      allowed('institutions');
      const target = world.institutions[institution];
      if (!target || !(parameter in target.effective)) throw new MechanicViolation(`unknown parameter ${institution}.${parameter}`);
      target.effective[parameter] = value;
    },
    delayRamp(institution, parameter) {
      allowed('institutions');
      const ramp = world.institutions[institution]?.ramps[parameter];
      if (!ramp) throw new MechanicViolation(`no ramp for ${institution}.${parameter}`);
      world.institutions[institution].ramps[parameter] = { ...ramp, startRound: ramp.startRound + 1 };
    },
    appendLog(entry) { allowed('log'); world.log.push(entry); },
    explain(explanation) { allowed('trace'); trace[explanation.metric] = explanation; },
    setTermCache(metric, data) { allowed('termCache'); world.termCache[metric] = data; },
    endCoalition(by, earlyElection) {
      allowed('meta');
      if (world.meta.coalitionEndedBy) return;
      world.meta.coalitionEndedBy = by;
      world.meta.governingParties = world.meta.governingParties.filter(party => party !== by);
      if (earlyElection !== undefined && (world.meta.electionRound === undefined || earlyElection < world.meta.electionRound)) world.meta.electionRound = earlyElection;
    },
    foundParty(founding) { allowed('actors'); addParty(world, founding); },
    setFreight(state) { allowed('freight'); world.freight = state; },
    setInternational(state) { allowed('international'); world.international = state; },
    setMemberGovernment(id, election, analogue) {
      allowed('actors');
      const target = world.actors[id];
      if (target?.kind !== 'member_state' || !target.election) throw new MechanicViolation(`unknown national electorate ${id}`);
      target.election = election;
      target.analogue = analogue;
    },
    setLandGovernment(land, parties, head) {
      allowed('actors');
      const target = world.actors[land];
      if (!target || target.kind !== 'land_government') throw new MechanicViolation(`unknown Land ${land}`);
      target.government = [...parties];
      if (head) target.head = { ...head };
    },
    holdElection(record, nextElection) {
      allowed('meta');
      world.meta.elections = [...(world.meta.elections ?? []), record];
      world.meta.electionRound = nextElection;
      world.meta.formationPending = true;
    },
    setProposals(proposals) { allowed('proposals'); world.proposals = proposals; },
    enact(changes, sourceLogId) { allowed('institutions'); return changes.flatMap(change => applyChange(world, change, sourceLogId)); },
    remember(actor, entry) {
      allowed('memory');
      const target = world.actors[actor];
      if (!target) throw new MechanicViolation(`unknown actor ${actor}`);
      target.memory = [...target.memory, entry];
    },
    setPeople(people) { allowed('people'); world.people = people; },
    setHousing(housing) { allowed('housing'); world.housing = housing; },
    setAlliances(alliances) { allowed('alliances'); world.alliances = alliances; },
    setVoters(voters) { allowed('voters'); world.voters = voters; },
    setSuppliers(suppliers) { allowed('suppliers'); world.suppliers = suppliers; },
    setWar(war) { allowed('war'); world.war = war; },
    setAttack(attack) { allowed('attack'); world.attack = attack; },
  };
  mechanic.run(ctx);
}
