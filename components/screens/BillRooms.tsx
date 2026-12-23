"use client";

/**
 * A bill's way through its rooms (owner, December 22, 2026: "kreativere und interaktivere Darstellungen"): each stage
 * of the procedure is a door on the track, and behind it stand those who decide there. The Bundestag's members run to
 * their side as on the start page, the Länder vote on the map, the partners stand with their reason. A stage behind
 * the bill shows how it went (its record), one ahead how it would go today (`previewEveryStage`: as if the bill had
 * come this far). A view: no number here is the screen's own.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ActorId, ActorVote, Proposal, StageRecord, World } from '@/lib/types/world';
import { PARTY_COLORS } from '@/lib/types/enums';
import { previewEveryStage, voteRound, type previewProcedure } from '@/lib/game-engine/world/legislation';
import { findPerson } from '@/lib/game-engine/world/persons';
import { landsView } from '@/lib/game-engine/laender-view';
import { monthLabel } from '@/lib/game-engine/world/fiscal';
import { GlossaryText } from '@/components/game/GlossaryText';
import { GermanyMap } from '@/components/map/GermanyMap';
import { Figure } from '@/components/common/Figure';
import { VoteCrowd } from '@/components/landing/VoteCrowd';
import { useWalk, WalkSlider } from '@/components/landing/WalkSlider';
import { crowdColumns, type Side } from '@/components/landing/crowd';
import { StageTrack } from './PlansScreen';
import { useCountUp } from '@/lib/motion';
import { cn } from '@/lib/utils';

type Votes = NonNullable<StageRecord['votes']>;
/** The chamber from the president's chair: left to right. */
const SEATING = ['LINKE', 'BSW', 'SPD', 'GRUNE', 'SSW', 'CDU', 'FDP', 'AFD'];
const WORD: Record<Side, string> = { yes: 'Ja', abstain: 'Enthaltung', no: 'Nein' };

export function BillRooms({ world, proposal, preview }: { world: World; proposal: Proposal; preview: ReturnType<typeof previewProcedure> }) {
  const [open, setOpen] = useState<number | null>(null);
  // A decided bill has only its record: no vote is imagined for a law in force or a draft that failed.
  const today = useMemo(() => (proposal.status === 'pending' ? previewEveryStage(world, proposal) : []), [world, proposal]);
  const at = open ?? proposal.stage;
  // The last word counts: after a mediation the Bundesrat has voted twice.
  const past = proposal.record.filter(entry => entry.stage === at).at(-1);
  const record = past ?? today.find(entry => entry.stage === at);
  const stage = world.procedures?.[proposal.procedure]?.stages[at];
  // An opposition motion rarely finds a majority: the votes it lacks are a fact here, not a warning (its card reads the wedge).
  const motion = !(world.meta.governingParties as string[]).includes(proposal.author);
  return (
    <div>
      <StageTrack world={world} proposal={proposal} preview={preview} open={at} onOpen={setOpen} />
      {stage && !record && <p className="mt-3 rounded-xl bg-background/60 p-4 text-sm text-muted-foreground">{stage.label}: So weit kam der Entwurf nicht.</p>}
      {stage && record && (
        <div key={at} role="region" aria-label={stage.label} className="tab-in mt-3 rounded-xl bg-background/60 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <p className="font-semibold">{stage.label}</p>
            <p className="text-xs text-muted-foreground">{past ? `So ging es aus, ${monthLabel(world, voteRound(past))}` : 'Würde heute abgestimmt'}</p>
          </div>
          <Room world={world} record={record} title={proposal.title} objection={stage.rule === 'objection'} calm={motion} />
        </div>
      )}
    </div>
  );
}

