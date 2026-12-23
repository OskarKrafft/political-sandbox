"use client";

/**
 * What is being written, and what the player could say to it: the front pages, the outlets on their tone line, and a
 * reaction to try. „Insgesamt“ puts the same outlets where they stand over all stories about the player's side.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import type { AssignmentTask, PersonId, World } from '@/lib/types/world';
import { distanceWords, mediaClimate, pressItems, pressTopics, responders, statementLines, tryStatement, type PressItem } from '@/lib/game-engine/press-screen';
import { prefersReducedMotion } from '@/lib/motion';
import { Segmented } from '@/components/shell/primitives';
import { GmMove, Panel, ShareBar } from '../parts';
import { FrontPages } from './FrontPages';
import { Reaction, type Trial } from './Reaction';
import { ToneLine } from './ToneLine';

const TOPIC_COLORS = ['bg-primary', 'bg-muted-foreground/60', 'bg-muted-foreground/40', 'bg-muted-foreground/25'];
/** The loudest stories, and whatever the player said this month, however quiet. */
const LOUDEST = 6;

function ThemeOfWeek({ world, className }: { world: World; className?: string }) {
  const topics = pressTopics(world);
  if (!topics.length) return null;
  return (
    <section aria-label="Thema der Woche" className={className}>
      <p className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-sm"><span className="text-muted-foreground">Thema der Woche</span> <b className="font-semibold">{topics[0].label}</b></span>
        <span className="font-numeric shrink-0 text-sm font-semibold text-primary">{Math.round(topics[0].share * 100)} %</span>
      </p>
      <ShareBar className="mt-1.5" parts={topics.map((topic, index) => ({ share: topic.share, className: TOPIC_COLORS[index] ?? 'bg-muted', label: topic.label }))} />
    </section>
  );
}

export function Newsroom({ world, narrated, blocked, onAssign, onOwnMove }: {
  world: World;
  narrated: { outlet: string; text: string }[];
  blocked: string | null;
  onAssign: (person: PersonId, task: AssignmentTask) => void;
  onOwnMove: (text: string) => void;
}) {
  const now = world.meta.round;
  const items = useMemo(() => pressItems(world, narrated, 40).filter((item, index) => index < LOUDEST || (item.own && item.round === now)), [world, narrated, now]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [outlet, setOutlet] = useState<string | null>(null);
  const [scope, setScope] = useState<'story' | 'all'>('story');
  const [trial, setTrial] = useState<Trial | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  /** The stories there were when a statement went out: the new one comes to the front. */
  const [sent, setSent] = useState<string[] | null>(null);
  const fresh = sent ? items.find(entry => entry.own && !sent.includes(entry.id)) : undefined;
  const item = items.find(entry => entry.id === (chosen ?? fresh?.id)) ?? fresh ?? items[0];

  const climate = useMemo(() => mediaClimate(world), [world]);
  const issue = item?.issue && world.issues[item.issue] ? item.issue : null;
  const voices = useMemo(() => { if (!issue) return []; const { voice, expert } = responders(world, issue); return [voice, expert].filter(entry => !!entry); }, [world, issue]);
  const lines = useMemo(() => (issue ? statementLines(world, issue) : []), [world, issue]);
  const echo = useMemo(() => (trial && issue ? tryStatement(world, trial.person, issue, trial.line) : null), [world, trial, issue]);
  // A phone brings the front page and the outlets above the lines, so that they are seen to move.
  const trying = !!echo;
  useEffect(() => {
    if (trying && window.innerWidth < 640) stage.current?.scrollIntoView?.({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [trying]);
  if (!item) return (
    <>
      <Panel label="Schlagzeilen"><p className="text-sm text-muted-foreground">Gerade läuft keine Geschichte. Ein Auftritt, ein Gesetz oder ein Streit macht wieder Schlagzeilen.</p></Panel>
      <Panel label="Medienklima"><ToneLine label="Ton der Medien gegenüber deiner Seite" stands={climate} chosen={null} /></Panel>
    </>
  );

  const select = (id: string) => { setChosen(id); setOutlet(null); setTrial(null); setScope('story'); };
  const paperOf = (entry: PressItem) => (entry.id === item.id && outlet ? entry.readings.find(reading => reading.id === outlet) : undefined) ?? entry.lead;
  const pages = items.map(entry => {
    const reading = paperOf(entry);
    const tried = entry.id === item.id ? echo?.find(candidate => candidate.id === reading.id) : undefined;
    return tried ? { item: entry, reading: tried, headline: tried.headline, draft: 'Entwurf' }
      : { item: entry, reading, headline: reading.id === entry.lead.id && entry.headline ? entry.headline : reading.headline };
  });
  const attempt = (next: Trial | null) => {
    setTrial(next);
    setScope('story');
  };
  const send = () => {
    if (!trial || !issue) return;
    setSent(items.map(entry => entry.id));
    onAssign(trial.person, { kind: 'statement', issue, line: trial.line });
    setTrial(null); setChosen(null); setOutlet(null);
    stage.current?.scrollIntoView?.({ block: 'nearest', behavior: 'auto' });
  };
  const speaker = trial && world.people?.persons[trial.person]?.name.split(' ').at(-1);
  const distance = scope === 'all' ? distanceWords(world, world.meta.player) : item.distance;
  const months = (entry: PressItem) => { const age = now - entry.round; return age <= 0 ? 'diesen Monat' : `seit ${age} ${age === 1 ? 'Monat' : 'Monaten'}`; };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] xl:items-start">
      <Panel label="Schlagzeilen" className="min-w-0 space-y-4 overflow-hidden">
        <ThemeOfWeek world={world} className={echo ? 'max-sm:hidden' : undefined} />
        <div ref={stage} className="scroll-mt-16"><FrontPages pages={pages} selected={item.id} onSelect={select} months={months} /></div>
        <div>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold" aria-live="polite">{echo ? `So schreiben sie, wenn ${speaker} das sagt` : 'So schreiben sie'}</h2>
            {!echo && <Segmented label="Ton" value={scope} onChange={setScope} options={[{ value: 'story', label: 'Meldung' }, { value: 'all', label: 'Insgesamt' }]} />}
          </div>
          <ToneLine label={scope === 'all' && !echo ? 'Ton der Medien gegenüber deiner Seite' : 'Ton der Medien zu dieser Meldung'}
            stands={echo ?? (scope === 'all' ? climate : item.readings)} before={echo ? item.readings : null}
            chosen={scope === 'all' && !echo ? null : paperOf(item).id} onChoose={scope === 'all' && !echo ? undefined : setOutlet} />
          {!echo && (distance || (scope === 'story' && item.users)) && <p className="mt-2 text-xs text-muted-foreground">{[scope === 'story' ? item.users : null, distance].filter(Boolean).join(' ')}</p>}
        </div>
      </Panel>
      <Panel label="Reaktion" className="space-y-3">
        {issue && voices.length > 0 && <Reaction party={world.meta.player} voices={voices} lines={lines} trial={trial} onTry={attempt} onSend={send} waiting={blocked} />}
        <GmMove key={item.id} compact title="Eigener Zug" hint="Gastbeitrag, Hintergrund, eine Geste: in deinen Worten." onSubmit={text => onOwnMove(`Zur Meldung „${item.fact}“ (${item.issueLabel}): ${text}`)} />
      </Panel>
    </div>
  );
}
