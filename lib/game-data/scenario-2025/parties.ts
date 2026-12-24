import type { Party } from '@/lib/types/enums';
import type { Actor, InteractionKind, RedLine } from '@/lib/types/world';
import { PARTY_IDENTITIES } from '../parties';
import { byIssue } from './issues';

/*
 * Party platforms and issue ownership for February 2025.
 *
 * Sources: authored estimates from the 2025 election manifestos
 * (docs/assets/01_coalition_formation/election-manifestos-2025/). They are a
 * starting library, not a measurement; replacing them with expert-survey data
 * (e.g., the Chapel Hill Expert Survey) is listed in the gap register.
 *
 * Order of values: labour, pensions_social, housing, climate_energy,
 * economy_industry, budget_taxes, infrastructure, migration,
 * security_defence, education, care_health, democracy_society, money.
 */
export const PLATFORMS: Record<Party, Record<string, number>> = {
  SPD: byIssue([0.85, 0.85, 0.8, 0.65, 0.7, 0.7, 0.8, 0.55, 0.6, 0.8, 0.8, 0.75, 0.35]),
  CDU: byIssue([0.35, 0.5, 0.35, 0.4, 0.35, 0.25, 0.55, 0.25, 0.8, 0.5, 0.5, 0.35, 0.15]),
  GRUNE: byIssue([0.7, 0.65, 0.75, 0.95, 0.65, 0.7, 0.8, 0.85, 0.6, 0.85, 0.75, 0.9, 0.35]),
  FDP: byIssue([0.15, 0.3, 0.15, 0.35, 0.15, 0.05, 0.45, 0.4, 0.6, 0.65, 0.35, 0.6, 0.05]),
  LINKE: byIssue([0.95, 0.95, 0.95, 0.8, 0.85, 0.95, 0.85, 0.85, 0.15, 0.9, 0.95, 0.85, 0.7]),
  AFD: byIssue([0.4, 0.6, 0.35, 0.05, 0.4, 0.2, 0.45, 0.02, 0.75, 0.3, 0.5, 0.05, 0.1]),
  BSW: byIssue([0.85, 0.9, 0.8, 0.3, 0.75, 0.8, 0.6, 0.2, 0.2, 0.6, 0.8, 0.3, 0.5]),
  SSW: byIssue([0.7, 0.7, 0.65, 0.65, 0.6, 0.6, 0.65, 0.6, 0.5, 0.7, 0.7, 0.7, 0.35]),
};

/** Perceived competence (issue ownership), 0.5 = neutral. Authored estimates. */
export const COMPETENCE: Record<Party, Record<string, number>> = {
  SPD: byIssue([0.68, 0.62, 0.55, 0.45, 0.45, 0.45, 0.5, 0.4, 0.45, 0.55, 0.58, 0.58, 0.45]),
  CDU: byIssue([0.45, 0.5, 0.45, 0.4, 0.66, 0.62, 0.52, 0.55, 0.64, 0.5, 0.48, 0.45, 0.6]),
  GRUNE: byIssue([0.4, 0.4, 0.45, 0.72, 0.35, 0.4, 0.48, 0.42, 0.42, 0.52, 0.45, 0.58, 0.38]),
  FDP: byIssue([0.35, 0.35, 0.35, 0.38, 0.55, 0.52, 0.42, 0.4, 0.45, 0.5, 0.38, 0.48, 0.55]),
  LINKE: byIssue([0.58, 0.58, 0.6, 0.45, 0.38, 0.4, 0.42, 0.38, 0.3, 0.45, 0.55, 0.45, 0.35]),
  AFD: byIssue([0.35, 0.35, 0.3, 0.25, 0.35, 0.32, 0.32, 0.55, 0.48, 0.3, 0.32, 0.25, 0.35]),
  BSW: byIssue([0.45, 0.48, 0.38, 0.32, 0.38, 0.36, 0.35, 0.42, 0.38, 0.35, 0.4, 0.32, 0.38]),
  SSW: byIssue([0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4]),
};

