import type { GameState } from '@/lib/types/game-state';
import { PARTY_COLORS, partyDisplayName } from '@/lib/types/enums';
import type { Party } from '@/lib/types/enums';
import { REFORM_CARDS } from '@/lib/game-data/reforms';
import { Button } from '@/components/ui/button';
import { EventFeed } from '@/components/game/EventFeed';
import { GoalsProgress } from '@/components/game/GoalsProgress';

export function CampaignSummary({ state, onRestart }: { state: GameState; onRestart: () => void }) {
  const result = state.campaign.result!;
  const reforms = REFORM_CARDS.filter(card => state.discardedActionIds.includes(card.id));
  const format = (value: number) => (Math.round(value * 100) / 100).toLocaleString('de-DE');
  const changes = state.world ? Object.values(state.world.institutions).flatMap(institution =>
    Object.keys(institution.parameters)
      .filter(parameter => Math.abs(institution.parameters[parameter] - institution.parameterDefinitions[parameter].reference) > 1e-9)
      .map(parameter => {
        const definition = institution.parameterDefinitions[parameter];
        return { id: `${institution.id}.${parameter}`, label: institution.label, text: `${definition.label}: ${format(definition.reference)} → ${format(institution.parameters[parameter])} ${definition.unit}` };
      })) : [];
  const goals = result.goals ?? [];
  const reached = goals.filter(goal => goal.met).length;
  const title = result.reason === 'coalition_collapse' ? 'Die Koalition ist zerbrochen'
    : result.reason === 'party_revolt' ? 'Die Basis entzieht Ihnen das Mandat'
    : 'Bilanz der Legislatur';
  const description = result.reason === 'coalition_collapse' ? 'Der Koalitionspartner hat die Regierung verlassen. Ihre Regierungszeit endet vorzeitig.'
    : result.reason === 'party_revolt' ? 'Die Mitgliederzustimmung ist unter die Schmerzgrenze der Partei gefallen. Sie verlangt eine neue Führung.'
    : 'Die Legislatur ist mit der Wahl im September 2029 beendet.';
  const balance = goals.length ? `${reached} von ${goals.length} ${goals.length === 1 ? 'Ziel' : 'Zielen'} erreicht.` : 'Für diese Regierung waren keine eigenen Ziele erfasst.';
  return <main className="min-h-screen bg-background px-6 py-12"><div className="max-w-5xl mx-auto space-y-8">
    <header className="space-y-4 border-b border-border pb-8">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">Ihre Regierungsbilanz · {result.endedAt.month.toString().padStart(2, '0')}/{result.endedAt.year}</p>
      <h1 className="font-display text-4xl font-semibold">{title}</h1>
      <p className="text-muted-foreground max-w-3xl">{description} {balance}</p>
      <Button onClick={onRestart}>Neue Kampagne starten</Button>
    </header>
    <section className="glass-card rounded-xl p-6" aria-label="Bilanz Ihrer Ziele">
      <h2 className="font-display text-xl font-semibold mb-4">Ihre Ziele</h2>
      <GoalsProgress state={state} evaluations={goals} final />
    </section>
    <section className="glass-card rounded-xl p-6" aria-label="Simulierte Stimmenverteilung">
      <h2 className="font-display text-xl font-semibold">{result.reason === 'election' ? 'Simuliertes Wahlergebnis' : 'Politische Ausgangslage am Ende'}</h2>
      <p className="text-xs text-muted-foreground mt-2 mb-5">Auf 100 % normierte Spielumfragen, keine Wahlprognose. Keine Sitzverteilung oder tatsächliche Regierungsbildung abgeleitet.</p>
      <div className="space-y-3">{(Object.entries(result.voteShares) as [Party, number][]).sort((a, b) => b[1] - a[1]).map(([party, share]) => <div key={party} className="grid grid-cols-[160px_1fr_65px] items-center gap-3 text-sm"><span>{partyDisplayName(party)}</span><div className="h-3 rounded-full bg-muted overflow-hidden"><div className="h-full" style={{ width: `${share}%`, backgroundColor: PARTY_COLORS[party] ?? '#888' }} /></div><strong className="text-right">{share.toLocaleString('de-DE')} %</strong></div>)}</div>
    </section>
    <section className="glass-card rounded-xl p-6"><h2 className="font-display text-xl font-semibold">Was Sie verändert haben</h2><p className="text-muted-foreground text-sm mt-2">{state.campaign.decisions.length} politische Entscheidungen · {state.events.filter(event => event.sourceActionId).length} gespielte Aktionen · {reforms.length} {reforms.length === 1 ? 'Reform' : 'Reformen'}</p>
      {reforms.length ? <ul className="list-disc pl-5 mt-4 space-y-2">{reforms.map(card => <li key={card.id}>{card.name}</li>)}</ul> : <p className="text-sm text-muted-foreground mt-4">Keine der fünf großen Reformen wurde umgesetzt.</p>}
    </section>
    {changes.length > 0 && <section className="glass-card rounded-xl p-6" aria-label="Veränderte Regeln">
      <h2 className="font-display text-xl font-semibold">Wie sich die Regeln verändert haben</h2>
      <p className="text-sm text-muted-foreground mt-2">Gesetze und Programme, die in Ihrer Regierungszeit geändert wurden — von Ihnen oder auf Druck der Union.</p>
      <ul className="mt-4 space-y-2 text-sm">{changes.map(change => <li key={change.id} className="flex justify-between gap-4 border-b border-border pb-2"><span>{change.label}</span><span className="text-muted-foreground text-right">{change.text}</span></li>)}</ul>
    </section>}
    <details className="glass-card rounded-xl p-6"><summary className="font-display font-semibold cursor-pointer">Ihr Entscheidungsweg</summary><ol className="mt-4 space-y-4">{state.campaign.decisions.map(decision => <li key={decision.instanceId} className="border-l-2 border-primary/30 pl-4"><p className="text-xs text-muted-foreground">Runde {decision.round} · {decision.title}</p><p className="text-sm font-medium mt-1">{decision.choiceTitle}</p></li>)}</ol></details>
    <section className="glass-card rounded-xl p-6"><EventFeed events={state.events.slice(-6)} /></section>
  </div></main>;
}
