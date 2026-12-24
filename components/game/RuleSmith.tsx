"use client";

import { useState, type ReactNode } from 'react';
import { Check, Coins, Hammer, Handshake, Landmark, Leaf, Loader2, Scale, TriangleAlert, Users } from 'lucide-react';
import type { GmProvenance, RuleDraft, World } from '@/lib/types/world';
import { describeRule, mechanicTest } from '@/lib/game-engine/world/extensions';
import { draftRule, gameMasterAvailable } from '@/lib/game-master-client';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const de = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 2 });
/** "0–1 Index": the range, and the unit unless it already names the range. */
const rangeText = (min: number, max: number, unit: string) => `${de(min)}–${de(max)}${unit && !/\d\s*[–-]\s*\d/.test(unit) ? ` ${unit}` : unit ? ` (${unit})` : ''}`;

/**
 * A rule the Game Master's rule smith drafted (M4, first slice): what it is,
 * how it would change, what it does as the idea meant it — every effect in
 * the world's own terms — and where it simplifies. It is a draft: nothing
 * changes until the player takes it into the world, and even then today's
 * rule stays in force until a law changes it.
 */
export function RuleDraftCard({ world, draft, model, onAdopt, onDiscard, adopted = false, adoptLabel = 'In die Welt aufnehmen' }: {
  world: World;
  draft: RuleDraft;
  model: string;
  onAdopt?: () => void;
  onDiscard?: () => void;
  adopted?: boolean;
  adoptLabel?: string;
}) {
  const effects = describeRule(world, draft);
  const procedure = world.procedures?.[draft.procedure];
  const meant = draft.routes[0];
  const groups: { label: string; icon: typeof Scale; lines: string[] }[] = [
    { label: 'Politik', icon: Scale, lines: effects.policy },
    { label: 'Probleme', icon: TriangleAlert, lines: effects.problems },
    { label: 'Haushalt', icon: Coins, lines: effects.money },
    { label: 'Einkommen', icon: Users, lines: effects.incomes },
    { label: 'Klima', icon: Leaf, lines: effects.climate },
    { label: 'Wer sich organisiert', icon: Handshake, lines: effects.organising },
  ].filter(group => group.lines.length);
  if (adopted) {
    return (
      <section aria-label={`Neue Regel: ${draft.label}`} className="rounded-2xl border-2 border-success/60 bg-card p-4">
        <p className="flex flex-wrap items-center gap-x-2 text-xs font-semibold text-success"><Check className="h-3.5 w-3.5" aria-hidden="true" />Neue Regel dieser Welt<span className="font-normal text-muted-foreground">· Entwurf der KI ({model})</span></p>
        <h3 className="mt-1 font-display text-lg font-bold leading-tight">{draft.label}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{procedure?.label ?? draft.procedure} · {world.issues[draft.issue]?.label ?? draft.newIssue?.label ?? draft.issue} · {draft.lag ? `volle Wirkung nach ${draft.lag} ${draft.lag === 1 ? 'Monat' : 'Monaten'}` : 'wirkt sofort'}. Heute gilt der Status quo; ändern kann sie nur ein Gesetz – auch eines der anderen Parteien.</p>
        {groups.length > 0 && (
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Was sie bewirkt</summary>
            <ul className="mt-1.5 space-y-0.5">{groups.flatMap(group => group.lines.map(line => <li key={`${group.label}-${line}`}><span className="text-muted-foreground">{group.label}: </span>{line}</li>))}</ul>
            {draft.assumption && <p className="mt-1.5 text-muted-foreground">Strittig: {draft.assumption.question} – einstellbar unter Einstellungen › Annahmen.</p>}
            {draft.approximation && <p className="mt-1.5 text-muted-foreground">Annäherung: {draft.approximation}</p>}
          </details>
        )}
      </section>
    );
  }
  return (
    <section aria-label={`Neue Regel: ${draft.label}`} className={cn('rounded-2xl border-2 bg-card p-5 space-y-4', adopted ? 'border-success/60' : 'border-dashed')} style={adopted ? undefined : { borderColor: 'var(--color-majority)' }}>
      <div>
        <p className="flex flex-wrap items-center gap-x-2 text-xs font-semibold" style={{ color: 'var(--color-majority-ink)' }}>
          {adopted ? <><Check className="h-3.5 w-3.5 text-success" aria-hidden="true" /><span className="text-success">Neue Regel dieser Welt</span></> : <><Hammer className="h-3.5 w-3.5" aria-hidden="true" />Neue Regel für diese Welt</>}
          <span className="font-normal text-muted-foreground">· Entwurf der KI ({model})</span>
        </p>
        <h3 className="mt-1 font-display text-xl font-bold leading-tight">{draft.label}</h3>
        {draft.description && <p className="mt-1 text-sm text-foreground/80">{draft.description}</p>}
      </div>

      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-muted-foreground">Verfahren</dt><dd className="font-medium">{procedure?.label ?? draft.procedure}</dd>{draft.basis && <dd className="text-xs text-muted-foreground">{draft.basis}</dd>}</div>
        <div><dt className="text-xs text-muted-foreground">Politikfeld</dt><dd className="font-medium">{world.issues[draft.issue]?.label ?? (draft.newIssue?.id === draft.issue ? `${draft.newIssue.label} (neu)` : draft.issue)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Volle Wirkung</dt><dd className="font-medium">{draft.lag ? `nach ${draft.lag} ${draft.lag === 1 ? 'Monat' : 'Monaten'}` : 'sofort'}</dd></div>
      </dl>

      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Stellschrauben</h4>
        <ul className="mt-1.5 space-y-1 text-sm">
          {Object.entries(draft.parameters).map(([key, definition]) => (
            <li key={key} className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span>{definition.label} <span className="text-muted-foreground">{rangeText(definition.min, definition.max, definition.unit)}</span></span>
              <span className="font-numeric text-muted-foreground">heute {de(definition.reference)}{meant?.values[key] !== undefined ? <> → <strong className="text-foreground">{de(meant.values[key])}</strong> ({meant.label})</> : null}</span>
            </li>
          ))}
        </ul>
      </div>

      {groups.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Was sie bewirkt, wie gemeint</h4>
          <ul className="mt-1.5 grid gap-2 sm:grid-cols-2">
            {groups.map(group => (
              <li key={group.label} className="rounded-lg bg-muted/50 p-3 text-sm">
                <p className="flex items-center gap-1.5 text-xs font-semibold"><group.icon className="h-3.5 w-3.5" aria-hidden="true" />{group.label}</p>
                <ul className="mt-1 space-y-0.5">{group.lines.map(line => <li key={line}>{line}</li>)}</ul>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">Was daraus in Umfragen, Flügeln und Koalition wird, rechnet die Welt selbst – die Regel nennt nur, was sie verändert.</p>
        </div>
      )}

      {draft.mechanic && <DraftMechanic world={world} draft={draft} mechanic={draft.mechanic} />}

      {draft.newBody && <DraftBody world={world} draft={draft} body={draft.newBody} />}

      {draft.newIssue && <DraftIssue world={world} issue={draft.newIssue} />}

      {draft.assumption && <DraftAssumption assumption={draft.assumption} />}

      {draft.approximation && <p className="rounded-lg border border-warning/50 bg-warning/5 p-3 text-sm"><span className="font-semibold">Annäherung.</span> {draft.approximation}</p>}

      {(draft.uncertainty || draft.sources.length > 0 || draft.notes.length > 0) && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Unsicherheit, Grundlagen und Prüfung</summary>
          <div className="mt-2 space-y-2 text-muted-foreground">
            {draft.uncertainty && <p>{draft.uncertainty}</p>}
            {draft.sources.length > 0 && <p>Grundlagen laut KI: {draft.sources.join('; ')}.</p>}
            {draft.notes.length > 0 && <ul className="list-disc space-y-0.5 pl-5">{draft.notes.map(note => <li key={note}>{note}</li>)}</ul>}
          </div>
        </details>
      )}

      {!adopted && (onAdopt || onDiscard) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          {onAdopt && <Button onClick={onAdopt} className="gap-1.5"><Landmark className="h-4 w-4" aria-hidden="true" />{adoptLabel}</Button>}
          {onDiscard && <Button variant="ghost" onClick={onDiscard}>Verwerfen</Button>}
          <span className="text-xs text-muted-foreground">Heute gilt weiter der Status quo; ändern kann die Regel nur ein Gesetz.</span>
        </div>
      )}
    </section>
  );
}

/**
 * The mechanic the draft brings (architecture B.7): what it models, its
 * formulas as written, what it feeds into the world, and the world's
 * self-test over ten years — a mechanic that fails it is not taken in.
 */
function DraftMechanic({ world, draft, mechanic }: { world: World; draft: RuleDraft; mechanic: NonNullable<RuleDraft['mechanic']> }) {
  const test = mechanicTest(world, draft);
  const issue = (id: string) => world.issues[id]?.label ?? draft.newIssue?.label ?? id;
  return (
    <div className="rounded-lg border border-border p-3 text-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Eine Mechanik in Formeln</p>
      <p className="mt-1 font-medium">{mechanic.label}</p>
      {mechanic.description && <p className="mt-1 text-muted-foreground">{mechanic.description}</p>}
      <ul className="mt-1.5 space-y-0.5 font-mono text-xs">
        {mechanic.updates.map(update => <li key={`u-${update.variable}-${update.formula}`}>{mechanic.variables.find(variable => variable.name === update.variable)?.label ?? update.variable} ← {update.formula}</li>)}
        {mechanic.outputs.map(output => <li key={`o-${output.port}-${output.issue}`}>{output.port === 'problem' ? 'Problemdruck' : 'Kurs'} {issue(output.issue)} {output.port === 'problem' ? '+=' : '±'} {output.formula}</li>)}
      </ul>
      {test && (test.passed
        ? <p className="mt-1.5 text-xs text-success">Selbsttest der Welt bestanden: zehn Jahre durchgerechnet, alle Werte endlich{mechanic.checks.length ? ', die erwartete Richtung stimmt' : ''}{test.outputs.map(output => ` – ${output.port === 'problem' ? 'Problemdruck' : 'Kurs'} ${issue(output.issue)}: ${(output.idea - output.today).toLocaleString('de-DE', { maximumFractionDigits: 3, signDisplay: 'always' }).replace('-', '−')} mit der Idee`).join('')}.</p>
        : <p className="mt-1.5 text-xs text-destructive">Selbsttest nicht bestanden: {test.failure} Die Mechanik wird nicht übernommen; die Regel gilt ohne sie.</p>)}
    </div>
  );
}

/**
 * The body the draft creates (M4, owner October 26): who sits in it, where in
 * the procedures it has a say once the rule is in force, and what its say is.
 * Its members decide by their group's goals; nothing is decided for them.
 */
function DraftBody({ world, draft, body }: { world: World; draft: RuleDraft; body: NonNullable<RuleDraft['newBody']> }) {
  const procedures = body.procedures.map(id => world.procedures?.[id]?.label ?? id).join(', ');
  const delay = body.delayParameter ? draft.parameters[body.delayParameter] : undefined;
  return (
    <div className="rounded-lg border border-border p-3 text-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Eine neue Körperschaft</p>
      <p className="mt-1 font-medium">{body.label}: {body.size} Mitglieder, {body.members === 'lot' ? 'per Los aus der Bevölkerung – ein Querschnitt nach Bevölkerungsgruppen' : 'von den Fraktionen nach ihren Sitzen besetzt'}</p>
      {body.description && <p className="mt-1 text-muted-foreground">{body.description}</p>}
      <p className="mt-1">Sobald die Regel gilt, berät sie nach dem Bundestag jedes Gesetz dieser Verfahren: {procedures}. {body.rule === 'suspensive'
        ? `Dein Einspruch stoppt kein Gesetz, schiebt es aber auf – um so viele Monate, wie „${delay?.label ?? 'Aufschub'}“ festlegt.`
        : 'Dein Nein stoppt das Gesetz.'}</p>
      <p className="mt-1.5 text-xs text-muted-foreground">Deine Mitglieder entscheiden selbst, nach den Zielen ihrer {body.members === 'lot' ? 'Bevölkerungsgruppe' : 'Partei'}.</p>
    </div>
  );
}

/**
 * The policy dimension the draft opens (M4, third slice): its poles, how it
 * lines up with the world's issues, and the parties' positions as the Game
 * Master estimates them, each with its reason. Everyone else's position
 * follows from the relation; voters weigh it as it reaches the agenda.
 */
function DraftIssue({ world, issue }: { world: World; issue: NonNullable<RuleDraft['newIssue']> }) {
  const pole = (value: number) => (value < 0.35 ? issue.lowPole : value > 0.65 ? issue.highPole : null);
  const parties = Object.entries(issue.parties).sort((a, b) => b[1].ideal - a[1].ideal);
  return (
    <div className="rounded-lg border border-border p-3 text-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ein neues Thema für diese Welt</p>
      <p className="mt-1 font-medium">{issue.label}: {issue.lowPole} ↔ {issue.highPole}</p>
      {issue.related.length > 0 && <p className="mt-1 text-muted-foreground">Hängt zusammen mit {issue.related.map(entry => `${world.issues[entry.issue]?.label ?? entry.issue} (${entry.weight > 0 ? 'gleichläufig' : 'gegenläufig'}, ${Math.round(100 * Math.abs(entry.weight))} %)`).join(', ')}.</p>}
      {parties.length > 0 && (
        <ul className="mt-1.5 space-y-0.5">
          {parties.map(([party, entry]) => {
            const near = pole(entry.ideal);
            return <li key={party}><span className="font-medium">{world.actors[party]?.displayName ?? party}</span>: {near ? `eher „${near}“` : 'zwischen den Polen'}{entry.reason ? <span className="text-muted-foreground"> – {entry.reason}</span> : null}</li>;
          })}
        </ul>
      )}
      <p className="mt-1.5 text-xs text-muted-foreground">Die Positionen sind Schätzungen der KI; die übrigen Akteure stehen, wo ihre Haltung zu den verwandten Themen sie hinstellt. Wählerinnen und Wähler beachten das Thema erst, wenn es auf die Agenda kommt – mit einem Entwurf, einer Regel in Kraft oder Berichten.</p>
    </div>
  );
}

/**
 * The contested relationship the draft brings (M4, second slice): the
 * question, every option with the factor it puts on the effects and the
 * position behind it. The effects above are shown under the preset option.
 */
function DraftAssumption({ assumption }: { assumption: NonNullable<RuleDraft['assumption']> }) {
  return (
    <div className="rounded-lg border border-border p-3 text-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Strittig – eine neue Annahme</p>
      <p className="mt-1 font-medium">{assumption.question}</p>
      <ul className="mt-1.5 space-y-1">
        {assumption.options.map(option => (
          <li key={option.id}>
            <span className="font-medium">{option.label}</span>{' '}
            <span className="text-muted-foreground">({option.value === 0 ? 'keine Wirkung' : `Wirkung ×${de(option.value)}`}{option.id === assumption.defaultOption ? ', voreingestellt' : ''})</span>
            {option.rationale && <> – {option.rationale}</>}
            {option.sources.length > 0 && <span className="text-muted-foreground"> ({option.sources.join('; ')})</span>}
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-xs text-muted-foreground">Die Wirkungen oben gelten bei der voreingestellten Option. Mit der Regel kommt die Annahme in die Welt; du stellst sie wie jede andere unter Einstellungen › Annahmen ein, und die Erklärungen nennen sie.</p>
    </div>
  );
}

type Phase =
  | { kind: 'idle' }
  | { kind: 'drafting' }
  | { kind: 'drafted'; draft: RuleDraft; provenance: GmProvenance }
  | { kind: 'refused'; reason: string }
  | { kind: 'failed'; reason: string }
  | { kind: 'grown'; draft: RuleDraft; model: string };

/**
 * "Was diese Welt noch nicht kennt" → a rule (owner, October 15: "Ja, mit
 * Ideen-Modus"). The player asks the rule smith for the missing rule, reads
 * the draft and takes it into the world (a logged input); `then` shows what
 * follows — the routes of the idea on the new rule.
 */
export function GrowWorld({ world, intent, gap, onGrow, then, adoptLabel }: {
  world: World;
  intent: string;
  gap?: string;
  onGrow: (draft: RuleDraft, provenance: GmProvenance) => RuleDraft | null;
  then?: (draft: RuleDraft) => ReactNode;
  adoptLabel?: string;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const available = gameMasterAvailable();
  const ask = async () => {
    setPhase({ kind: 'drafting' });
    const answer = await draftRule(world, intent, gap);
    if ('draft' in answer) setPhase({ kind: 'drafted', draft: answer.draft, provenance: answer.provenance });
    else if ('refused' in answer) setPhase({ kind: 'refused', reason: answer.refused });
    else setPhase({ kind: 'failed', reason: answer.failure });
  };
  const adopt = (draft: RuleDraft, provenance: GmProvenance) => {
    const grown = onGrow(draft, provenance);
    setPhase(grown ? { kind: 'grown', draft: grown, model: provenance.model } : { kind: 'failed', reason: 'Der Entwurf passt nicht mehr zu dieser Welt. Bitte neu entwerfen lassen.' });
  };

  if (phase.kind === 'grown') return <div className="space-y-4"><RuleDraftCard world={world} draft={phase.draft} model={phase.model} adopted />{then?.(phase.draft)}</div>;
  if (phase.kind === 'drafted') {
    return <RuleDraftCard world={world} draft={phase.draft} model={phase.provenance.model} adoptLabel={adoptLabel}
      onAdopt={() => adopt(phase.draft, phase.provenance)} onDiscard={() => setPhase({ kind: 'idle' })} />;
  }
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3" aria-live="polite">
      {phase.kind === 'drafting' ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Das Grundsatzreferat entwirft die Regel in der Sprache dieser Welt … (das kann ein, zwei Minuten dauern)</p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-sm">
            {phase.kind === 'refused' ? <><span className="font-medium">Keine Regel möglich.</span> {phase.reason}</>
              : phase.kind === 'failed' ? <><span className="font-medium">Kein Entwurf.</span> {phase.reason}</>
              : available ? 'Die Welt kann wachsen: Die KI entwirft die fehlende Regel in der Sprache dieser Welt. Danach behandelt das Spiel sie wie jede andere Regel.'
              : 'Neue Regeln entwirft die KI; ohne KI-Verbindung bleibt es bei der nächstbesten Annäherung.'}
          </p>
          {available && <Button size="sm" variant="secondary" className="gap-1.5" onClick={() => void ask()}><Hammer className="h-4 w-4" aria-hidden="true" />{phase.kind === 'idle' ? 'Regel entwerfen lassen' : 'Noch einmal versuchen'}</Button>}
        </div>
      )}
    </div>
  );
}
