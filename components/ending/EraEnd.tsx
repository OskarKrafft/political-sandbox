"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Award, ChevronRight, CircleMinus, CirclePlus, Minus, Newspaper } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import { eraBalance, pointsOf, type EraBalance } from '@/lib/game-engine/legacy';
import { GROUP_LABELS, TIER_LABELS, type MilestoneGroup, type MilestoneStatus } from '@/lib/game-engine/milestones';
import { recordEra } from '@/lib/era-collection';
import type { ConditionShift, RuleFate } from '@/lib/game-engine/remains';
import type { World } from '@/lib/types/world';
import { FATE_WORDS, LawRemains, fateText } from '@/components/common/LawRemains';
import { GlossaryText } from '@/components/game/GlossaryText';
import { Mark } from '@/components/common/Mark';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type SceneId = 'verdict' | 'changes' | 'whom' | 'price' | 'remains' | 'press' | 'legacy';
const SCENES: SceneId[] = ['verdict', 'changes', 'whom', 'price', 'remains', 'press', 'legacy'];

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const euros = (value: number) => `${value >= 0 ? '+' : '−'}${Math.abs(Math.round(value)).toLocaleString('de-DE')} €`;
const TIER_STYLE: Record<MilestoneStatus['tier'], string> = {
  bronze: 'bg-[color-mix(in_oklab,#b0703a_22%,var(--color-card))] text-[#8a5424] dark:text-[#e0a978]',
  silver: 'bg-[color-mix(in_oklab,#8f9aa8_26%,var(--color-card))] text-[#4f5a68] dark:text-[#c9d1db]',
  gold: 'bg-[color-mix(in_oklab,#d4a017_28%,var(--color-card))] text-[#7a5a00] dark:text-[#f3cf5c]',
};

/**
 * The end of a game as an era (December 14, 2026; vision Section 8: an honest
 * account of what changed, for whom and at what cost). Seven scenes in the
 * grammar of election night — one statement, one picture, one voice, one way
 * on: the verdict, what changed, for whom, the price, what outlasts it (L10,
 * T6), the papers, and the legacy with the moments, the milestones and a text to share. Everything is
 * read from the world (`eraBalance`); nothing is decided here.
 */
