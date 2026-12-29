"use client";

import { useMemo, useState, type ReactNode } from 'react';
import { AlertTriangle, Check, Gavel, Landmark, MessagesSquare, Plus, Scale, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GlossaryText } from '@/components/game/GlossaryText';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { cn } from '@/lib/utils';
import type { World } from '@/lib/types/world';
import { MAX_TALKS } from '@/lib/game-engine/majority';
import { buildWedge, edgePercent, partyColor, valueChip, wedgeMenu, wedgeTalks, outcomeInPlain, OUTCOME_WORDS, type WedgeBoard, type WedgeOutcome, type WedgeRule, type WedgeTalk } from '@/lib/game-engine/wedge';
import { withArticle } from '@/lib/game-engine/world/party-names';
import { SeatBar } from './MajorityBuilder';

/**
 * The wedge builder (December 14, 2026): the majority builder's opposition
 * side. In opposition a motion rarely becomes law; what it can do is split
 * the government. The player picks a rule, how far to push it and whom to
 * send to the junior partner's group — and sees at once how far the junior
 * partner is from breaking ranks, how the Bundestag would vote today and
 * what the vote would do to the coalition. The engine judges (`buildWedge`);
 * this view only arranges and animates.
 */
export interface WedgeBuilderProps {
  world: World;
  /** The kicker and the heading ("Antrag des Tages · Nr. 3", "Gewinn die SPD für deinen Antrag"). */
  kicker: string;
  title: string | ((board: WedgeBoard) => string);
  /** The lead under the heading, with the board's parties. */
  intro: (board: WedgeBoard) => ReactNode;
  actionLabel: string;
  onTable: (board: WedgeBoard, talks: WedgeTalk[]) => void;
  busy?: boolean;
  /** The daily counts points; the full game does not (the world's consequences are the result). */
  scored?: boolean;
}

