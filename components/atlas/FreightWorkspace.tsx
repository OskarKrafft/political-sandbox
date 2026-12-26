import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft, TrainFront } from 'lucide-react';
import type { FreightCity, World } from '@/lib/types/world';
import type { BillDraft } from '@/lib/game-engine/bills';
import { investmentView } from '@/lib/game-engine/atlas-investment';
import { freightOffer, freightProjection, freightSite } from '@/lib/game-engine/world/freight';
import { cn } from '@/lib/utils';
import { YardView } from './yard/YardView';
import { FreightComparison } from './FreightComparison';
import { InvestmentDecision } from './InvestmentComparison';

const choice = (active: boolean) => cn('min-h-11 rounded-xl px-2 text-sm font-medium sm:px-3',
  active ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/70');

export function SiteLinks({ visit, city }: { visit: (id: string) => void; city?: FreightCity }) {
  const t = useTranslations('Freight');
  const i = useTranslations('InvestmentAtlas');
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!city && <p className="mr-auto flex items-center gap-2 text-sm font-semibold"><TrainFront size={18} />{t('invitation')}</p>}
      <button type="button" className={choice(city === 'duisburg')} aria-pressed={city === 'duisburg'} onClick={() => visit('05112')}>{i('ruhr')}</button>
      <button type="button" className={choice(city === 'leipzig')} aria-pressed={city === 'leipzig'} onClick={() => visit('14713')}>Leipzig</button>
    </div>
  );
}

function Percent({ title, value, set, options = [], format }: {
  title: string; value: number; set: (n: number) => void; options?: number[]; format: (n: number) => string;
}) {
  const choices = new Set([value, ...options, ...Array.from({ length: 21 }, (_, i) => i * 5)]);
  return (
    <label className="block space-y-1">
      <span className="font-medium">{title}</span>
      <select value={value} className="block min-h-11 w-full rounded-xl border border-border bg-background px-2"
        onChange={event => set(Number(event.target.value))}>
        {[...choices].sort((a, b) => a - b).map(n => <option key={n} value={n}>{format(n)}</option>)}
      </select>
    </label>
  );
}