/** What each party cares about when it judges government policy (relative weights). */
const SALIENCE: Record<Party, Record<string, number>> = {
  SPD: byIssue([3, 3, 2, 1.2, 1.5, 2, 1.5, 1, 1, 1.5, 2, 1.2, 1]),
  CDU: byIssue([1.2, 1.2, 1, 1.5, 3, 3, 1.5, 3, 2.5, 1, 1, 1, 1.5]),
  GRUNE: byIssue([1, 1, 1.5, 3, 1, 1, 1.5, 2, 1, 1.5, 1, 2, 0.8]),
  FDP: byIssue([1.5, 1, 1, 1, 2.5, 3, 1, 1, 1, 2, 1, 1, 2]),
  LINKE: byIssue([3, 3, 3, 1, 1, 2.5, 1, 1, 1, 1, 2, 1, 1.2]),
  AFD: byIssue([1, 1.5, 1, 2, 1.5, 1.5, 1, 3, 2, 1, 1, 2, 1.5]),
  BSW: byIssue([2, 2.5, 1.5, 1, 2, 1.5, 1, 2.5, 2.5, 1, 1.5, 1, 1.5]),
  SSW: byIssue([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]),
};

/** Red lines as positions on the issue scales, derived from the party identities. */
const RED_LINES: Partial<Record<Party, RedLine[]>> = {
  CDU: [
    { issue: 'budget_taxes', direction: 'above', threshold: 0.7, label: 'Keine Steuererhöhungen, Schuldenbremse einhalten' },
    { issue: 'migration', direction: 'above', threshold: 0.65, label: 'Keine Lockerung der Migrationspolitik' },
    { issue: 'security_defence', direction: 'below', threshold: 0.45, label: 'Bündnis- und Verteidigungsfähigkeit sind nicht verhandelbar' },
    { issue: 'labour', direction: 'above', threshold: 0.75, label: 'Keine Lohnpolitik an der Mindestlohnkommission vorbei, keine neuen Auflagen für Betriebe' },
    { issue: 'money', direction: 'above', threshold: 0.3, label: 'Keine Aufweichung von Unabhängigkeit und Stabilitätsauftrag der EZB' },
    // Wahlprogramm 2025: "Die Wiedereinführung der Vermögensteuer lehnen wir ab."
    { institution: 'wealth_tax', parameter: 'ratePct', direction: 'above', threshold: 0, label: 'Keine Wiedereinführung der Vermögensteuer' },
  ],
  FDP: [{ institution: 'wealth_tax', parameter: 'ratePct', direction: 'above', threshold: 0, label: 'Keine Wiedereinführung der Vermögensteuer' }],
  AFD: [{ institution: 'wealth_tax', parameter: 'ratePct', direction: 'above', threshold: 0, label: 'Keine Vermögensteuer' }],
  SPD: [
    { issue: 'pensions_social', direction: 'below', threshold: 0.45, label: 'Kein Abbau der sozialen Sicherung' },
    { issue: 'labour', direction: 'below', threshold: 0.4, label: 'Keine Schwächung der Beschäftigtenrechte' },
  ],
};

const TAX_AVERSION: Partial<Record<Party, number>> = {
  CDU: 0.75, FDP: 1, AFD: 0.7, SPD: 0, GRUNE: 0, LINKE: 0, BSW: 0.2, SSW: 0.2,
};

/**
 * Additional tax revenue (all levels, percent of GDP per year) beyond which a
 * party rejects a single bill outright (authored from the 2025 manifestos: the
 * Union, the FDP and the AfD promised no tax increases; small adjustments such
 * as closing loopholes stay negotiable). Parties without an entry have no such limit.
 */
const TAX_INCREASE_LIMIT: Partial<Record<Party, number>> = { CDU: 0.2, FDP: 0.05, AFD: 0.2 };

const FISCAL_DISCIPLINE: Partial<Record<Party, number>> = {
  CDU: 1, FDP: 1.3, AFD: 0.6, SPD: 0.4, GRUNE: 0.25, LINKE: 0, BSW: 0.3, SSW: 0.3,
};

/** How a party responds to interactions aimed at it when it is a coalition partner. */
const PARTNER_REACTIONS: Partial<Record<InteractionKind, number>> = {
  concession: 0.8, cooperation: 0.5, consultation: 0.2, public_conflict: -0.9, unilateral: -0.6, discipline: 0,
};

const PARTY_ORDER: Party[] = ['SPD', 'CDU', 'GRUNE', 'FDP', 'LINKE', 'AFD', 'BSW', 'SSW'];

