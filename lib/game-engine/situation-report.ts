/**
 * What the situation does to behaviour right now (owner's rule, October 2026:
 * every behavioural parameter is "disposition × situation", and it must be
 * visible wherever it shapes play).
 *
 * A read-only projection for the "Verhalten nach Lage" view: for each value
 * the disposition, the value now and the factors that moved it. Nothing here
 * decides anything; the engine computes the same values through situation.ts
 * when actors judge bills and voters judge the government.
 */

import type { World } from '../types/world';
import { POLICY_CLUSTER_DISPLAY_NAMES } from '../types/enums';
import { capacity } from './bills';
import { directGetter, assumptionValue } from './world/fiscal';
import { coalitionClimate } from './world/legislation';
import { partyIds } from './world/model';
import { agreementBandNow, fiscalDisciplineNow, pocketbookWeight, taxIncreaseLimitNow, type Factor } from './world/situation';

export interface SituationRow {
  subject: string;
  /** The disposition, formatted. */
  base: string;
  /** The value now, formatted. */
  now: string;
  factors: Factor[];
}

export interface SituationSection {
  id: 'capacity' | 'discipline' | 'tax_limit' | 'agreement' | 'pocketbook';
  title: string;
  explanation: string;
  rows: SituationRow[];
}

const num = (value: number, digits = 2) => value.toLocaleString('de-DE', { maximumFractionDigits: digits });
const bn = (value: number) => `${num(value, 1)} Mrd. €`;
const LEVEL = { high: 'hohe Priorität', medium: 'mittlere Priorität', low: 'niedrige Priorität' } as const;

export function situationReport(world: World): SituationSection[] {
  const get = directGetter(world);
  const sections: SituationSection[] = [];
  const name = (id: string) => world.actors[id]?.displayName ?? id;

  if (world.procedures && world.meta.player) {
    const available = capacity(world);
    sections.push({
      id: 'capacity', title: 'Gestaltungskraft',
      explanation: 'Wie viele Vorhaben Ihre Regierung zugleich durch die Verfahren tragen kann. Jeder eigene Entwurf bindet einen Teil, bis er entschieden ist.',
      rows: [{ subject: 'Ihre Regierung', base: num(available.total.base, 0), now: `${num(available.total.value, 0)} (frei ${num(available.free, 0)})`, factors: available.total.factors }],
    });
  }

  const parties = partyIds(world);
  if (world.fiscal) {
    const discipline = parties
      .map(id => ({ id, value: fiscalDisciplineNow(world, world.actors[id], get) }))
      .filter(entry => entry.value.base > 0);
    if (discipline.length) sections.push({
      id: 'discipline', title: 'Haushaltsdisziplin',
      explanation: 'Wie streng eine Partei Gegenfinanzierung innerhalb der Schuldenbremse verlangt (Gewicht, höher = strenger): Grundhaltung aus Programm und Regierungspraxis, verändert durch Haushaltsdruck, Finanzministerium, Krise und Wahlkalender.',
      rows: discipline.map(({ id, value }) => ({ subject: name(id), base: num(value.base), now: num(value.value), factors: value.factors })),
    });

    const gdp = get('macro.gdp');
    const limits = parties.flatMap(id => {
      const value = taxIncreaseLimitNow(world, world.actors[id], get);
      return value ? [{ id, value }] : [];
    });
    if (limits.length) sections.push({
      id: 'tax_limit', title: 'Toleranz für Steuererhöhungen',
      explanation: 'Wie viel zusätzliche Steuer pro Gesetz eine Partei mitträgt, bevor sie es als Bruch ihres Versprechens blockiert: weiter bei einer Lücke unter der Schuldenbremse und in der Krise, enger vor der Wahl.',
      rows: limits.map(({ id, value }) => ({
        subject: name(id),
        base: `${num(value.base)} % des BIP (${bn(value.base / 100 * gdp)})`,
        now: `${num(value.value)} % des BIP (${bn(value.value / 100 * gdp)})`,
        factors: value.factors,
      })),
    });
  }

  const partner = world.meta.partner;
  const priorities = Object.entries(world.meta.agreement ?? {}).flatMap(([cluster, priority]) => priority ? [{ cluster, priority }] : []);
  if (partner && world.meta.player && priorities.length) {
    const climate = coalitionClimate(world, partner, world.meta.player, get);
    sections.push({
      id: 'agreement', title: 'Reichweite des Koalitionsvertrags',
      explanation: `Wie weit ein Entwurf die Politik eines Feldes verschieben darf und für ${name(partner)} noch als vereinbart gilt (Punkte auf der Politikskala 0–100): weiter in gutem Klima und nach Zugeständnissen, enger nach Streit und vor der Wahl.`,
      rows: priorities.map(({ cluster, priority }) => {
        const band = agreementBandNow(world, priority.level, { goodwill: climate.goodwill, reciprocity: 2 * climate.remembered });
        return {
          subject: `${POLICY_CLUSTER_DISPLAY_NAMES[cluster] ?? cluster} (${LEVEL[priority.level]}, ${name(priority.owningParty)})`,
          base: `±${num(band.base * 100, 0)}`, now: `±${num(band.value * 100, 0)}`, factors: band.factors,
        };
      }),
    });
  }

  if (world.assumptions.pocketbook_voting) {
    const level = assumptionValue(world, 'pocketbook_voting');
    const segments = Object.values(world.actors).filter(actor => actor.kind === 'voter_segment' && actor.household && world.variables[`incomeShare.${actor.id}`] !== undefined);
    if (segments.length) sections.push({
      id: 'pocketbook', title: 'Gewicht des eigenen Geldbeutels',
      explanation: 'Wie stark eine Wählergruppe die Regierung an der Veränderung ihres Haushaltseinkommens misst: die gewählte Annahme, stärker bei knappem Budget, bei Verlusten, bei hoher Teuerung und vor der Wahl.',
      rows: segments.map(segment => {
        const weight = pocketbookWeight(world, segment, level, get(`incomeShare.${segment.id}`), get);
        return { subject: segment.displayName, base: num(weight.base, 1), now: num(weight.value, 1), factors: weight.factors };
      }),
    });
  }

  return sections;
}
