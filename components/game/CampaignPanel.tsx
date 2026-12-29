import { useEffect, useMemo, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { ScenePhoto, dilemmaScene } from '@/components/common/ScenePhoto';
import type { GameState } from '@/lib/types/game-state';
import type { World } from '@/lib/types/world';
import { dilemmaFor } from '@/lib/game-data/campaign-events';
import { nextElectionRound, roundDate } from '@/lib/game-engine/Campaign';
import { monthLabel } from '@/lib/game-engine/world/fiscal';
import { describeActs, forecastAlternatives, formatForecast, strongestPressure, type ForecastItem } from '@/lib/game-engine/world/forecast';
import { formatPreview, proceduresToday, type ProcedurePreview } from '@/lib/game-engine/world/legislation';
import { previewPlay } from '@/lib/game-engine/play-preview';
import { lineOutlook } from '@/lib/game-engine/motions';
import { formatParameter } from '@/lib/game-engine/world/changes';
import { formatDistribution } from '@/lib/game-engine/world/distribution';
import { PEOPLE_2025 } from '@/lib/game-data/scenario-2025/people';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { coalitionWords, forecastWords, howMuch, plainFacts, whoReacts } from '@/lib/game-engine/plain-words';
import { breakChain } from '@/lib/game-engine/opposition';
import { withArticle } from '@/lib/game-engine/world/party-names';

const NAMES = new Map(PEOPLE_2025.map(person => [person.id, person.name]));
/** In opposition, why a single vote rarely shows in the forecast (quick check 15). */
const SINGLE_VOTE = 'Kaum messbare Wirkung in diesen Monaten: Eine einzelne Entscheidung bewegt die Koalition wenig. Spürbar wird es erst, wenn du dranbleibst: mit eigenen Anträgen, Debatten und Gesprächen.';
import { GlossaryText } from './GlossaryText';
import { ForecastChips, ForecastView } from './ForecastChips';
import { DecisionTable } from './DecisionTable';
import { PARTY_COLORS } from '@/lib/types/enums';

interface ImplementationItem {
  id: string;
  label: string;
  change: string;
  progress: number;
  fullRound: number;
}

/** Rules that are enacted but not yet fully implemented. */
export function implementationQueue(world: World): ImplementationItem[] {
  const items: ImplementationItem[] = [];
  for (const institution of Object.values(world.institutions)) {
    for (const [parameter, ramp] of Object.entries(institution.ramps)) {
      const span = ramp.to - ramp.from;
      if (Math.abs(span) < 1e-9) continue;
      const progress = (institution.effective[parameter] - ramp.from) / span;
      if (progress >= 0.999) continue;
      const definition = institution.parameterDefinitions[parameter];
      // Years (a budget law, an emergency) take effect at once; they are not implemented.
      if (definition.unit === 'Jahr') continue;
      const format = (value: number) => formatParameter(value, definition.unit);
      items.push({
        id: `${institution.id}.${parameter}`, label: institution.label,
        change: `${definition.label}: ${format(ramp.from)} → ${format(ramp.to)} ${definition.unit}`,
        progress: Math.max(0, progress), fullRound: ramp.startRound + institution.implementationLag,
      });
    }
  }
  return items.sort((a, b) => a.fullRound - b.fullRound);
}

/** What a choice sets off, as the panel showed it when the player chose (persona run 9: "was mein Zug auslöst"). */
export interface DecidedView {
  round: number;
  title: string;
  choiceTitle: string;
  /** The votes as the rules see them today ("Bundestag: scheitert – …"). */
  outlook: string[];
  /** The advisers' forecast chips, with pressure on the government in opposition. */
  estimate: string[];
  /** The same forecast as items, for the words of the simple level. */
  effects?: ForecastItem[];
  /** In opposition: this choice pressed the coalition most among the alternatives. */
  strongest?: boolean;
}

/** Whether the bills a choice starts would carry today, for comparing choices at a glance; the stations follow in full. */
function carries(procedure: ProcedurePreview[]): { text: string; tone: 'good' | 'warn' | 'bad' } {
  const many = procedure.length > 1;
  if (procedure.every(preview => preview.passes)) return procedure.some(preview => preview.risks.length) ? { text: 'Kommt durch, aber angreifbar vor Gericht', tone: 'warn' } : { text: 'Kommt durch', tone: 'good' };
  if (procedure.some(preview => preview.passes)) return { text: 'Nur ein Teil kommt durch', tone: 'warn' };
  return { text: many ? 'Nichts davon kommt durch' : 'Kommt so nicht durch', tone: 'bad' };
}

/**
 * What a choice sets in motion: its rules, votes and stations. At „Einfach“ a choice that starts bills folds them behind
 * one line (the budget's five rules and two procedures stood as one block); why a bill falls stays in view.
 */
function ChoiceDetails({ simple, facts, votes, procedure }: { simple: boolean; facts: string[]; votes: string[]; procedure: ProcedurePreview[] }) {
  const station = (preview: ProcedurePreview, key: number) => (
    <div key={key} className="mt-2 text-xs">
      <p className={preview.passes && !preview.risks.length ? 'text-muted-foreground' : 'text-warning'}><GlossaryText text={formatPreview(preview)} /></p>
      {formatDistribution(preview.distribution) && <p className="mt-0.5 text-muted-foreground">{formatDistribution(preview.distribution)}</p>}
    </div>
  );
  const list = <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-muted-foreground">{facts.map(fact => <li key={fact}><GlossaryText text={fact} /></li>)}</ul>;
  const said = votes.map(vote => <p key={vote} className="mt-2 text-xs text-muted-foreground">{vote}</p>);
  if (!simple || !procedure.length) return <>{list}{said}{procedure.map(station)}</>;
  const falls = procedure.filter(preview => !preview.passes);
  const passes = procedure.filter(preview => preview.passes);
  return (
    <>
      {said}
      {falls.map(station)}
      <details className="group mt-2">
        <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 rounded text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
          Was dafür beschlossen wird<span className="font-normal text-muted-foreground">({facts.length})</span>
          <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        {list}
        {passes.map(station)}
      </details>
    </>
  );
}

/**
 * A political decision waiting for the player (a calendar situation, a
 * crisis, the partner's initiative, the annual budget): what each choice
 * does, the procedure it starts and the adviser forecast.
 */
export function DilemmaPanel({ state, onChoose, embedded = false }: {
  state: GameState; onChoose: (instanceId: string, choiceId: string, decided?: DecidedView) => void;
  /** On the desk (`Desk`) the row above says who raised it, its title and that the month waits. */
  embedded?: boolean;
}) {
  const pending = state.campaign.pendingDilemma;
  const world = state.world;
  const simple = useDetailLevel() === 'simple';
  const dilemma = useMemo(() => pending ? dilemmaFor(pending, world) : null, [pending, world]);
  const choiceViews = useMemo(() => {
    if (!world || !dilemma) return null;
    const player = world.meta.player;
    const forecasts = forecastAlternatives(world, player, dilemma.choices.map(choice => choice.acts));
    const strongest = strongestPressure(forecasts);
    return dilemma.choices.map((choice, index) => ({
      strongest: index === strongest,
      facts: describeActs(world, player, choice.acts),
      procedure: previewPlay(world, choice.acts),
      votes: lineOutlook(world, choice.acts),
      forecast: forecasts[index],
      estimate: formatForecast(forecasts[index]),
    }));
  }, [world, dilemma]);
  if (!dilemma || !pending) return null;
  const inOpposition = !!world && !world.meta.governingParties.includes(world.meta.player);
  // An initiative is the partner's only while the player governs; in opposition it is another party's motion or bill (quick check 10).
  const initiator = dilemma.trigger.kind === 'initiative' ? dilemma.trigger.actor : null;
  const initiative = initiator && world ? (world.meta.governingParties.includes(world.meta.player) ? 'Initiative des Koalitionspartners' : /^(wedge|firewall):/.test(pending?.dilemmaId ?? '') ? 'Dein Antrag' : world.meta.governingParties.includes(initiator) ? 'Vorhaben der Regierung' : 'Antrag einer anderen Partei') : 'Initiative des Koalitionspartners';
  const kind = dilemma.trigger.kind === 'initiative' ? initiative : dilemma.trigger.kind === 'budget' ? 'Haushaltsaufstellung' : 'Politische Entscheidung';
  // Who stands behind a forecast row: the player's own party, the partner, everyone else.
  const colorOf = (metric: string) => {
    const party = metric === 'coalition.stability' || metric.startsWith('opposition.unrest.') ? (metric.split('.')[2] ?? world?.meta.partner) : /^(poll|members)\./.test(metric) ? metric.split('.')[1] : null;
    return (party && (PARTY_COLORS as Record<string, string>)[party]) || 'var(--color-foreground)';
  };
  const metrics = (choiceViews?.[0]?.forecast ?? []).map(item => item.metric);
  // The month's lead (design: one decision in focus with its stakes, as in the design canvas).
  return <section className={embedded ? '' : 'relative overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-7'} {...(embedded ? { 'aria-label': dilemma.title } : { 'aria-labelledby': 'dilemma-title' })}>
    {!embedded && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-warning/70" />}
    {/* The decision's scene (concept art board 2): the photo beside the question, the answers below. */}
    <div className="grid gap-5 md:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
      <div className="relative h-32 overflow-hidden rounded-xl md:h-auto md:min-h-[150px]"><ScenePhoto scene={dilemmaScene(world, pending, dilemma)} className="absolute inset-0" /></div>
      <div className="min-w-0">
        {!embedded && <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="rounded-md border border-warning/40 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-warning">Jetzt entscheiden · {kind}</p>
            <p className="text-xs text-muted-foreground">Der Monat geht erst danach weiter.</p>
          </div>
          <h2 id="dilemma-title" className="mt-3 font-serif text-[clamp(1.6rem,3vw,2.2rem)] leading-tight">{dilemma.title}</h2>
        </>}
        <p className={embedded ? 'max-w-3xl text-[15px] leading-relaxed' : 'mt-3 max-w-3xl text-[15px] leading-relaxed text-muted-foreground'}>{dilemma.description}</p>
      </div>
    </div>
    <DecisionTable colorOf={colorOf} empty={inOpposition ? SINGLE_VOTE : 'Kaum messbare Wirkung erwartet.'}
      plain={simple && world ? { who: metric => whoReacts(world, metric, metrics), howMuch } : undefined} choices={dilemma.choices.map((choice, index) => {
      const view = choiceViews?.[index];
      return {
        id: choice.id, title: choice.title, description: choice.description, forecast: view?.forecast ?? [], estimate: simple && world && view ? forecastWords(world, view.forecast).map(line => line.text) : view?.estimate ?? [],
        verdict: view?.procedure.length ? carries(view.procedure) : undefined,
        onTake: () => onChoose(pending.instanceId, choice.id, view ? {
          round: state.round.number, title: dilemma.title, choiceTitle: choice.title,
          outlook: [...view.votes, ...view.procedure.map(preview => formatPreview(preview))], estimate: view.estimate, effects: view.forecast, strongest: view.strongest,
        } : undefined),
        details: view && <div className="mb-4 w-full">
          <ChoiceDetails simple={simple} facts={simple ? plainFacts(view.facts) : view.facts} votes={view.votes} procedure={view.procedure} />
          {view.strongest && <p className="mt-3 rounded-md bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground">{simple ? 'Löst in der Regierung am meisten Streit aus' : 'Im Vergleich der meiste Streit in der Koalition'}</p>}
        </div>,
      };
    })} />
    <p className="text-xs text-muted-foreground mt-4">{embedded ? 'Das kostet dich keinen Zug. Die Folgen zeigen sich in den nächsten Monaten.' : 'Die Entscheidung selbst verbraucht keinen Monat. Ihre Folgen ergeben sich aus dem Weltmodell und werden über die nächsten Monate sichtbar.'}</p>
  </section>;
}

/** Rules that are enacted but not yet fully in force, with the month they will be. */
export function ImplementationQueue({ world }: { world: World }) {
  const queue = implementationQueue(world);
  if (!queue.length) return null;
  return <section className="rounded-2xl border border-border bg-card p-5" aria-label="In Umsetzung">
    <h2 className="font-display text-lg font-semibold">Beschlossen, aber noch in Umsetzung</h2>
    <div className="grid md:grid-cols-2 gap-3 mt-3">{queue.map(item => {
      const date = roundDate(item.fullRound);
      return <div key={item.id} className="rounded-lg border border-border p-3">
        <p className="text-xs text-muted-foreground">Volle Wirkung ab {date.month.toString().padStart(2, '0')}/{date.year}</p>
        <h3 className="font-medium mt-1">{item.label}</h3>
        <p className="text-xs text-muted-foreground mt-1">{item.change}</p>
        <div className="h-1.5 rounded-full bg-muted mt-2 overflow-hidden" role="progressbar" aria-label={`Umsetzung ${item.label}`} aria-valuenow={Math.round(item.progress * 100)} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-primary" style={{ width: `${Math.round(item.progress * 100)}%` }} /></div>
      </div>;
    })}</div>
  </section>;
}

/**
 * How laws are made today (Level 5): the procedures as the rules in force
 * shape them, and the rules that shape them — themselves changeable, by a
 * constitutional amendment, under the eye of Karlsruhe.
 */
function ProceduresToday({ world }: { world: World }) {
  const procedures = proceduresToday(world);
  const rules = ['bundesrat_role', 'amendment_majority', 'federal_referendum'].map(id => world.institutions[id]).filter(Boolean);
  return <div className="space-y-2" aria-label="Wie Gesetze heute entstehen">
    <h3 className="font-semibold text-foreground pt-2">Wie Gesetze heute entstehen</h3>
    <ul className="space-y-1.5">
      {procedures.map(({ base, today }) => <li key={base.id}>
        <span className="font-medium text-foreground">{base.label}</span>: {today.stages.map(stage => stage.label).join(' → ')}
        {today.id !== base.id && <span className="block text-xs">Geändert durch Regeln in Kraft; Gesetze, die vorher eingebracht wurden, behalten ihr altes Verfahren.</span>}
      </li>)}
    </ul>
    {rules.length > 0 && <p>Auch die Verfahren sind Regeln: {rules.map(rule => `„${rule.label}“`).join(', ')}. Sie stehen in der Gesetzeswerkstatt unter Demokratie & Zusammenhalt und ändern sich nur mit einer Grundgesetzänderung. Was die Ewigkeitsklausel schützt – die Mitwirkung der Länder an der Gesetzgebung –, prüft Karlsruhe, wenn die Länder klagen.</p>}
  </div>;
}

/** „ im März 2029“: the month of the next election as the world holds it (Art. 39 GG); nothing without a world. */
const electionMonth = (state: GameState): string => (state.world ? ` im ${monthLabel(state.world, nextElectionRound(state))}` : '');

/** How the game works, in plain language, and the cabinet the player formed. */
export function GameRules({ state }: { state: GameState }) {
  return <section className="rounded-2xl border border-border bg-card p-5 space-y-3 text-sm text-muted-foreground max-w-4xl" aria-label="So funktioniert das Spiel">
    <h2 className="font-display text-lg font-semibold text-foreground">So funktioniert das Spiel</h2>
    <p>Jeder Monat beginnt mit dem Lagevortrag: was auf dem Tisch liegt, was du im Blick behalten solltest, wie es um deine Ziele steht. Dann machst du deinen Zug: Pro Monat spielst du eine Karte aus dem Aktionsmenü. Eigene Gesetzentwürfe aus der Gesetzeswerkstatt kosten keinen Monat, binden aber Gestaltungskraft, bis sie entschieden sind. Mit „Monat beenden“ rechnet die Welt einen Monat weiter; die Monatsbilanz zeigt, was deine Züge bewirkt haben.</p>
    <p>Karten und Entscheidungen setzen keine Werte: Du bringst Gesetzentwürfe ein, sendest Botschaften und prägst den Umgang mit anderen Akteuren. Wie Wählergruppen, Parteiflügel und die anderen Parteien darauf reagieren, berechnet das Weltmodell. Die Beraterprognose ist eine Schätzung unter den aktuellen Annahmen, kein Versprechen.</p>
    <p>Ein Gesetz gilt erst, wenn es sein Verfahren übersteht: Der Koalitionspartner stimmt im Koalitionsausschuss nach seinen Interessen, roten Linien, dem Koalitionsvertrag und seinen Erfahrungen mit dir; im Bundestag zählen die Sitze, im Bundesrat die Stimmen der Landesregierungen. Wie streng Parteien auf Haushaltsdisziplin pochen, wie viel Steuer sie mittragen, wie fest ihre roten Linien sind und wie weit der Koalitionsvertrag reicht, hängt von der Lage ab.</p>
    {state.world && <ProceduresToday world={state.world} />}
    <p>Probleme wachsen, wenn niemand handelt, und Programme wirken erst nach ihrer Umsetzungszeit. Der Koalitionspartner verfolgt eine eigene Agenda. Fällt die Koalitionsstabilität unter seine Schmerzgrenze, verlässt er die Regierung (sie liegt tiefer, solange ihn eine Neuwahl Sitze kostete); fällt die Mitgliederzustimmung auf 20 oder weniger, entziehen dir die Mitglieder das Vertrauen. Du managst die Partei; deine Leute haben ein Eigenleben – auch der Parteivorsitz kann in einer Kampfkandidatur wechseln, das Spiel geht dann weiter.</p>
    <p>Es gibt keinen festen Sieg. Bei der Wahl{electionMonth(state)} zieht das Spiel Bilanz über deine eigenen Ziele. Wahlergebnisse sind Werte eines Modells mit ausgewiesenen Annahmen, keine Prognose.</p>
    <p>Dein Team ist dein Zugbudget zwischen den Karten: Jede Person in einem Amt hat einige Aufträge pro Monat – Gespräche mit denen, die über deine Entwürfe entscheiden (sie zählen bei dieser Entscheidung, und du erfährst den Preis eines Kompromisses), ein prominenter Fernsehauftritt pro Monat (wen schickst du?), Basisarbeit mit den Flügeln oder einmal im Monat ein Aufruf an die Mitglieder, Ressortarbeit. Wie gut ein Auftrag gelingt, hängt vom Profil ab; Menschen wachsen im Amt. Die Fachkenntnis der Ministerinnen und Minister bestimmt die Gestaltungskraft mit. Wer ehrgeizig ist und übergangen wird, wird unruhig; Umbesetzungen haben Folgen in den Flügeln.</p>
    {!state.world?.people && state.cabinet.length > 0 && <>
      <h3 className="font-semibold text-foreground pt-2">Dein Kabinett</h3>
      <ul className="grid md:grid-cols-2 gap-2">{state.cabinet.map(member => <li key={member.ministry}><span className="text-foreground">{member.ministry}</span>: {NAMES.get(member.politicianId) ?? member.politicianId}</li>)}</ul>
      <p className="text-xs">In diesem älteren Spielstand wirken einzelne Ministerinnen und Minister nicht auf die Welt.</p>
    </>}
  </section>;
}

/**
 * Right after a decision: what it sets off (persona run 9). The vote as the
 * rules see it today and the advisers' forecast, until the month ends; the
 * month report then tells what happened.
 */
export function DecidedCard({ decided, world, onToMove }: {
  decided: DecidedView;
  /** In opposition: the coalition as it stands, and the way to the month's move (quick check 15: she ended the month without one). */
  world?: World | null;
  onToMove?: () => void;
}) {
  const chain = world ? breakChain(world) : null;
  const words = useDetailLevel() === 'simple' && world ? coalitionWords(world, chain) : null;
  // It takes the place of the panel it answers: keep it in view when the taller panel is gone.
  const card = useRef<HTMLElement>(null);
  useEffect(() => { card.current?.scrollIntoView?.({ block: 'center' }); }, []);
  const name = (party: string) => world?.actors[party]?.displayName ?? party;
  return <section ref={card} className="relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm" aria-label="Was deine Entscheidung auslöst">
    <span aria-hidden="true" className="decision-stamp absolute right-4 top-4 rounded-md border-[3px] border-primary px-2.5 py-1 text-sm font-extrabold uppercase tracking-wide text-primary">Entschieden</span>
    <p className="pr-36 text-sm font-semibold text-muted-foreground">Entschieden · {decided.title}</p>
    <h2 className="mt-1 font-display text-xl font-semibold">{decided.choiceTitle}</h2>
    <h3 className="mt-3 text-sm font-semibold">Was das auslöst</h3>
    {decided.outlook.length > 0 && <ul className="mt-1 space-y-1 text-sm text-muted-foreground">{decided.outlook.map(line => <li key={line}>{line}</li>)}</ul>}
    {decided.strongest && <p className="mt-3 text-xs font-semibold text-muted-foreground">Von den Möglichkeiten löst diese in der Koalition am meisten Streit aus.</p>}
    {decided.effects && world ? <ForecastView items={decided.effects} world={world} empty={chain ? SINGLE_VOTE : undefined} className="mt-3" />
      : <ForecastChips items={decided.estimate} empty={chain ? SINGLE_VOTE : undefined} className="mt-3" />}
    <p className="mt-3 text-xs text-muted-foreground">Was wirklich geschieht, entscheiden die Akteure im Lauf des Monats; die Monatsbilanz zeigt es.</p>
    {chain && <div className="mt-4 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm" aria-label="Die Koalition jetzt">
      {words ? <p><span className="font-semibold">{words.standing}</span> {words.partner}</p> : <p><span className="font-semibold">Die Koalition jetzt:</span> Sie hält mit {Math.round(chain.stability)} von 100{chain.closed ? '' : `, unter ${Math.round(chain.exit)} steigt ${withArticle(name(chain.junior), 'nominative')} aus`}. {name(chain.junior)} zufrieden: {Math.round(chain.satisfaction)} von 100.</p>}
      {onToMove && <button type="button" onClick={onToMove} className="mt-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">Dein Zug ist noch offen: Was möchtest du erreichen? ↓</button>}
    </div>}
  </section>;
}