export function WedgeBuilder({ world, kicker, title, intro, actionLabel, onTable, busy = false, scored = true }: WedgeBuilderProps) {
  // In the full game nothing is scored: the outcomes are said as what happens, and at „Einfach“ the want behind them as
  // a word instead of per cents of a line the player has never heard of (owner's playtest, December 27, 2026).
  const plain = useDetailLevel() === 'simple' && !scored;
  const menu = useMemo(() => wedgeMenu(world), [world]);
  const talks = useMemo(() => wedgeTalks(world), [world]);
  const [ruleId, setRuleId] = useState(menu[0]?.id ?? '');
  const rule = menu.find(entry => entry.id === ruleId) ?? menu[0];
  const [values, setValues] = useState<Record<string, number>>({});
  const value = rule ? values[rule.id] ?? rule.best : 0;
  const [chosenTalks, setChosenTalks] = useState<string[]>([]);
  const chosen = useMemo(() => talks.filter(talk => chosenTalks.includes(talk.id)), [talks, chosenTalks]);
  const board = useMemo(() => (rule ? buildWedge(world, rule, value, chosen) : null), [world, rule, value, chosen]);
  // What each talk does to the junior partner, against the motion without it.
  const talkEffects = useMemo(() => {
    if (!rule) return {};
    return Object.fromEntries(talks.map(talk => {
      const without = chosen.filter(entry => entry.id !== talk.id);
      const before = buildWedge(world, rule, value, without);
      const after = buildWedge(world, rule, value, [...without, talk].slice(-MAX_TALKS));
      return [talk.id, before && after ? talkEffect(before, after, { scored, plain }) : null];
    }));
  }, [world, rule, value, talks, chosen, scored, plain]);

  if (!rule || !board) {
    return <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">Heute findet die Opposition keinen Antrag, der die Koalition trennt: Was die SPD will, will die Union auch – oder du nicht.</p>;
  }

  return (
    // On a desktop the coalition stands beside the levers and stays in view, so each lever's pull on the junior partner
    // shows at once (as in the majority builder; second audit). On a phone: one column, the same order.
    <div className="pb-32 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-8">
      <div className="space-y-6 lg:sticky lg:top-20 lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto">
        <header className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{kicker}</p>
          <h1 className="font-display text-3xl font-black leading-[1.05] sm:text-4xl">{typeof title === 'string' ? title : title(board)}</h1>
          <p className="text-sm text-muted-foreground">{intro(board)}</p>
        </header>

        <section aria-label="Die Koalition" className="rounded-[28px] border border-border bg-card p-4 sm:p-6">
          <CoalitionRift board={board} player={world.meta.player} said={scored ? undefined : outcomeInPlain(board.outcome, board.juniorName)} />
          <EdgeMeter board={board} plain={plain} />
        </section>
      </div>

      <div className="mt-6 space-y-6 lg:mt-0">
        <section aria-labelledby="rule-title" className="space-y-3">
          <h2 id="rule-title" className="flex items-center gap-2 font-display text-lg font-bold"><Gavel className="h-5 w-5 text-primary" aria-hidden="true" />Welcher Antrag?</h2>
          <div role="radiogroup" aria-labelledby="rule-title" className="grid gap-2 sm:grid-cols-2">
            {menu.map(entry => (
              <RuleCard key={entry.id} rule={entry} selected={entry.id === rule.id} onSelect={() => setRuleId(entry.id)} today={valueChip(world, entry, entry.current)} />
            ))}
          </div>
        </section>

        <section aria-labelledby="value-title" className="space-y-2">
          <h2 id="value-title" className="flex items-center gap-2 font-display text-lg font-bold"><Scale className="h-5 w-5 text-primary" aria-hidden="true" />Wie weit gehst du?</h2>
          <p className="text-sm text-muted-foreground">{rule.measure}, heute {valueChip(world, rule, rule.current)}. Weiter lockt {withArticle(board.juniorName, 'accusative')} mehr – oder verliert deine eigenen Flügel.</p>
          <div role="radiogroup" aria-labelledby="value-title" className="flex flex-wrap gap-1.5 rounded-2xl bg-muted p-1.5">
            {rule.values.map(entry => (
              <button key={entry} type="button" role="radio" aria-checked={entry === value} onClick={() => setValues(current => ({ ...current, [rule.id]: entry }))}
                className={cn('min-w-[4.5rem] flex-1 rounded-xl px-2 py-2.5 font-numeric text-sm font-bold transition-all focus-visible:outline-2 focus-visible:outline-primary',
                  entry === value ? 'bg-card text-foreground shadow-md' : 'text-muted-foreground hover:text-foreground')}>
                {valueChip(world, rule, entry)}
              </button>
            ))}
          </div>
          {board.wingsAgainst.length > 0 && (
            <p className="flex items-start gap-1.5 text-sm font-medium text-warning"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />So weit geht dir {board.wingsAgainst.length === 1 ? 'ein eigener Flügel' : 'mehr als ein eigener Flügel'} nicht mit: {board.wingsAgainst.join(', ')}.</p>
          )}
        </section>

        {talks.length > 0 && (
          <section aria-labelledby="wedge-talks-title" className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="wedge-talks-title" className="flex items-center gap-2 font-display text-lg font-bold"><MessagesSquare className="h-5 w-5 text-primary" aria-hidden="true" />Wen schickst du zur {board.juniorName}?</h2>
              <span className="shrink-0 whitespace-nowrap font-numeric text-sm text-muted-foreground">{chosenTalks.length} von {MAX_TALKS}</span>
            </div>
            <p className="text-sm text-muted-foreground">Vor der Abstimmung redet dein Team mit Abgeordneten {withArticle(board.juniorName, 'genitive')}. {scored ? 'Ein gutes Gespräch bringt sie näher an die Bruchkante – es kostet aber Zeit und Vertrauen.' : 'Ein gutes Gespräch kann sie überzeugen.'}</p>
            <ul className="space-y-2.5">
              {talks.map(talk => (
                <li key={talk.id}>
                  <TalkButton talk={talk} junior={board.juniorName} color={partyColor(board.junior)} scored={scored} effect={talkEffects[talk.id] ?? null} selected={chosenTalks.includes(talk.id)} full={chosenTalks.length >= MAX_TALKS}
                    onToggle={() => setChosenTalks(current => (current.includes(talk.id) ? current.filter(id => id !== talk.id) : current.length >= MAX_TALKS ? current : [...current, talk.id]))} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="vote-title" className="space-y-2 rounded-[28px] border border-border bg-card p-4 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="vote-title" className="flex items-center gap-2 font-display text-lg font-bold"><Landmark className="h-5 w-5 text-primary" aria-hidden="true" />Der Bundestag heute</h2>
            <span className="shrink-0 font-numeric text-xs text-muted-foreground">{board.gate.yes} Ja, {board.gate.no} Nein</span>
          </div>
          <SeatBar gate={board.gate} />
          <p className="text-xs text-muted-foreground">{board.passes ? 'Dein Antrag hätte heute eine Mehrheit.' : 'Eine Mehrheit hat die Opposition allein nicht – darum geht es auch nicht: Es zählt, wie die Koalition abstimmt.'}</p>
        </section>

        {scored && <details className="rounded-2xl border border-border bg-card px-4 py-3 text-sm">
          <summary className="cursor-pointer font-semibold">So zählen die Punkte</summary>
          <ul className="mt-2 space-y-1">
            {board.score.lines.map((line, index) => (
              <li key={`${index}:${line.label}`} className="flex justify-between gap-3"><span className="text-muted-foreground"><GlossaryText text={line.label} /></span><span className={cn('font-numeric font-bold', line.points < 0 ? 'text-destructive' : line.points > 0 ? 'text-success' : 'text-muted-foreground')}>{signed(line.points)}</span></li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">Wechselnde Mehrheit 70, Koalitionszwang 40, eine Koalition, die steht, 0. Wird dein Antrag angenommen, 30 mehr. Ein Gespräch kostet 3, ein eigener Flügel, der nicht mitgeht, 15. Gezählt wird nach der echten Abstimmung; die Punkte ändern nichts an der Welt.</p>
        </details>}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_30px_-18px_rgb(8_15_28/0.45)] backdrop-blur-lg sm:px-6">
        <div className="mx-auto flex w-full max-w-[860px] items-center gap-3 lg:max-w-[1152px]">
          <div className="min-w-0 flex-1" aria-live="polite">
            <OutcomeLine outcome={board.outcome} junior={scored ? undefined : board.juniorName} />
            {scored
              ? <p className="font-numeric text-sm text-muted-foreground"><span className="text-lg font-black text-foreground">{signed(board.score.total)}</span> Punkte nach heutigem Stand</p>
              : <p className="line-clamp-1 text-sm text-muted-foreground">{board.motion}</p>}
          </div>
          <Button size="lg" className="h-12 shrink-0 px-6 text-base" disabled={busy} onClick={() => onTable(board, chosen)}>{actionLabel}</Button>
        </div>
      </div>
    </div>
  );
}

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A score with a typographic minus and a plus. */
export const signed = (value: number) => (value < 0 ? `−${Math.abs(value)}` : value > 0 ? `+${value}` : '0');

const OUTCOME_STYLE: Record<WedgeOutcome, { tone: string; Icon: typeof Zap }> = {
  split: { tone: 'text-success', Icon: Zap },
  bound: { tone: 'text-warning', Icon: AlertTriangle },
  holds: { tone: 'text-muted-foreground', Icon: Check },
};

/** The outcome as the daily's word for it, or, with the junior partner's name, as what happens. */
export function OutcomeLine({ outcome, junior }: { outcome: WedgeOutcome; junior?: string }) {
  const { tone, Icon } = OUTCOME_STYLE[outcome];
  return (
    <p className={cn('flex items-center gap-1.5 text-sm font-bold leading-tight', tone)}>
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{junior ? outcomeInPlain(outcome, junior) : OUTCOME_WORDS[outcome]}
    </p>
  );
}

/**
 * The coalition as two parties held by a bridge, and the player's party as
 * the wedge above it: the closer the junior partner comes to breaking ranks,
 * the deeper the wedge sits; a vote against its own wish cracks the bridge,
 * a split breaks it. Names are in the card's colour: the party colours are
 * light in the dark theme and dark in the light one (white was unreadable on
 * the CDU/CSU's light grey).
 */
export function CoalitionRift({ board, player, said }: { /** The outcome in the full game's words (default: the daily's word). */ said?: string; board: Pick<WedgeBoard, 'outcome' | 'want' | 'breakRanks' | 'chancellor' | 'chancellorName' | 'junior' | 'juniorName'>; player: string }) {
  const edge = Math.min(115, edgePercent(board));
  const split = board.outcome === 'split';
  const bound = board.outcome === 'bound';
  const depth = split ? 58 : (edge / 100) * 30;
  const swing = split ? 13 : 0;
  const move = 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1)';
  const bridge = split ? 'var(--color-success)' : bound ? 'var(--color-warning)' : 'var(--color-foreground)';
  const label = `${board.chancellorName} und ${board.juniorName}: ${said ?? OUTCOME_WORDS[board.outcome]}`;
  return (
    <svg viewBox="0 0 320 112" role="img" aria-label={label} className="mx-auto block h-auto w-full max-w-[420px]">
      <g style={{ transform: `translateY(${depth}px)`, transition: move }}>
        <polygon points="146,0 174,0 160,30" fill={partyColor(player)} stroke="var(--color-card)" strokeWidth="2" strokeLinejoin="round" />
      </g>
      <g style={{ transform: `rotate(${swing}deg)`, transformOrigin: '94px 74px', transition: move }}>
        <line x1="94" y1="74" x2={split ? 152 : 160} y2="74" stroke={bridge} strokeWidth="10" strokeLinecap="round" style={{ transition: 'stroke 400ms' }} />
      </g>
      <g style={{ transform: `rotate(${-swing}deg)`, transformOrigin: '226px 74px', transition: move }}>
        <line x1={split ? 168 : 160} y1="74" x2="226" y2="74" stroke={bridge} strokeWidth="10" strokeLinecap="round" style={{ transition: 'stroke 400ms' }} />
      </g>
      {bound && <polyline points="155,64 163,70 156,76 164,84" fill="none" stroke="var(--color-card)" strokeWidth="3" strokeLinejoin="round" />}
      <g style={{ transform: `translateX(${split ? -8 : 0}px)`, transition: move }}>
        <circle cx="60" cy="74" r="36" fill={partyColor(board.chancellor)} />
        <text x="60" y="79" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--color-card)">{board.chancellorName}</text>
      </g>
      <g style={{ transform: `translateX(${split ? 8 : 0}px)`, transition: move }}>
        <circle cx="260" cy="74" r="36" fill={partyColor(board.junior)} />
        <text x="260" y="79" textAnchor="middle" fontSize="16" fontWeight="800" fill="var(--color-card)">{board.juniorName}</text>
      </g>
    </svg>
  );
}

/**
 * The junior partner's want against the line where it breaks ranks (100 %), in its colour: the builder's meter, and the
 * motion's on Lage, where every talk moves it.
 */
export function EdgeBar({ board, className, plain = false }: { board: Pick<WedgeBoard, 'want' | 'breakRanks' | 'junior' | 'juniorName'>; className?: string; /** The line by what happens there, not by its name in the daily. */ plain?: boolean }) {
  const edge = edgePercent(board);
  const scale = 125;
  const fill = Math.min(100, (edge / scale) * 100);
  const mark = (100 / scale) * 100;
  return (
    <div className={cn('relative pb-5', className)}>
      <div className="h-3 w-full overflow-hidden rounded-full bg-muted" role="meter" aria-valuemin={0} aria-valuemax={scale} aria-valuenow={edge} aria-label={plain ? `${board.juniorName}: will das ${wish(edge)}` : `${board.juniorName}: ${edge} % der Bruchkante`}>
        <span className="block h-full rounded-full transition-[width] duration-500 ease-out" style={{ width: `${fill}%`, background: partyColor(board.junior) }} />
      </div>
      <span aria-hidden="true" className="absolute -top-1 h-5 w-0.5 rounded-full bg-foreground" style={{ left: `calc(${mark}% - 1px)` }} />
      <span aria-hidden="true" className="absolute top-5 -translate-x-1/2 whitespace-nowrap text-[11px] font-semibold text-muted-foreground" style={{ left: `${mark}%` }}>{plain ? 'stimmt mit dir' : 'Bruchkante'}</span>
    </div>
  );
}

/** How much the junior partner wants the motion, as a word: its want against the line where it breaks ranks. */
const wish = (edge: number) => (edge >= 100 ? 'unbedingt' : edge >= 70 ? 'sehr' : edge >= 35 ? 'schon' : 'kaum');

/** How close the junior partner is to voting with the opposition: 100 % is the edge where it breaks ranks. */
function EdgeMeter({ board, plain }: { board: WedgeBoard; plain: boolean }) {
  const edge = edgePercent(board);
  const junior = board.juniorName;
  const sentence = board.outcome === 'split'
    ? `${cap(withArticle(junior, 'nominative'))} stimmt mit dir – gegen ${withArticle(board.chancellorName, 'accusative')}. Die Koalition bricht bei dieser Abstimmung auseinander.`
    : board.outcome === 'bound'
      ? `${cap(withArticle(junior, 'nominative'))} will das, stimmt aber mit ${withArticle(board.chancellorName, 'dative')} dagegen${plain ? ', um die Koalition nicht zu gefährden' : `: Koalitionszwang. Noch ${Math.max(1, 100 - edge)} % bis zur Bruchkante`}.`
      : `${cap(withArticle(junior, 'dative'))} ist das nicht wichtig genug: Die Koalition stimmt geschlossen dagegen.`;
  return (
    <div className="mt-4 space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold">Wie sehr will {withArticle(junior, 'nominative')} deinen Antrag?</p>
        <p className="shrink-0 font-numeric text-sm font-bold" style={{ color: partyColor(board.junior) }}>{plain ? wish(edge) : `${edge} %`}</p>
      </div>
      <EdgeBar board={board} plain={plain} />
      <p className={cn('text-sm', OUTCOME_STYLE[board.outcome].tone === 'text-muted-foreground' ? 'text-muted-foreground' : `font-medium ${OUTCOME_STYLE[board.outcome].tone}`)}>{sentence}</p>
    </div>
  );
}

function RuleCard({ rule, selected, onSelect, today }: { rule: WedgeRule; selected: boolean; onSelect: () => void; today: string }) {
  return (
    <button type="button" role="radio" aria-checked={selected} onClick={onSelect}
      className={cn('lift flex w-full items-start gap-3 rounded-2xl border-2 bg-card p-3.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-primary',
        selected ? 'border-primary shadow-lg' : 'border-border')}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-snug">{rule.topic}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{rule.measure} · heute {today}</span>
      </span>
      <span aria-hidden="true" className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2', selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border')}>
        {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
    </button>
  );
}

/** What a talk changes, in one line: the outcome when it tips, otherwise how much closer to the edge. */
function talkEffect(before: WedgeBoard, after: WedgeBoard, { scored, plain }: { scored: boolean; plain: boolean }): string {
  if (before.outcome !== after.outcome && !scored) return `Dann: ${outcomeInPlain(after.outcome, after.juniorName)}`;
  if (before.outcome !== after.outcome) return `${OUTCOME_WORDS[before.outcome]} → ${OUTCOME_WORDS[after.outcome]}`;
  const from = edgePercent(before);
  const to = edgePercent(after);
  if (plain && to !== from) return to > from ? `Bringt ${withArticle(after.juniorName, 'accusative')} näher zu dir` : `Entfernt ${withArticle(after.juniorName, 'accusative')} von dir`;
  return to !== from ? `Bruchkante ${from} % → ${to} %` : 'Ändert heute nichts';
}

function TalkButton({ talk, junior, color, effect, scored, selected, full, onToggle }: { talk: WedgeTalk; scored: boolean; junior: string; color: string; effect: string | null; selected: boolean; full: boolean; onToggle: () => void }) {
  const idle = !effect || effect.startsWith('Ändert');
  return (
    <button type="button" aria-pressed={selected} onClick={onToggle} disabled={!selected && full}
      className={cn('lift group relative flex w-full items-stretch gap-3 overflow-hidden rounded-2xl border-2 bg-card p-3.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50',
        selected ? 'shadow-lg' : 'border-border')}
      style={selected ? { borderColor: color } : undefined}>
      <span aria-hidden="true" className="w-1.5 shrink-0 rounded-full" style={{ background: color }} />
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Gespräch mit der {junior}-Fraktion</span>
        <span className="mt-0.5 block text-sm font-semibold leading-snug">{talk.personName} <span className="font-normal text-muted-foreground">· {talk.office}</span></span>
        {effect && <span className={cn('mt-1 block text-xs font-semibold', idle ? 'text-muted-foreground' : 'text-success')}>{effect}</span>}
        {scored && <span className="mt-0.5 block text-xs text-muted-foreground"><span className="font-numeric font-bold text-destructive">−{talk.cost} Punkte</span></span>}
      </span>
      <span aria-hidden="true" className={cn('flex h-8 w-8 shrink-0 items-center justify-center self-center rounded-full border-2 transition-all', selected ? 'border-transparent text-white' : 'border-border text-muted-foreground group-hover:border-foreground/40')}
        style={selected ? { background: color } : undefined}>
        {selected ? <Check className="h-4 w-4" strokeWidth={3} /> : <Plus className="h-4 w-4" />}
      </span>
    </button>
  );
}
