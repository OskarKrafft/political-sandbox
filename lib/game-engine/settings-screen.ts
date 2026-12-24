/**
 * The settings screen as the player reads it (concept art round 5, "Wie die
 * Welt rechnet"): the contested assumptions by theme, where in the month's
 * loop each acts, whether it touches the player's game right now, and what
 * the Game Master may do. A projection, read-only; changes go through the
 * engine's own inputs (`setAssumption`, `setModelValue`), logged and replayed.
 */

import type { Assumption, World } from '@/lib/types/world';
import { changeImpact } from './world/legislation';
import { settingDefinition, type SettingDefinition } from './world/settings';

export type AssumptionTheme = 'voters' | 'economy' | 'housing_labour' | 'institutions' | 'world';

export const THEME_LABELS: Record<AssumptionTheme, string> = {
  voters: 'Wähler', economy: 'Wirtschaft', housing_labour: 'Wohnen, Arbeit', institutions: 'Institutionen', world: 'Welt',
};

/** The nodes of the month's loop (concept art: Parlament → Gesetze → Geld → Haushalte → Meinung → Parteien, Medien inside). */
export type LoopNode = 'parliament' | 'laws' | 'money' | 'households' | 'opinion' | 'parties' | 'media';

export const LOOP_LABELS: Record<LoopNode, string> = {
  parliament: 'Parlament', laws: 'Gesetze', money: 'Geld', households: 'Haushalte', opinion: 'Meinung', parties: 'Parteien', media: 'Medien',
};

/** Which node of the loop a mechanic belongs to. Unknown mechanics (grown during play) sit with the laws. */
const MECHANIC_NODE: Record<string, LoopNode> = {
  opinion: 'opinion', party: 'parties', parties: 'parties', coalition: 'parties', legislation: 'laws', court: 'laws',
  economy: 'money', public_finances: 'money', monetary_policy: 'money', geopolitics: 'money', abroad: 'money', attack: 'money', industry: 'money', emissions: 'households',
  problems: 'households', distribution: 'households', narratives: 'media', broadcasting: 'media', experience: 'opinion', voters: 'parties', organisations: 'households',
};

export const MECHANIC_LABELS: Record<string, string> = {
  opinion: 'Meinung', party: 'Parteien', parties: 'Parteien', coalition: 'Koalition', legislation: 'Gesetzgebung', court: 'Gericht',
  economy: 'Wirtschaft', public_finances: 'Haushalt', monetary_policy: 'Zentralbank', geopolitics: 'Außenpolitik', abroad: 'Ukraine, Russland, China', attack: 'Angriff in Europa', industry: 'Industrie', emissions: 'Klima',
  problems: 'Probleme', distribution: 'Haushalte', narratives: 'Medien', broadcasting: 'Rundfunk', experience: 'Erfahrungen', voters: 'Parteien und ihre Wähler', organisations: 'Verbände',
};

export function loopNodes(assumption: Pick<Assumption, 'usedBy'>): LoopNode[] {
  return [...new Set(assumption.usedBy.map(mechanic => MECHANIC_NODE[mechanic] ?? 'laws'))];
}

export function assumptionTheme(assumption: Pick<Assumption, 'id' | 'usedBy'>): AssumptionTheme {
  const used = new Set(assumption.usedBy);
  if (used.has('geopolitics') || used.has('industry') || used.has('attack')) return 'world';
  if (used.has('problems') || /rent|wage|housing|labour|employment|mindest|minimum/i.test(assumption.id)) return 'housing_labour';
  if (used.has('court') || used.has('legislation') || used.has('parties') || used.has('coalition')) return 'institutions';
  if (used.has('opinion') || used.has('party') || used.has('narratives') || used.has('experience') || used.has('organisations')) return 'voters';
  return 'economy';
}

export interface AssumptionView {
  assumption: Assumption;
  theme: AssumptionTheme;
  nodes: LoopNode[];
  /** The mechanics it acts on, in words. */
  actsOn: string[];
  changed: boolean;
  /** What in the player's game it touches right now (a pending bill of the player's party), or null. */
  touches: string | null;
}

/** Whether a pending bill of the player's party changes something an assumption's mechanics read. */
function touchingBill(world: World, assumption: Assumption): string | null {
  const own = (world.proposals ?? []).filter(proposal => proposal.status === 'pending' && proposal.author === world.meta.player);
  for (const proposal of own) {
    // The bill touches a rule the assumption is named after, or moves an issue the problems/opinion mechanics read.
    if (proposal.changes.some(change => 'institution' in change && (assumption.id.includes(change.institution) || change.institution.includes(assumption.id.split('_')[0])))) return proposal.title;
    if (assumption.usedBy.includes('problems')) {
      const impact = changeImpact(world, proposal.changes);
      const words = assumption.id.split('_');
      if (Object.keys(impact.course).some(issue => words.some(word => word.length > 3 && issue.includes(word)))) return proposal.title;
    }
  }
  return null;
}

/** Every assumption of this world, the ones that touch the game now first, then by theme. */
export function assumptionViews(world: World): AssumptionView[] {
  const order: AssumptionTheme[] = ['voters', 'economy', 'housing_labour', 'institutions', 'world'];
  return Object.values(world.assumptions).map(assumption => ({
    assumption, theme: assumptionTheme(assumption), nodes: loopNodes(assumption),
    actsOn: [...new Set(assumption.usedBy.map(mechanic => MECHANIC_LABELS[mechanic] ?? mechanic))],
    changed: assumption.current !== assumption.defaultOption,
    touches: touchingBill(world, assumption),
  })).sort((a, b) => Number(!!b.touches) - Number(!!a.touches) || order.indexOf(a.theme) - order.indexOf(b.theme));
}

/** What the Game Master may do, as settings of this world (real model values, logged when changed). */
export interface GmSettings {
  /** How far its judgement may make a red line firmer (×), 1–4. */
  maxFactor: SettingDefinition | null;
  /** 1: it judges every red line a bill crosses; 0: only where it could change the decision. */
  judgeAll: SettingDefinition | null;
  /** 1: it gives new talents their convictions; 0: the rules do. */
  talents: SettingDefinition | null;
  /** The player's own moves it has translated in this game. */
  translated: number;
  /** Rules it drafted that entered the world. */
  grown: number;
}

export function gmSettings(world: World): GmSettings {
  return {
    maxFactor: settingDefinition(world, 'gm.maxFactor'),
    judgeAll: settingDefinition(world, 'gm.judgeAll'),
    talents: settingDefinition(world, 'persons.talentsByGm'),
    translated: world.log.filter(entry => entry.kind === 'intent').length,
    grown: Object.values(world.institutions).filter(institution => institution.provenance === 'generated').length,
  };
}