function Room({ world, record, title, objection, calm = false }: { world: World; record: StageRecord; title: string; /** The Länder vote on an objection: the no votes count, not the yes votes. */ objection: boolean; /** Missing votes without the warning colour (an opposition motion). */ calm?: boolean }) {
  const votes = record.votes;
  if (votes && record.kind === 'bundestag') return <Chamber world={world} votes={votes} calm={calm} />;
  if (votes && record.kind === 'bundesrat') return (
    <div className="grid items-center gap-x-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,240px)]">
      <div>
        {objection
          ? <p className={cn('mt-1 text-lg font-semibold', votes.no < votes.required ? 'text-success' : 'text-warning')}>{votes.no < votes.required ? 'Kein Einspruch' : 'Einspruch'}: {votes.no} Nein, nötig wären {votes.required}.</p>
          : <Verdict votes={votes} passed={record.passed} calm={calm} />}
        <Measure votes={votes} objection={objection} />
      </div>
      <GermanyMap className="mx-auto mt-2 w-full max-w-[230px] sm:row-span-2" lands={landsView(world, record)} mode="vote" label={`Bundesrat: ${title}`} />
      <div>
        <p className="mt-3 text-sm text-muted-foreground"><GlossaryText text={record.note} /></p>
      </div>
    </div>
  );
  const voices = Object.entries(votes?.byActor ?? {});
  return (
    <>
      {voices.length > 0 && voices.length <= 6 && (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {voices.map(([actor, vote], index) => (
            <li key={actor} className="flex items-end gap-3">
              <span className="figure-hop shrink-0" style={{ animationDelay: `${index * 120}ms` }}><Figure color={colourOf(world, actor)} open={vote.vote !== 'yes'} className="h-14" /></span>
              <span className="min-w-0 pb-0.5 text-sm leading-snug"><span className="font-semibold">{nameOf(world, actor)}: <span className={tone(vote.vote)}>{WORD[vote.vote]}</span></span><span className="block text-xs text-muted-foreground"><GlossaryText text={vote.reason} /></span></span>
            </li>
          ))}
        </ul>
      )}
      <p className={cn('mt-3 text-sm', record.passed ? 'text-muted-foreground' : 'text-warning')}><GlossaryText text={record.note} /></p>
    </>
  );
}

/** The Bundestag: every member a figure, who walk to their side once the room is on screen, and back again by hand. */
function Chamber({ world, votes, calm = false }: { world: World; votes: Votes; calm?: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const { walk, send, push, onProgress, handle } = useWalk();
  useEffect(() => {
    if (!stage.current || typeof IntersectionObserver === 'undefined') return;
    let timer = 0;
    const watch = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { watch.disconnect(); timer = window.setTimeout(() => send(1), 450); } }, { threshold: 0.6 });
    watch.observe(stage.current);
    return () => { watch.disconnect(); window.clearTimeout(timer); };
  }, [send]);
  const { groups, sides } = useMemo(() => {
    // A free vote or members who break ranks split a group: each part is counted where it stands.
    const entries = Object.entries(votes.byActor).filter(([, vote]) => vote.weight > 0).map(([actor, vote]) => ({ actor, vote, party: partyOf(world, actor) }));
    entries.sort((a, b) => SEATING.indexOf(a.party) - SEATING.indexOf(b.party));
    return {
      groups: entries.map(({ actor, vote, party }) => ({ id: actor, seats: vote.weight, token: /--[\w-]+/.exec((PARTY_COLORS as Record<string, string>)[party] ?? '')?.[0] ?? '--color-muted-foreground' })),
      sides: Object.fromEntries(entries.map(({ actor, vote }) => [actor, vote.vote])) as Record<string, Side>,
    };
  }, [votes, world]);
  const tally = useMemo(() => ({ yes: votes.yes, no: votes.no, abstain: votes.abstain }), [votes]);
  const columns = crowdColumns(tally);
  const camp = (side: Side) => <Camp world={world} side={side} count={tally[side]} voters={Object.entries(votes.byActor).filter(([, vote]) => vote.vote === side && vote.weight > 0)} />;
  return (
    <>
      <Verdict votes={votes} passed={votes.yes >= votes.required} calm={calm} />
      <div ref={stage} className="room-stage relative mt-1 h-56 border-b-[3px] border-foreground/70 sm:h-64"><VoteCrowd parties={groups} votes={sides} tally={tally} needed={votes.required} walk={walk} onProgress={onProgress} className="absolute inset-0 h-full w-full" /></div>
      <WalkSlider handle={handle} onPush={push} onSend={send} label="Abgeordnete zwischen Sitzplan und Abstimmung verschieben" seats="Sitzplan" vote="Abstimmung" />
      <div className="mt-2 grid" style={{ gridTemplateColumns: columns.map(share => `${share}fr`).join(' ') }}>
        {camp('yes')}<span />{columns.length > 3 && <>{camp('abstain')}<span /></>}{camp('no')}
      </div>
      {columns.length === 3 && tally.abstain > 0 && <p className="mt-1 text-xs text-muted-foreground">{tally.abstain} {tally.abstain === 1 ? 'Enthaltung' : 'Enthaltungen'}: {Object.entries(votes.byActor).filter(([, vote]) => vote.vote === 'abstain' && vote.weight > 0).map(([actor]) => nameOf(world, actor)).join(', ')}</p>}
    </>
  );
}

