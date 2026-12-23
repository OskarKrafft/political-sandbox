import { useState } from 'react';
import type { GameState } from '@/lib/types/game-state';
import { PARTY_COLORS, partyDisplayName } from '@/lib/types/enums';
import type { Party } from '@/lib/types/enums';
import { REFORM_CARDS } from '@/lib/game-data/reforms';
import { Button } from '@/components/ui/button';
import { EventFeed } from '@/components/game/EventFeed';
import { GoalsProgress } from '@/components/game/GoalsProgress';
import { reformStatus } from '@/lib/game-engine/action-availability';
import { decidedRound, isCourtCase, stagePhrase } from '@/lib/game-engine/world/legislation';
import { roundDate } from '@/lib/game-engine/Campaign';
import { formatParameter } from '@/lib/game-engine/world/changes';
import { isOppositionMotion } from '@/lib/game-engine/world/parties';
import { changedSettings, formatSetting } from '@/lib/game-engine/world/settings';
import { closingNight } from '@/lib/game-engine/election';
import { calendarYear, monthLabel, MONTHS } from '@/lib/game-engine/world/fiscal';
import { ElectionNight } from '@/components/election/ElectionNight';
import { useUiPreferences } from '@/lib/store/uiPreferences';
import { EraEnd } from '@/components/ending/EraEnd';
import { RecordPanel } from '@/components/screens/analysis/RecordPanel';

/** What the end-of-term numbers are, said once for the night and the summary. */
const CLOSING_NOTE = 'Die Spielumfragen am Ende, auf 100 % normiert – keine Prognose. Sitze nach dem Wahlrecht von 2023 (Sainte-Laguë, Fünf-Prozent-Hürde, SSW befreit; Grundmandatsklausel nicht modelliert). Veränderung gegenüber 2025 in Prozentpunkten.';

/** An election the world held (several terms): the law then in force, against the election before. */
const heldElection = (state: GameState) => {
  const held = state.world?.meta.elections?.at(-1);
  const result = state.campaign.result;
  return held && result?.reason === 'election' && held.round === result.endedAt.number ? held : null;
};
const closingNote = (state: GameState) => {
  const held = heldElection(state);
  return held
    ? `Die Umfragen des Spiels am Wahltag, auf 100 % normiert – keine Prognose. Sitze nach dem Wahlrecht in Kraft: ${held.totalSeats} Sitze, Sperrklausel ${held.threshold.toLocaleString('de-DE')} %. Veränderung gegenüber der Wahl davor in Prozentpunkten.`
    : CLOSING_NOTE;
};

/**
 * The end of a campaign: election night first (once), then the era in scenes
 * (`EraEnd`), and the full balance of the term behind „Alle Details“.
 */
export function CampaignEnd({ state, onRestart }: { state: GameState; onRestart: () => void }) {
  const [details, setDetails] = useState(false);
  const [returned, setReturned] = useState(false);
  const night = closingNight(state);
  const result = state.campaign.result!;
  const key = `${result.endedAt.year}-${result.endedAt.month}:${state.world?.log.length ?? state.campaign.decisions.length}`;
  const seen = useUiPreferences(store => store.nightSeen) === key;
  const setSeen = useUiPreferences(store => store.setNightSeen);
  // After an election the world held, the night was told before the player chose to stop.
  if (night && !seen && !heldElection(state)) return <ElectionNight night={night} kicker="Wahlabend · Ende der Legislatur" continueLabel="Zur Bilanz der Legislatur" onContinue={() => setSeen(key)} note={CLOSING_NOTE} />;
  if (!details && state.world) return <EraEnd state={state} onDetails={() => { setDetails(true); if (typeof window !== 'undefined') window.scrollTo({ top: 0 }); }} onRestart={onRestart} atLegacy={returned} />;
  return <CampaignSummary state={state} onRestart={onRestart} onEra={state.world ? () => { setReturned(true); setDetails(false); } : undefined} />;
}

