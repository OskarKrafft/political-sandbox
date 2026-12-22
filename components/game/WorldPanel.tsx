"use client";

import type { World } from '@/lib/types/world';
import { issuePressure } from '@/lib/game-engine/Campaign';
import { cn } from '@/lib/utils';
import { redLineStatus, situationReport } from '@/lib/game-engine/situation-report';
import { formatFactors } from '@/lib/game-engine/world/situation';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { grownRules } from '@/lib/game-engine/world/extensions';
import { monthLabel } from '@/lib/game-engine/bills';
import { statuteViews } from '@/lib/game-engine/team';
import { exitLine } from '@/lib/game-engine/world/coalition-mood';
import { ClimateSummary } from './ClimateSummary';
import { GlossaryText } from './GlossaryText';
import { firmnessWords, numbers } from '@/lib/text/model-numbers';
import { issueStandings, type IssueStanding } from '@/lib/game-engine/insights';
import { PARTY_COLORS } from '@/lib/types/enums';

const pct = (value: number) => `${Math.round(value * 100)}`;
const two = (value: number) => value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const partyColor = (party: string) => (PARTY_COLORS as Record<string, string>)[party] ?? 'var(--color-muted-foreground)';

/**
 * Whom voters trust on an issue (a dumbbell on the 0–1 competence scale): the
 * player's party against the rival trusted most, the gap between them green
 * when the player leads and red when they trail, both named in text so the
 * party colours never carry identity alone.
 */
function Trust({ world, row }: { world: World; row: IssueStanding }) {
  if (!row.rival) return null;
  const player = world.meta.player;
  const name = (id: string) => world.actors[id]?.displayName ?? id;
  const lead = row.own - row.rivalValue;
  const at = (value: number) => `${Math.max(0, Math.min(1, value)) * 100}%`;
  const verdict = lead >= 0.05 ? `${name(player)} vorn` : lead <= -0.05 ? `${name(row.rival)} vorn` : 'gleichauf';
  return (
    <div className="mt-1.5 grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 text-[11px] sm:grid-cols-[4.5rem_minmax(0,1fr)_auto]">
      <span className="text-muted-foreground">Kompetenz</span>
      <div className="relative h-4" role="img" aria-label={`Kompetenz bei diesem Thema: ${name(player)} ${two(row.own)}, ${name(row.rival)} ${two(row.rivalValue)} – ${verdict}`}>
        <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
        <span className={cn('absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full', lead >= 0.05 ? 'bg-success' : lead <= -0.05 ? 'bg-destructive' : 'bg-muted-foreground/40')}
          style={{ left: at(Math.min(row.own, row.rivalValue)), width: `${Math.abs(lead) * 100}%` }} />
        <span title={`${name(row.rival)}: ${two(row.rivalValue)}`} className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card" style={{ left: at(row.rivalValue), background: partyColor(row.rival) }} />
        <span title={`${name(player)}: ${two(row.own)}`} className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card" style={{ left: at(row.own), background: partyColor(player) }} />
      </div>
      <span className="col-start-2 flex flex-wrap items-center gap-x-2 tabular-nums text-muted-foreground sm:col-start-3 sm:w-64 sm:flex-nowrap sm:whitespace-nowrap">
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: partyColor(player) }} aria-hidden="true" />{name(player)} {two(row.own)}</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: partyColor(row.rival) }} aria-hidden="true" />{name(row.rival)} {two(row.rivalValue)}</span>
        <strong className="font-semibold text-foreground">{verdict}</strong>
      </span>
    </div>
  );
}

/**
 * The state of the world as the player's advisers see it: pressing issues,
 * the coalition partner's mood and red lines, the party wings, how the
 * situation shapes behaviour right now, and the contested assumptions the
 * model runs on (vision pillars 4 and 8).
 */