function Camp({ world, side, count, voters }: { world: World; side: Side; count: number; voters: [ActorId, ActorVote][] }) {
  const shown = useCountUp(count, 900);
  return (
    <div className="min-w-0">
      <p className="leading-none"><span className="font-numeric text-2xl font-semibold">{shown}</span> <span className={cn('text-sm font-semibold', tone(side))}>{WORD[side]}</span></p>
      <p className="mt-1 text-xs text-muted-foreground">{voters.map(([actor, vote]) => `${nameOf(world, actor)} ${vote.weight}`).join(', ')}</p>
    </div>
  );
}

/** What it comes down to: the votes missing, or that they are there. */
function Verdict({ votes, passed, calm = false }: { votes: Votes; passed: boolean; calm?: boolean }) {
  const missing = Math.max(0, votes.required - votes.yes);
  return <p className={cn('mt-1 text-lg font-semibold', passed ? 'text-success' : calm ? 'text-foreground/80' : 'text-warning')}>{passed || !missing ? `Reicht: ${votes.yes} Ja, nötig sind ${votes.required}.` : missing === 1 ? 'Es fehlt 1 Stimme.' : `Es fehlen ${missing} Stimmen.`}</p>;
}

/** The Länder's votes against the majority: filled to the yes votes (to the no votes for an objection), the line at the votes needed. */
function Measure({ votes, objection }: { votes: Votes; objection: boolean }) {
  const share = (value: number) => `${(value / votes.total) * 100}%`;
  return (
    <div className="relative mt-3 h-6" aria-hidden="true">
      <span className="absolute inset-x-0 top-1.5 h-3 rounded-sm bg-muted" />
      <span className="room-fill absolute left-0 top-1.5 h-3 rounded-sm" style={{ width: share(objection ? votes.no : votes.yes), background: objection ? 'var(--color-destructive)' : 'var(--color-success)' }} />
      <span className="absolute top-0 h-6 w-[3px] -translate-x-1/2 bg-majority" style={{ left: share(votes.required) }} />
    </div>
  );
}

const tone = (vote: Side) => (vote === 'yes' ? 'text-success' : vote === 'no' ? 'text-destructive' : 'text-muted-foreground');
/** `SPD`, `free:SPD:yes` (a free vote) or `dissent:<person>` (members who break ranks). */
function partyOf(world: World, actor: ActorId): string {
  if (actor.startsWith('free:')) return actor.split(':')[1];
  if (actor.startsWith('dissent:')) return findPerson(world, actor.slice('dissent:'.length))?.party ?? '';
  return actor;
}
function nameOf(world: World, actor: ActorId): string {
  const party = partyOf(world, actor);
  const name = world.actors[party]?.displayName ?? party;
  return actor.startsWith('dissent:') ? `${name} (weicht ab)` : name;
}
const colourOf = (world: World, actor: ActorId) => (PARTY_COLORS as Record<string, string>)[partyOf(world, actor)] ?? 'var(--color-muted-foreground)';
