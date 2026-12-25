/**
 * The Atlas (Analyse › Atlas, concept art round 5): what the world looks like
 * on a map at four levels — the world outside, Europe, Germany's Länder and
 * Kreise, and one Kommune. A projection, read-only: every fill, label and row
 * comes from the world (Länder governments and polls, a bill's preview in the
 * Bundesrat or the EU Council, the geopolitics mechanic, the ECB on the
 * Europa level). The map adds no numbers of its own; the one exception is the
 * world level's reference facts of 2024 (trade, NATO, G7, G20), labelled as
 * such. Geometry lives in the component (`components/atlas`), keyed by the
 * ids used here (Land `nw`, ISO `FR`, Kreis AGS `05315`).
 *
 * Stepping stone (gap G52): the world has no state per Kreis or Kommune yet.
 * The Kommune level shows the Kreis's Land and the municipal finances and
 * housing pressure the world computes for Germany as a whole, and says so.
 */

import type { ActorId, ActorVote, Proposal, StageRecord, World } from '../types/world';
import { cabinetName } from './world/member-elections';
import { internationalLayer } from './international-atlas';
import { landsView, bundesratBlocs, type LandView } from './laender-view';
import { previewEveryStage, qualifiedMajority } from './world/legislation';
import { landElectionToday, upcomingLandElections } from './world/laender';
import { monthLabel, municipalPart } from './world/fiscal';
import { worldAffairs } from './world/geopolitics';
import { actorsOfKind } from './world/model';
import { COUNTRY_NAMES, G20, G7, NATO, TRADE_2024 } from '../game-data/scenario-2025/world-reference';

export type AtlasLevel = 'welt' | 'europa' | 'deutschland' | 'kommune';
export const ATLAS_LEVELS: { id: AtlasLevel; label: string }[] = [
  { id: 'welt', label: 'Welt' }, { id: 'europa', label: 'Europa' }, { id: 'deutschland', label: 'Deutschland' }, { id: 'kommune', label: 'Kommune' },
];

/** How a region is filled: a vote, a party, a value on a scale (0–1) or one that diverges (−1 to 1). */
export type AtlasFill =
  | { kind: 'yes' } | { kind: 'open' } | { kind: 'no' } | { kind: 'none' }
  /** Land the map knows about, with nothing to show in this theme (still tappable). */
  | { kind: 'plain' }
  | { kind: 'party'; party: string }
  | { kind: 'scale'; t: number }
  | { kind: 'diverging'; t: number };

export type AtlasTone = 'yes' | 'open' | 'no' | 'neutral';

export interface AtlasRow {
  label: string;
  value: string;
  /** The variable's history, oldest first, for a sparkline. */
  trend?: number[];
  note?: string;
}

export interface AtlasDetail {
  eyebrow: string;
  title: string;
  badge?: { text: string; tone: AtlasTone };
  /** One plain sentence: what this place means for the player now. */
  sentence?: string;
  rows: AtlasRow[];
  /** A short note on what the numbers are (source, what is not modelled). */
  note?: string;
}

export interface AtlasRegion {
  id: string;
  name: string;
  fill: AtlasFill;
  /** The label on the map ("NW 6"). */
  pill?: string;
  tone?: AtlasTone;
  detail: AtlasDetail;
}

/** A point on the map that is not a region (a power's capital). */
export interface AtlasMarker {
  id: string;
  at: [number, number];
  pill: string;
  tone?: AtlasTone;
  detail: AtlasDetail;
}

export interface AtlasSummary {
  eyebrow: string;
  title: string;
  /**
   * A count against a threshold (the Bundesrat's 35 of 69). `against`: the counted votes work against the player
   * (an objection), so staying below the threshold is the good outcome.
   */
  tally?: { yes: number; required: number; total: number; unit: string; against?: boolean };
  sentence: string;
  rows?: AtlasRow[];
}

export interface AtlasLayer {
  level: AtlasLevel;
  theme: string;
  themes: { id: string; label: string }[];
  regions: Record<string, AtlasRegion>;
  markers: AtlasMarker[];
  summary: AtlasSummary;
  /** The regions worth paging through, most important first ("Offene Länder"), and what they are. */
  focus: { label: string; ids: string[] };
  legend: { fill: AtlasFill; label: string }[];
}

