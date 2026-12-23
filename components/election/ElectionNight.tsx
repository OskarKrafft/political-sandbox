"use client";

import { Portrait } from '@/components/people/Portrait';
import { ScenePhoto } from '@/components/common/ScenePhoto';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, Sparkles } from 'lucide-react';
import { landStory, nightStory, playerRole, type ElectionNight as Night, type NightVoice } from '@/lib/game-engine/election';
import type { LandView } from '@/lib/game-engine/laender-view';
import { STRONGEST_BY_LAND_2025, TURNOUT_2025 } from '@/lib/game-data/election-2025';
import { LAND_SHAPES } from '@/lib/game-data/geo/laender';
import { seatLayout } from '@/components/landing/MajorityHemicycle';
import { GermanyMap } from '@/components/map/GermanyMap';
import { FORMATION_STEPS } from '@/components/modules/coalition/CoalitionFrame';
import { Logo, Mark } from '@/components/common/Mark';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { checkGameMaster, narrate } from '@/lib/game-master-client';
import { withArticle } from '@/lib/game-engine/world/party-names';

/** Seating from the left of the chair to the right, as in the Bundestag. */
const SEATING = ['LINKE', 'BSW', 'SPD', 'GRUNE', 'SSW', 'CDU', 'FDP', 'AFD'];
const SCENE_MS = 1400;
const COUNT_FROM = 10;
const TICK_MS = 450;