export function WorldPanel({ world, onAssumption }: { world: World; onAssumption?: (id: string, option: string) => void }) {
  const v = world.variables;
  const issues = Object.values(world.issues)
    .map(issue => ({ issue, pressure: issuePressure(world, issue.id), problem: v[`problem.${issue.id}`], salience: v[`salience.${issue.id}`] }))
    .sort((a, b) => b.pressure - a.pressure);
  const partner = world.meta.partner ? world.actors[world.meta.partner] : null;
  const wings = Object.values(world.actors).filter(actor => actor.kind === 'wing' && actor.party === world.meta.player);
  const level = useDetailLevel();
  const situation = level === 'simple' ? [] : situationReport(world);
  const grown = grownRules(world);
  const statutes = statuteViews(world);
  const standings = new Map(issueStandings(world).map(row => [row.issue, row]));

  return (
    <section className="rounded-2xl border border-border bg-card p-5 space-y-5" aria-label="Lagebild">
      <h2 className="font-display text-lg font-semibold">Lagebild</h2>

      <div>
        <h3 className="text-sm font-semibold">Drängendste Themen</h3>
        <p className="mb-3 text-xs text-muted-foreground">Der Balken zeigt, wie groß das Problem ist; die Punkte, wem die Wählerinnen und Wähler das Thema zutrauen – dir oder der Partei, der man es am meisten zutraut. Wo ein wichtiges Thema auf deine Stärke trifft, lohnt ein eigenes Vorhaben.</p>
        <ul className="space-y-3.5">{issues.slice(0, 5).map(({ issue, problem, salience }) => (
          <li key={issue.id} className="text-sm">
            <div className="flex justify-between gap-2"><span className="font-medium">{issue.label}</span><span className="text-xs text-muted-foreground">Wichtigkeit {pct(salience)} % · Problemdruck {pct(problem)}</span></div>
            <div className="h-1.5 rounded-full bg-muted mt-1 overflow-hidden"><div className={cn('h-full', problem > 0.7 ? 'bg-destructive' : problem > 0.5 ? 'bg-warning' : 'bg-success')} style={{ width: `${problem * 100}%` }} /></div>
            <p className="text-xs text-muted-foreground mt-0.5">{issue.problemLabel}</p>
            {standings.get(issue.id) && <Trust world={world} row={standings.get(issue.id)!} />}
          </li>
        ))}</ul>
      </div>

      <ClimateSummary world={world} />

      {partner && <div>
        <h3 className="text-sm font-semibold mb-2">{partner.displayName}</h3>
        <p className="text-sm">Zufriedenheit {Math.round(v[`satisfaction.${partner.id}`])} · Vertrauen {Math.round(v[`trust.${partner.id}`])} · verlässt die Koalition unter Stabilität {Math.round(exitLine(world, partner.id).value)}</p>
        <ul className="mt-2 space-y-1 text-xs">{redLineStatus(world, partner.id).map(line => (
          <li key={line.label} className={line.crossed ? 'text-destructive' : 'text-muted-foreground'} title={formatFactors(line.firmness.factors)}>
            {line.crossed ? 'Überschritten: ' : 'Rote Linie: '}{line.label} · {firmnessWords(line.firmness.value)}<GlossaryText text={numbers(`Festigkeit ${line.firmness.value.toLocaleString('de-DE', { maximumFractionDigits: 2 })}`)} />
          </li>
        ))}</ul>
      </div>}

      <div>
        <h3 className="text-sm font-semibold mb-2">Parteiflügel</h3>
        <ul className="grid grid-cols-3 gap-2 text-xs">{wings.map(wing => (
          <li key={wing.id} className="rounded-lg bg-muted/50 p-2"><p className="text-muted-foreground">{wing.displayName}</p><p className="font-display text-lg">{Math.round(v[`wing.${wing.id}`])}</p></li>
        ))}</ul>
      </div>

      {grown.length > 0 && <div>
        <h3 className="text-sm font-semibold mb-1">Regeln, die diese Welt dazugelernt hat</h3>
        <p className="text-xs text-muted-foreground mb-2">Für Ideen, die sie nicht kannte, hat die KI Regeln in der Sprache dieser Welt entworfen; seitdem gelten sie wie alle anderen.</p>
        <ul className="space-y-1.5 text-sm">{grown.map(({ institution, entry }) => (
          <li key={institution.id} className="rounded-lg bg-muted/40 px-3 py-2">
            <p className="font-medium">{institution.label}</p>
            <p className="text-xs text-muted-foreground">Seit {monthLabel(world, entry.round)} · für „{entry.intent}“ · Entwurf von {entry.model}{entry.draft.approximation ? ' · Annäherung' : ''}{institution.history.length ? ` · ${institution.history.length === 1 ? 'einmal' : `${institution.history.length}-mal`} geändert` : ' · noch nicht geändert'}</p>
            {(world.mechanics ?? []).filter(mechanic => mechanic.rule === institution.id).map(mechanic => (
              <p key={mechanic.rule} className="text-xs">Mechanik „{mechanic.label}“: {mechanic.variables.map(variable => `${variable.label} ${(v[`gen.${mechanic.rule}.${variable.name}`] ?? variable.start).toLocaleString('de-DE', { maximumFractionDigits: 2 })}${variable.unit && variable.unit !== 'Anteil' ? ` ${variable.unit}` : ''}`).join(' · ')}</p>
            ))}
            {entry.draft.newIssue && world.issues[entry.draft.newIssue.id] && <p className="text-xs">Neues Thema: {entry.draft.newIssue.label} · Aufmerksamkeit der Wählerinnen und Wähler {Math.round(100 * (v[`attention.${entry.draft.newIssue.id}`] ?? 0))} %</p>}
          </li>
        ))}</ul>
      </div>}

      {statutes.length > 0 && <details>
        <summary className="cursor-pointer text-sm font-semibold">Amt und Mandat in den Parteien</summary>
        <p className="text-xs text-muted-foreground mt-2">Ob die Parteispitze zugleich regieren oder die Fraktion führen darf, regelt jede Partei in ihrer Satzung – ändern kann es nur ihr eigener Parteitag. Stand zu Beginn: Februar 2025.</p>
        <ul className="mt-2 space-y-1.5 text-sm">{statutes.map(statute => (
          <li key={statute.id} className="rounded-lg bg-muted/40 px-3 py-2">
            <p className="font-medium">{statute.name}{statute.own ? ' (deine Partei)' : ''}{statute.changed ? ' · geändert' : ''}</p>
            <p className="text-xs">{statute.rule}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{statute.description}</p>
          </li>
        ))}</ul>
      </details>}

      {situation.length > 0 && <details>
        <summary className="cursor-pointer text-sm font-semibold">Verhalten nach Lage</summary>
        <p className="text-xs text-muted-foreground mt-2">Akteure handeln nach Grundhaltung × Lage. So verändert die aktuelle Lage ihr Verhalten – Grundhaltung → heute, mit den Faktoren dazwischen.</p>
        <div className="mt-3 space-y-4">{situation.map(section => (
          <section key={section.id} aria-label={section.title}>
            <h4 className="text-sm font-medium">{section.title}</h4>
            <p className="text-xs text-muted-foreground">{section.explanation}</p>
            <ul className="mt-1.5 space-y-1 text-xs">{section.rows.map(row => (
              <li key={row.subject} className="rounded-md bg-muted/40 px-2 py-1">
                <div className="flex flex-wrap justify-between gap-x-2"><span>{row.subject}</span><span className="tabular-nums">{row.base === row.now ? row.now : <>{row.base} → <strong>{row.now}</strong></>}</span></div>
                {row.factors.length > 0 && <p className="text-muted-foreground">{formatFactors(row.factors)}</p>}
              </li>
            ))}</ul>
          </section>
        ))}</div>
      </details>}

      {level !== 'simple' && <details>
        <summary className="cursor-pointer text-sm font-semibold">Annahmen des Weltmodells</summary>
        <p className="text-xs text-muted-foreground mt-2">Wo die Forschung uneins ist, entscheidest du, mit welcher Annahme die Welt rechnet. Die Erklärungen und Prognosen folgen deiner Wahl.</p>
        <ul className="mt-3 space-y-3">{Object.values(world.assumptions).map(assumption => {
          const current = assumption.options.find(option => option.id === assumption.current);
          return <li key={assumption.id} className="text-sm">
            <label className="block font-medium" htmlFor={`assumption-${assumption.id}`}>{assumption.question}</label>
            {world.institutions[assumption.id]?.provenance === 'generated' && <p className="text-xs text-muted-foreground">Mit der Regel „{world.institutions[assumption.id].label}“ in die Welt gekommen (Entwurf der KI)</p>}
            <select
              id={`assumption-${assumption.id}`}
              className="mt-1 w-full rounded-md border border-border bg-card px-2 py-1 text-sm"
              value={assumption.current}
              onChange={event => onAssumption?.(assumption.id, event.target.value)}
              disabled={!onAssumption}
            >
              {assumption.options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
            {current && <p className="text-xs text-muted-foreground mt-1">{current.rationale}{current.sources.length ? ` (${current.sources.join('; ')})` : ''}</p>}
          </li>;
        })}</ul>
      </details>}
      {level === 'simple' && <p className="text-xs text-muted-foreground">Warum Akteure gerade so handeln und mit welchen Annahmen das Modell rechnet, zeigt die Detailstufe „Fortgeschritten“.</p>}
    </section>
  );
}
