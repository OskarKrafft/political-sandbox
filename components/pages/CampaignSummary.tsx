import type { GameState } from '@/lib/types/game-state';
import { PARTY_COLORS, PARTY_DISPLAY_NAMES } from '@/lib/types/enums';
import type { Party } from '@/lib/types/enums';
import { ELECTION_TARGETS } from '@/lib/game-engine/Campaign';
import { REFORM_CARDS } from '@/lib/game-data/reforms';
import { Button } from '@/components/ui/button';
import { EventFeed } from '@/components/game/EventFeed';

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
  const title = result.reason === 'coalition_collapse' ? 'Die Koalition ist zerbrochen'
    : result.reason === 'party_revolt' ? 'Die Basis entzieht Ihnen das Mandat'
    : result.won ? 'Regierungsauftrag erneuert' : 'Das Wahlziel wurde verfehlt';
  const description = result.reason === 'coalition_collapse' ? 'Die Stabilität ist auf null gefallen. Ihre Regierungszeit endet vorzeitig.'
    : result.reason === 'party_revolt' ? 'Die Mitgliederzustimmung ist auf zehn oder weniger gefallen. Die Partei verlangt eine neue Führung.'
    : result.won ? 'Sie haben das Wahlziel erreicht und zugleich Koalition und Parteibasis zusammengehalten.'
    : 'Die Legislatur ist beendet. Mindestens eines Ihrer drei Kampagnenziele blieb unerreicht.';
  return <main className="min-h-screen bg-background px-6 py-12"><div className="max-w-5xl mx-auto space-y-8">
    <header className="space-y-4 border-b border-border pb-8">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">Ihre Regierungsbilanz · {result.endedAt.month.toString().padStart(2, '0')}/{result.endedAt.year}</p>
      <h1 className="font-display text-4xl font-semibold">{title}</h1>
      <p className="text-muted-foreground max-w-3xl">{description}</p>
      <Button onClick={onRestart}>Neue Kampagne starten</Button>
    </header>
    <section className="grid md:grid-cols-3 gap-4" aria-label="Ergebnis der Kampagne">
      {[
        { label: result.reason === 'election' ? 'SPD-Wahlergebnis' : 'SPD-Umfragestand', value: result.voteShares.SPD, target: ELECTION_TARGETS.spd, suffix: '%' },
        { label: 'Koalitionsstabilität', value: state.coalition?.stability ?? 0, target: ELECTION_TARGETS.stability, suffix: '' },
        { label: 'Mitgliederzustimmung', value: state.memberApproval, target: ELECTION_TARGETS.members, suffix: '' },
      ].map(goal => <div key={goal.label} className="glass-card rounded-xl p-5"><h2 className="text-sm text-muted-foreground">{goal.label}</h2><p className="text-3xl font-display mt-2">{goal.value.toLocaleString('de-DE')}{goal.suffix}</p><p className={`text-sm mt-2 ${goal.value >= goal.target ? 'text-success' : 'text-destructive'}`}>{goal.value >= goal.target ? 'Ziel erreicht' : 'Ziel verfehlt'} · mindestens {goal.target}{goal.suffix}</p></div>)}
    </section>
    <section className="glass-card rounded-xl p-6" aria-label="Simulierte Stimmenverteilung">
      <h2 className="font-display text-xl font-semibold">{result.reason === 'election' ? 'Simuliertes Wahlergebnis' : 'Politische Ausgangslage am Ende'}</h2>
      <p className="text-xs text-muted-foreground mt-2 mb-5">Auf 100 % normierte Spielumfragen, keine Wahlprognose. Keine Sitzverteilung oder tatsächliche Regierungsbildung abgeleitet.</p>
      <div className="space-y-3">{(Object.entries(result.voteShares) as [Party, number][]).sort((a, b) => b[1] - a[1]).map(([party, share]) => <div key={party} className="grid grid-cols-[160px_1fr_65px] items-center gap-3 text-sm"><span>{PARTY_DISPLAY_NAMES[party]}</span><div className="h-3 rounded-full bg-muted overflow-hidden"><div className="h-full" style={{ width: `${share}%`, backgroundColor: PARTY_COLORS[party] }} /></div><strong className="text-right">{share.toLocaleString('de-DE')} %</strong></div>)}</div>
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
