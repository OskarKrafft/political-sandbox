import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { World } from '@/lib/types/world';
import type { BillDraft } from '@/lib/game-engine/bills';
import { investmentView } from '@/lib/game-engine/atlas-investment';
import { cn } from '@/lib/utils';

type View = NonNullable<ReturnType<typeof investmentView>>;

export function InvestmentDecision({ view, land, blocked, onWorkshop }: {
  view: View;
  land: View['lands'][number];
  blocked?: string | null;
  onWorkshop: (draft: BillDraft) => void;
}) {
  const t = useTranslations('InvestmentAtlas');
  return (
    <>
      {land.vote && view.votes && <div className="space-y-1 rounded-xl bg-muted p-3">
        <p className="text-xs">{t('today')}</p>
        <p className="font-semibold">{land.name} · {land.votes} × {t(land.vote)}</p>
        <p className="text-xs leading-relaxed">{land.landNames.join(' + ')} · {land.reason}</p>
        <p className="pt-1 font-medium tabular-nums">{t(view.objection ? 'object' : 'support', {
          count: view.objection ? view.votes.no : view.votes.yes, required: view.votes.required,
        })}</p>
      </div>}
      <button type="button" disabled={!view.draft || !!blocked} onClick={() => view.draft && onWorkshop(view.draft)}
        className="min-h-11 w-full rounded-xl bg-primary px-3 py-2 font-semibold text-primary-foreground disabled:opacity-60">
        {view.draft ? t('edit') : t('unchanged')}
      </button>
      {blocked && <p className="text-xs text-muted-foreground">{blocked}</p>}
    </>
  );
}

export function InvestmentComparison({ world, district, visit, onWorkshop, blocked }: {
  world: World;
  district?: string;
  visit: (id: string) => void;
  onWorkshop: (draft: BillDraft) => void;
  blocked?: string | null;
}) {
  const t = useTranslations('InvestmentAtlas');
  const [amount, setAmount] = useState(5);
  const city = district === '05112' ? 'nw' : district === '14713' ? 'sn' : null;
  const view = useMemo(() => city ? investmentView(world, amount) : null, [world, amount, city]);
  const land = view?.lands.find(entry => entry.id === city);
  if (!world.institutions.infrastructure_fund) return null;
  return (
    <section aria-label={t('title')} className="mb-4 space-y-3 border-b border-border pb-4 text-sm">
      <h3 className="font-semibold">{t('title')}</h3>
      <div className="flex flex-wrap gap-2">
        {([['05112', t('ruhr')], ['14713', 'Leipzig']] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={district === id} onClick={() => visit(id)}
            className={cn('min-h-11 rounded-xl px-3 text-sm font-medium', district === id ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/70')}>
            {label}
          </button>
        ))}
      </div>
      {view && land && <>
        <p className="text-xs leading-relaxed text-muted-foreground">{t('scope')}</p>
        <dl className="grid grid-cols-2 gap-3">
          {([['enacted', view.authorised], ['effective', view.effective]] as const).map(([label, amount]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{t(label)}</dt>
              <dd className="text-lg font-semibold tabular-nums">{t('amount', { amount })}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs">{t('lag', { months: view.months })} {view.provisional && t('provisional')}</p>
        <label className="block font-medium">
          <span className="flex flex-wrap justify-between gap-1">{t('target')} <b>{t('amount', { amount })}</b></span>
          <input type="range" min={view.bounds.min} max={view.bounds.max} step={1} value={amount}
            className="block h-9 w-full accent-primary" aria-valuetext={t('amount', { amount })}
            onChange={event => setAmount(event.currentTarget.valueAsNumber)} />
        </label>
        <InvestmentDecision view={view} land={land} blocked={blocked} onWorkshop={onWorkshop} />
      </>}
    </section>
  );
}
