/**
 * People, offices and how they change month by month (vision pillar 5; data
 * model 2.10). The squad is part of the world: who holds which office decides
 * how much the government can carry (capacity), how talks about bills go and
 * how wings feel represented. Everything here is computed from the persons'
 * profiles and the player's choices; no person writes a metric.
 *
 * The player's actions on people (assignments, appointments, amendments)
 * live in people.ts; this module holds what the engine itself needs.
 */

import type { Party, PolicyCluster } from '@/lib/types/enums';
import type { ActorId, Person, TalentPool, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import { model } from './settings';
import { actorsOfKind } from './model';
import { OFFICE_SKILLS, SKILL_LABELS, SKILLS, officeOf, officesOf, officeTitle, secondOffice, separationBars, separationStatute, separationWords, skillLevel } from './people-core';
import { calendarMonth as monthOfRound, calendarYear } from './fiscal';

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export * from './people-core';

// ------------------------------------------------------------------
// Month by month: careers, moods, criticism, new talents
// ------------------------------------------------------------------

/** A deterministic hash for talents that come up (no draw from the world's random stream). */
export function seededHash(seed: number, round: number, salt: number): number {
  let h = (seed ^ (round * 2654435761) ^ (salt * 40503)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

const FIELDS: PolicyCluster[] = ['wirtschaft_arbeit_finanzen', 'klima_umwelt_infrastruktur', 'staat_gesellschaft_recht', 'bildung_zukunft_innovation', 'aussen_europa_verteidigung'];

/** A fictional talent who comes up in a January (from the seed and the round). */
export function newTalent(world: World, pool: TalentPool, wings: ActorId[]): Person {
  const round = world.meta.round;
  const h = (salt: number) => seededHash(world.meta.seed, round, salt);
  const first = pool.first[h(1) % pool.first.length];
  const last = pool.last[h(2) % pool.last.length];
  const skill = (salt: number) => 6 + (h(salt) % 5);
  const popularity = 3 + (h(9) % 6);
  return {
    id: `talent-${round}-${last.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}`,
    name: `${first} ${last}`,
    party: world.meta.player,
    real: false,
    background: pool.backgrounds[h(3) % pool.backgrounds.length],
    wing: wings.length && h(4) % 4 !== 0 ? wings[h(5) % wings.length] : undefined,
    fields: [FIELDS[h(6) % FIELDS.length]],
    skills: { negotiation: skill(10), media: skill(11), expertise: skill(12), organisation: skill(13) },
    initialSkills: { negotiation: skill(10), media: skill(11), expertise: skill(12), organisation: skill(13) },
    potential: 15 + (h(7) % 5),
    ambition: 10 + (h(8) % 7),
    loyalty: 9 + (h(14) % 7),
    popularity,
    basePopularity: popularity,
    satisfaction: 60,
    monthsInOffice: 0,
    history: [{ round, text: 'Neu in der ersten Reihe der Partei', tone: 'positive' }],
  };
}

const MAX_TALENTS = 12;

/**
 * The squad's month (data model 2.10): office holders gain experience and the
 * skills their office trains, towards their potential; people without office
 * grow restless if they are ambitious; popularity drifts back; someone
 * passed over may then criticise the leadership in public — their own choice,
 * see persons.ts (G29); every January a new talent comes up.
 */
export const personnel: MechanicDefinition = {
  id: 'personnel', label: 'Personal und Karrieren', phase: 95, reads: [], writes: [], assumptions: [],
  capabilities: ['people', 'log'],
  run(ctx) {
    const world = ctx.world;
    if (!world.people) return;
    const p = model(world).people;
    const round = world.meta.round;
    const player = world.meta.player as Party;
    const people = structuredClone(world.people);
    for (const person of Object.values(people.persons)) {
      const office = officeOf(people, person.id);
      if (office) {
        person.monthsInOffice += 1;
        for (const skill of new Set(officesOf(people, person.id).flatMap(held => OFFICE_SKILLS[held.kind]))) {
          person.skills[skill] = Math.min(20, person.skills[skill] + p.officeGrowth * Math.max(0, person.potential - person.skills[skill]));
        }
        if (person.satisfaction < p.satisfactionTarget) person.satisfaction = Math.min(p.satisfactionTarget, person.satisfaction + p.satisfactionInOffice);
      } else if (person.ambition > 10) {
        person.satisfaction = Math.max(5, person.satisfaction - p.passedOver * (person.ambition - 10));
      } else if (person.satisfaction < 50) {
        person.satisfaction += 1;
      }
      person.popularity += p.popularityDrift * (person.basePopularity - person.popularity);

      // Public criticism of the leadership is now the person's own choice (persons.ts, G29).
    }
    // Office and mandate: a chair whose second office the party's statute bars must give one up within its transition period.
    const chairId = people.offices.party_chair?.holder ?? null;
    const second = chairId ? secondOffice(people, chairId) : null;
    if (chairId && second && separationBars(world, player, second.kind)) {
      const chair = people.persons[chairId];
      const transition = Math.round(separationStatute(world, player)?.parameters.transition ?? 0);
      if (people.incompatibility?.person !== chairId || people.incompatibility.office !== second.id) {
        people.incompatibility = { person: chairId, office: second.id, deadline: round + transition };
        if (transition > 0) {
          const until = (r: number) => `${MONTHS[monthOfRound(r) - 1]} ${calendarYear(world, r)}`;
          ctx.appendLog({ id: `personnel:${round}:incompatibility`, round, kind: 'decision', actor: player, title: `Satzung: ${chair.name} muss ein Amt abgeben`,
            description: `Die Satzung trennt ${separationWords(second.kind)}. Bis ${until(round + transition)} gibt ${chair.name} den Vorsitz oder das ${officeTitle(second)} ab – sonst fällt das ${officeTitle(second)} frei.`, tone: 'negative' });
        }
      }
      if (round >= people.incompatibility.deadline) {
        people.offices[second.id] = { ...people.offices[second.id], holder: null };
        chair.history.push({ round, text: `Gibt das ${officeTitle(second)} ab (Satzung)`, tone: 'neutral' });
        ctx.appendLog({ id: `personnel:${round}:separation`, round, kind: 'decision', actor: player, title: `${chair.name} gibt das ${officeTitle(second)} ab`,
          description: `Die Satzung trennt ${separationWords(second.kind)}; ${chair.name} bleibt Parteivorsitz. Das ${officeTitle(second)} muss neu besetzt werden.`, tone: 'neutral' });
        delete people.incompatibility;
      }
    } else if (people.incompatibility) {
      delete people.incompatibility;
    }

    // A new talent each January from the second year on.
    const talents = Object.values(people.persons).filter(person => !person.real).length;
    // Round 1 is February of the start year (2025 scenario): the calendar month of a round.
    const calendarMonth = ((round + 1) % 12) || 12;
    if (people.talentPool && round - world.meta.startRound >= 10 && calendarMonth === 1 && talents < MAX_TALENTS) {
      const wings = actorsOfKind(world, 'wing').filter(wing => wing.party === player).map(wing => wing.id);
      const person = newTalent(world, people.talentPool, wings);
      if (!people.persons[person.id]) {
        people.persons[person.id] = person;
        ctx.appendLog({ id: `personnel:${round}:talent`, round, kind: 'decision', actor: player, title: `Neues Talent: ${person.name}`, description: `${person.background}; ${skillSummary(person)}.`, tone: 'positive' });
      }
    }
    ctx.setPeople(people);
  },
};

/** "stark in Verhandlung und Auftritt" – the two best skills in words. */
export function skillSummary(person: Pick<Person, 'skills'>): string {
  const best = SKILLS.map(skill => ({ skill, value: person.skills[skill] })).sort((a, b) => b.value - a.value).slice(0, 2);
  const level = skillLevel(best[0].value);
  return `${level} in ${best.map(entry => SKILL_LABELS[entry.skill]).join(' und ')}`;
}
