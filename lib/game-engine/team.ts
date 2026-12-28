/**
 * The team as the player sees it (data model 2.10): projections of the
 * world's people for the game screen – who holds which office and has
 * assignments left, who is without office and restless, what each person has
 * developed, which talks could still save a bill, what persons might do on
 * their own (G29) and the other parties' leading figures. Nothing here
 * changes the world.
 */

import { blockSentence, partWords } from './reason-words';
import type { AssignmentTask, Office, Person, PersonId, Proposal, Skill, World } from '../types/world';
import { model } from './world/settings';
import { fieldMatch, freeSlots, officeFit, officeOf, officesOf, officeSlots, officeTitle, SKILL_LABELS, SKILLS, skillLevel } from './world/people-core';
import { talkPreview, talkTargets, talkValue, talkVerdict, type TalkTarget } from './world/people';
import { baseActor, decideContest, personOptions, selfFillWords, type ContestForecast } from './world/persons';
import { monthLabel } from './bills';
import { groupDative, verbFor, withArticle } from './world/party-names';

type Tone = 'positive' | 'negative' | 'warning' | 'neutral';

export interface Mood { word: string; tone: Tone }

/** How a person feels about their role, in a word (never by colour alone). */
export function personMood(person: Pick<Person, 'satisfaction'>): Mood {
  if (person.satisfaction >= 60) return { word: 'zufrieden', tone: 'positive' };
  if (person.satisfaction >= 35) return { word: 'gemischt', tone: 'neutral' };
  return { word: 'unzufrieden', tone: 'warning' };
}

/** "14,6" – a skill for experts. */
export const formatSkill = (value: number): string => value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** What a person has developed since entering the game (skills up by at least half a point). */
export function grown(person: Person): { skill: Skill; label: string; from: number; to: number }[] {
  const initial = person.initialSkills;
  if (!initial) return [];
  return SKILLS
    .filter(skill => person.skills[skill] - initial[skill] >= 0.5)
    .map(skill => ({ skill, label: SKILL_LABELS[skill], from: initial[skill], to: person.skills[skill] }));
}