export function EraEnd({ state, onDetails, onRestart, atLegacy = false }: { state: GameState; onDetails: () => void; onRestart: () => void; /** Back from the details: open on the legacy. */ atLegacy?: boolean }) {
  const era = useMemo(() => eraBalance(state), [state]);
  const [index, setIndex] = useState(atLegacy ? SCENES.length - 1 : 0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (era && state.gameId) recordEra(state.gameId, era);
  }, [era, state.gameId]);
  useEffect(() => {
    if (!moved.current) return;
    headingRef.current?.focus({ preventScroll: true });
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [index]);
  if (!era) return null;
  const scene = SCENES[index];
  const last = index === SCENES.length - 1;
  const go = (to: number) => { moved.current = true; setIndex(Math.max(0, Math.min(SCENES.length - 1, to))); };
  const content = sceneText(era, scene);
  const nextLabel: Record<SceneId, string> = { verdict: 'Was sich verändert hat', changes: 'Für wen', whom: 'Zu welchem Preis', price: 'Was davon bleibt', remains: 'Die Zeitungen', press: 'Dein Vermächtnis', legacy: '' };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card/90 backdrop-blur-lg">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-8 lg:px-12">
          <div className="flex min-w-0 items-center gap-3">
            <Mark className="h-5 w-9 text-foreground" />
            <span className="truncate rounded-md border border-border bg-muted px-2.5 py-1 text-xs text-muted-foreground">Deine Ära · {era.partyName} {era.from}–{era.to}</span>
          </div>
          <ThemeSwitch />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1440px] flex-1 items-start gap-6 px-4 py-6 sm:px-8 sm:py-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-center lg:gap-14 lg:px-12 lg:py-12">
        <section aria-labelledby="era-title" key={scene} className="animate-fade-in">
          <p className="flex items-center gap-2 text-sm font-semibold text-primary">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />{content.kicker}
          </p>
          <h1 id="era-title" ref={headingRef} tabIndex={-1} className="mt-3 font-display text-[clamp(2.1rem,6vw,4.2rem)] font-bold leading-[1.02] tracking-[-0.02em] outline-none">{content.title}</h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-foreground/85">{content.body}</p>
          {content.voice && (
            <figure className="mt-5 max-w-xl rounded-2xl border border-border bg-card p-4">
              <figcaption className="text-xs text-muted-foreground">{content.voice.by}</figcaption>
              <blockquote className="mt-1 text-base">{content.voice.text}</blockquote>
            </figure>
          )}
        </section>

        <div key={`${scene}-picture`} className="min-w-0 animate-fade-in rounded-[28px] border border-border bg-card p-5 shadow-[0_1px_2px_hsl(220_25%_12%/0.04),0_12px_40px_-12px_hsl(220_25%_12%/0.12)] sm:p-8">
          {scene === 'verdict' && <Verdict era={era} />}
          {scene === 'changes' && <Changes era={era} />}
          {scene === 'whom' && <ForWhom era={era} />}
          {scene === 'price' && <Price era={era} />}
          {scene === 'remains' && state.world && <Remains era={era} world={state.world} />}
          {scene === 'press' && <Press era={era} />}
          {scene === 'legacy' && <Legacy era={era} onDetails={onDetails} onRestart={onRestart} />}
        </div>
      </main>

      <footer className="sticky bottom-0 border-t border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex w-full min-w-0 max-w-[1440px] items-center gap-2 px-4 py-3 sm:px-8 lg:px-12">
          <div role="img" aria-label={`Szene ${index + 1} von ${SCENES.length}`} className="flex gap-1.5">
            {SCENES.map((id, at) => <span key={id} className={cn('h-1.5 w-3 rounded-full sm:w-4', at <= index ? 'bg-primary' : 'bg-border')} />)}
          </div>
          <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
            {index > 0 && <Button variant="ghost" className="h-11 gap-1.5 px-3" onClick={() => go(index - 1)}><ArrowLeft className="h-4 w-4" aria-hidden="true" /><span className="sr-only sm:not-sr-only">Zurück</span></Button>}
            {!last && index < SCENES.length - 2 && <Button variant="ghost" className="hidden h-11 px-3 sm:inline-flex" onClick={() => go(SCENES.length - 1)}>Überspringen</Button>}
            {last
              ? <Button size="lg" className="h-11" onClick={onDetails}>Alle Details</Button>
              : <Button size="lg" className="group h-11 min-w-0 gap-1 px-5" onClick={() => go(index + 1)}><span className="max-w-[13rem] truncate sm:max-w-none">{nextLabel[scene]}</span><ChevronRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" /></Button>}
          </div>
        </div>
      </footer>
    </div>
  );
}

const ENDING_WORDS: Record<EraBalance['ending'], string> = {
  election: 'Nach der Wahl hast du abgegeben.',
  resignation: 'Du bist mitten in der Legislatur abgetreten.',
  party_revolt: 'Deine Partei hat dir die Führung genommen.',
  coalition_collapse: 'Die Koalition ist zerbrochen.',
  ongoing: 'Du bist noch im Amt.',
};