/**
 * Willingness to vote for another party's motion (0 = never; absent = 1):
 * the 2025 firewalls — the CDU's resolutions of 2018 against any cooperation
 * with the AfD and the Linke, and the other democratic parties' refusal to
 * pass anything with AfD votes. Political norms, not physics: adjustable.
 */
const COOPERATION: Partial<Record<Party, Partial<Record<Party, number>>>> = {
  CDU: { AFD: 0, LINKE: 0 },
  SPD: { AFD: 0 },
  GRUNE: { AFD: 0 },
  FDP: { AFD: 0, LINKE: 0 },
  LINKE: { AFD: 0 },
  SSW: { AFD: 0 },
};

/**
 * Forbearance (Levitsky & Ziblatt): how far a party refrains from using a
 * legal power to tilt the rules of competition in its favour — the electoral
 * law, the election of the constitutional judges (vision L7). The game's
 * estimate, adjustable as a disposition (`trait.<party>.forbearance`). Every
 * party gets the same default; the AfD's lower value rests on the record at
 * the scenario's start: the Bundesamt für Verfassungsschutz has observed it as
 * a suspected anti-constitutional party since 2021 (confirmed by the OVG
 * Münster in May 2024), three of its Land associations were classified as
 * confirmed right-wing extremist, and research describes its communication as
 * anti-pluralist, aimed at the institutions of pluralist democracy (Treib,
 * Schäfer & Schlipphak). The motive itself is the same for every party.
 */
const FORBEARANCE: Partial<Record<Party, number>> = { AFD: 0.35 };

/**
 * Whom a party would govern with, where that differs from its firewall on
 * votes (`coalition_<party>`, read before `cooperation_<party>` when
 * coalitions form): the BSW ruled out a coalition with the AfD in 2024
 * (Katja Wendland before the eastern Landtag elections) while voting on
 * motions case by case.
 */
const COALITION: Partial<Record<Party, Partial<Record<Party, number>>>> = {
  BSW: { AFD: 0 },
};
const DEFAULT_FORBEARANCE = 0.85;

export function partyActors(): Actor[] {
  return PARTY_ORDER.map(id => ({
    id,
    kind: 'party' as const,
    displayName: id === 'CDU' ? 'CDU/CSU' : id === 'GRUNE' ? 'Grüne' : id === 'LINKE' ? 'Die Linke' : id === 'AFD' ? 'AfD' : id,
    identity: PARTY_IDENTITIES[id]?.corePhilosophy ?? '',
    party: id,
    weight: 1,
    preferences: { ideal: { ...PLATFORMS[id] }, salience: { ...SALIENCE[id] } },
    traits: {
      /** Coalition behaviour (used when the party governs with the player). */
      lossAversion: 2,
      redLinePenalty: 1.2,
      pollSensitivity: 2,
      rivalryAversion: 3,
      /** Stability below this level makes the party leave the coalition. */
      exitThreshold: 20,
      /** Party statute: member approval at or below this level forces a leadership change. */
      leadershipThreshold: 20,
      /** How much the party insists that new spending or tax cuts are financed within the debt brake (authored, from manifestos 2025). */
      fiscalDiscipline: FISCAL_DISCIPLINE[id] ?? 0.5,
      /** How little the party values consolidation through higher taxes rather than cuts (0 = indifferent, 1 = only cuts count). */
      taxAversion: TAX_AVERSION[id] ?? 0.3,
      ...(TAX_INCREASE_LIMIT[id] !== undefined ? { taxIncreaseLimitPct: TAX_INCREASE_LIMIT[id] } : {}),
      ...Object.fromEntries(Object.entries(COOPERATION[id] ?? {}).map(([other, value]) => [`cooperation_${other}`, value])),
      ...Object.fromEntries(Object.entries(COALITION[id] ?? {}).map(([other, value]) => [`coalition_${other}`, value])),
      /** Restraint in using power against the spirit of the rules of competition (see FORBEARANCE). */
      forbearance: FORBEARANCE[id] ?? DEFAULT_FORBEARANCE,
    },
    reactions: PARTNER_REACTIONS,
    redLines: RED_LINES[id] ?? [],
    memory: [],
  }));
}