export function FreightWorkspace({ world, city, visit, back, onWorkshop, blocked, extra }: {
  world: World;
  city: FreightCity;
  visit: (id: string) => void;
  back: () => void;
  onWorkshop: (draft: BillDraft) => void;
  blocked?: string | null;
  extra: ReactNode;
}) {
  const t = useTranslations('Freight');
  const i = useTranslations('InvestmentAtlas');
  const grants = world.institutions.freight_grants.parameters;
  const [amount, setAmount] = useState(world.institutions.infrastructure_fund.parameters.bnPerYear || 5);
  const [duisburgPct, setSplit] = useState(grants.duisburgPct);
  const [grantPct, setGrant] = useState(grants.grantPct);
  const scene = useRef<HTMLDivElement>(null);
  const operator = useRef<HTMLDivElement>(null);
  const inspect = useCallback(() => {
    operator.current?.focus({ preventScroll: true });
    operator.current?.scrollIntoView?.({ block: 'center' });
  }, []);
  const [months, setMonths] = useState(0);
  const [withDraft, setWithDraft] = useState(true);
  const view = useMemo(() => investmentView(world, amount, { duisburgPct, grantPct })!, [world, amount, duisburgPct, grantPct]);
  const land = view.lands.find(entry => entry.id === (city === 'duisburg' ? 'nw' : 'sn'));
  const ledger = useMemo(() => months ? freightProjection(world, withDraft ? view.changes : [], months) : world.freight,
    [world, months, withDraft, view]);
  if (!ledger || !land) return null;
  const update = (set: (value: number) => void) => (value: number) => {
    set(value);
    setWithDraft(true);
    setMonths(months || 12);
  };
  const site = freightSite(ledger, city);
  const progress = t('progress', { n: Math.floor(site.progress * 100) });
  const phase = months ? t('preview', { months }) + ' · ' + t(withDraft ? 'with' : 'without') : t('today');
  const terms = freightOffer(world, city, grantPct);
  const money = (n: number) => t('money', { n: Math.round(n * 100) / 100 });
  return (
    <section aria-label={city === 'duisburg' ? 'Duisburg' : 'Leipzig (Stadt)'} className="min-w-0 space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <button type="button" className="flex min-h-11 items-center gap-2 font-semibold" onClick={back}><ArrowLeft size={17} />{t('back')}</button>
        <SiteLinks city={city} visit={visit} />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(310px,1fr)]">
        <div className="min-w-0 space-y-3">
          <div ref={scene} tabIndex={-1} className="scroll-mt-20 overflow-hidden rounded-2xl border border-border bg-muted/40">
            <YardView city={city} status={site.status} progress={site.progress} inspect={inspect}
              label={[t(city), phase, t(site.status), progress].join(' · ')} />
            <div className="space-y-2 p-3" aria-live="polite">
              <p className={cn('text-xs font-semibold', months > 0 && 'text-primary')}>{phase}</p>
              <div className="flex items-center justify-between gap-1 font-semibold">
                <span>{t(site.status)}</span><span className="tabular-nums">{progress}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: site.progress * 100 + '%' }} /></div>
              <p className="text-xs">{t('built', { public: money(site.public), private: money(site.private), cost: money(site.cost) })}</p>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {[0, 6, 12, 24].map(m => <button key={m} type="button" className={choice(m === months)} aria-pressed={m === months}
              onClick={() => setMonths(m)}>{m ? t('months', { m }) : t('today')}</button>)}
          </div>
          {months > 0 && <div className="grid grid-cols-2 gap-2">
            {[false, true].map(flag => <button key={String(flag)} type="button" className={choice(flag === withDraft)}
              aria-pressed={flag === withDraft} onClick={() => setWithDraft(flag)}>{t(flag ? 'with' : 'without')}</button>)}
          </div>}
          <FreightComparison world={world} changes={view.changes} months={months || 12} />
          <details className="text-xs leading-relaxed">
            <summary className="cursor-pointer py-2 font-semibold">{t('ledger')} · {phase}</summary>
            <p>{t('payments', { all: money(ledger.additional), duisburg: money(ledger.duisburg.public), leipzig: money(ledger.leipzig.public), other: money(ledger.elsewhere) })}</p>
          </details>
        </div>
        <div className="min-w-0 space-y-3 rounded-2xl border border-border p-3 sm:p-4">
          <h3 className="text-base font-semibold">{t('plan')}</h3>
          <p className="text-xs leading-relaxed text-muted-foreground">{t('scope', { approved: i('amount', { amount: view.authorised }), effective: i('amount', { amount: view.effective }), months: view.months })} {view.provisional && i('provisional')}</p>
          <label className="block font-medium">
            <span className="flex flex-wrap justify-between gap-1">{i('target')} <b>{i('amount', { amount })}</b></span>
            <input type="range" min={view.bounds.min} max={view.bounds.max} step={1} value={amount}
              className="block h-10 w-full accent-primary" aria-valuetext={i('amount', { amount })}
              onChange={event => update(setAmount)(event.currentTarget.valueAsNumber)} />
          </label>
          <Percent title={t('split', { pct: grants.pilotPct })} value={duisburgPct} set={update(setSplit)} options={[grants.duisburgPct]}
            format={n => t('shares', { a: n, b: 100 - n })} />
          <div ref={operator} tabIndex={-1} className="space-y-3 rounded-xl focus-visible:outline-primary">
            <Percent title={t('grant')} value={grantPct} set={update(setGrant)} options={[grants.grantPct, terms.minimum]}
              format={n => t('parts', { a: n, b: 100 - n })} />
            {world.freight?.[city].status !== 'open' && <div className="space-y-1 border-l-2 border-primary pl-3">
              <p className="font-semibold">{t(!grantPct ? 'noGrant' : terms.accepts ? 'accepts' : 'refused')}</p>
              <p className="text-xs leading-relaxed">{t('hurdle', { pct: terms.minimum, rate: +terms.rate.toFixed(2), margin: terms.margin })}</p>
            </div>}
            {world.freight?.[city].status !== 'open' && terms.minimum > 0 && grantPct !== terms.minimum &&
              <button type="button" className="min-h-11 w-full rounded-xl border border-primary px-2 font-semibold text-primary"
                onClick={() => {
                  update(setGrant)(terms.minimum);
                  scene.current?.focus({ preventScroll: true });
                  scene.current?.scrollIntoView?.({ block: 'start' });
                }}>{t('tryMinimum', { pct: terms.minimum })}</button>}
          </div>
          {months > 0 && withDraft && <button type="button" className="min-h-11 w-full rounded-xl bg-muted p-2 text-sm font-medium lg:hidden"
            onClick={() => { scene.current?.focus({ preventScroll: true }); scene.current?.scrollIntoView({ block: 'start' }); }}>
            ↑ {t('see', { progress, months })}
          </button>}
          <InvestmentDecision view={view} land={land} blocked={blocked} onWorkshop={onWorkshop} />
          {extra}
        </div>
      </div>
    </section>
  );
}