/** Each scene's statement and voice, from the era's facts. */
function sceneText(era: EraBalance, scene: SceneId): { kicker: string; title: string; body: string; voice?: { by: string; text: string } } {
  const years = Math.max(1, Math.round(era.months / 12));
  switch (scene) {
    case 'verdict': return {
      kicker: `${era.partyName} · ${era.from}–${era.to} · ${years} ${years === 1 ? 'Jahr' : 'Jahre'}`,
      title: era.archetype.title,
      body: `${era.archetype.line} ${ENDING_WORDS[era.ending]}`,
      voice: { by: 'Das Urteil der Geschichte', text: era.rank.line },
    };
    case 'changes': {
      const own = era.changes.filter(change => change.by === 'player').length;
      return {
        kicker: 'Was sich verändert hat',
        title: era.changesTotal === 0 ? 'Alles wie 2025.' : `${era.changesTotal} ${era.changesTotal === 1 ? 'Regel steht' : 'Regeln stehen'} anders als 2025.`,
        body: era.changesTotal === 0 ? 'Keine Regel steht am Ende anders als zu Beginn. Auch das ist eine Bilanz.'
          : own ? 'Die größten Veränderungen zuerst – die deiner Gesetze vorn. Gemessen am Spielraum, den die Regel hat.' : 'Verändert haben andere: die Regierung, der Partner, Notlagen.',
      };
    }
    case 'whom': {
      const winner = era.winners[0];
      const loser = era.losers[0];
      return {
        kicker: 'Für wen',
        title: winner && loser ? `${shortLabel(winner.label)} vorn, ${shortLabel(loser.label)} hinten.` : winner ? `Mehr im Monat für ${shortLabel(winner.label)}.` : loser ? `Weniger für ${shortLabel(loser.label)}.` : 'Kaum ein Unterschied im Geldbeutel.',
        body: 'Netto pro Haushalt und Monat gegenüber den Regeln von 2025 – berechnet aus Steuern, Abgaben, Löhnen, Mieten und Leistungen, die sich verändert haben.',
      };
    }
    case 'price': {
      const costs = era.price.filter(line => line.tone === 'cost').length;
      return {
        kicker: 'Zu welchem Preis',
        title: costs === 0 ? 'Fast ohne Rechnung.' : costs >= 4 ? 'Es hatte seinen Preis.' : 'Nicht umsonst.',
        body: 'Was die Jahre gekostet haben – und wo sie etwas gespart haben. Ehrlich, aus den Zahlen der Welt.',
      };
    }
    case 'remains': {
      const { laws } = era.remains;
      const standing = laws.filter(law => law.state === 'stands').length;
      return {
        kicker: 'Was davon bleibt',
        title: !laws.length ? 'Kein eigenes Gesetz.'
          : standing === laws.length ? (laws.length === 1 ? 'Dein Gesetz steht noch.' : `Alle ${laws.length} Gesetze stehen noch.`)
          : standing === 0 ? (laws.length === 1 ? 'Dein Gesetz steht nicht mehr, wie du es wolltest.' : 'Keines deiner Gesetze steht mehr, wie du es wolltest.')
          : `${standing} von ${laws.length} Gesetzen ${standing === 1 ? 'steht' : 'stehen'} noch.`,
        body: laws.length ? 'Ein Gesetz kann fallen und trotzdem etwas hinterlassen: Wohnungen, Mitglieder, neue Mehrheiten. Und es kann in Kraft bleiben, ohne viel zu verändern.' : era.remains.shifts.length ? 'Die Verhältnisse haben sich trotzdem bewegt.' : 'Und an den Verhältnissen hat sich kaum etwas verschoben.',
      };
    }
    case 'press': return {
      kicker: 'Was die Zeitungen schreiben',
      title: 'Am Tag danach.',
      body: 'Drei Blätter, drei Blicke auf dieselben Jahre. Die Schlagzeilen sind erfunden, die Zahlen darin nicht.',
    };
    case 'legacy': return {
      kicker: 'Dein Vermächtnis',
      title: `${era.milestones.filter(status => status.done).length} von ${era.milestones.length} Meilensteinen.`,
      body: era.next ? `${era.points} Punkte: ${era.rank.title}. Bis „${era.next.title}“ hätten ${era.next.min - era.points} gefehlt.` : `${era.points} Punkte: ${era.rank.title}. Höher geht es nicht.`,
      voice: { by: 'Nächstes Mal', text: nextTime(era) },
    };
  }
}

const shortLabel = (label: string) => label.split(' & ')[0];

/** What another game could try: the closest gold milestone not reached. */
function nextTime(era: EraBalance): string {
  const open = era.milestones.filter(status => !status.done).sort((a, b) => b.progress - a.progress || pointsOf(b) - pointsOf(a));
  const target = open.find(status => status.tier === 'gold') ?? open[0];
  return target ? `„${target.title}“: ${target.description}` : 'Du hast alles gesehen, was diese Welt kennt. Spiel eine andere Partei.';
}

