"use client";

import { GlossaryText } from './GlossaryText';
import { useMemo } from 'react';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import type { Proposal, StageRecord, World } from '@/lib/types/world';
import { atStage, changeImpact, decidedRound, firstStageFor, isCourtCase, previewProcedure, remainingMonths, stagePhrase, voteRound } from '@/lib/game-engine/world/legislation';
import { distributionImpact, formatDistribution } from '@/lib/game-engine/world/distribution';
import { roundDate } from '@/lib/game-engine/Campaign';
import { findPerson, personName } from '@/lib/game-engine/world/persons';
import { isOppositionMotion } from '@/lib/game-engine/world/parties';
import { courtView } from '@/lib/game-engine/world/power';
import { mediaRules } from '@/lib/game-engine/world/broadcasting';
import { Check, Circle, CircleDot, Landmark, Megaphone, Scale, Sparkles, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { GermanyMap } from '@/components/map/GermanyMap';
import { landsView } from '@/lib/game-engine/laender-view';

const VOTE_LABELS = { yes: 'Ja', no: 'Nein', abstain: 'Enthaltung' } as const;
const RECENT = 6;

const monthLabel = (round: number) => {
  const date = roundDate(round);
  return `${date.month.toString().padStart(2, '0')}/${date.year}`;
};

/** A voter in a record: an actor, or members who broke ranks around a person (G29). */
const actorLabel = (world: World, actor: string) => {
  if (actor.startsWith('dissent:')) return `${personName(world, actor.slice(8))} und Gefolgsleute`;
  // A free vote: "SPD (frei) – dafür".
  const free = actor.match(/^free:(.+):(yes|no)$/);
  if (free) return `${world.actors[free[1]]?.displayName ?? free[1]} (frei) – ${free[2] === 'yes' ? 'dafür' : 'dagegen'}`;
  // Germany in the Council of the EU votes as its government decided; it is the world, not an actor in it.
  if (actor === 'germany') return 'Deutschland';
  return world.actors[actor]?.displayName ?? actor;
};

/** Persons who spoke for or against the bill in public, and members who announced to break ranks (G29). */
function Voices({ world, proposal }: { world: World; proposal: Proposal }) {
  const voices = proposal.voices ?? [];
  const dissent = proposal.dissent ?? [];
  if (!voices.length && !dissent.length) return null;
  const party = (id: string) => { const person = findPerson(world, id); return person ? world.actors[person.party]?.displayName ?? person.party : ''; };
  return (
    <div className="mt-2 space-y-1 text-xs" aria-label="Stimmen zum Entwurf">
      {voices.length > 0 && (
        <p className="flex items-start gap-1.5">
          <Megaphone className="w-3.5 h-3.5 mt-px shrink-0 text-muted-foreground" aria-hidden="true" />
          <span>Öffentlich: {voices.map(voice => `${personName(world, voice.person)} (${party(voice.person)}) ${voice.stance === 'for' ? 'dafür' : 'dagegen'}`).join(' · ')}</span>
        </p>
      )}
      {dissent.map(entry => (
        <p key={`${entry.person}:${entry.round}`} className="flex items-start gap-1.5 text-warning">
          <X className="w-3.5 h-3.5 mt-px shrink-0" aria-hidden="true" />
          <span>{personName(world, entry.person)} und {entry.seats > 1 ? `${entry.seats - 1} weitere Abgeordnete` : 'Abgeordnete'} der {world.actors[entry.party]?.displayName ?? entry.party} stimmen {entry.vote === 'no' ? 'mit Nein' : 'mit Ja'} ({monthLabel(entry.round)})</span>
        </p>
      ))}
    </div>
  );
}

function Votes({ world, record }: { world: World; record: StageRecord }) {
  if (!record.votes) return null;
  const rows = Object.entries(record.votes.byActor).sort((a, b) => b[1].weight - a[1].weight);
  return (
    <ul className="mt-1 space-y-0.5">
      {rows.map(([actor, vote]) => (
        <li key={actor} className="grid grid-cols-[minmax(0,10rem)_3.5rem_minmax(0,1fr)] gap-2 text-xs">
          <span className="truncate">{actorLabel(world, actor)}{record.kind !== 'coalition' && <span className="text-muted-foreground"> ({record.kind === 'member_states' || record.kind === 'council' ? `${vote.weight.toLocaleString('de-DE')} Mio.` : vote.weight})</span>}</span>
          <span className={cn(vote.vote === 'yes' ? 'text-success' : vote.vote === 'no' ? 'text-destructive' : 'text-muted-foreground')}>{VOTE_LABELS[vote.vote]}</span>
          <span className="text-muted-foreground"><GlossaryText text={vote.reason} /></span>
        </li>
      ))}
    </ul>
  );
}

function Records({ world, proposal, records }: { world: World; proposal: Proposal; records: StageRecord[] }) {
  const stages = world.procedures?.[proposal.procedure]?.stages ?? [];
  return (
    <ol className="mt-2 space-y-2">
      {records.map(record => (
        <li key={`${record.stage}:${record.round}`} className="text-xs">
          <p><span className="font-medium">{stages[record.stage]?.label ?? record.kind}</span> · {monthLabel(voteRound(record))} · {stages[record.stage]?.rule === 'suspensive'
            // A suspensive veto never stops a bill: what counts is whether it objected, and for how long.
            ? <span className={record.delay ? 'text-warning' : 'text-success'}>{record.delay ? `Einspruch: ${record.delay} ${record.delay === 1 ? 'Monat' : 'Monate'} Aufschub` : 'kein Einspruch'}</span>
            : <span className={record.passed ? 'text-success' : 'text-destructive'}>{record.passed ? 'angenommen' : 'abgelehnt'}</span>}</p>
          <p className="text-muted-foreground"><GlossaryText text={record.note} /></p>
          {record.kind === 'bundesrat' && record.votes ? (
            <div className="mt-1 grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
              <GermanyMap lands={landsView(world, record)} mode="vote" label={`Bundesrat, ${monthLabel(voteRound(record))}: ${proposal.title}`} />
              <Votes world={world} record={record} />
            </div>
          ) : <Votes world={world} record={record} />}
        </li>
      ))}
    </ol>
  );
}

/** The player's idea behind a bill and the Game Master's judgements of red lines on it (the latest per party and line). */
function GameMasterNotes({ world, proposal }: { world: World; proposal: Proposal }) {
  const level = useDetailLevel();
  const latest = [...new Map((proposal.judgements ?? []).map(entry => [`${entry.actor}:${entry.line}`, entry])).values()];
  if (!proposal.intent && !latest.length) return null;
  return (
    <div className="mt-2 space-y-1 text-xs" aria-label="Game Master">
      {proposal.intent && <p className="flex items-start gap-1.5 text-muted-foreground"><Sparkles className="w-3.5 h-3.5 mt-px shrink-0 text-primary" aria-hidden="true" /><span>Aus deiner Idee: „{proposal.intent.text}“</span></p>}
      {latest.map(entry => (
        <p key={`${entry.actor}:${entry.line}`} className="flex items-start gap-1.5">
          <Scale className="w-3.5 h-3.5 mt-px shrink-0 text-warning" aria-hidden="true" />
          <span>
            Game Master zu {world.actors[entry.actor]?.displayName ?? entry.actor}, „{entry.line}“: {level === 'simple' ? '' : `Festigkeit ×${entry.factor.toLocaleString('de-DE')} (${monthLabel(entry.round)}). `}{entry.reason}
          </span>
        </p>
      ))}
    </div>
  );
}

function PendingBill({ world, proposal }: { world: World; proposal: Proposal }) {
  const procedure = world.procedures?.[proposal.procedure];
  const preview = useMemo(() => previewProcedure(world, proposal), [world, proposal]);
  if (!procedure) return null;
  const failed = preview.find(record => !record.passed);
  const months = remainingMonths(world, proposal);
  return (
    <article className="rounded-lg border border-border p-4" aria-label={`Gesetzentwurf: ${proposal.title}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-medium">{proposal.title}</h3>
        <span className="text-xs text-muted-foreground">{months > 0 ? `Abschluss frühestens in ${months} ${months === 1 ? 'Monat' : 'Monaten'}` : 'Entscheidung diesen Monat'}</span>
      </div>
      <p className="text-xs text-muted-foreground mt-1">Entwurf: {world.actors[proposal.author]?.displayName ?? proposal.author} · {procedure.label} ({procedure.legalBasis})</p>
      <ol className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-2 text-xs" aria-label="Verfahrensstufen">
        {/* An opposition motion starts in the Bundestag: the stages it skips are not shown, and only decided stages count as passed. */}
        {procedure.stages.map((stage, index) => ({ stage, index })).filter(({ index }) => index >= firstStageFor(world, proposal.author, procedure)).map(({ stage, index }, position) => {
          const state = proposal.record.some(record => record.stage === index && record.passed) ? 'passed' : index === proposal.stage ? 'current' : 'upcoming';
          const Icon = state === 'passed' ? Check : state === 'current' ? CircleDot : Circle;
          return (
            <li key={stage.label} className="flex items-center gap-1" aria-label={`${stage.label}: ${state === 'passed' ? 'passiert' : state === 'current' ? 'in Beratung' : 'ausstehend'}`}>
              {position > 0 && <span className="text-muted-foreground" aria-hidden="true">→</span>}
              <span className={cn('flex items-center gap-1 rounded-full border px-2 py-0.5', state === 'passed' ? 'border-success/40 text-success' : state === 'current' ? 'border-primary text-primary font-medium' : 'border-border text-muted-foreground')}>
                <Icon className="w-3 h-3" aria-hidden="true" />{stage.label}
              </span>
            </li>
          );
        })}
      </ol>
      <p className={cn('mt-3 text-xs', failed ? 'text-warning' : 'text-muted-foreground')}>
        <GlossaryText text={failed
          ? `Nach heutigem Stand scheitert der Entwurf ${atStage(procedure.stages[failed.stage])}: ${failed.note}`
          : 'Nach heutigem Stand findet der Entwurf in allen verbleibenden Stufen eine Mehrheit.'} />
      </p>
      <BillDetail world={world} proposal={proposal} preview={preview} />
    </article>
  );
}

/**
 * What a bill opens to (Vorhaben's row, screen audit 2): who gains and loses, the Länder today, the Game Master's
 * notes, the voices and campaigns, and every decision so far. The row itself shows the stages and today's outlook.
 */
export function BillDetail({ world, proposal, preview }: { world: World; proposal: Proposal; preview?: StageRecord[] }) {
  const pending = proposal.status === 'pending';
  const distribution = useMemo(() => (pending ? formatDistribution(distributionImpact(world, changeImpact(world, proposal.changes).parameters)) : null), [world, proposal, pending]);
  const bundesrat = (preview ?? []).find(record => record.kind === 'bundesrat' && record.votes);
  const last = proposal.record.at(-1);
  return (
    <>
      {!pending && last && (proposal.status !== 'enacted' || isCourtCase(world, proposal)) && <p className="mt-1 text-xs text-muted-foreground"><GlossaryText text={last.note} /></p>}
      {distribution && <p className="mt-1 text-xs text-muted-foreground">{distribution}.</p>}
      {bundesrat && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-medium">Die Länder heute: {bundesrat.passed ? 'Mehrheit im Bundesrat' : 'keine Mehrheit im Bundesrat'}</summary>
          <p className="mt-1 text-xs text-muted-foreground"><GlossaryText text={bundesrat.note} /></p>
          <GermanyMap className="mt-2 max-w-[260px]" lands={landsView(world, bundesrat)} mode="vote" label={`Bundesrat heute: ${proposal.title}`} />
        </details>
      )}
      <GameMasterNotes world={world} proposal={proposal} />
      <Voices world={world} proposal={proposal} />
      {(proposal.campaigns?.length ?? 0) > 0 && (
        <p className="mt-1 text-xs text-muted-foreground" aria-label="Kampagnen">
          {(['for', 'against'] as const).map(stance => {
            const names = (proposal.campaigns ?? []).filter(campaign => campaign.stance === stance).map(campaign => world.actors[campaign.actor]?.displayName ?? campaign.actor);
            return names.length ? `${stance === 'for' ? 'Dafür werben' : 'Dagegen machen mobil'}: ${names.join(', ')}` : null;
          }).filter(Boolean).join(' · ')}
        </p>
      )}
      {proposal.record.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-medium">{pending ? 'Bisherige Beschlüsse' : 'Abstimmungen'}</summary>
          <Records world={world} proposal={proposal} records={proposal.record} />
        </details>
      )}
    </>
  );
}

function DecidedBill({ world, proposal }: { world: World; proposal: Proposal }) {
  const level = useDetailLevel();
  const last = proposal.record.at(-1);
  const enacted = proposal.status === 'enacted';
  const ruling = isCourtCase(world, proposal);
  const status = ruling ? (enacted ? 'für nichtig erklärt' : 'verfassungsgemäß') : enacted ? 'beschlossen' : `gescheitert ${stagePhrase(world, proposal)}`;
  return (
    <li className="rounded-lg border border-border p-3" aria-label={`${ruling ? 'Urteil' : enacted ? 'Beschlossen' : 'Gescheitert'}: ${proposal.title}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium flex items-center gap-1.5">
          {ruling ? <Scale className="w-3.5 h-3.5 text-primary" aria-hidden="true" /> : enacted ? <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" /> : <X className="w-3.5 h-3.5 text-destructive" aria-hidden="true" />}
          {proposal.title}
        </p>
        <span className="text-xs text-muted-foreground">{status} · {monthLabel(decidedRound(proposal) - 1)}</span>
      </div>
      {last && (!enacted || ruling) && <p className="mt-1 text-xs text-muted-foreground"><GlossaryText text={last.note} /></p>}
      {level !== 'simple' && <GameMasterNotes world={world} proposal={proposal} />}
      {level !== 'simple' && <Voices world={world} proposal={proposal} />}
      {level !== 'simple' && <details className="mt-1">
        <summary className="cursor-pointer text-xs text-muted-foreground">Abstimmungen</summary>
        <Records world={world} proposal={proposal} records={proposal.record} />
      </details>}
    </li>
  );
}

/** The opposition's motions (M3, third slice): those still before the Bundestag, and the latest decided, with how the SPD voted. */
function Motions({ world, motions }: { world: World; motions: Proposal[] }) {
  const pending = motions.filter(proposal => proposal.status === 'pending');
  const decided = motions.filter(proposal => proposal.status !== 'pending').sort((a, b) => decidedRound(b) - decidedRound(a));
  const passed = decided.filter(proposal => proposal.status === 'enacted').length;
  return (
    <div className="mt-5 border-t border-border pt-4" aria-label="Anträge der Opposition">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">Anträge der Opposition</h3>
        <span className="text-xs text-muted-foreground">{pending.length} im Verfahren · {passed} angenommen · {decided.length - passed} abgelehnt</span>
      </div>
      {pending.length > 0 && <div className="grid lg:grid-cols-2 gap-3 mt-3">{pending.map(proposal => <PendingBill key={proposal.id} world={world} proposal={proposal} />)}</div>}
      {decided.length > 0 && <ul className="grid lg:grid-cols-2 gap-2 mt-3">{decided.slice(0, 4).map(proposal => <DecidedBill key={proposal.id} world={world} proposal={proposal} />)}</ul>}
    </div>
  );
}

/**
 * "Gesetzgebung": every proposal on its way through coalition committee,
 * cabinet, Bundestag and Bundesrat (vision pillar 7) — where it stands, how
 * it would fare today, and who voted how and why once it is decided.
 */
/** Karlsruhe as a check (vision L7): how its judges are elected, and whose they are. */
function Court({ world }: { world: World }) {
  const court = courtView(world);
  if (!court) return null;
  const partisan = court.judges.length
    ? court.judges.map(entry => `${entry.count} von 16 Richtern hat eine Regierungsmehrheit mit ${entry.name} allein gewählt`).join(' · ')
    : 'alle 16 Richter über die Lager hinweg gewählt';
  return (
    <p className={cn('mt-5 border-t border-border pt-4 text-xs', court.captured ? 'text-destructive' : 'text-muted-foreground')} aria-label="Bundesverfassungsgericht">
      <span className="font-medium text-foreground">Bundesverfassungsgericht</span> · Richterwahl mit {court.qualified ? 'Zweidrittelmehrheit' : 'einfacher Mehrheit'} · {partisan}
      {court.captured ? ' – Gesetze der Regierung kann es nicht mehr für nichtig erklären (§ 15 Abs. 4 BVerfGG).' : '.'}
    </p>
  );
}

/** Public broadcasting as a check (vision L7): its boards, its fee, how independent it is and whom it still reaches. */
function Broadcasting({ world }: { world: World }) {
  const rules = mediaRules(world);
  if (!rules.length) return null;
  const pct = (value: number) => `${Math.round(value * 100)} %`;
  return (
    <>
      {rules.map(rule => {
        const media = rule.media!;
        const outlet = world.actors[media.outlet]?.displayName ?? media.outlet;
        const capture = world.variables[`media.capture.${media.outlet}`] ?? 0;
        const reach = world.variables[`media.reach.${media.outlet}`] ?? 1;
        const share = media.stateShare ? rule.parameters[media.stateShare] : undefined;
        const fee = media.funding ? rule.parameters[media.funding] : undefined;
        return (
          <p key={rule.id} className={cn('mt-2 text-xs', capture > 0 ? 'text-destructive' : 'text-muted-foreground')} aria-label={rule.label}>
            <span className="font-medium text-foreground">{rule.label}</span> ({outlet})
            {fee !== undefined && ` · Beitrag ${fee.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € im Monat`}
            {share !== undefined && ` · ${pct(share)} staatsnahe Mitglieder in den Gremien`}
            {` · ${capture > 0 ? `abhängig zu ${pct(capture)} von denen, die sie entsenden` : 'unabhängig'} · Reichweite ${pct(reach)} des Starts`}
            {' · ändern nur alle 16 Länder gemeinsam'}
          </p>
        );
      })}
    </>
  );
}

/** The norm-breaking voters remember (vision L7): each party's record of changing the rules of competition in its own favour. */
function NormRecords({ world }: { world: World }) {
  const records = Object.values(world.actors)
    .filter(actor => actor.kind === 'party' && (world.variables[`norms.${actor.id}`] ?? 0) >= 0.05)
    .map(actor => ({ name: actor.displayName, value: world.variables[`norms.${actor.id}`] }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  if (!records.length) return null;
  return (
    <p className="mt-2 text-xs text-muted-foreground" aria-label="Normbrüche" title="Was Gesetzentwürfe den eigenen Urhebern an Sitzen oder Macht über das Gericht verschaffen sollten – beschlossen voll, versucht zur Hälfte; nach drei Jahren zur Hälfte vergessen. Wer demokratische Normen hoch hält, wählt eine Partei mit dieser Bilanz seltener.">
      <span className="font-medium text-foreground">Normbrüche, die Wählerinnen und Wähler sich merken</span> · {records.map(entry => `${entry.name} ${entry.value.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}`).join(' · ')}
    </p>
  );
}

/**
 * Vorhaben lists the bills itself (screen audit 2: the panel repeated every one of them below the list): there, only
 * what the list does not show — the opposition's motions, Karlsruhe, public broadcasting, the norm records.
 */
export function LegislationChecks({ world }: { world: World }) {
  const motions = (world.proposals ?? []).filter(proposal => isOppositionMotion(world, proposal));
  return (
    <section className="rounded-2xl border border-border bg-card p-5" aria-label="Opposition und Kontrolle">
      <h2 className="font-display text-lg font-semibold flex items-center gap-2"><Landmark className="w-5 h-5 text-primary" aria-hidden="true" />Opposition und Kontrolle</h2>
      {motions.length > 0 ? <Motions world={world} motions={motions} /> : <p className="mt-2 text-sm text-muted-foreground">Noch keine Anträge der Opposition im Bundestag.</p>}
      <Court world={world} />
      <Broadcasting world={world} />
      <NormRecords world={world} />
    </section>
  );
}

export function LegislationPanel({ world }: { world: World }) {
  // The opposition's motions are listed apart: the counts are the government's record (M3, third slice).
  const all = world.proposals ?? [];
  const motions = all.filter(proposal => isOppositionMotion(world, proposal));
  const proposals = all.filter(proposal => !isOppositionMotion(world, proposal));
  const pending = proposals.filter(proposal => proposal.status === 'pending');
  const decided = proposals.filter(proposal => proposal.status !== 'pending').sort((a, b) => decidedRound(b) - decidedRound(a));
  const laws = decided.filter(proposal => !isCourtCase(world, proposal));
  const enacted = laws.filter(proposal => proposal.status === 'enacted').length;
  const rulings = decided.length - laws.length;
  return (
    <section className="rounded-2xl border border-border bg-card p-5" aria-label="Gesetzgebung">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold flex items-center gap-2"><Landmark className="w-5 h-5 text-primary" aria-hidden="true" />Gesetzgebung</h2>
        <span className="text-xs text-muted-foreground">{pending.length} im Verfahren · {enacted} beschlossen · {laws.length - enacted} gescheitert{rulings ? ` · ${rulings} ${rulings === 1 ? 'Urteil' : 'Urteile'} aus Karlsruhe` : ''}</span>
      </div>
      {proposals.length === 0 && (
        <p className="text-sm text-muted-foreground mt-3">
          Noch keine Gesetzentwürfe. Reformen, Gesetzeskarten und Initiativen der Union bringen Entwürfe ein. Jede Stufe – Koalitionsausschuss, Kabinett, Bundestag, Bundesrat – entscheidet nach den Interessen, roten Linien und Erfahrungen der Beteiligten.
        </p>
      )}
      {pending.length > 0 && <div className="grid lg:grid-cols-2 gap-3 mt-4">{pending.map(proposal => <PendingBill key={proposal.id} world={world} proposal={proposal} />)}</div>}
      {decided.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold">Zuletzt entschieden</h3>
          <ul className="grid lg:grid-cols-2 gap-2 mt-2">{decided.slice(0, RECENT).map(proposal => <DecidedBill key={proposal.id} world={world} proposal={proposal} />)}</ul>
        </div>
      )}
      {motions.length > 0 && <Motions world={world} motions={motions} />}
      <Court world={world} />
      <Broadcasting world={world} />
      <NormRecords world={world} />
    </section>
  );
}