/** The two best skills in words: "Verhandlung stark · Organisation stark". */
export function strengths(person: Pick<Person, 'skills'>): string[] {
  return SKILLS.map(skill => ({ skill, value: person.skills[skill] }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 2)
    .map(entry => `${SKILL_LABELS[entry.skill]} ${skillLevel(entry.value)}`);
}

/**
 * A person dropped on a place in a team being formed (office id → person id):
 * on the bench they leave their office; on an office they take it, and whoever
 * held it takes their old office (a swap) or goes to the bench.
 */
export function placeInTeam(team: Record<string, PersonId>, person: PersonId, place: string, bench = 'bench'): Record<string, PersonId> {
  const next = { ...team };
  const from = Object.keys(next).find(key => next[key] === person);
  if (place === bench) { if (from) delete next[from]; return next; }
  if (from === place) return next;
  const occupant = next[place];
  if (from) delete next[from];
  next[place] = person;
  if (from && occupant) next[from] = occupant;
  return next;
}

/** How well a person would fit an office, in words, for drag and drop and pickers. */
export function fitVerdict(person: Pick<Person, 'skills' | 'fields' | 'startOffice'>, office: Pick<Office, 'id' | 'kind' | 'ministry'>): { text: string; tone: 'good' | 'neutral' | 'weak' } {
  const fit = officeFit(person, office);
  const word = fit >= 15 ? 'passt sehr gut' : fit >= 12 ? 'passt gut' : fit >= 9 ? 'passt' : 'passt kaum';
  const field = office.kind === 'minister' ? (fieldMatch(person, office) ? 'kennt das Fachgebiet' : 'fachfremd') : null;
  const known = person.startOffice === office.id ? 'kennt das Amt' : null;
  const tone = field === 'fachfremd' || fit < 9 ? 'weak' : fit >= 12 ? 'good' : 'neutral';
  return { text: [word, known, field].filter(Boolean).join(', '), tone };
}

export interface TeamOffice {
  office: Office; person: Person | null; free: number; fit: number;
  /** Assignments this office allows per month (one fewer when its holder holds two offices). */
  slots: number;
  /** The holder's other office ("Parteivorsitz"), when they hold two. */
  also?: string;
}

/** The offices in the order the player reads them: the party's, then the ministries. */
export function teamOffices(world: World): TeamOffice[] {
  const people = world.people;
  if (!people) return [];
  const order = (office: Office) => (office.kind === 'party_chair' ? 0 : office.kind === 'group_leader' ? 1 : office.kind === 'general_secretary' ? 2 : 3);
  return Object.values(people.offices)
    .sort((a, b) => order(a) - order(b))
    .map(office => {
      const person = office.holder ? people.persons[office.holder] : null;
      const other = person ? officesOf(people, person.id).find(held => held.id !== office.id) : undefined;
      return { office, person, free: person ? freeSlots(world, office) : 0, fit: person ? officeFit(person, office) : 0, slots: officeSlots(world, office), ...(other ? { also: officeTitle(other) } : {}) };
    });
}

/** People without office: the most popular first, then by name. */
export function bench(world: World): Person[] {
  const people = world.people;
  if (!people) return [];
  return Object.values(people.persons)
    .filter(person => !officeOf(people, person.id))
    .sort((a, b) => b.popularity - a.popularity || a.name.localeCompare(b.name));
}

/** A person in office as the player assigns them: one diary for all their offices (the chair may hold two). */
export interface OnDuty { person: Person; offices: Office[]; title: string; free: number; slots: number }

/** The team on duty, one entry per person, in the order of their first office. */
export function teamOnDuty(world: World): OnDuty[] {
  const entries = teamOffices(world).filter(entry => entry.person);
  return [...new Set(entries.map(entry => entry.person!.id))].map(id => {
    const held = entries.filter(entry => entry.person!.id === id);
    return {
      person: held[0].person!, offices: held.map(entry => entry.office), title: held.map(entry => officeTitle(entry.office)).join(' und '),
      free: held.reduce((sum, entry) => sum + entry.free, 0), slots: held.reduce((sum, entry) => sum + entry.slots, 0),
    };
  });
}

/** A party's rule on office and mandate as the player reads it. */
export interface StatuteView { id: string; party: string; name: string; rule: string; description: string; own: boolean; changed: boolean }

/** How the parties separate office and mandate (owner, October 15), the player's party first. */
export function statuteViews(world: World): StatuteView[] {
  return Object.values(world.institutions)
    .filter(institution => institution.party && institution.id.startsWith('office_separation_'))
    .map(institution => {
      const { government, groupChair, transition } = institution.parameters;
      const parts = [government >= 0.5 ? 'Regierungsamt' : '', groupChair >= 0.5 ? 'Fraktionsvorsitz' : ''].filter(Boolean);
      const rule = parts.length
        ? `Vorsitz getrennt von ${parts.join(' und ')}${transition > 0 ? ` · ${Math.round(transition)} Monate Übergangsfrist` : ''}`
        : 'Keine Trennung: Vorsitz, Fraktionsvorsitz und Regierungsamt dürfen zusammenfallen';
      return {
        id: institution.id, party: institution.party!, name: world.actors[institution.party!]?.displayName ?? institution.party!, rule,
        description: institution.description, own: institution.party === world.meta.player, changed: institution.history.length > 0,
      };
    })
    .sort((a, b) => Number(b.own) - Number(a.own) || a.name.localeCompare(b.name, 'de'));
}

/** Assignments the team still has this month. */
export function freeAssignments(world: World): number {
  return teamOffices(world).reduce((sum, entry) => sum + entry.free, 0);
}

export interface TeamWarning {
  tone: Tone; text: string; detail: string;
  /** The person the warning is about, where it is about one (the Ämter screen leads there). */
  person?: string;
  /** The vacant office the warning is about (the Ämter screen offers to fill it). */
  office?: string;
}

/**
 * What deserves the player's attention in the team, most serious first: what
 * persons might do on their own next month (a challenge for the chair,
 * leaving the party, resigning, breaking ranks in a vote, public criticism),
 * vacant offices, and people who are unhappy enough to matter soon.
 */
export function teamWarnings(world: World): TeamWarning[] {
  const people = world.people;
  if (!people) return [];
  const p = model(world).people;
  const risks = personRisks(world);
  const named = new Set(risks.map(risk => risk.person));
  const unhappy = Object.values(people.persons)
    .filter(person => !named.has(person.id) && !officeOf(people, person.id) && person.ambition > 10 && person.satisfaction < 40)
    .sort((a, b) => a.satisfaction - b.satisfaction)
    .slice(0, 3)
    .map(person => ({
      tone: 'warning' as const, person: person.id,
      text: `${person.name} ist unzufrieden`,
      detail: `Ohne Amt und ehrgeizig${person.loyalty < p.criticismLoyalty ? '; wenig loyal – könnte die Parteiführung öffentlich kritisieren' : ''}. Ein Amt oder eine Umbesetzung ändert das.`,
    }));
  // The party's statute demands that the chair give up one of two offices.
  const due = people.incompatibility;
  const statute = due && people.persons[due.person] && people.offices[due.office]
    ? [{ tone: 'warning' as const, person: due.person, text: `${people.persons[due.person].name} muss ein Amt abgeben`,
      detail: `Die Satzung trennt Parteivorsitz und ${people.offices[due.office].kind === 'minister' ? 'Regierungsamt' : 'Fraktionsvorsitz'}. Bis ${monthLabel(world, due.deadline)} ${due.deadline <= world.meta.round + 1 ? '(nächster Monat) ' : ''}besetzt du das ${officeTitle(people.offices[due.office])} neu – sonst fällt es frei.` }]
    : [];
  return [...statute, ...risks, ...unhappy];
}

const RISK_ORDER = { found: 0, challenge: 0, defect: 1, resign: 2, vacant: 3, dissent: 4, leadership: 5, statement: 6 } as const;

/**
 * Which vacancy comes first: the party chair, then the parliamentary group, a ministry, the general secretary. Only two
 * warnings show; alphabetical order had put a vacant chair (month 40 of a self-play term) behind both of the others.
 */
const VACANCY_WEIGHT: Record<Office['kind'], number> = { party_chair: 0, group_leader: 1, minister: 2, general_secretary: 3 };

/**
 * What the player's own people have a motive to do in the coming month (by
 * the rules' estimate; with a model, the Game Master decides who acts), and
 * the offices that stand vacant.
 */
export function personRisks(world: World): TeamWarning[] {
  const people = world.people;
  if (!people) return [];
  const risks: (TeamWarning & { rank: number; weight?: number })[] = [];
  for (const office of Object.values(people.offices)) {
    if (office.holder) continue;
    // A party office the manager leaves vacant is filled by the party itself (December 22, 2026): say when, and who it would be.
    const words = selfFillWords(world, office);
    const party = words ? ` – sonst wählt ${words}` : '';
    risks.push({
      rank: RISK_ORDER.vacant, weight: VACANCY_WEIGHT[office.kind], tone: 'warning', text: `Unbesetzt: ${officeTitle(office)}`, office: office.id,
      detail: `${office.kind === 'minister' ? 'Das Ressort führen nur die Beamten; das schwächt, was deine Regierung tragen kann.' : 'Bis jemand das Amt übernimmt, bleibt seine Arbeit liegen.'} Im Team neu besetzen${party}.`,
    });
  }
  const options = personOptions(world, world.meta.round + 1);
  for (const [id, list] of Object.entries(options)) {
    const person = people.persons[id];
    if (!person) continue;
    const option = list.filter(entry => entry.motive > 0 && entry.action.kind !== 'statement' && !(entry.action.kind === 'leadership' && entry.action.stance === 'support'))
      .sort((a, b) => RISK_ORDER[a.action.kind] - RISK_ORDER[b.action.kind])[0];
    if (!option) continue;
    const action = option.action;
    const base = { person: id, rank: RISK_ORDER[action.kind], tone: 'warning' as const };
    if (action.kind === 'challenge') {
      const chair = people.offices.party_chair?.holder ? people.persons[people.offices.party_chair.holder] : null;
      risks.push({ ...base, text: `${person.name} könnte gegen ${chair?.name ?? 'den Vorsitz'} um den Parteivorsitz kandidieren`, detail: 'Ehrgeizig, beliebt, wenig loyal – und die Mitglieder sind unzufrieden oder der Vorsitz deutlich weniger beliebt. Ein Amt nimmt den Druck; sonst entscheidet ein Parteitag einen Monat nach der Ankündigung.' });
    } else if (action.kind === 'found') {
      risks.push({ ...base, text: `${person.name} erwägt, eine eigene Partei zu gründen`, detail: `${option.label}. Ehrgeizig, beliebt, kaum noch loyal – und der eigene Flügel ist in Aufruhr. Die Gefolgsleute nähmen ihre Sitze mit, ein Teil der Wählerinnen würde folgen. Ein Amt, ein Gespräch mit dem Flügel oder ein Kurswechsel ändern das.` });
    } else if (action.kind === 'defect') {
      risks.push({ ...base, text: `${person.name} erwägt, die Partei zu verlassen`, detail: `${option.label}. Wenig loyal und unzufrieden; ihre Überzeugungen liegen woanders näher. Mit einem Flügel in Aufruhr gehen Sitze mit.` });
    } else if (action.kind === 'resign') {
      risks.push({ ...base, text: `${person.name} denkt an Rücktritt`, detail: 'Sehr unzufrieden oder gegen einen gerade beschlossenen Kurs. Das Amt fiele frei.' });
    } else if (action.kind === 'dissent') {
      const proposal = world.proposals?.find(entry => entry.id === action.proposal);
      risks.push({ ...base, text: `${person.name} könnte gegen „${proposal?.title ?? 'einen Entwurf'}“ stimmen`, detail: `${option.label}. Die Abstimmung im Bundestag steht an; ein Gespräch, eine Änderung oder ein Amt ändert das.` });
    } else if (action.kind === 'leadership') {
      risks.push({ ...base, text: `${person.name} könnte die Parteiführung öffentlich kritisieren`, detail: person.wing ? 'Der eigene Flügel ist unzufrieden und findet in ihr oder ihm eine Stimme.' : 'Übergangen und wenig loyal.' });
    }
  }
  return risks.sort((a, b) => a.rank - b.rank || (a.weight ?? 0) - (b.weight ?? 0) || a.text.localeCompare(b.text))
    .map(risk => ({ tone: risk.tone, text: risk.text, detail: risk.detail, ...(risk.person ? { person: risk.person } : {}), ...(risk.office ? { office: risk.office } : {}) }));
}

export interface ContestChoice {
  /** Whom to back, or null for staying neutral. */
  person: PersonId | null;
  label: string;
  consequence: string;
}

export interface ContestView {
  holder: Person;
  challenger: Person;
  /** "Mai 2025": the month whose step decides. */
  decides: string;
  forecast: ContestForecast;
  /** "Nach heutigem Stand behält Miriam Kessler den Parteivorsitz (knapp)." */
  verdict: string;
  /** Whom the manager backs (null: neutral); undefined until they have said. */
  backing: PersonId | null | undefined;
  choices: ContestChoice[];
  hint: string;
}

/** The pending challenge for the chair as the manager sees it: who, when, how it would go today, and what they can do. */
export function contestView(world: World): ContestView | null {
  const people = world.people;
  const contest = people?.contest;
  if (!people || !contest) return null;
  const holder = people.persons[contest.holder];
  const challenger = people.persons[contest.challenger];
  if (!holder || !challenger) return null;
  const forecast = decideContest(world, contest);
  const margin = Math.abs(forecast.support);
  const how = margin < 0.1 ? 'knapp' : margin < 0.3 ? 'klar' : 'deutlich';
  const verdict = forecast.void ? 'Die Kampfkandidatur fällt aus.'
    : forecast.withdraws ? `${challenger.name} hat ein Amt und wird die Kandidatur zurückziehen.`
    : forecast.holderWins ? `Nach heutigem Stand behält ${holder.name} den Parteivorsitz (${how}).`
    : `Nach heutigem Stand übernimmt ${challenger.name} den Parteivorsitz (${how}).`;
  const wing = (person: Person) => (person.wing && world.actors[person.wing] ? `; ${world.actors[person.wing].displayName} merkt es sich` : '');
  const backingWeight = model(world).persons.backingWeight.toLocaleString('de-DE');
  return {
    holder, challenger, decides: monthLabel(world, contest.decides), forecast, verdict, backing: contest.backing,
    choices: [
      { person: holder.id, label: `Hinter ${holder.name} stellen`, consequence: `Zählt bei den Delegierten (+${backingWeight}). ${challenger.name} nimmt es übel${wing(challenger)}.` },
      { person: challenger.id, label: `Hinter ${challenger.name} stellen`, consequence: `Zählt bei den Delegierten (+${backingWeight}). ${holder.name} nimmt es übel${wing(holder)}.` },
      { person: null, label: 'Neutral bleiben', consequence: 'Kostet nichts und bewegt nichts: Die Delegierten entscheiden allein.' },
    ],
    hint: `Ein Amt für ${challenger.name} (über „Umbesetzen“) – dann ist die Kandidatur vom Tisch.`,
  };
}

export interface Belief { issue: string; text: string }

/** Where a person stands apart from their wing (or party), in words: "Sicherheit: näher an „Abrüstung“ als der Flügel". */
export function beliefs(world: World, person: Person): Belief[] {
  const base = baseActor(world, person);
  const reference = base?.kind === 'wing' ? 'der Flügel' : 'die Partei';
  return Object.entries(person.convictions ?? {})
    .filter(([issue, offset]) => world.issues[issue] && Math.abs(offset ?? 0) >= 0.05)
    .sort((a, b) => Math.abs(b[1] ?? 0) - Math.abs(a[1] ?? 0))
    .map(([issue, offset]) => {
      const definition = world.issues[issue];
      const strength = Math.abs(offset!) >= 0.15 ? 'deutlich ' : '';
      return { issue, text: `${definition.label}: ${strength}näher an „${offset! > 0 ? definition.highPole : definition.lowPole}“ als ${reference}` };
    });
}

/** Where a person's convictions come from: an estimate for real people; for talents the Game Master or the rules. */
export function beliefSource(world: World, person: Person): string {
  if (person.real) return 'Schätzung des Spiels aus Amt und Flügel';
  const byModel = world.log.some(entry => entry.kind === 'persons' && !!entry.convictions?.[person.id]) && model(world).persons.talentsByGm >= 0.5;
  return byModel ? 'vom Game Master gesetzt' : person.convictions ? 'nach den Regeln des Spiels' : 'noch offen';
}

export interface FigureGroup { party: string; name: string; figures: Person[] }

/** The other parties' leading figures, by party (the largest first), and who left the player's party. */
export function figureGroups(world: World): FigureGroup[] {
  const figures = Object.values(world.people?.figures ?? {});
  const parties = [...new Set(figures.map(person => person.party))]
    .sort((a, b) => (world.variables[`seats.${b}`] ?? 0) - (world.variables[`seats.${a}`] ?? 0) || a.localeCompare(b));
  return parties.map(party => ({
    party, name: world.actors[party]?.displayName ?? party,
    figures: figures.filter(person => person.party === party).sort((a, b) => Number(!!b.leads) - Number(!!a.leads) || b.popularity - a.popularity || a.name.localeCompare(b.name)),
  }));
}

export interface TalkOption { proposal: Proposal; targets: TalkTarget[] }

/** The player's pending bills and whom to talk to about each. */
export function talkOptions(world: World): TalkOption[] {
  return (world.proposals ?? [])
    .filter(proposal => proposal.status === 'pending' && proposal.author === world.meta.player)
    .map(proposal => ({ proposal, targets: talkTargets(world, proposal) }))
    .filter(option => option.targets.length > 0);
}

export interface SuggestedTalk {
  person: Person;
  office: Office;
  proposal: Proposal;
  actor: string;
  actorName: string;
  reasons: string[];
  risk?: string;
}

/**
 * The advisers' talk: an own bill that a decider would reject today, and the
 * free negotiator who does best with them. Null when no such bill or nobody
 * free.
 */
export function suggestedTalk(world: World): SuggestedTalk | null {
  const free = teamOffices(world).filter(entry => entry.person && entry.free > 0);
  if (!free.length) return null;
  for (const { proposal, targets } of talkOptions(world)) {
    // An opposition motion before its Bundestag vote (December 23, 2026): its fate and its point are the governing groups'
    // votes. A talk that tips none of them changes nothing (one talk weighed 0.15–0.18 where the junior partner lacked
    // 0.4–0.8), and a later stage's decider never meets a motion the Bundestag rejects.
    const motion = !(world.meta.governingParties as string[]).includes(proposal.author)
      && world.procedures?.[proposal.procedure]?.stages[proposal.stage]?.kind === 'bundestag';
    // The deciders in the order of the stages, each judged on the bill as they will meet it (with the reactions still
    // to come): a partner the campaigns will turn is the one to talk to, not a later stage's (December 22, 2026).
    for (const target of targets) {
      const verdict = talkVerdict(world, proposal, target.actor);
      if (!verdict || verdict.vote === 'yes') continue;
      const candidates = free.filter(entry => !(proposal.talks ?? []).some(talk => talk.actor === target.actor && talk.person === entry.person!.id));
      const best = candidates.sort((a, b) => b.person!.skills.negotiation - a.person!.skills.negotiation)[0];
      if (!best) continue;
      const preview = talkPreview(world, proposal, target.actor, best.person!);
      const tips = preview.after?.vote === 'yes';
      // Two talks tip it where one falls just short (the Left's minimum wage, seed 42: the SPD at 87 % of its edge, 99 %
      // after one talk, 103 % after a second): the first is worth suggesting, with the second named.
      const second = motion && preview.bound && !tips ? followUpTalk(world, proposal, target.actor, best.person!, candidates.slice(1).map(entry => entry.person!)) : null;
      if (motion && !(preview.bound && (tips || second))) continue;
      // The bill's title stands beside the suggestion wherever it shows (card, briefing title), so the reason does not repeat it.
      const reasons = [
        blockSentence(target.label, verdict.reason).replace(/\.$/, ''),
        `${best.person!.name} (${officeTitle(best.office)}) verhandelt ${skillLevel(best.person!.skills.negotiation)}`,
      ];
      const risk = tips ? undefined
        : second ? `Ein Gespräch allein reicht noch nicht; nach einem zweiten mit ${second.name} ${verbFor(target.label, 'stimmt', 'stimmen')} ${withArticle(target.label, 'nominative')} mit dir`
        : preview.bound ? `Ein Gespräch allein wiegt die Koalitionsdisziplin ${withArticle(target.label, 'genitive')} wohl noch nicht auf`
        : preview.price !== null ? `Danach ginge ${target.label} mit, wenn der Entwurf auf ${partWords(preview.price)} abgeschwächt wird`
        : 'Auch nach dem Gespräch ist kein Kompromiss in Sicht';
      return { person: best.person!, office: best.office, proposal, actor: target.actor, actorName: target.label, reasons, risk };
    }
  }
  return null;
}

/**
 * The free negotiator whose talk, after the first one, pulls a bound group across its edge (each further talk weighs
 * half, `people.repeatDecay`), or null when none does.
 */
function followUpTalk(world: World, proposal: Proposal, actor: string, first: Person, others: Person[]): Person | null {
  const talked: Proposal = { ...proposal, talks: [...(proposal.talks ?? []), { actor, person: first.id, round: world.meta.round, value: talkValue(world, first, proposal, actor) }] };
  return others.find(person => talkPreview(world, talked, actor, person).after?.vote === 'yes') ?? null;
}

/** "Stefan Lorenz: Gespräch mit CDU/CSU" */
export function assignmentTitle(world: World, personId: string, task: AssignmentTask): string {
  const name = world.people?.persons[personId]?.name ?? personId;
  if (task.kind === 'talk') return `${name}: Gespräch mit ${world.actors[task.actor]?.displayName ?? task.actor}`;
  if (task.kind === 'appearance') return task.answers ? `${name}: Interview zu ${world.issues[task.issue]?.label ?? task.issue}` : `${name}: Auftritt zu ${world.issues[task.issue]?.label ?? task.issue}`;
  if (task.kind === 'conference') return `${name}: ${task.move === 'speech' ? 'Rede auf dem Parteitag' : task.move === 'amend' ? 'Änderungsantrag auf dem Parteitag' : 'Antrag an den Vorstand überweisen'}`;
  if (task.kind === 'statement') return `${name}: Erklärung zu ${world.issues[task.issue]?.label ?? task.issue}`;
  if (task.kind === 'base') return task.target === 'members' ? `${name}: Mitglieder mobilisieren` : `${name}: Gespräch mit ${world.actors[task.target]?.displayName ?? task.target}`;
  if (task.kind === 'group') return `${name}: Gespräch mit der Fraktion ${world.actors[task.party]?.displayName ?? task.party}`;
  if (task.kind === 'alliance') return `${name}: Bündnis mit ${groupDative(world.actors[task.group]?.displayName ?? task.group)}`;
  if (task.kind === 'inquiry') return `${name}: Kleine Anfrage zu ${world.issues[task.issue]?.label ?? task.issue}`;
  if (task.kind === 'reconcile') {
    const a = world.people?.persons[task.a]?.name ?? task.a;
    const b = world.people?.persons[task.b]?.name ?? task.b;
    return personId === task.a || personId === task.b ? `${name}: Aussprache mit ${personId === task.a ? b : a}` : `${name}: Aussprache mit ${a} und ${b}`;
  }
  return `${name}: Umsetzung im Ressort beschleunigen`;
}