function Verdict({ era }: { era: EraBalance }) {
  const span = era.next ? era.next.min - era.rank.min : 1;
  const into = era.next ? (era.points - era.rank.min) / span : 1;
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary/12 text-primary"><Award className="h-10 w-10" aria-hidden="true" /></div>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">Urteil</p>
          <p className="font-display text-3xl font-bold leading-tight sm:text-4xl">{era.rank.title}</p>
        </div>
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <CountUp value={era.points} className="font-numeric text-5xl font-black leading-none" label="Punkte" />
          <span className="text-muted-foreground">{era.next ? `nächster Rang: ${era.next.title} ab ${era.next.min}` : 'höchster Rang'}</span>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${Math.round(Math.max(0.04, Math.min(1, into)) * 100)}%` }} />
        </div>
      </div>
      <dl className={cn('grid gap-3', era.numbers.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4')}>
        {era.numbers.map(number => (
          <div key={number.label} className="rounded-2xl bg-muted/60 p-3">
            <dd className="font-numeric text-3xl font-bold leading-none">{number.value}</dd>
            <dt className="mt-1 text-xs text-muted-foreground">{number.label}</dt>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground">
        {era.monthsGoverning > 0 ? `${(era.monthsGoverning / 12).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Jahre in der Regierung` : 'Die ganze Zeit in der Opposition'}
        {era.monthsChancellery >= 12 ? `, davon ${Math.round(era.monthsChancellery / 12)} im Kanzleramt` : ''} · {era.terms} {era.terms === 1 ? 'Legislatur' : 'Legislaturen'}
      </p>
    </div>
  );
}

function Changes({ era }: { era: EraBalance }) {
  if (!era.changes.length) return <p className="py-12 text-center text-muted-foreground">Keine Regel steht am Ende anders als 2025.</p>;
  return (
    <div>
      <ul className="space-y-4">
        {era.changes.map(change => (
          <li key={change.id}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 font-semibold">{change.rule}</p>
              <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold', change.by === 'player' ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground')}>{change.byName ? `durch ${change.byName}` : 'ohne Gesetz'}</span>
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">{change.text}</p>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div className={cn('h-full rounded-full', change.by === 'player' ? 'bg-primary' : 'bg-muted-foreground/60')} style={{ width: `${Math.max(4, Math.round(change.share * 100))}%` }} />
            </div>
          </li>
        ))}
      </ul>
      {era.changesTotal > era.changes.length && <p className="mt-4 text-xs text-muted-foreground">und {era.changesTotal - era.changes.length} weitere – alle in den Details. Der Balken zeigt, wie weit sich die Regel in ihrem Spielraum bewegt hat.</p>}
    </div>
  );
}

function ForWhom({ era }: { era: EraBalance }) {
  const rows = [...era.winners, ...[...era.losers].reverse()];
  const largest = Math.max(1, ...rows.map(row => Math.abs(row.euros)));
  return (
    <div className="space-y-6">
      {rows.length ? (
        <ul className="space-y-2.5" aria-label="Netto pro Haushalt und Monat">
          {rows.map(row => (
            <li key={row.id} className="grid items-center gap-x-3 gap-y-0.5 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <span>{row.label}</span>
              <span className="flex items-center gap-2">
                <span className="relative h-4 flex-1 overflow-hidden rounded-sm bg-muted" aria-hidden="true">
                  <span className={cn('absolute inset-y-0 left-0 rounded-sm', row.euros >= 0 ? 'bg-success' : 'bg-destructive')} style={{ width: `${Math.max(3, Math.abs(row.euros) / largest * 100)}%` }} />
                </span>
                <span className={cn('w-20 shrink-0 text-right font-numeric font-bold', row.euros >= 0 ? 'text-success' : 'text-destructive')}>{euros(row.euros)}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="text-muted-foreground">Kein Haushalt hat am Ende spürbar mehr oder weniger.</p>}
      {(era.eased.length > 0 || era.worsened.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {era.eased.length > 0 && <div className="rounded-2xl bg-success/10 p-3"><p className="text-xs font-bold uppercase tracking-wide text-success">Entschärft</p><ul className="mt-1 space-y-1 text-sm">{era.eased.map(entry => <li key={entry.id}>{entry.label}</li>)}</ul></div>}
          {era.worsened.length > 0 && <div className="rounded-2xl bg-destructive/10 p-3"><p className="text-xs font-bold uppercase tracking-wide text-destructive">Schärfer geworden</p><ul className="mt-1 space-y-1 text-sm">{era.worsened.map(entry => <li key={entry.id}>{entry.label}</li>)}</ul></div>}
        </div>
      )}
      <p className="text-xs text-muted-foreground">Berechnet unter den Annahmen dieses Spiels – keine Prognose.</p>
    </div>
  );
}

function Price({ era }: { era: EraBalance }) {
  return (
    <ul className="space-y-3">
      {era.price.map(line => {
        const Icon = line.tone === 'cost' ? CircleMinus : line.tone === 'gain' ? CirclePlus : Minus;
        return (
          <li key={line.text} className="flex items-start gap-3 rounded-2xl border border-border p-3">
            <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', line.tone === 'cost' ? 'text-destructive' : line.tone === 'gain' ? 'text-success' : 'text-muted-foreground')} aria-label={line.tone === 'cost' ? 'Kosten' : line.tone === 'gain' ? 'Gewinn' : 'Hinweis'} />
            <span className="text-sm leading-relaxed">{line.text}</span>
          </li>
        );
      })}
    </ul>
  );
}

const FATE_STYLE: Record<RuleFate['state'], string> = { stands: 'bg-success/15 text-success', changed: 'bg-muted text-foreground', undone: 'bg-destructive/12 text-destructive' };
const SHIFT_FIELDS: Record<ConditionShift['field'], string> = { control: 'Wem die Mietwohnungen gehören', organisation: 'Wer organisiert ist', dependence: 'Wovon das Land abhängt' };
/** Laws shown before „weitere zeigen“. */
const LAWS_SHOWN = 4;

/** What became of the player's laws, each with its comparison on tap, and how the conditions of later majorities moved. */
function Remains({ era, world }: { era: EraBalance; world: World }) {
  const { laws, shifts, failed } = era.remains;
  const [all, setAll] = useState(false);
  const shown = all ? laws : laws.slice(0, LAWS_SHOWN);
  const amount = (entry: ConditionShift, value: number) => (entry.unit === 'share' ? `${Math.round(value * 100)} %` : Math.round(value).toLocaleString('de-DE'));
  return (
    <div className="space-y-7">
      {laws.length > 0 && (
        <ul aria-label="Deine Gesetze" className="space-y-4">
          {shown.map(law => (
            <li key={law.id} className="rounded-2xl border border-border p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 font-semibold leading-snug">{law.title}</p>
                <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold', FATE_STYLE[law.state])}>{FATE_WORDS[law.state]}</span>
              </div>
              <ul className="mb-3 mt-1 space-y-0.5 text-sm text-muted-foreground">
                {law.fates.map(fate => <li key={fate.id}><GlossaryText text={fate.text} />{fate.state !== 'stands' && <span className="block text-foreground">{fateText(world, fate).replace(/^./, letter => letter.toUpperCase())}</span>}</li>)}
              </ul>
              <LawRemains world={world} law={law.id} />
            </li>
          ))}
          {laws.length > shown.length && <li><Button variant="ghost" size="sm" onClick={() => setAll(true)}>{laws.length - shown.length} weitere zeigen</Button></li>}
        </ul>
      )}
      {shifts.length > 0 && (
        <section aria-label="Die Verhältnisse seit 2025">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">Seit 2025, gleich durch wen</h2>
          {(Object.keys(SHIFT_FIELDS) as ConditionShift['field'][]).filter(field => shifts.some(entry => entry.field === field)).map(field => (
            <div key={field} className="mt-3">
              <p className="text-xs font-semibold text-muted-foreground">{SHIFT_FIELDS[field]}{field === 'dependence' ? '' : ' (Tausend)'}</p>
              <ul className="mt-1 space-y-1.5 text-sm">
                {shifts.filter(entry => entry.field === field).map(entry => (
                  <li key={entry.id} className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0">{entry.label}</span>
                    <span className="shrink-0 font-numeric"><span className="text-muted-foreground">{amount(entry, entry.from)} → </span><span className="font-bold">{amount(entry, entry.to)}</span></span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
      {failed.length > 0 && (
        <section aria-label="Gescheitert und heute">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">Was damals scheiterte</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {failed.map(bill => <li key={bill.id} className="flex items-baseline justify-between gap-3"><span className="min-w-0">{bill.title}</span><span className={cn('shrink-0 text-right font-semibold', bill.passes ? 'text-success' : 'text-muted-foreground')}>{bill.passes ? 'hätte heute eine Mehrheit' : 'heute auch nicht'}</span></li>)}
          </ul>
        </section>
      )}
      {!laws.length && !shifts.length && !failed.length && <p className="py-12 text-center text-muted-foreground">Eigentum, Organisationen und Abhängigkeiten stehen da, wo sie 2025 standen.</p>}
      {laws.length > 0 && <p className="text-xs text-muted-foreground">Hier steht, was sich verändert hat. Was Wählerinnen und Wähler dir dafür anrechnen, steht getrennt davon in den Details unter „Deine Bilanz“.</p>}
    </div>
  );
}

const MASTHEAD: Record<string, string> = {
  BILD: 'bg-[#d40000] text-white font-black tracking-tight',
  taz: 'bg-foreground text-background font-bold lowercase',
  FAZ: 'bg-card text-foreground font-display font-semibold border-b border-border',
};

function Press({ era }: { era: EraBalance }) {
  return (
    <div className="space-y-4">
      {era.voices.map(voice => (
        <article key={voice.paper} className="overflow-hidden rounded-2xl border border-border">
          <p className={cn('px-4 py-1.5 text-sm', MASTHEAD[voice.paper])}>{voice.paper === 'FAZ' ? 'Frankfurter Allgemeine' : voice.paper}</p>
          <p className={cn('px-4 py-3 leading-snug', voice.paper === 'BILD' ? 'text-xl font-black' : voice.paper === 'FAZ' ? 'font-display text-xl' : 'text-lg font-semibold')}>{voice.headline}</p>
        </article>
      ))}
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Newspaper className="h-3.5 w-3.5" aria-hidden="true" />Erfundene Schlagzeilen · Spiel. Die Zahlen darin hat die Welt berechnet.</p>
    </div>
  );
}

function Legacy({ era, onDetails, onRestart }: { era: EraBalance; onDetails: () => void; onRestart: () => void }) {
  const groups = useMemo(() => {
    const by = new Map<MilestoneGroup, MilestoneStatus[]>();
    for (const status of era.milestones) by.set(status.group, [...(by.get(status.group) ?? []), status]);
    return [...by.entries()];
  }, [era.milestones]);
  return (
    <div className="space-y-6">
      {era.moments.length > 0 && (
        <section aria-label="Die Momente deiner Ära">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">Die Momente</h2>
          <ol className="mt-3 space-y-2 border-l-2 border-primary/30 pl-4">
            {era.moments.slice(0, 10).map((moment, at) => (
              <li key={`${moment.round}-${at}`} className="text-sm">
                <span className="text-xs text-muted-foreground">{moment.when}</span>{' '}
                <span className={cn(moment.tier === 'gold' && 'font-semibold')}>{moment.text}</span>
                {moment.tier && <span className={cn('ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold', TIER_STYLE[moment.tier])}>{TIER_LABELS[moment.tier]}</span>}
              </li>
            ))}
            {era.moments.length > 10 && <li className="text-xs text-muted-foreground">… und {era.moments.length - 10} weitere</li>}
          </ol>
        </section>
      )}
      <section aria-label="Meilensteine">
        <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">Meilensteine</h2>
        <div className="mt-3 space-y-3">
          {groups.map(([group, statuses]) => (
            <div key={group}>
              <p className="text-xs font-semibold text-muted-foreground">{GROUP_LABELS[group]}</p>
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {statuses.map(status => (
                  <li key={status.id} title={`${status.description} ${status.done ? '' : `– ${status.hint}`}`}
                    className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', status.done ? TIER_STYLE[status.tier] : 'bg-muted text-muted-foreground/70')}>
                    {status.done ? '★ ' : ''}{status.title}<span className="sr-only">{status.done ? ` (erreicht, ${TIER_LABELS[status.tier]})` : ' (nicht erreicht)'}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <section aria-label="Teilen" className="rounded-2xl bg-muted/60 p-4">
        <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">{era.share}</pre>
        <div className="mt-3 flex flex-wrap gap-2">
          <ShareEra text={era.share} />
          <Button variant="outline" size="lg" onClick={onRestart}>Neues Spiel</Button>
          <Button variant="ghost" size="lg" onClick={onDetails}>Alle Details</Button>
        </div>
      </section>
    </div>
  );
}

function ShareEra({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const share = async () => {
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    try {
      if (typeof navigator !== 'undefined' && navigator.share) { await navigator.share({ title: 'Mehrheiten · Meine Ära', text, url }); return; }
      await navigator.clipboard.writeText(`${text}\n${url}`.trim());
      setState('copied');
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') setState('failed');
    }
  };
  return <Button size="lg" onClick={() => void share()} aria-live="polite">{state === 'copied' ? 'Kopiert – jetzt einfügen' : state === 'failed' ? 'Teilen ging nicht' : 'Ära teilen'}</Button>;
}

/** Counts up to the value (vision 9.2), at once with reduced motion. */
function CountUp({ value, className, label }: { value: number; className?: string; label: string }) {
  const still = reducedMotion();
  const [shown, setShown] = useState(still ? value : 0);
  useEffect(() => {
    if (still) return;
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / 1100);
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, still]);
  return <p className={className} aria-label={`${value} ${label}`}>{shown}<span className="ml-1.5 text-base font-semibold text-muted-foreground">{label}</span></p>;
}
