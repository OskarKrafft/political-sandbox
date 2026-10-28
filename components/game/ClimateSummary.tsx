"use client";

import type { World } from '@/lib/types/world';
import { CLIMATE_LAW, hasEmissions } from '@/lib/game-engine/world/emissions';
import { calendarYear } from '@/lib/game-engine/world/fiscal';
import { cn } from '@/lib/utils';

const mt = (value: number) => Math.round(value).toLocaleString('de-DE');
const pct = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/**
 * "Klimabilanz" (October 28): the emissions the world computes — this year's
 * rate by sector, the year before as the Umweltbundesamt reported it, and the
 * projection for the next target of the Climate Protection Act with the rules
 * in force.
 */
export function ClimateSummary({ world }: { world: World }) {
  if (!hasEmissions(world)) return null;
  const v = world.variables;
  const sectors = (world.emissions?.sectors ?? []).map(sector => ({ ...sector, value: v[`emissions.${sector.id}`] ?? 0 })).sort((a, b) => b.value - a.value);
  const largest = Math.max(1, ...sectors.map(sector => sector.value));
  const law = !!world.institutions[CLIMATE_LAW];
  const gap = v['emissions.gap'];
  const year = calendarYear(world);
  return (
    <div role="region" aria-label="Klimabilanz">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">Klimabilanz</h3>
        <span className="text-xs text-muted-foreground">derzeit {mt(v['emissions.total'])} Mio. t im Jahr · {pct(v['emissions.reductionPct'])} % weniger als 1990</span>
      </div>
      <ul className="mt-2 space-y-1 text-xs">{sectors.map(sector => (
        <li key={sector.id} className="grid grid-cols-[8rem_1fr_3rem] items-center gap-2">
          <span className="text-muted-foreground truncate">{sector.label}</span>
          <span className="h-1.5 rounded-full bg-muted overflow-hidden" aria-hidden="true"><span className="block h-full bg-primary/70" style={{ width: `${sector.value / largest * 100}%` }} /></span>
          <span className="tabular-nums text-right">{mt(sector.value)}</span>
        </li>
      ))}</ul>
      <p className="text-xs text-muted-foreground mt-2">{year - 1}: {mt(v['emissions.lastYear'])} Mio. t (Umweltbundesamt, jeweils im März).</p>
      {law && (
        <p className={cn('text-xs mt-1', gap > 0.5 ? 'text-warning' : 'text-muted-foreground')}>
          Projektion für {Math.round(v['emissions.targetYear'])} mit den geltenden Regeln: {mt(v['emissions.projection'])} Mio. t; das Klimaschutzgesetz erlaubt {mt(v['emissions.allowed'])}.
          {gap > 0.5 ? ` Es fehlen ${mt(gap)} Mio. t.` : ' Das Ziel ist erreichbar.'}
        </p>
      )}
    </div>
  );
}
