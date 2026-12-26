import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import type { World, WorldChange } from '@/lib/types/world';
import { FREIGHT_CITIES, freightSite, freightProjection } from '@/lib/game-engine/world/freight';

/** The workshop and the site always compare against the same starting assets. */
export function FreightComparison({ world, changes, months }: { world: World; changes: WorldChange[]; months: number }) {
  const t = useTranslations('Freight');
  const baseline = useMemo(() => freightProjection(world, [], months), [world, months]);
  const projection = useMemo(() => freightProjection(world, changes, months), [world, changes, months]);
  if (!baseline || !projection) return null;
  return (
    <div className="rounded-xl border border-border p-3 text-sm">
      <table className="w-full text-right tabular-nums">
        <caption className="pb-2 text-left font-semibold">{t('comparison', { months })}</caption>
        <thead className="text-xs text-muted-foreground"><tr>
          <th className="text-left">{t('site')}</th><th>{t('without')}</th><th>{t('with')}</th>
        </tr></thead>
        <tbody>
          {FREIGHT_CITIES.map(city => <tr key={city}>
            <th className="py-1 text-left font-medium">{city === 'duisburg' ? 'Duisburg' : 'Leipzig'}</th>
            {[baseline, projection].map((ledger, index) => {
              const site = freightSite(ledger, city);
              return <td key={index} className={index ? 'font-bold text-primary' : ''}>
                {t('progress', { n: Math.floor(site.progress * 100) })}{site.status === 'refused' && <span className="block text-xs">{t('refusal')}</span>}
              </td>;
            })}
          </tr>)}
        </tbody>
      </table>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t('conditional')}</p>
    </div>
  );
}