const seatsText = (seats: number) => `${seats} ${seats === 1 ? 'Sitz' : 'Sitze'}`;
const de = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const FISCAL_SUMMARY: { id: string; label: string; format: (value: number) => string }[] = [
  { id: 'macro.growth', label: 'Wirtschaftswachstum (real)', format: value => `${de(value)} %` },
  { id: 'macro.unemployment', label: 'Arbeitslosenquote', format: value => `${de(value)} %` },
  { id: 'macro.inflation', label: 'Inflation', format: value => `${de(value)} %` },
  { id: 'budget.borrowing', label: 'Neuverschuldung des Bundes', format: value => `${de(value)} Mrd. €` },
  { id: 'debt.ratio', label: 'Schulden des Bundes', format: value => `${de(value)} % des BIP` },
  { id: 'budget.gap', label: 'Überschreitung der Schuldenbremse', format: value => `${de(value)} Mrd. €` },
  { id: 'ecb.policyRate', label: 'Einlagesatz der EZB', format: value => `${value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %` },
  { id: 'macro.inflationExpectations', label: 'Inflationserwartungen', format: value => `${de(value)} %` },
  { id: 'macro.bondYield', label: 'Rendite zehnjähriger Bundesanleihen', format: value => `${de(value)} %` },
];

export function CampaignSummary({ state, onRestart, onEra }: { state: GameState; onRestart: () => void; onEra?: () => void }) {
  const result = state.campaign.result!;
  const reforms = REFORM_CARDS.filter(card => reformStatus(state, card) === 'enacted');
  const world = state.world;
  const cases = (world?.proposals ?? []).filter(proposal => world && isCourtCase(world, proposal) && proposal.status !== 'pending');
  // The government's record; the opposition's motions are counted apart (M3, third slice).
  const motions = world ? (world.proposals ?? []).filter(proposal => isOppositionMotion(world, proposal)) : [];
  const bills = [...(world?.proposals ?? [])].filter(proposal => !world || (!isCourtCase(world, proposal) && !isOppositionMotion(world, proposal))).sort((a, b) => decidedRound(a) - decidedRound(b));
  const enactedBills = bills.filter(bill => bill.status === 'enacted');
  const failedBills = bills.filter(bill => bill.status === 'failed');
  const openBills = bills.filter(bill => bill.status === 'pending');
  const month = (round: number) => { const date = roundDate(round); return `${date.month.toString().padStart(2, '0')}/${date.year}`; };
  const authorName = (author: string) => world?.actors[author]?.displayName ?? author;
  const households = world ? Object.values(world.actors)
    .filter(actor => actor.kind === 'voter_segment' && world.variables[`income.${actor.id}`] !== undefined)
    .map(actor => ({ id: actor.id, label: actor.displayName, euros: world.variables[`income.${actor.id}`], percent: world.variables[`incomeShare.${actor.id}`] }))
    .sort((a, b) => b.euros - a.euros) : [];

  // The budget law's year and an emergency's year are bookkeeping, not rule changes.
  const changes = state.world ? Object.values(state.world.institutions).filter(institution => institution.id !== 'budget_law').flatMap(institution =>
    Object.keys(institution.parameters)
      .filter(parameter => parameter !== 'validForYear' && Math.abs(institution.parameters[parameter] - institution.parameterDefinitions[parameter].reference) > 1e-9)
      .map(parameter => {
        const definition = institution.parameterDefinitions[parameter];
        return { id: `${institution.id}.${parameter}`, label: institution.label, text: `${definition.label}: ${formatParameter(definition.reference, definition.unit)} → ${formatParameter(institution.parameters[parameter], definition.unit)} ${definition.unit}` };
      })) : [];
  // A campaign played with the player's own model values says so (owner, October 2026).
  const settingChanges = world ? world.log.filter(entry => entry.kind === 'setting').length : 0;
  const customValues = world && settingChanges ? changedSettings(world) : [];
  const goals = result.goals ?? [];
  const reached = goals.filter(goal => goal.met).length;
  const title = result.reason === 'coalition_collapse' ? 'Die Koalition ist zerbrochen'
    : result.reason === 'party_revolt' ? 'Die Basis entzieht dir das Mandat'
    : result.reason === 'resignation' ? 'Du trittst ab'
    : 'Bilanz der Legislatur';
  const held = heldElection(state);
  const terms = state.campaign.terms ?? [];
  const governing = terms.at(-1)?.governing ?? true;
  const description = result.reason === 'coalition_collapse' ? 'Der Koalitionspartner hat die Regierung verlassen. Deine Regierungszeit endet vorzeitig.'
    : result.reason === 'party_revolt' ? 'Die Mitgliederzustimmung ist unter die Schmerzgrenze der Partei gefallen. Sie verlangt eine neue Führung.'
    : result.reason === 'resignation' && world ? `Du hast dein Amt im ${monthLabel(world, world.meta.round)} abgegeben, mitten in der Legislatur.`
    : `Die Legislatur ist mit der Wahl im ${held && world ? monthLabel(world, held.round) : `${MONTHS[result.endedAt.month - 1] ?? 'September'} ${result.endedAt.year}`} beendet.`;
  const night = closingNight(state);
  const balance = goals.length ? `${reached} von ${goals.length} ${goals.length === 1 ? 'Ziel' : 'Zielen'} erreicht.` : 'Für diese Regierung waren keine eigenen Ziele erfasst.';
  return <main className="min-h-screen bg-background px-6 py-12"><div className="max-w-5xl mx-auto space-y-8">
    <header className="space-y-4 border-b border-border pb-8">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">{governing ? 'Deine Regierungsbilanz' : 'Deine Bilanz in der Opposition'} · {result.endedAt.month.toString().padStart(2, '0')}/{result.endedAt.year}</p>
      <h1 className="font-display text-4xl font-semibold">{title}</h1>
      <p className="text-muted-foreground max-w-3xl">{description} {balance}</p>
      {settingChanges > 0 && <p className="text-sm text-warning max-w-3xl" role="note">Gespielt mit eigenen Modellwerten ({settingChanges} {settingChanges === 1 ? 'Änderung' : 'Änderungen'}): Das Ergebnis gilt für diese Werte, nicht für die des Szenarios.</p>}
      <div className="flex flex-wrap gap-2">
        <Button onClick={onRestart}>Neue Kampagne starten</Button>
        {onEra && <Button variant="outline" onClick={onEra}>Zurück zu deiner Ära</Button>}
      </div>
    </header>
    {world && terms.length > 1 && <section className="rounded-2xl border border-border bg-card p-6" aria-label="Deine Legislaturen">
      <h2 className="font-display text-xl font-semibold mb-4">Deine Legislaturen</h2>
      <ol className="space-y-2 text-sm">{terms.map(term => {
        const met = term.goals.filter(goal => goal.met).length;
        const share = term.election.shares[world.meta.player];
        return <li key={term.number}>
          <span className="font-medium">{term.number}. Legislatur ({calendarYear(world, term.from)}–{calendarYear(world, term.election.round)})</span>
          {' · '}{term.government.map(party => partyDisplayName(party)).join(', ').replace(/, ([^,]+)$/, ' und $1')}, Kanzleramt {partyDisplayName(term.chancellor)}
          {' · '}{term.governing ? 'in der Regierung' : 'in der Opposition'}
          <span className="text-muted-foreground">{' · '}Wahl {calendarYear(world, term.election.round)}{term.election.early ? ' (vorgezogen)' : ''}: {partyDisplayName(world.meta.player)} {share !== undefined ? `${share.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %` : '–'}{term.goals.length ? ` · ${met} von ${term.goals.length} ${term.goals.length === 1 ? 'Ziel' : 'Zielen'} erreicht` : ''}</span>
        </li>;
      })}</ol>
    </section>}
    {world && <RecordPanel world={world} final />}
    <section className="rounded-2xl border border-border bg-card p-6" aria-label="Bilanz deiner Ziele">
      <h2 className="font-display text-xl font-semibold mb-4">Deine Ziele</h2>
      <GoalsProgress state={state} evaluations={goals} final />
    </section>
    <section className="rounded-2xl border border-border bg-card p-6" aria-label="Simulierte Stimmenverteilung">
      <h2 className="font-display text-xl font-semibold">{result.reason === 'election' ? 'Simuliertes Wahlergebnis' : 'Politische Ausgangslage am Ende'}</h2>
      <p className="text-xs text-muted-foreground mt-2 mb-5">{night ? closingNote(state) : 'Auf 100 % normierte Spielumfragen, keine Wahlprognose.'}</p>
      <div className="space-y-3">{(Object.entries(result.voteShares) as [Party, number][]).sort((a, b) => b[1] - a[1]).map(([party, share]) => <div key={party} className="grid grid-cols-[160px_1fr_65px_70px] items-center gap-3 text-sm"><span>{partyDisplayName(party)}</span><div className="h-3 rounded-full bg-muted overflow-hidden"><div className="h-full" style={{ width: `${share}%`, backgroundColor: PARTY_COLORS[party] ?? '#888' }} /></div><strong className="text-right">{share.toLocaleString('de-DE')} %</strong><span className="text-right tabular-nums text-muted-foreground">{night ? seatsText(night.parties.find(entry => entry.id === party)?.seats ?? 0) : ''}</span></div>)}</div>
      {night && <p className="text-sm mt-4"><span className="font-medium">Rechnerische Mehrheiten (ab {night.majority} Sitzen):</span> {night.majorities.length ? night.majorities.slice(0, 4).map(entry => `${entry.names} (${entry.seats})`).join(' · ') : 'keine ohne Parteien, mit denen niemand regieren will'}.</p>}
    </section>
    <section className="rounded-2xl border border-border bg-card p-6"><h2 className="font-display text-xl font-semibold">Was du verändert hast</h2><p className="text-muted-foreground text-sm mt-2">{state.campaign.decisions.length} politische Entscheidungen · {state.events.filter(event => event.sourceActionId).length} gespielte Aktionen · {reforms.length} {reforms.length === 1 ? 'Reform' : 'Reformen'}</p>
      {reforms.length ? <ul className="list-disc pl-5 mt-4 space-y-2">{reforms.map(card => <li key={card.id}>{card.name}</li>)}</ul> : <p className="text-sm text-muted-foreground mt-4">Keine der fünf großen Reformen wurde beschlossen.</p>}
    </section>
    {world && (bills.length > 0 || cases.length > 0) && <section className="rounded-2xl border border-border bg-card p-6" aria-label="Gesetzgebungsbilanz">
      <h2 className="font-display text-xl font-semibold">Gesetzgebung</h2>
      <p className="text-sm text-muted-foreground mt-2">{enactedBills.length} {enactedBills.length === 1 ? 'Gesetz' : 'Gesetze'} beschlossen · {failedBills.length} gescheitert{openBills.length ? ` · ${openBills.length} bei Ende noch im Verfahren` : ''}</p>
      <div className="grid md:grid-cols-2 gap-6 mt-4">
        <div><h3 className="font-semibold text-sm mb-2">Beschlossen</h3>
          {enactedBills.length ? <ul className="space-y-1 text-sm">{enactedBills.map(bill => <li key={bill.id}>{bill.title} <span className="text-muted-foreground">· {authorName(bill.author)} · {month(decidedRound(bill) - 1)}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">Kein Entwurf hat alle Stufen überstanden.</p>}
        </div>
        <div><h3 className="font-semibold text-sm mb-2">Gescheitert</h3>
          {failedBills.length ? <ul className="space-y-2 text-sm">{failedBills.map(bill => <li key={bill.id}>{bill.title} <span className="text-muted-foreground">· {authorName(bill.author)} · {stagePhrase(world, bill)}</span><p className="text-xs text-muted-foreground">{bill.record.at(-1)?.note}</p></li>)}</ul> : <p className="text-sm text-muted-foreground">Kein Entwurf ist gescheitert.</p>}
        </div>
      </div>
      {motions.length > 0 && (() => {
        const accepted = motions.filter(motion => motion.status === 'enacted');
        return <>
          <h3 className="font-semibold text-sm mt-5 mb-2">Anträge der Opposition</h3>
          <p className="text-sm text-muted-foreground">{motions.length} eingebracht · {accepted.length} angenommen · {motions.filter(motion => motion.status === 'failed').length} abgelehnt</p>
          {accepted.length > 0 && <ul className="space-y-1 text-sm mt-2">{accepted.map(motion => <li key={motion.id}>{motion.title} <span className="text-muted-foreground">· {month(decidedRound(motion) - 1)}</span></li>)}</ul>}
        </>;
      })()}
      {cases.length > 0 && <>
        <h3 className="font-semibold text-sm mt-5 mb-2">Bundesverfassungsgericht</h3>
        <ul className="space-y-2 text-sm">{cases.map(entry => <li key={entry.id}>{entry.title} <span className="text-muted-foreground">· {entry.status === 'enacted' ? 'für nichtig erklärt' : 'verfassungsgemäß'} · {month(decidedRound(entry) - 1)}</span><p className="text-xs text-muted-foreground">{entry.record.at(-1)?.note}</p></li>)}</ul>
      </>}
    </section>}
    {world?.fiscal && <section className="rounded-2xl border border-border bg-card p-6" aria-label="Haushalt und Wirtschaft">
      <h2 className="font-display text-xl font-semibold">Haushalt und Wirtschaft</h2>
      <p className="text-sm text-muted-foreground mt-2">Vom Start der Regierung bis zum Ende – berechnet unter den gewählten Annahmen.</p>
      <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4 text-sm">{FISCAL_SUMMARY.filter(item => world.variables[item.id] !== undefined).map(item => {
        const start = world.history[item.id]?.[0];
        const end = world.variables[item.id];
        return <div key={item.id} className="rounded-lg bg-muted/50 p-3"><dt className="text-xs text-muted-foreground">{item.label}</dt><dd className="tabular-nums">{start === undefined ? '' : `${item.format(start)} → `}<strong>{item.format(end)}</strong></dd></div>;
      })}</dl>
      {households.length > 0 && <>
        <h3 className="font-semibold text-sm mt-5 mb-2">Wer gewonnen, wer verloren hat (pro Haushalt und Monat)</h3>
        <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">{households.map(entry => <li key={entry.id} className="flex justify-between gap-3 border-b border-border pb-1"><span>{entry.label}</span><span className="tabular-nums">{entry.euros >= 0 ? '+' : '−'}{Math.abs(Math.round(entry.euros)).toLocaleString('de-DE')} € <span className="text-muted-foreground">({entry.percent >= 0 ? '+' : '−'}{de(Math.abs(entry.percent))} %)</span></span></li>)}</ul>
      </>}
    </section>}
    {changes.length > 0 && <section className="rounded-2xl border border-border bg-card p-6" aria-label="Veränderte Regeln">
      <h2 className="font-display text-xl font-semibold">Wie sich die Regeln verändert haben</h2>
      <p className="text-sm text-muted-foreground mt-2">Gesetze und Programme, die in deiner Regierungszeit geändert wurden — von dir oder auf Druck der Union.</p>
      <ul className="mt-4 space-y-2 text-sm">{changes.map(change => <li key={change.id} className="flex justify-between gap-4 border-b border-border pb-2"><span>{change.label}</span><span className="text-muted-foreground text-right">{change.text}</span></li>)}</ul>
    </section>}
    {customValues.length > 0 && <section className="rounded-2xl border border-border bg-card p-6" aria-label="Eigene Modellwerte">
      <h2 className="font-display text-xl font-semibold">Eigene Modellwerte</h2>
      <p className="text-sm text-muted-foreground mt-2">Werte, die bei Spielende vom Szenario abwichen (Standard → dein Wert). Jede Änderung steht im Protokoll und lässt sich nachspielen.</p>
      <ul className="mt-4 space-y-1.5 text-sm">{customValues.map(value => <li key={value.id}>{formatSetting(value)}</li>)}</ul>
    </section>}
    <details className="rounded-2xl border border-border bg-card p-6"><summary className="font-display font-semibold cursor-pointer">Dein Entscheidungsweg</summary><ol className="mt-4 space-y-4">{state.campaign.decisions.map(decision => <li key={decision.instanceId} className="border-l-2 border-primary/30 pl-4"><p className="text-xs text-muted-foreground">Runde {decision.round} · {decision.title}</p><p className="text-sm font-medium mt-1">{decision.choiceTitle}</p></li>)}</ol></details>
    <section className="rounded-2xl border border-border bg-card p-6"><EventFeed events={state.events.slice(-6)} /></section>
  </div></main>;
}