const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
const pct = (value: number, digits = 0) => `${de(value, digits)} %`;
const short = (land: string) => land.toUpperCase();
const history = (world: World, id: string): number[] | undefined => {
  const values = world.history[id];
  return values && values.length > 1 ? values.slice(-24) : undefined;
};
const partyName = (world: World, party: string) => world.actors[party]?.displayName ?? party;
const listWords = (items: string[]) => items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} und ${items[items.length - 1]}`;

/** The player's own pending proposals that still face a stage of this kind, with today's verdict there. */
function pendingAt(world: World, kind: 'bundesrat' | 'council'): { proposal: Proposal; record: StageRecord }[] {
  return (world.proposals ?? [])
    .filter(proposal => proposal.author === world.meta.player && proposal.status === 'pending')
    .map(proposal => ({ proposal, record: previewEveryStage(world, proposal).find(entry => entry.kind === kind) }))
    .filter((entry): entry is { proposal: Proposal; record: StageRecord } => !!entry.record?.votes);
}

// ---------------------------------------------------------------- Germany

function landRows(world: World, land: LandView): AtlasRow[] {
  const actor = world.actors[land.actor];
  const player = world.meta.player;
  const rows: AtlasRow[] = [
    { label: 'Regierung', value: listWords(land.names) },
  ];
  if (actor?.head) rows.push({ label: actor.head.name ? `Regierungschef·in: ${actor.head.name}` : 'Regierungschef·in', value: `${pct(actor.head.standing)} Zustimmung`, note: partyName(world, actor.head.party) });
  const poll = world.variables[`landPoll.${land.actor}.${player}`];
  if (poll !== undefined) rows.push({ label: `${partyName(world, player)} im Land`, value: pct(poll), note: 'Parteistärke heute' });
  const next = world.variables[`landElection.${land.actor}`];
  if (next !== undefined && next >= world.meta.round) rows.push({ label: 'Nächste Landtagswahl', value: monthLabel(world, next) });
  return rows;
}

function landDetail(world: World, land: LandView, eyebrow: string, extra: Partial<AtlasDetail> = {}): AtlasDetail {
  return { eyebrow, title: land.name, rows: landRows(world, land), ...extra };
}

const VOTE_TONE: Record<ActorVote['vote'], AtlasTone> = { yes: 'yes', no: 'no', abstain: 'open' };
const VOTE_FILL: Record<ActorVote['vote'], AtlasFill> = { yes: { kind: 'yes' }, no: { kind: 'no' }, abstain: { kind: 'open' } };
const VOTE_WORD: Record<ActorVote['vote'], string> = { yes: 'Ja', no: 'Nein', abstain: 'Enthaltung' };

function germanyLayer(world: World, requested?: string): AtlasLayer {
  const bills = pendingAt(world, 'bundesrat');
  const themes = [
    ...bills.map(({ proposal }) => ({ id: `bundesrat:${proposal.id}`, label: `Bundesrat: ${proposal.title}` })),
    { id: 'bloecke', label: 'Bundesrat-Arithmetik' },
    { id: 'regierungen', label: 'Landesregierungen' },
    { id: 'umfragen', label: `${partyName(world, world.meta.player)} in den Ländern` },
    { id: 'wahlen', label: 'Landtagswahlen' },
  ];
  const theme = themes.some(entry => entry.id === requested) ? requested! : themes[0].id;
  const lands = landsView(world);
  const blocs = bundesratBlocs(world);
  const regions: Record<string, AtlasRegion> = {};
  const legend: AtlasLayer['legend'] = [];
  let summary: AtlasSummary;
  let focus: AtlasLayer['focus'];

  if (theme.startsWith('bundesrat:')) {
    const { proposal, record } = bills.find(entry => `bundesrat:${entry.proposal.id}` === theme)!;
    const votes = record.votes!;
    const objection = world.procedures?.[proposal.procedure]?.stages[record.stage]?.rule === 'objection';
    for (const land of lands) {
      const vote = votes.byActor[land.actor];
      const tone = vote ? VOTE_TONE[vote.vote] : 'neutral';
      regions[land.id] = {
        id: land.id, name: land.name, fill: vote ? VOTE_FILL[vote.vote] : { kind: 'none' }, tone, pill: `${short(land.id)} ${land.votes}`,
        detail: landDetail(world, land, `Bundesrat · ${proposal.title}`, {
          badge: { text: `${land.votes} Stimmen · ${vote ? VOTE_WORD[vote.vote] : 'keine Stimme'}`, tone },
          sentence: vote ? `${vote.reason[0]?.toUpperCase() ?? ''}${vote.reason.slice(1)}.${vote.vote === 'abstain' ? (objection ? ' Eine Enthaltung ist kein Einspruch.' : ' Eine Enthaltung zählt im Bundesrat wie ein Nein.') : ''}` : undefined,
        }),
      };
    }
    const open = lands.filter(land => votes.byActor[land.actor]?.vote !== 'yes').sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
    const missing = Math.max(0, votes.required - votes.yes);
    const alone = open.filter(land => land.votes >= missing);
    // An objection law needs no yes from the Länder: they can only object, with 35 votes (screen audit 2: the Atlas said
    // "Es fehlen 9 Stimmen" for a budget law that passes today).
    if (objection) {
      const objecting = lands.filter(land => votes.byActor[land.actor]?.vote === 'no').sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
      summary = {
        eyebrow: `Bundesrat · ${monthLabel(world, record.round)} · Einspruchsgesetz`, title: proposal.title,
        // Counted as the objection's votes: "0/35" says at once how far the Länder are from stopping it ("69/35" votes
        // without objection read as more than needed; second audit, December 22).
        tally: { yes: votes.no, required: votes.required, total: votes.total, unit: 'Stimmen für Einspruch', against: true },
        sentence: votes.no < votes.required
          ? `Die Länder müssen nicht zustimmen; aufhalten können sie das Gesetz nur mit ${votes.required} Stimmen für einen Einspruch. Heute wären es ${votes.no}.`
          : `${record.note} Es geht um ${listWords(objecting.slice(0, 3).map(land => land.name))}${objecting.length > 3 ? ' und weitere' : ''}.`,
      };
      focus = { label: 'Länder mit Nein', ids: objecting.map(land => land.id) };
    } else {
      summary = {
        eyebrow: `Bundesrat · ${monthLabel(world, record.round)}`, title: proposal.title,
        tally: { yes: votes.yes, required: votes.required, total: votes.total, unit: 'Stimmen' },
        sentence: missing === 0
          ? `Die Länder tragen das Gesetz heute: ${votes.yes} Ja-Stimmen, ${votes.required} sind nötig.`
          : `Es fehlen ${missing} Stimmen. Offen sind ${open.length === 1 ? 'ein Land' : `${open.length} Länder`}.${alone.length ? ` ${alone.length === 1 ? `${alone[0].name} allein würde reichen.` : `${listWords(alone.slice(0, 3).map(land => land.name))} würden je allein reichen.`}` : ''}`,
      };
      focus = { label: missing === 0 ? 'Länder ohne Ja' : 'Offene Länder', ids: open.map(land => land.id) };
    }
    legend.push({ fill: { kind: 'yes' }, label: 'Ja' }, { fill: { kind: 'open' }, label: 'Enthaltung' }, { fill: { kind: 'no' }, label: 'Nein' });
  } else if (theme === 'bloecke') {
    const coalition = listWords((world.meta.governingParties as string[]).map(party => partyName(world, party)));
    for (const land of lands) {
      const fill: AtlasFill = land.bloc === 'coalition' ? { kind: 'yes' } : land.bloc === 'mixed' ? { kind: 'open' } : { kind: 'none' };
      const tone: AtlasTone = land.bloc === 'coalition' ? 'yes' : land.bloc === 'mixed' ? 'open' : 'neutral';
      regions[land.id] = {
        id: land.id, name: land.name, fill, tone, pill: `${short(land.id)} ${land.votes}`,
        detail: landDetail(world, land, 'Bundesrat-Arithmetik', {
          badge: { text: `${land.votes} Stimmen · ${land.bloc === 'coalition' ? 'nur Koalition' : land.bloc === 'mixed' ? 'gemischt' : 'ohne Koalition'}`, tone },
          sentence: land.bloc === 'coalition' ? `Hier regieren nur Parteien der Bundesregierung (${coalition}). Bei Zustimmungsgesetzen stimmt das Land meist mit.`
            : land.bloc === 'mixed' ? 'Hier regiert eine Partei der Bundesregierung mit anderen. Sind sich die Partner uneins, enthält sich das Land – und das zählt wie ein Nein.'
              : 'Hier regiert keine Partei der Bundesregierung. Für Zustimmungsgesetze muss die Koalition dieses Land überzeugen.',
        }),
      };
    }
    summary = {
      eyebrow: 'Bundesrat · heute', title: 'Wer trägt Zustimmungsgesetze?',
      tally: { yes: blocs.coalition, required: blocs.majority, total: blocs.total, unit: 'Stimmen' },
      sentence: blocs.coalition >= blocs.majority
        ? `Länder, in denen nur ${coalition} regieren, haben ${blocs.coalition} Stimmen – genug für die Mehrheit von ${blocs.majority}.`
        : `Länder, in denen nur ${coalition} regieren, haben ${blocs.coalition} Stimmen. Für ${blocs.majority} braucht die Koalition gemischt regierte Länder (${blocs.mixed} Stimmen) oder andere.`,
    };
    focus = { label: 'Gemischt regierte Länder', ids: lands.filter(land => land.bloc === 'mixed').sort((a, b) => b.votes - a.votes).map(land => land.id) };
    legend.push({ fill: { kind: 'yes' }, label: 'nur Koalition' }, { fill: { kind: 'open' }, label: 'gemischt' }, { fill: { kind: 'none' }, label: 'ohne Koalition' });
  } else if (theme === 'regierungen') {
    const player = world.meta.player;
    for (const land of lands) {
      regions[land.id] = {
        id: land.id, name: land.name, fill: land.lead ? { kind: 'party', party: land.lead } : { kind: 'none' }, pill: `${short(land.id)} ${partyName(world, land.lead)}`,
        detail: landDetail(world, land, 'Landesregierungen', { badge: { text: `${land.votes} Stimmen im Bundesrat`, tone: 'neutral' } }),
      };
    }
    const leads = lands.filter(land => land.lead === player).length;
    const part = lands.filter(land => land.government.includes(player)).length;
    summary = {
      eyebrow: 'Länder · heute', title: 'Wer regiert wo?',
      sentence: `${partyName(world, player)} führt ${leads === 1 ? 'eine Landesregierung' : `${leads} Landesregierungen`} und regiert in ${part === 1 ? 'einem Land' : `${part} Ländern`} mit. Die Farbe zeigt die Partei, die die Regierung anführt.`,
    };
    focus = { label: `Länder mit ${partyName(world, player)}`, ids: lands.filter(land => land.government.includes(player)).sort((a, b) => b.votes - a.votes).map(land => land.id) };
    for (const party of [...new Set(lands.map(land => land.lead))].filter(Boolean)) legend.push({ fill: { kind: 'party', party }, label: partyName(world, party) });
  } else if (theme === 'umfragen') {
    const player = world.meta.player;
    const shares = lands.map(land => world.variables[`landPoll.${land.actor}.${player}`] ?? 0);
    const max = Math.max(1, ...shares);
    lands.forEach((land, index) => {
      const share = shares[index];
      regions[land.id] = {
        id: land.id, name: land.name, fill: { kind: 'scale', t: share / max }, pill: `${short(land.id)} ${pct(share)}`,
        detail: landDetail(world, land, `${partyName(world, player)} in den Ländern`, { badge: { text: `${pct(share)} im Land`, tone: 'neutral' } }),
      };
    });
    const order = lands.map((land, index) => ({ land, share: shares[index] })).sort((a, b) => b.share - a.share);
    summary = {
      eyebrow: 'Parteistärke · heute', title: `${partyName(world, player)} in den Ländern`,
      sentence: `Am stärksten in ${order[0].land.name} (${pct(order[0].share)}), am schwächsten in ${order[order.length - 1].land.name} (${pct(order[order.length - 1].share)}). Die Werte folgen dem Ergebnis von 2025 im Land und den bundesweiten Umfragen.`,
    };
    focus = { label: 'Stärkste Länder', ids: order.map(entry => entry.land.id) };
    legend.push({ fill: { kind: 'scale', t: 0.15 }, label: 'schwach' }, { fill: { kind: 'scale', t: 1 }, label: `${pct(max)}` });
  } else {
    const upcoming = upcomingLandElections(world);
    const byLand = new Map(upcoming.map(entry => [entry.land, entry]));
    for (const land of lands) {
      const entry = byLand.get(land.actor);
      const away = entry ? entry.round - world.meta.round : undefined;
      regions[land.id] = {
        id: land.id, name: land.name, fill: away === undefined ? { kind: 'none' } : { kind: 'scale', t: Math.max(0.08, 1 - away / 60) },
        pill: entry ? `${short(land.id)} ${monthLabel(world, entry.round).replace(/^(\w{3})\w*/, '$1').replace(/ 20(\d\d)$/, ' ’$1')}` : short(land.id),
        detail: landDetail(world, land, 'Landtagswahlen', entry ? { badge: { text: away === 0 ? 'Wahl in diesem Monat' : `Wahl in ${away} ${away === 1 ? 'Monat' : 'Monaten'}`, tone: away !== undefined && away <= 6 ? 'open' : 'neutral' }, sentence: electionSentence(world, land.actor) } : {}),
      };
    }
    const next = upcoming[0];
    summary = next
      ? { eyebrow: 'Landtagswahlen', title: `Als Nächstes: ${next.name}, ${monthLabel(world, next.round)}`, sentence: electionSentence(world, next.land) ?? '' }
      : { eyebrow: 'Landtagswahlen', title: 'Keine Wahl in Sicht', sentence: 'In diesem Spiel steht keine Landtagswahl mehr an.' };
    focus = { label: 'Nächste Wahlen', ids: upcoming.map(entry => entry.land.replace(/^land\./, '')) };
    legend.push({ fill: { kind: 'scale', t: 1 }, label: 'bald' }, { fill: { kind: 'scale', t: 0.2 }, label: 'später' });
  }
  return { level: 'deutschland', theme, themes, regions, markers: [], summary, focus, legend };
}

function electionSentence(world: World, land: ActorId): string | undefined {
  const today = landElectionToday(world, land);
  const top = Object.entries(today.shares).sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (!top.length) return undefined;
  const government = today.government.parties?.length ? ` Danach regierte heute ${listWords(today.government.parties.map(party => partyName(world, party)))}.` : '';
  return `Wahl heute: ${top.map(([party, share]) => `${partyName(world, party)} ${pct(share)}`).join(', ')}.${government}`;
}

// ---------------------------------------------------------------- Kommune

/** A Kreis as the Atlas knows it (from the geodata). */
export interface KreisInfo { id: string; name: string; bez: string; land: string }

function kommuneLayer(world: World, kreis: KreisInfo | undefined): AtlasLayer {
  const lands = landsView(world);
  const land = kreis ? lands.find(entry => entry.id === kreis.land) : undefined;
  const regions: Record<string, AtlasRegion> = {};
  const nationwide: AtlasRow[] = [
    { label: 'Finanzierungssaldo der Kommunen', value: `${de(world.variables['kommunen.balance'] ?? 0)} Mrd. €`, note: 'bundesweit, im Jahr' },
    { label: 'Sozialausgaben der Kommunen', value: `${de(world.variables['kommunen.social'] ?? 0)} Mrd. €`, note: 'bundesweit, im Jahr' },
    { label: 'Mietbelastung und Wohnungsmangel', value: `${de((world.variables['problem.housing'] ?? 0) * 100, 0)} von 100`, trend: history(world, 'problem.housing'), note: 'bundesweit' },
  ].filter(row => world.variables[row.label === 'Mietbelastung und Wohnungsmangel' ? 'problem.housing' : row.label.startsWith('Finanz') ? 'kommunen.balance' : 'kommunen.social'] !== undefined);
  const transfer = world.institutions.shared_revenue?.effective.bnPerYear;
  if (transfer !== undefined) nationwide.push({ label: 'Umverteilung der Umsatzsteuer', value: de(municipalPart(world, transfer)) + ' Mrd. €', note: 'Anteil aller Gemeinden pro Jahr gegenüber dem Start' });
  if (kreis && land) {
    regions[kreis.id] = {
      id: kreis.id, name: kreis.name, fill: { kind: 'yes' }, tone: 'yes', pill: kreis.name,
      detail: {
        eyebrow: `${kreis.bez} · ${land.name}`, title: kreis.name,
        badge: { text: `${land.name}: ${land.votes} Stimmen im Bundesrat`, tone: 'neutral' },
        sentence: `Im Bundesrat spricht für ${kreis.name} die Landesregierung aus ${listWords(land.names)}.`,
        rows: [...landRows(world, land), ...nationwide],
        note: 'Eigene Zahlen je Kreis rechnet das Spiel noch nicht; die Kommunen stehen bundesweit im Haushalt.',
      },
    };
  }
  return {
    level: 'kommune', theme: 'kreis', themes: [{ id: 'kreis', label: 'Kreis und Land' }], regions, markers: [],
    summary: kreis && land
      ? { eyebrow: `${kreis.bez} · ${land.name}`, title: kreis.name, sentence: `Gehört zu ${land.name} (${listWords(land.names)}).`, rows: nationwide }
      : { eyebrow: 'Kommune', title: 'Wähle einen Kreis', sentence: 'Tippe in Deutschland auf einen Kreis oder eine kreisfreie Stadt, um hineinzuzoomen.', rows: nationwide },
    focus: { label: 'Kreis', ids: kreis ? [kreis.id] : [] }, legend: [],
  };
}

// ---------------------------------------------------------------- Europe

/** Member state actor id ↔ ISO code of the map (`ms_fr` ↔ `FR`). */
export const memberIso = (id: ActorId) => id.replace(/^ms_/, '').toUpperCase();

function europeLayer(world: World, requested?: string): AtlasLayer {
  const states = actorsOfKind(world, 'member_state');
  const proposals = pendingAt(world, 'council');
  const themes = [
    ...proposals.map(({ proposal }) => ({ id: `rat:${proposal.id}`, label: `Rat: ${proposal.title}` })),
    { id: 'regierungen', label: 'Regierungen' },
    { id: 'gewicht', label: 'Stimmgewicht im Rat' },
    { id: 'euro', label: 'Euro' },
  ];
  const theme = themes.some(entry => entry.id === requested) ? requested! : themes[0].id;
  const regions: Record<string, AtlasRegion> = {};
  const legend: AtlasLayer['legend'] = [];
  const total = states.reduce((sum, state) => sum + state.weight, 0) + 83.4;
  const governing = world.meta.governingParties as string[];
  const lead = (analogue: Partial<Record<string, number>> | undefined) => Object.entries(analogue ?? {}).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0];
  const stateRows = (state: typeof states[number]): AtlasRow[] => [
    { label: 'Bevölkerung', value: `${de(state.weight)} Mio.`, note: `${pct(state.weight / total * 100, 1)} der EU` },
    { label: 'Euro', value: state.traits.euro ? 'ja' : 'nein' },
    ...(state.election ? [
      { label: 'Regierung im Spiel', value: cabinetName(state.election.cabinet) },
      { label: 'Nächste Wahl', value: monthLabel(world, state.election.next), note: 'Modelltermin' },
      ...(state.election.last ? [
        { label: 'Letzte Wahl · ' + monthLabel(world, state.election.last.round), value: state.election.last.seats + ' von 100 Modellsitzen', note: 'Zuvor regierten ' + state.election.last.before },
        { label: 'Wirtschaftslage bei der Wahl', value: Math.abs(state.election.last.climate) < 0.01 ? 'Kaum Einfluss' : state.election.last.climate < 0 ? 'Gegenwind für die Regierung' : 'Rückenwind für die Regierung' },
      ] : []),
    ] : []),
    ...(state.analogue ? [{ label: 'Regierung urteilt etwa wie', value: listWords(Object.entries(state.analogue).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).map(([party]) => partyName(world, party))) }] : []),
  ];
  let summary: AtlasSummary;
  let focus: AtlasLayer['focus'];
  const germany: AtlasRegion = {
    id: 'DE', name: 'Deutschland', fill: { kind: 'none' }, tone: 'open', pill: 'DE',
    detail: { eyebrow: 'EU-Mitglied', title: 'Deutschland', sentence: 'Im Rat stimmt die Bundesregierung für Deutschland, so wie die Koalition es beschließt.', rows: [{ label: 'Bevölkerung', value: '83,4 Mio.', note: `${pct(83.4 / total * 100, 1)} der EU` }, { label: 'Regierung', value: listWords(governing.map(party => partyName(world, party))) }] },
  };

  if (theme.startsWith('rat:')) {
    const { proposal, record } = proposals.find(entry => `rat:${entry.proposal.id}` === theme)!;
    const votes = record.votes!.byActor;
    for (const state of states) {
      const vote = votes[state.id];
      const iso = memberIso(state.id);
      regions[iso] = {
        id: iso, name: state.displayName, fill: vote ? VOTE_FILL[vote.vote] : { kind: 'none' }, tone: vote ? VOTE_TONE[vote.vote] : 'neutral', pill: `${iso}`,
        detail: { eyebrow: `Rat der EU · ${proposal.title}`, title: state.displayName, badge: vote ? { text: VOTE_WORD[vote.vote], tone: VOTE_TONE[vote.vote] } : undefined, sentence: vote?.reason ? `${vote.reason.charAt(0).toUpperCase()}${vote.reason.slice(1)}.` : state.identity, rows: stateRows(state) },
      };
    }
    const qmv = qualifiedMajority(Object.values(votes));
    const germanyVote = votes.germany;
    regions.DE = { ...germany, fill: germanyVote ? VOTE_FILL[germanyVote.vote] : { kind: 'none' }, tone: germanyVote ? VOTE_TONE[germanyVote.vote] : 'neutral', detail: { ...germany.detail, badge: germanyVote ? { text: VOTE_WORD[germanyVote.vote], tone: VOTE_TONE[germanyVote.vote] } : undefined } };
    summary = {
      eyebrow: `Rat der EU · ${monthLabel(world, record.round)}`, title: proposal.title,
      tally: { yes: qmv.yesStates, required: qmv.required, total: qmv.states, unit: 'Staaten' },
      sentence: `${qmv.yesStates} von ${qmv.states} Regierungen sind dafür, sie stehen für ${pct(qmv.yesShare * 100)} der Bevölkerung (nötig: ${qmv.required} Staaten und 65 %). ${qmv.passed ? 'Die qualifizierte Mehrheit steht.' : 'Die qualifizierte Mehrheit fehlt.'}`,
    };
    focus = { label: 'Regierungen ohne Ja', ids: states.filter(state => votes[state.id]?.vote !== 'yes').sort((a, b) => b.weight - a.weight).map(state => memberIso(state.id)) };
    legend.push({ fill: { kind: 'yes' }, label: 'dafür' }, { fill: { kind: 'open' }, label: 'Enthaltung' }, { fill: { kind: 'no' }, label: 'dagegen' });
  } else {
    const max = Math.max(...states.map(state => state.weight), 83.4);
    for (const state of states) {
      const iso = memberIso(state.id);
      const party = lead(state.analogue);
      const fill: AtlasFill = theme === 'regierungen' ? (party ? { kind: 'party', party } : { kind: 'none' })
        : theme === 'gewicht' ? { kind: 'scale', t: Math.sqrt(state.weight / max) } : state.traits.euro ? { kind: 'yes' } : { kind: 'none' };
      regions[iso] = {
        id: iso, name: state.displayName, fill, tone: theme === 'euro' && state.traits.euro ? 'yes' : 'neutral',
        pill: theme === 'gewicht' ? `${iso} ${de(state.weight, 0)} Mio.` : undefined,
        detail: { eyebrow: 'EU-Mitglied', title: state.displayName, sentence: state.election ? 'Die Regierung stimmt im Rat ab. Modellwahlen beruhen auf geschätzter Stimmenverteilung, Konjunktur und politischen Verschiebungen vor Ort.' : state.identity, rows: stateRows(state) },
      };
    }
    regions.DE = { ...germany, fill: theme === 'regierungen' ? { kind: 'party', party: world.meta.governingParties[0] as string } : theme === 'gewicht' ? { kind: 'scale', t: 1 } : { kind: 'yes' }, pill: theme === 'gewicht' ? 'DE 83 Mio.' : undefined };
    summary = theme === 'euro'
      ? { eyebrow: 'Europa', title: 'Wer zahlt mit dem Euro?', sentence: `${states.filter(state => state.traits.euro).length + 1} von ${states.length + 1} Staaten haben den Euro. Ihre Geldpolitik macht die EZB in Frankfurt – kein Land allein.`, rows: [{ label: 'Einlagesatz der EZB', value: pct(world.variables['ecb.policyRate'] ?? 0, 2), trend: history(world, 'ecb.policyRate') }, { label: 'Inflation im Euroraum', value: pct(world.variables['euro.inflation'] ?? 0, 1) }] }
      : theme === 'gewicht'
        ? { eyebrow: 'Rat der EU', title: 'Wer wie viel Gewicht hat', sentence: 'Eine qualifizierte Mehrheit braucht 15 von 27 Staaten mit 65 % der Bevölkerung. Vier Staaten mit mehr als 35 % können blockieren.' }
        : { eyebrow: 'Europa', title: 'Wie die Regierungen ticken', sentence: 'Die Farbe zeigt die deutsche Partei, wie deren Regierung am ehesten urteilt – so entscheidet sie auch im Rat. Eigene EU-Vorhaben bringst du über den Rat ein.' };
    focus = { label: 'Größte Mitglieder', ids: states.slice().sort((a, b) => b.weight - a.weight).map(state => memberIso(state.id)) };
    if (theme === 'regierungen' && states.some(state => state.election)) {
      const next = states.filter(s => s.election).sort((a,b) => a.election!.next - b.election!.next);
      summary = { ...summary, title: 'Wer stimmt künftig im Rat ab?', sentence: 'Die Farbe zeigt die nächste deutsche Entsprechung der Regierung. Wahltermine und Stimmenanteile sind Modellannahmen.',
        rows: next.slice(0,3).map(s => ({ label: s.displayName + ' · ' + monthLabel(world, s.election!.next), value: cabinetName(s.election!.cabinet) })) };
      focus = { label: 'Anstehende Wahlen', ids: next.map(s => memberIso(s.id)) };
    }
    if (theme === 'regierungen') for (const party of [...new Set(states.map(state => lead(state.analogue)).filter(Boolean) as string[])]) legend.push({ fill: { kind: 'party', party }, label: `wie ${partyName(world, party)}` });
    else if (theme === 'gewicht') legend.push({ fill: { kind: 'scale', t: 0.2 }, label: 'klein' }, { fill: { kind: 'scale', t: 1 }, label: 'groß' });
    else legend.push({ fill: { kind: 'yes' }, label: 'Euro' }, { fill: { kind: 'none' }, label: 'eigene Währung' });
  }
  return { level: 'europa', theme, themes, regions, markers: [], summary, focus, legend };
}

// ---------------------------------------------------------------- World

const POWER_ISO: Record<string, string> = { usa: 'US', russia: 'RU', china: 'CN', ukraine: 'UA' };
const POWER_AT: Record<string, [number, number]> = { usa: [-77.04, 38.9], russia: [37.62, 55.75], china: [116.4, 39.9], ukraine: [30.52, 50.45] };
const WORLD_THEMES = [{ id: 'weltlage', label: 'Mächte und Krisen' }, { id: 'handel', label: 'Handelspartner' }, { id: 'buendnisse', label: 'Bündnisse' }];
const TRADE_NOTE = 'Warenhandel 2024, Statistisches Bundesamt, gerundet. Das Spiel rechnet den Handel bisher nur über die US-Zölle, Chinas Exportkontrollen und den Energiepreis.';

/**
 * The world outside: the four powers of the geopolitics mechanic (their
 * relation to Berlin, what they do), and around them every country Germany
 * shares a club with or trades most with — reference facts of 2024
 * (`world-reference.ts`), labelled as such. Monetary policy is Europe's
 * business and lives on the Europa level (theme "Euro").
 */
function worldLayer(world: World, requested?: string): AtlasLayer {
  const themes = world.international ? [WORLD_THEMES[0], { id: 'konflikte', label: 'Konflikte & UNO' }, { id: 'technik', label: 'KI & Konzerne' }, ...WORLD_THEMES.slice(1)] : WORLD_THEMES;
  if (world.international && (requested === 'konflikte' || requested === 'technik')) return internationalLayer(world, requested, themes);
  const theme = WORLD_THEMES.some(entry => entry.id === requested) ? requested! : 'weltlage';
  const affairs = worldAffairs(world);
  const v = world.variables;
  const states = actorsOfKind(world, 'member_state');
  const eu = new Set(['DE', ...states.map(state => memberIso(state.id))]);
  const memberName = new Map(states.map(state => [memberIso(state.id), state]));
  const powers = new Map((affairs?.powers ?? []).map(power => [POWER_ISO[power.id], power]));
  const name = (iso: string) => memberName.get(iso)?.displayName ?? COUNTRY_NAMES[iso] ?? iso;
  const clubs = (iso: string) => [eu.has(iso) && 'EU', NATO.includes(iso) && 'NATO', G7.includes(iso) && 'G7', G20.includes(iso) && 'G20'].filter(Boolean) as string[];
  const volume = (iso: string) => (TRADE_2024[iso] ? TRADE_2024[iso].exports + TRADE_2024[iso].imports : 0);
  const partners = Object.keys(TRADE_2024).sort((a, b) => volume(b) - volume(a));
  const maxVolume = volume(partners[0]);
  const gauge = (id: string): AtlasRow[] => {
    const entry = affairs?.gauges.find(candidate => candidate.id === id);
    return entry ? [{ label: entry.label, value: entry.words, trend: history(world, id) }] : [];
  };
  const tariff: AtlasRow[] = v['trade.usTariff'] !== undefined ? [{ label: 'US-Zoll auf EU-Waren', value: pct(v['trade.usTariff'], 1), trend: history(world, 'trade.usTariff') }] : [];
  const gameRows: Record<string, AtlasRow[]> = {
    US: [...tariff, ...gauge('geo.usPressure')],
    CN: [...gauge('geo.chinaTension'), ...(v['geo.chinaControls'] !== undefined ? [{ label: 'Exportkontrollen auf Seltene Erden', value: v['geo.chinaControls'] >= 0.2 ? 'in Kraft' : 'kaum' }] : [])],
    RU: gauge('geo.threat'),
    UA: gauge('geo.ukraine'),
  };

  const regions: Record<string, AtlasRegion> = {};
  const known = new Set([...eu, ...NATO, ...G7, ...G20, ...partners, ...powers.keys()]);
  known.delete('DE');
  for (const iso of known) {
    const power = powers.get(iso);
    const shared = clubs(iso);
    const trade = TRADE_2024[iso];
    const rank = partners.indexOf(iso) + 1;
    const tone: AtlasTone = power ? (power.relation >= 0.15 ? 'yes' : power.relation <= -0.15 ? 'no' : 'neutral') : 'neutral';
    const rows: AtlasRow[] = [
      ...(power ? [{ label: 'Beziehung zu Berlin', value: power.mood }] : []),
      ...(gameRows[iso] ?? []),
      { label: 'Gemeinsam mit Deutschland in', value: shared.length ? shared.join(', ') : 'keinem der großen Clubs' },
      ...(trade ? [
        { label: 'Exporte dorthin (2024)', value: `${de(trade.exports, 0)} Mrd. €` },
        { label: 'Importe von dort (2024)', value: `${de(trade.imports, 0)} Mrd. €` },
      ] : []),
    ];
    const sentence = power ? `${power.name} ${power.doing}.`
      : rank ? `Platz ${rank} unter Deutschlands Handelspartnern.${shared.length ? ` Gemeinsam in ${listWords(shared)}.` : ''}`
        : `Gemeinsam mit Deutschland in ${listWords(shared)}.`;
    const fill: AtlasFill = theme === 'handel' ? (trade ? { kind: 'scale', t: Math.sqrt(volume(iso) / maxVolume) } : { kind: 'plain' })
      : theme === 'buendnisse' ? (shared.length ? { kind: 'scale', t: shared.length / 4 } : { kind: 'plain' })
        : power ? { kind: 'diverging', t: Math.max(-1, Math.min(1, power.relation)) }
          : shared.includes('EU') || shared.includes('NATO') ? { kind: 'scale', t: 0.12 } : { kind: 'plain' };
    regions[iso] = {
      id: iso, name: name(iso), fill, tone,
      pill: theme === 'handel' && rank && rank <= 6 ? `${iso} ${de(volume(iso), 0)} Mrd. €` : undefined,
      detail: {
        eyebrow: power ? 'Welt · Macht' : eu.has(iso) ? 'Welt · EU-Mitglied' : 'Welt · Partner',
        title: name(iso), badge: power ? { text: power.mood, tone } : undefined, sentence, rows,
        note: [power ? world.actors[power.id]?.identity : memberName.get(iso)?.identity, trade ? TRADE_NOTE : undefined].filter(Boolean).join(' ') || undefined,
      },
    };
  }
  regions.DE = {
    id: 'DE', name: 'Deutschland', fill: theme === 'buendnisse' || theme === 'handel' ? { kind: 'scale', t: 1 } : { kind: 'yes' }, tone: 'yes',
    detail: {
      eyebrow: 'Welt', title: 'Deutschland', sentence: 'Von hier aus steuerst du nichts direkt, aber was draußen geschieht, wirkt auf dein Land – über Zölle, Energie, Lieferketten und Sicherheit.',
      rows: (affairs?.gauges ?? []).map(entry => ({ label: entry.label, value: entry.words, trend: history(world, entry.id) })),
    },
  };

  const markers: AtlasMarker[] = theme !== 'weltlage' ? [] : (affairs?.powers ?? []).filter(power => POWER_ISO[power.id]).map(power => {
    const region = regions[POWER_ISO[power.id]];
    return { id: power.id, at: POWER_AT[power.id], pill: `${power.name} · ${power.mood}`, tone: region.tone, detail: region.detail };
  });
  const energy: AtlasRow[] = v['energy.price'] !== undefined ? [{ label: 'Energiepreis', value: `${de(v['energy.price'], 0)} (2025 = 100)`, trend: history(world, 'energy.price') }] : [];
  const defence = affairs?.defence;

  let summary: AtlasSummary;
  let focus: AtlasLayer['focus'];
  const legend: AtlasLayer['legend'] = [];
  if (theme === 'handel') {
    summary = {
      eyebrow: 'Welt · Handel 2024', title: 'Mit wem Deutschland handelt',
      sentence: `${listWords(partners.slice(0, 3).map(name))} sind die größten Partner. Im Spiel wirken die US-Zölle, Chinas Exportkontrollen und Billigwaren und der Energiepreis auf die Wirtschaft. Den übrigen Handel rechnet es noch nicht einzeln.`,
      rows: [...tariff, ...(v['trade.exportGap'] !== undefined ? [{ label: 'Exporte gegenüber dem Trend', value: pct(v['trade.exportGap'], 1), trend: history(world, 'trade.exportGap') }] : []), ...energy],
    };
    focus = { label: 'Größte Handelspartner', ids: partners };
    legend.push({ fill: { kind: 'scale', t: 0.3 }, label: 'weniger Handel' }, { fill: { kind: 'scale', t: 1 }, label: 'mehr Handel' });
  } else if (theme === 'buendnisse') {
    const all = [...known].filter(iso => clubs(iso).length === 4);
    summary = {
      eyebrow: 'Welt · Bündnisse', title: 'Mit wem Deutschland verbunden ist',
      sentence: `Je kräftiger die Farbe, desto mehr Clubs teilt ein Land mit Deutschland: EU, NATO, G7 und G20.${all.length ? ` In allen vier sitzen ${listWords(all.map(name))}.` : ''}`,
      rows: defence ? [
        { label: 'Verteidigungsausgaben', value: pct(defence.pctGdp, 1) + ' des BIP' },
        { label: 'Was die NATO verlangt', value: pct(defence.demand, 1) + ' des BIP' },
        ...gauge('geo.usPressure'),
      ] : [],
    };
    focus = { label: 'Engste Partner', ids: [...known].sort((a, b) => clubs(b).length - clubs(a).length || volume(b) - volume(a)) };
    legend.push({ fill: { kind: 'scale', t: 0.25 }, label: 'ein Club' }, { fill: { kind: 'scale', t: 1 }, label: 'alle vier' });
  } else {
    summary = {
      eyebrow: 'Welt · heute', title: 'Was draußen auf Deutschland wirkt',
      sentence: affairs?.looming ? `Am ehesten droht als Nächstes: ${affairs.looming.title} (${pct(affairs.looming.chance * 100)} im nächsten Monat).` : 'Von hier aus steuerst du nichts direkt, aber es wirkt auf deine Politik.',
      rows: [...(affairs?.gauges ?? []).map(entry => ({ label: entry.label, value: entry.words, trend: history(world, entry.id) })), ...tariff, ...energy],
    };
    focus = { label: 'Mächte', ids: (affairs?.powers ?? []).map(power => POWER_ISO[power.id]).filter(Boolean) };
    if (affairs) legend.push({ fill: { kind: 'diverging', t: 0.8 }, label: 'eng' }, { fill: { kind: 'diverging', t: 0 }, label: 'abwartend' }, { fill: { kind: 'diverging', t: -0.8 }, label: 'feindselig' });
    legend.push({ fill: { kind: 'scale', t: 0.12 }, label: 'Verbündete in EU und NATO' });
  }
  return { level: 'welt', theme, themes, regions, markers, summary, focus, legend };
}

/** The Atlas at a level: regions, markers, the summary card and what to page through. */
export function atlasLayer(world: World, level: AtlasLevel, theme?: string, kreis?: KreisInfo): AtlasLayer {
  if (level === 'welt') return worldLayer(world, theme);
  if (level === 'europa') return europeLayer(world, theme);
  if (level === 'kommune') return kommuneLayer(world, kreis);
  return germanyLayer(world, theme);
}

/** Whether the Germany level has a bill in the Bundesrat (the Atlas opens on it). */
export const hasBundesratBill = (world: World) => pendingAt(world, 'bundesrat').length > 0;