type SceneId = 'countdown' | 'result' | 'seats' | 'land' | 'call';
type Answer = 'take' | 'party' | null;

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const shareText = (value: number) => `${de(value, value < 5 && value >= 4.9 ? 2 : 1)} %`;
const delta = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${de(Math.abs(value))}`;
const eased = (t: number) => 1 - (1 - t) ** 3;

/** Where a party waits for the numbers: its headquarters where the evening is known to be held there, else its party in Berlin. */
const VENUES: Record<string, string> = { SPD: 'Willy-Brandt-Haus, Berlin', CDU: 'Konrad-Adenauer-Haus, Berlin' };
const venue = (party: string, name: string | undefined) => VENUES[party] ?? `Wahlparty ${withArticle(name ?? party, 'genitive')}, Berlin`;

/** The phone on the night of 2025: the Union's candidate calls; the party writes. Fiction, like everything real people do in the game. */
const CALLER = { name: 'Konrad Berger', role: 'CDU, Kanzlerkandidat', initials: 'KB' };
const MESSAGES = [
  { from: 'Generalsekretariat', at: '18:41', text: 'Gleich beginnt die Elefantenrunde. Bitte keine Festlegungen vorher.' },
  { from: 'Jusos', at: '18:44', text: 'Opposition jetzt! (und 86 weitere Nachrichten)' },
  { from: 'Seeheimer Kreis', at: '18:45', text: 'Verantwortung heißt regieren. Ruf an, wenn du kannst.' },
  { from: 'Mama', at: '18:46', text: 'Kopf hoch. Du warst gut im Fernsehen.' },
];

interface Scene { kicker: string; title: string; body: string; voice: NightVoice & { model?: string } }

/**
 * Election night in scenes (owner, October 15: "best of both worlds" — the
 * design canvas's story on the game's numbers). Each scene is one statement,
 * one picture, one voice and one way on: the countdown, the result, the
 * seats, on the 2025 night the Länder and the phone call that leads into the
 * talks. Every sentence and number comes from the result (`nightStory`), the
 * official record or the world's incompatibilities; the evening's lines run
 * as a ticker. The Game Master may speak the chief of staff's line on the
 * seats. Reduced motion starts at the result; "Überspringen" goes to the end,
 * from the countdown on (persona run 12: the way in was too long).
 */
export function ElectionNight({ night, kicker, continueLabel, onContinue, note, opening = false }: {
  night: Night;
  /** "Wahlabend" or "Wahlabend · Ende der Legislatur". */
  kicker: string;
  continueLabel: string;
  onContinue: () => void;
  /** What the numbers are (official result, or the game's normalised polls). */
  note: string;
  /** The 2025 opening: the Länder, the turnout and the call that leads into the talks. */
  opening?: boolean;
}) {
  const scenes: SceneId[] = useMemo(() => (opening ? ['countdown', 'result', 'seats', 'land', 'call'] : ['countdown', 'result', 'seats']), [opening]);
  const [index, setIndex] = useState(() => (reducedMotion() ? 1 : 0));
  const [t, setT] = useState(() => (reducedMotion() ? 1 : 0));
  const [seconds, setSeconds] = useState(COUNT_FROM);
  const [answer, setAnswer] = useState<Answer>(null);
  const [aside, setAside] = useState<{ text: string; by?: string }>({ text: night.aside });
  const scene = scenes[index];
  const story = useMemo(() => nightStory(night), [night]);
  const lands = useMemo(() => landStory(STRONGEST_BY_LAND_2025), []);
  const player = night.parties.find(party => party.id === night.player);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const go = (next: number) => {
    moved.current = true;
    setIndex(Math.max(0, Math.min(scenes.length - 1, next)));
    setAnswer(null);
  };

  // Each scene's picture builds once (columns grow, seats fill).
  useEffect(() => {
    if (reducedMotion()) { setT(1); return; }
    setT(0);
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const value = Math.min(1, (now - start) / SCENE_MS);
      setT(value);
      if (value < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [index]);

  // The last seconds before 18:00, then the first numbers.
  useEffect(() => {
    if (scene !== 'countdown') return;
    if (seconds <= 0) {
      const timer = window.setTimeout(() => go(1), 700);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => setSeconds(value => value - 1), TICK_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, seconds]);

  // A new scene is announced by moving focus to its statement.
  useEffect(() => { if (moved.current) headingRef.current?.focus(); }, [index, answer]);

  // The chief of staff, from the Game Master when one answers (text only, checked against the evening's numbers).
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    let alive = true;
    void (async () => {
      if (!(await checkGameMaster())) return;
      const answer = await narrate({
        occasion: 'election', month: night.date, facts: [...night.lines, ...night.majorities.slice(0, 4).map(entry => `Mehrheit: ${entry.names} mit ${entry.seats} von ${night.totalSeats} Sitzen`)],
        // What the numbers mean for the player's party, so that her line says it (persona quick check, December 23).
        standing: player ? `${player.name}: ${shareText(player.share)}, ${player.seats} Sitze; Mehrheit ab ${night.majority} Sitzen. ${playerRole(night)}`.trim() : `Mehrheit ab ${night.majority} Sitzen`, headlines: false,
      }).catch(() => null);
      if (alive && answer?.aside) setAside({ text: answer.aside, by: answer.provenance.model });
    })();
    return () => { alive = false; };
  }, [night, player]);

  const content: Record<SceneId, Scene> = {
    countdown: {
      kicker: venue(night.player, player?.name),
      title: 'Noch zehn Sekunden.',
      // Where the party stands as the vote closes comes from the night (walk of all five parties, December 23, 2026: every
      // party waited in the Willy-Brandt-Haus with „Vier Jahre Regierung stehen zur Wahl“, the Union and the AfD too).
      body: `${night.before ? `${night.before} ` : ''}Gleich zeigen ARD und ZDF die ersten Zahlen, und die Partei schaut auf dich.`,
      voice: { by: 'Deine Büroleiterin', text: 'Die Kameras laufen schon. Bitte nicht seufzen.' },
    },
    result: { kicker: '18:00 Uhr', title: story.result.title, body: story.result.body, voice: story.result.voice },
    seats: { kicker: 'Die Sitze', title: story.seats.title, body: story.seats.body, voice: { by: 'Deine Büroleiterin', text: aside.text, model: aside.by } },
    land: {
      kicker: 'Die Länder', title: lands.title, body: lands.body,
      voice: { by: 'Deine Büroleiterin', text: 'Wer regieren will, regiert ein Land, das sehr unterschiedlich gewählt hat – und einen Bundesrat, in dem 16 Landesregierungen mitreden.' },
    },
    call: answer === 'take' ? {
      kicker: '18:48 Uhr', title: 'Er will schnell sondieren.',
      body: `${CALLER.name} will noch diese Woche sprechen. Du hast etwas, das er braucht: ${player?.seats ?? 0} Sitze. Noch.`,
      voice: { by: 'Deine Büroleiterin', text: 'Gut gemacht. Jetzt musst du nur noch deine eigene Partei überzeugen.' },
    } : answer === 'party' ? {
      kicker: '18:49 Uhr', title: 'Drei Flügel, drei Meinungen.',
      body: `Die Jusos wollen in die Opposition, der Seeheimer Kreis will regieren, die Parlamentarische Linke will erst Bedingungen. ${CALLER.name} ruft in zehn Minuten wieder an.`,
      voice: { by: 'Deine Büroleiterin', text: 'Willkommen in deiner Partei.' },
    } : {
      kicker: '18:47 Uhr', title: 'Dein Telefon klingelt.',
      body: 'Gleich beginnt die Elefantenrunde. Was du jetzt sagst, steht morgen in jeder Zeitung.',
      voice: { by: 'Deine Büroleiterin', text: 'Du musst nicht rangehen. Er wird es wieder versuchen. Er braucht dich.' },
    },
  };
  const current = content[scene];
  const last = index === scenes.length - 1;
  const clock = scene === 'countdown' ? (seconds <= 0 ? '18:00:00' : `17:59:${String(60 - seconds).padStart(2, '0')}`)
    : scene === 'result' ? '18:00' : scene === 'call' ? current.kicker.replace(' Uhr', '') : null;
  const ticker = opening ? [...night.lines, `Wahlbeteiligung ${de(TURNOUT_2025)} Prozent – so hoch wie seit der Wiedervereinigung nicht.`] : night.lines;
  const nextLabel: Record<SceneId, string> = { countdown: 'Zu den Zahlen', result: 'Sitze zeigen', seats: opening ? 'Das Land zeigen' : continueLabel, land: 'Zum Telefon', call: answer ? continueLabel : 'Rangehen' };
  const next = () => {
    if (scene === 'call' && !answer) { moved.current = true; setAnswer('take'); return; }
    if (last) { onContinue(); return; }
    go(index + 1);
  };

  return (
    <div className="relative isolate flex min-h-screen flex-col bg-background text-foreground">
      {/* The room on election night (scene photo, dimmed): the party's supporters before the big screen. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
        <ScenePhoto scene="wahlabend" tone="backdrop" priority className="opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/75 to-background/30" />
      </div>
      <header className="border-b border-border bg-card/90 backdrop-blur-lg">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8 lg:px-12">
          <div className="flex items-center gap-3">
            <Mark className="h-5 w-9 text-foreground sm:hidden" />
            <Logo className="hidden sm:inline-flex" />
            <span className="rounded-md border border-border bg-muted px-2.5 py-1 text-xs text-muted-foreground">{night.title} · {kicker}</span>
          </div>
          {opening && (
            <ol aria-label="Regierungsbildung" className="hidden items-center gap-4 text-sm lg:flex">
              {FORMATION_STEPS.map((label, step) => (
                <li key={label} aria-current={step === 0 ? 'step' : undefined} className={cn('flex items-center gap-2', step === 0 ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
                  <span className={cn('h-2 w-2 rounded-full', step === 0 ? 'bg-[var(--color-majority)]' : 'bg-border')} aria-hidden="true" />{label}
                </li>
              ))}
            </ol>
          )}
          <div className="flex items-center gap-3">
            <div className="text-right leading-tight" aria-hidden="true">
              {/* The slot stays when a scene has no time, so the header does not jump. */}
              <p className={cn('font-numeric text-xl font-bold tracking-tight sm:text-2xl', !clock && 'invisible')}>{clock ?? '00:00'}</p>
              <p className="text-xs text-muted-foreground">{night.date}</p>
            </div>
            <ThemeSwitch />
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1440px] flex-1 items-center gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14 lg:px-12 lg:py-12">
        <section aria-labelledby="scene-title" key={`${scene}-${answer ?? ''}`} className="animate-fade-in">
          <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--color-majority-ink)' }}>
            <span className="h-2 w-2 rounded-full" style={{ background: 'var(--color-majority)' }} aria-hidden="true" />{current.kicker}
          </p>
          <h1 id="scene-title" ref={headingRef} tabIndex={-1} className="mt-3 font-display text-[clamp(2.6rem,6vw,4.6rem)] font-bold leading-[0.98] tracking-[-0.02em] outline-none">{current.title}</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-foreground/85">{current.body}</p>
          <figure className="mt-6 max-w-xl rounded-2xl border border-border bg-card p-4">
            <figcaption className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{current.voice.by}</span>
              {current.voice.model && <span className="inline-flex items-center gap-1" title={`Geschrieben vom Game Master (${current.voice.model})`}><Sparkles className="h-3 w-3" aria-hidden="true" />KI</span>}
            </figcaption>
            <blockquote className="mt-1 text-base">{current.voice.text}</blockquote>
          </figure>
        </section>

        <div className="min-w-0 rounded-[28px] border border-border bg-card p-5 shadow-[0_1px_2px_hsl(220_25%_12%/0.04),0_12px_40px_-12px_hsl(220_25%_12%/0.12)] sm:p-8 lg:min-h-[560px]">
          {scene === 'countdown' && <Countdown seconds={seconds} />}
          {scene === 'result' && <Result night={night} t={eased(t)} note={note} />}
          {scene === 'seats' && <Seats night={night} t={eased(t)} options={story.seats.options} />}
          {scene === 'land' && <Lands />}
          {scene === 'call' && <Call answer={answer} />}
        </div>
      </main>

      <footer className="sticky bottom-0 border-t border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 sm:px-8 lg:px-12">
          <div className="hidden min-w-0 flex-1 items-center gap-3 overflow-hidden md:flex">
            <span className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold" style={{ background: 'color-mix(in oklab, var(--color-majority) 22%, var(--color-card))', color: 'var(--color-majority-ink)' }}>Wahlabend live</span>
            <div className="min-w-0 overflow-hidden" aria-hidden="true">
              <div className="flex w-max animate-ticker gap-12 whitespace-nowrap text-sm text-muted-foreground">
                {[...ticker, ...ticker].map((line, at) => <span key={at}>{line}</span>)}
              </div>
            </div>
          </div>
          <ul aria-label="Die Lage am Wahlabend" className="sr-only">{ticker.map(line => <li key={line}>{line}</li>)}</ul>
          <div role="img" aria-label={`Szene ${index + 1} von ${scenes.length}`} className="hidden gap-1.5 sm:flex">
            {scenes.map((id, at) => <span key={id} className={cn('h-1.5 w-4 rounded-full', at <= index ? 'bg-primary' : 'bg-border')} />)}
          </div>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            {index > 1 && <Button variant="ghost" className="h-11 gap-1.5 px-3" onClick={() => go(index - 1)}><ArrowLeft className="h-4 w-4" aria-hidden="true" /><span className="sr-only sm:not-sr-only">Zurück</span></Button>}
            {!last && <Button variant="ghost" className="h-11 px-3" onClick={() => go(scenes.length - 1)}>Überspringen</Button>}
            {scene === 'call' && !answer && <Button variant="outline" className="h-11" onClick={() => { moved.current = true; setAnswer('party'); }}>Erst die Partei hören</Button>}
            <Button size="lg" className="group h-11 gap-1" onClick={next}>{nextLabel[scene]}<ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden="true" /></Button>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Countdown({ seconds }: { seconds: number }) {
  const circumference = 2 * Math.PI * 120;
  return (
    <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-4 text-center">
      <svg viewBox="0 0 280 280" className="h-auto w-full max-w-[280px]" aria-hidden="true">
        <circle cx={140} cy={140} r={120} fill="none" stroke="var(--color-muted)" strokeWidth={10} />
        <circle cx={140} cy={140} r={120} fill="none" stroke="var(--color-majority)" strokeWidth={10} strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={circumference * (1 - seconds / COUNT_FROM)} transform="rotate(-90 140 140)" style={{ transition: `stroke-dashoffset ${TICK_MS}ms linear` }} />
        <text x={140} y={165} textAnchor="middle" className="font-numeric" style={{ fill: 'var(--color-foreground)', font: '700 92px var(--font-display), system-ui' }}>{seconds}</text>
      </svg>
      <p className="text-sm text-muted-foreground">Sekunden bis zu den ersten Zahlen</p>
    </div>
  );
}

function Result({ night, t, note }: { night: Night; t: number; note: string }) {
  const tallest = Math.max(...night.parties.map(party => party.share), 1);
  const summary = night.parties.map(party => `${party.name} ${shareText(party.share)}${party.delta !== null ? ` (${delta(party.delta)})` : ''}, ${party.seats} Sitze`).join('; ');
  const done = t >= 1;
  const bar = 230;
  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-xl font-semibold">Zweitstimmen</span>
        <span className="text-xs text-muted-foreground">Änderung zur letzten Wahl in Punkten</span>
      </figcaption>
      <div role="img" aria-label={`Ergebnis: ${summary}`} className="mt-6">
        <div className="relative hidden h-[280px] items-end gap-3 sm:flex lg:gap-5">
          {night.parties.map(party => {
            const own = party.id === night.player;
            return (
              <div key={party.id} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                <span className={cn('font-numeric text-2xl font-bold transition-opacity duration-500', done ? 'opacity-100' : 'opacity-0')} style={own ? { color: party.color } : undefined}>{de(party.share, party.share < 5 && party.share >= 4.9 ? 2 : 1)}</span>
                <div className="w-full max-w-[84px] rounded-t-md" style={{ height: `${(party.share / tallest) * bar * t}px`, background: party.color, opacity: party.out ? 0.5 : 1, outline: own ? `3px solid ${party.color}` : undefined, outlineOffset: own ? 3 : undefined }} />
              </div>
            );
          })}
          <span className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted-foreground/70" style={{ bottom: `${(5 / tallest) * bar}px` }} aria-hidden="true">
            <span className="absolute -top-4 right-0 text-[11px] text-muted-foreground">5-Prozent-Hürde</span>
          </span>
        </div>
        <div className="mt-2 hidden gap-3 border-t border-foreground/80 pt-2 sm:flex lg:gap-5">
          {night.parties.map(party => (
            <div key={party.id} className="min-w-0 flex-1 text-center">
              <p className="truncate text-sm font-semibold">{party.name}</p>
              <p className={cn('font-numeric text-xs', party.delta === null ? 'text-muted-foreground' : party.delta >= 0 ? 'text-success' : 'text-destructive')}>{party.delta === null ? 'neu' : delta(party.delta)}</p>
            </div>
          ))}
        </div>
        <ul className="space-y-2 sm:hidden">
          {night.parties.map(party => (
            <li key={party.id} className="grid grid-cols-[5.5rem_minmax(0,1fr)_3.6rem_2.6rem] items-center gap-2 text-sm">
              <span className={cn('truncate', party.id === night.player ? 'font-bold' : 'font-semibold')}>{party.name}</span>
              <span className="h-4 overflow-hidden rounded-sm bg-muted"><span className="block h-full rounded-sm" style={{ width: `${(party.share / tallest) * 100 * t}%`, background: party.color, opacity: party.out ? 0.5 : 1 }} /></span>
              <span className="font-numeric text-right font-bold">{shareText(party.share)}</span>
              <span className={cn('font-numeric text-right text-xs', party.delta === null ? 'text-muted-foreground' : party.delta >= 0 ? 'text-success' : 'text-destructive')}>{party.delta === null ? 'neu' : delta(party.delta)}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">{note}</p>
    </figure>
  );
}

const VERDICT = { majority: 'Mehrheit', short: 'zu wenig', ruled_out: 'ausgeschlossen' } as const;

function Seats({ night, t, options }: { night: Night; t: number; options: ReturnType<typeof nightStory>['seats']['options'] }) {
  const ordered = useMemo(() => [...night.parties].sort((a, b) => (SEATING.indexOf(a.id) + 99) % 99 - (SEATING.indexOf(b.id) + 99) % 99), [night.parties]);
  const seats = useMemo(() => seatLayout(night.totalSeats), [night.totalSeats]);
  const owners = useMemo(() => ordered.flatMap(party => Array<string>(party.seats).fill(party.color)), [ordered]);
  const filled = Math.round(t * owners.length);
  return (
    <figure className="space-y-5">
      <div className="relative">
        <svg viewBox="0 0 720 404" className="h-auto w-full" role="img" aria-label={`Sitzverteilung: ${ordered.filter(party => party.seats).map(party => `${party.name} ${party.seats}`).join(', ')}`}>
          {seats.map((seat, at) => <circle key={at} cx={seat.x} cy={seat.y} r={5.6} style={{ fill: at < filled ? owners[at] : 'var(--color-muted)', transition: 'fill 120ms' }} />)}
          <line x1={360} x2={360} y1={404 - 16 - 118 + 18} y2={404 - 16 - 344 - 14} stroke="var(--color-majority)" strokeWidth={2.5} strokeDasharray="5 4" />
        </svg>
        <p className="pointer-events-none absolute inset-x-0 bottom-1 text-center leading-tight" aria-hidden="true">
          <span className="block font-numeric text-5xl font-bold">{night.totalSeats}</span>
          <span className="text-sm text-muted-foreground">Sitze · Mehrheit ab {night.majority}</span>
        </p>
      </div>
      <section aria-label="Rechnerische Mehrheiten">
        <ul className="grid gap-2 sm:grid-cols-3">
          {options.map(option => (
            <li key={`${option.label}-${option.verdict}`} className={cn('flex flex-wrap items-baseline gap-x-2 rounded-xl border px-4 py-3', option.verdict === 'majority' ? 'border-ja/60 bg-ja/5' : 'border-border')}>
              <span className="font-semibold">{option.label}</span>
              <span className={cn('font-numeric text-xl font-bold', option.verdict === 'majority' ? 'text-ja' : option.verdict === 'ruled_out' ? 'text-nein' : 'text-muted-foreground')}>{option.seats}</span>
              <span className={cn('text-sm', option.verdict === 'majority' ? 'text-ja' : option.verdict === 'ruled_out' ? 'text-nein' : 'text-muted-foreground')}>{VERDICT[option.verdict]}</span>
            </li>
          ))}
        </ul>
      </section>
    </figure>
  );
}

function Lands() {
  const lands: LandView[] = useMemo(() => LAND_SHAPES.map(shape => ({
    id: shape.id, actor: `land.${shape.id}`, name: shape.name, votes: 0, government: [], names: [], landNames: [], lead: STRONGEST_BY_LAND_2025[shape.id]?.party ?? '', bloc: 'opposition' as const,
    ...(STRONGEST_BY_LAND_2025[shape.id] ? { result: STRONGEST_BY_LAND_2025[shape.id] } : {}),
  })), []);
  return (
    <div className="space-y-2">
      <GermanyMap lands={lands} mode="result" numbers={false} label="Stärkste Partei nach Zweitstimmen in den Ländern" className="[&_svg]:max-w-[380px]" />
      <p className="text-center text-xs text-muted-foreground">Stärkste Partei nach Zweitstimmen je Land (Bundeswahlleiterin; Bundeszentrale für politische Bildung).</p>
    </div>
  );
}

function Call({ answer }: { answer: Answer }) {
  return (
    <div className="grid h-full items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="mx-auto -rotate-3">
        <div className={cn('w-[250px] rounded-[38px] px-6 pb-8 pt-7 text-white shadow-2xl ring-1 ring-white/10', !answer && 'animate-phone-ring')} style={{ background: '#111826' }}
          role="img" aria-label={`${answer === 'take' ? 'Im Gespräch mit' : answer === 'party' ? 'Verpasster Anruf von' : 'Eingehender Anruf von'} ${CALLER.name}, ${CALLER.role}`}>
          <p className="text-center text-xs text-white/70">{answer === 'take' ? 'Im Gespräch' : answer === 'party' ? 'Verpasster Anruf' : 'Eingehender Anruf'}</p>
          {/* The caller's portrait: a licensed photo once `portraits.json` lists one, else the monogram. */}
          <div className="mt-7 flex justify-center"><Portrait person={{ id: 'cdu-berger', name: CALLER.name, party: 'CDU', real: true }} size="xl" /></div>
          <p className="mt-4 text-center font-display text-xl font-semibold">{CALLER.name}</p>
          <p className="text-center text-xs text-white/70">{CALLER.role}</p>
          <div className="mt-14 flex justify-around text-xs text-white/80" aria-hidden="true">
            {answer ? <span className="rounded-full bg-white/10 px-4 py-2">{answer === 'take' ? '0:42' : 'Später zurückrufen'}</span> : (
              <>
                <span className="flex flex-col items-center gap-2"><span className="h-14 w-14 rounded-full" style={{ background: '#D9414E' }} />Später</span>
                <span className="flex flex-col items-center gap-2"><span className="h-14 w-14 rounded-full" style={{ background: '#2E9E57' }} />Annehmen</span>
              </>
            )}
          </div>
        </div>
      </div>
      <ul aria-label="Nachrichten" className="space-y-2.5">
        {MESSAGES.map(message => (
          <li key={message.from} className="rounded-2xl border border-border bg-background px-4 py-3">
            <p className="flex items-baseline justify-between text-xs"><span className="font-semibold">{message.from}</span><span className="font-numeric text-muted-foreground">{message.at}</span></p>
            <p className="mt-1 text-sm">{message.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
