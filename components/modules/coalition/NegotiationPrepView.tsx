"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ArrowDown, ArrowLeft, ArrowUp, ChevronDown, ChevronRight, X } from 'lucide-react';
import type { NegotiationPrepData } from '@/lib/types/negotiation';
import type { Ministry, PolicyCluster } from '@/lib/types/enums';
import { POLICY_CLUSTER_DISPLAY_NAMES } from '@/lib/types/enums';
import { INITIAL_SPD_PROMISES, INITIAL_CDU_PROMISES } from '@/lib/game-data/campaign-promises';
import { peopleFor } from '@/lib/game-data/scenario-2025/people';
import type { PersonDefinition } from '@/lib/types/world';
import { cn } from '@/lib/utils';
import { defaultMandateFor, type OfficeDefinition } from '@/lib/game-data/scenario-2025/negotiation';
import { negotiationContext, partyColour, partyName, type NegotiationScenario } from '@/lib/game-engine/negotiation';
import { withArticle } from '@/lib/game-engine/world/party-names';
import { Portrait } from '@/components/people/Portrait';
import { SceneHead } from './CoalitionFrame';

// Constants
const POLICY_BUDGET = 350;
const POLICY_CLUSTERS: PolicyCluster[] = [
    'wirtschaft_arbeit_finanzen',
    'klima_umwelt_infrastruktur',
    'staat_gesellschaft_recht',
    'bildung_zukunft_innovation',
    'aussen_europa_verteidigung',
];

/** The ministries worth insisting on: the heavy ones and those already in the mandate. */
/** Under the proposal: the delegation's own first four (a stable order) and the one insisted on; the full list is in the detailed mandate. */
const QUICK_CHOICES = (proposed: Ministry[], priority: Ministry[], offices: OfficeDefinition[]) => {
    const names = proposed.slice(0, 4);
    if (!names.includes(priority[0])) names.unshift(priority[0]);
    return names.map(name => offices.find(office => office.ministry === name)).filter((office): office is OfficeDefinition => !!office);
};

/** Who talks: the delegation by the mandate (quick), or the player round by round. */
export type NegotiationMode = 'simulated' | 'interactive';

interface NegotiationPrepViewProps {
    /** The mandate and who negotiates: both buttons sit in the bar, so there is no extra question before the talks. */
    onStartNegotiation: (data: NegotiationPrepData, mode: NegotiationMode) => void;
    onBack: () => void;
    /** The scene's head instead of the default (the opening: "Die Union lädt ein", the invitation and the mandate in one screen). */
    head?: { kicker: string; title: string; lead: string };
    /** A later term's talks (several terms), or a party other than the SPD in 2025; absent: the SPD's 2025 talks with the Union. */
    scenario?: NegotiationScenario;
    /** Who can lead the delegation: the player's party's people (absent: its roster at the start). */
    people?: Pick<PersonDefinition, 'id' | 'name' | 'real' | 'fields' | 'skills' | 'party'>[];
}


/** The mandate's ambition per field in words: "in allen Politikfeldern ein klares Profil" or field by field. */
function profileWords(fields: [string, number][]): string {
    const word = (value: number) => (value >= 65 ? 'ein klares Profil' : value >= 45 ? 'ein erkennbares Profil' : 'Zurückhaltung');
    const words = new Set(fields.map(([, value]) => word(value)));
    if (words.size === 1) return `in allen Politikfeldern ${word(fields[0][1])}`;
    return fields.map(([label, value]) => `${label}: ${word(value)}`).join('; ');
}

export const NegotiationPrepView = ({ onStartNegotiation, onBack, scenario, people, head }: NegotiationPrepViewProps) => {
    const situation = negotiationContext(null, scenario);
    const NEGOTIATORS = (people ?? peopleFor(situation.player)).filter(person => person.real);
    // The ministries on the table: in a coalition of three or four the further members took theirs by seats beforehand.
    const available = situation.scenario.offices;
    const [defaults] = useState(() => {
        const mandate = defaultMandateFor(situation.player, NEGOTIATORS);
        const open = mandate.ministryPriority.filter(ministry => available.some(office => office.ministry === ministry));
        // The mandate needs three ministries; where the others took some, the heaviest left on the table fill in.
        for (const office of [...available].sort((a, b) => b.weight - a.weight)) if (open.length < 3 && !open.includes(office.ministry)) open.push(office.ministry);
        return { ...mandate, ministryPriority: open };
    });

    // State 1: Ministry Priorities (Simple Array for Ordering)
    const [ministryPriority, setMinistryPriority] = useState<Ministry[]>(defaults.ministryPriority);

    // State 2: Policy Sliders & Guidelines [UPDATED]
    const [policies, setPolicies] = useState<Record<PolicyCluster, { value: number; guideline: string }>>(() => Object.fromEntries(
        POLICY_CLUSTERS.map(cluster => [cluster, { value: defaults.clusterPositions[cluster].ambition, guideline: '' }]),
    ) as Record<PolicyCluster, { value: number; guideline: string }>);

    // State 4: General Strategy [NEW]
    const [generalStrategy, setGeneralStrategy] = useState('');

    // Negotiating line: mandate against the members' judgement
    const [stance, setStance] = useState(defaults.stance);

    // The full mandate is one click away; first come the two decisions that shape the talks (vision 11.5, criterion 1).
    const [detail, setDetail] = useState(false);
    // Owner's ballot (c06, Dec 3): the mandate in minute two was "überfordernd"; (c12, Dec 4) a sentence alone too little.
    // First comes the delegation's proposal with the two decisions as chips; the full mandate is for those who want it.

    // State 3: Negotiators 
    const [negotiators, setNegotiators] = useState<Record<PolicyCluster, string>>(defaults.leadNegotiators);

    // Derived State: Policy Budget
    const currentBudgetUsage = Object.values(policies).reduce((a, b) => a + b.value, 0);
    const isBudgetValid = currentBudgetUsage <= POLICY_BUDGET;

    // Handlers
    const handleMoveMinistry = (index: number, direction: -1 | 1) => {
        const newItems = [...ministryPriority];
        if (index + direction < 0 || index + direction >= newItems.length) return;
        [newItems[index], newItems[index + direction]] = [newItems[index + direction], newItems[index]];
        setMinistryPriority(newItems);
    };

    /** The ministry the delegation must bring home: first in the order, the rest keeps its order (five at most). */
    const handleInsist = (name: Ministry) => {
        setMinistryPriority([name, ...ministryPriority.filter(m => m !== name)].slice(0, 5));
    };

    const handleRemoveMinistry = (index: number) => {
        setMinistryPriority(ministryPriority.filter((_, i) => i !== index));
    };

    const handleAddMinistry = (name: Ministry) => {
        if (ministryPriority.length >= 5) return;
        setMinistryPriority([...ministryPriority, name]);
    };

    const handlePolicyChange = (domain: PolicyCluster, value: number) => {
        const diff = value - policies[domain].value;
        if (currentBudgetUsage + diff > POLICY_BUDGET && diff > 0) return;
        setPolicies(prev => ({ ...prev, [domain]: { ...prev[domain], value } }));
    };

    const handleGuidelineChange = (domain: PolicyCluster, text: string) => {
        setPolicies(prev => ({ ...prev, [domain]: { ...prev[domain], guideline: text } }));
    };

    const handleNegotiatorChange = (domain: PolicyCluster, newPoliticianId: string) => {
        setNegotiators(prev => {
            const currentAssignments = { ...prev };
            const oldPoliticianId = currentAssignments[domain];
            const existingDomain = Object.keys(currentAssignments).find(
                key => currentAssignments[key as PolicyCluster] === newPoliticianId && key !== domain
            ) as PolicyCluster | undefined;

            if (existingDomain) {
                return {
                    ...currentAssignments,
                    [domain]: newPoliticianId,
                    [existingDomain]: oldPoliticianId
                };
            }
            return {
                ...currentAssignments,
                [domain]: newPoliticianId
            };
        });
    };

    const isValid = ministryPriority.length >= 3 && isBudgetValid;
    const start = (mode: NegotiationMode) => isValid && onStartNegotiation({
        ministryPriority,
        clusterPositions: Object.fromEntries(
            POLICY_CLUSTERS.map(c => [c, { ambition: policies[c].value, guideline: policies[c].guideline }])
        ) as Record<PolicyCluster, { ambition: number; guideline: string }>,
        leadNegotiators: negotiators,
        generalStrategy,
        stance,
    }, mode);

    const partnerLabel = partyName(situation, situation.partner);
    // The promises on the table: the 2025 campaign promises of the SPD and the Union, otherwise the parties' red lines (their promises in the world).
    const actorOf = (party: string) => situation.scenario.actors.find(actor => actor.id === party);
    const promises: [string, string[], string][] = situation.player === 'SPD' && situation.partner === 'CDU'
        ? [['SPD', INITIAL_SPD_PROMISES.map(promise => promise.text), partyColour('SPD')], ['CDU/CSU', INITIAL_CDU_PROMISES.map(promise => promise.text), partyColour('CDU')]]
        : [situation.player, situation.partner].map(party => [partyName(situation, party), (actorOf(party)?.redLines ?? []).map(line => line.label), partyColour(party)]);

    const used = Math.min(100, (currentBudgetUsage / POLICY_BUDGET) * 100);
    return (
        <div className="space-y-8 pb-28">
            <SceneHead
                kicker={head?.kicker ?? 'Vor den Gesprächen'}
                title={head?.title ?? 'Dein Mandat für die Delegation'}
                lead={head && !detail ? head.lead : detail ? `Was ist dir das Wichtigste? Danach verhandelt deine Delegation – oder du selbst. Dein Gegenüber (${partnerLabel}) bewertet jedes Paket nach eigenen Zielen und roten Linien; am Ende stimmen deine Mitglieder ab.` : `Deine Delegation hat einen Vorschlag. Passt er, geht es los: Gespräche mit ${partnerLabel}.`}
            />

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
                <div className="space-y-6">
                    {!detail && (
                        <section aria-labelledby="mandate-proposal" className="animate-fade-in rounded-2xl border border-primary/45 bg-card p-6 sm:p-8">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Der Vorschlag deiner Delegation</p>
                            <h2 id="mandate-proposal" className="mt-2 font-display text-2xl font-semibold leading-snug sm:text-3xl">Wir bestehen auf dem Ressort {ministryPriority[0]} und verhandeln {stance <= 25 ? 'hart für deine Prioritäten' : stance >= 75 ? 'so, dass die Basis mitgeht' : 'ausgewogen'}.</h2>
                            {/* Owner's ballot (c12, Dec 4): one sentence alone was too little, the full mandate too much — „iwas dazwischen“.
                                The two decisions that shape the talks sit right under the sentence as chips; the sentence follows them. */}
                            <div className="mt-5 space-y-4">
                                <div>
                                    <p id="mandate-first" className="mb-2 text-sm font-medium">Das Ressort, auf das du bestehst</p>
                                    <div role="radiogroup" aria-labelledby="mandate-first" className="flex flex-wrap gap-2">
                                        {QUICK_CHOICES(defaults.ministryPriority, ministryPriority, available).map(office => {
                                            const chosen = ministryPriority[0] === office.ministry;
                                            return (
                                                <button key={office.ministry} type="button" role="radio" aria-checked={chosen} onClick={() => handleInsist(office.ministry)}
                                                    className={cn('min-h-11 rounded-full border-2 px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary', chosen ? 'border-primary bg-primary/10 font-semibold' : 'border-border bg-background hover:border-primary/50')}>
                                                    {office.ministry}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <p className="mt-2 text-sm text-muted-foreground">{available.find(office => office.ministry === ministryPriority[0])?.description}</p>
                                </div>
                                <div>
                                    <p id="negotiating-line-chips" className="mb-2 text-sm font-medium">Wie hart verhandelt wird</p>
                                    <div role="radiogroup" aria-labelledby="negotiating-line-chips" className="grid grid-cols-3 gap-2">
                                        {NEGOTIATING_LINES.map(line => (
                                            <button key={line.value} type="button" role="radio" aria-checked={line.value === stance} onClick={() => setStance(line.value)}
                                                className={cn('min-h-11 rounded-xl border-2 px-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary', line.value === stance ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground hover:text-foreground')}>
                                                {line.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <p className="mt-5 text-sm text-muted-foreground">Den Rest holt deine Delegation nach Gewicht: {ministryPriority.slice(1, 3).join(', ')} und {profileWords(POLICY_CLUSTERS.map(cluster => [POLICY_CLUSTER_DISPLAY_NAMES[cluster], policies[cluster].value]))}. Am Ende stimmen deine Mitglieder ab.</p>
                            <Button variant="outline" size="sm" className="mt-3" aria-expanded={false} onClick={() => setDetail(true)}>Mandat im Detail anpassen</Button>
                        </section>
                    )}
                    {detail && (
                    <>
                    <section aria-labelledby="mandate-ministries" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                        <StepTitle id="mandate-ministries" number={1} title="Ressorts" hint="Bis zu fünf, in deiner Reihenfolge. Das oberste gilt als unverhandelbar; mindestens drei braucht das Mandat." />
                        <ol className="space-y-2">
                            {ministryPriority.map((m, idx) => (
                                <li key={m} className={cn('flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5', idx === 0 ? 'border-primary/40 bg-primary/10' : 'border-border bg-background')}>
                                    <span className="flex min-w-0 items-center gap-3">
                                        <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-numeric text-xs font-bold', idx === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>{idx + 1}</span>
                                        <span className={cn('truncate', idx === 0 && 'font-semibold')}>{m}</span>
                                        {idx === 0 && <span className="hidden rounded bg-card px-1.5 py-0.5 text-[11px] text-muted-foreground sm:inline">unverhandelbar</span>}
                                    </span>
                                    <span className="flex shrink-0 gap-1">
                                        <Button size="icon" variant="ghost" aria-label={`${m} höher priorisieren`} className="h-8 w-8 rounded-full" onClick={() => handleMoveMinistry(idx, -1)} disabled={idx === 0}><ArrowUp className="h-4 w-4" /></Button>
                                        <Button size="icon" variant="ghost" aria-label={`${m} niedriger priorisieren`} className="h-8 w-8 rounded-full" onClick={() => handleMoveMinistry(idx, 1)} disabled={idx === ministryPriority.length - 1}><ArrowDown className="h-4 w-4" /></Button>
                                        <Button size="icon" variant="ghost" aria-label={`${m} entfernen`} className="h-8 w-8 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={() => handleRemoveMinistry(idx)}><X className="h-4 w-4" /></Button>
                                    </span>
                                </li>
                            ))}
                        </ol>
                        {ministryPriority.length < 5 && (
                            <div className="mt-4 border-t border-dashed border-border pt-4">
                                <p className="mb-2 text-xs font-medium text-muted-foreground">Hinzufügen</p>
                                <div className="flex flex-wrap gap-1.5">
                                    {available.filter(m => !ministryPriority.includes(m.ministry)).map(m => (
                                        <button key={m.ministry} type="button" onClick={() => handleAddMinistry(m.ministry)}
                                            className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs transition-colors hover:border-primary/50 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
                                            + {m.ministry}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </section>

                    <section aria-labelledby="mandate-priorities" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                        <StepTitle id="mandate-priorities" number={2} title="Schwerpunkte" hint="Wie viel dir jedes Feld wert ist. Dein politisches Kapital reicht für 350 Punkte." />
                        <div className="mb-5 flex items-center gap-3">
                            <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true"><span className={cn('block h-full rounded-full', isBudgetValid ? 'bg-primary' : 'bg-destructive')} style={{ width: `${used}%` }} /></span>
                            <span className={cn('font-numeric text-sm font-semibold', isBudgetValid ? 'text-foreground' : 'text-destructive')} role="status" aria-label="Politisches Kapital">{currentBudgetUsage} / {POLICY_BUDGET}</span>
                        </div>
                        <ul className="space-y-4">
                            {POLICY_CLUSTERS.map(domain => (
                                <li key={domain} className="space-y-1.5">
                                    <div className="flex items-baseline justify-between gap-2 text-sm">
                                        <label htmlFor={`ambition-${domain}`} className="font-medium">{POLICY_CLUSTER_DISPLAY_NAMES[domain]}</label>
                                        <span className="font-numeric text-muted-foreground">{policies[domain].value}</span>
                                    </div>
                                    <input id={`ambition-${domain}`} type="range" aria-label={POLICY_CLUSTER_DISPLAY_NAMES[domain]} min="0" max="100" step="10"
                                        value={policies[domain].value} onChange={(e) => handlePolicyChange(domain, parseInt(e.target.value))}
                                        className="w-full cursor-pointer accent-primary" />
                                    <input type="text" aria-label={`Leitlinie: ${POLICY_CLUSTER_DISPLAY_NAMES[domain]}`} placeholder="Leitlinie (optional), z. B. „Kein Limit“"
                                        className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs placeholder:text-muted-foreground/70 focus-visible:outline-2 focus-visible:outline-primary"
                                        value={policies[domain].guideline} onChange={(e) => handleGuidelineChange(domain, e.target.value)} />
                                </li>
                            ))}
                        </ul>
                    </section>

                    <NegotiatingLine value={stance} onChange={setStance} />
                    <Button variant="ghost" size="sm" aria-expanded={true} onClick={() => setDetail(false)}>Nur das Wichtigste zeigen</Button>
                    </>
                    )}
                </div>

                <aside className="space-y-4 lg:sticky lg:top-6">
                    <BargainingSituation ctx={situation} />

                    {detail && <section aria-labelledby="mandate-notes" className="rounded-2xl border border-border bg-card p-5">
                        <h2 id="mandate-notes" className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Für die Delegation</h2>
                        <p className="mb-3 text-xs text-muted-foreground">Strategie, Leitlinien und Verhandlungsführung liest heute noch niemand; sie wirken, sobald der Game Master die Verhandlungen führt.</p>
                        <textarea aria-label="Übergeordnete Strategie" placeholder="z. B. Sozialen Fortschritt sichern, aber keine neuen Schulden …"
                            className="min-h-[88px] w-full rounded-xl border border-border bg-background p-3 text-sm focus-visible:outline-2 focus-visible:outline-primary"
                            value={generalStrategy} onChange={(e) => setGeneralStrategy(e.target.value)} />
                        <ul className="mt-3 space-y-2">
                            {Object.entries(negotiators).map(([domain, currentId]) => (
                                <li key={domain} className="flex items-center gap-2.5">
                                    <Portrait person={NEGOTIATORS.find(person => person.id === currentId) ?? { name: '?', real: true }} size="sm" />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[11px] text-muted-foreground">{POLICY_CLUSTER_DISPLAY_NAMES[domain as PolicyCluster]}</span>
                                        <select aria-label={`Verhandlungsführung: ${POLICY_CLUSTER_DISPLAY_NAMES[domain as PolicyCluster]}`}
                                            className="w-full truncate rounded-md border border-border bg-background px-2 py-1 text-sm"
                                            value={currentId} onChange={(e) => handleNegotiatorChange(domain as PolicyCluster, e.target.value)}>
                                            {NEGOTIATORS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                        </select>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>}

                    {promises.some(([, items]) => items.length > 0) && <details className="rounded-2xl border border-border bg-card p-5">
                        <summary className="cursor-pointer text-sm font-semibold">Wahlversprechen von {promises.map(([name]) => name).join(' und ')}</summary>
                        <div className="mt-3 space-y-4 text-sm">
                            {promises.filter(([, items]) => items.length > 0).map(([name, items, colour]) => (
                                <div key={name}>
                                    <p className="mb-1.5 flex items-center gap-2 font-medium"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: colour }} aria-hidden="true" />{name}</p>
                                    <ul className="space-y-1">
                                        {items.map(text => <li key={text} className="text-muted-foreground">{text}</li>)}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    </details>}
                </aside>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card/95 px-4 py-3 backdrop-blur-lg sm:px-6">
                <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-3">
                    <Button variant="ghost" onClick={onBack} className="gap-1.5 px-2 sm:px-4" aria-label="Zurück"><ArrowLeft className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Zurück</span></Button>
                    <div className="flex items-center gap-2 sm:gap-3">
                        {!isValid && <span className="hidden text-xs text-destructive sm:inline">{!isBudgetValid ? 'Politisches Kapital überschritten' : 'Mindestens 3 Ministerien wählen'}</span>}
                        {/* Two ways into the talks, named by what happens (no dialog in between). */}
                        <Button variant="outline" className="h-11 px-3 sm:px-4" disabled={!isValid} onClick={() => start('interactive')}
                            title="Du führst die Gespräche: Angebote prüfen, Gegenangebote machen, annehmen – Runde für Runde.">
                            Selbst verhandeln
                        </Button>
                        <Button size="lg" className="group h-11 gap-1 px-4 sm:px-6" disabled={!isValid} onClick={() => start('simulated')}
                            title="Deine Delegation verhandelt nach diesem Mandat; du siehst den Verlauf und das Mitgliedervotum.">
                            Delegation schicken<ChevronRight className="hidden h-5 w-5 transition-transform group-hover:translate-x-1 sm:block" aria-hidden="true" />
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
};

function StepTitle({ id, number, title, hint }: { id: string; number: number; title: string; hint: string }) {
    return (
        <div className="mb-4">
            <h2 id={id} className="flex items-center gap-2.5 font-display text-xl font-semibold">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-foreground font-numeric text-sm text-background" aria-hidden="true">{number}</span>{title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
        </div>
    );
}

const NEGOTIATING_LINES: { value: number; label: string; hint: string }[] = [
    { value: 0, label: 'Mandat durchsetzen', hint: 'Die Delegation holt das Maximum für deine Prioritäten heraus, auch wenn die Basis murrt.' },
    { value: 50, label: 'Ausgewogen', hint: 'Die Delegation wägt deine Prioritäten gegen die Zustimmung der Flügel ab.' },
    { value: 100, label: 'Basis mitnehmen', hint: 'Die Delegation achtet vor allem darauf, dass die Flügel den Vertrag mittragen, auch auf Kosten deiner Prioritäten.' },
];

/** How hard the delegation pushes the mandate against what the members will accept. */
function NegotiatingLine({ value, onChange, number = 3 }: { value: number; onChange: (value: number) => void; number?: number }) {
    const current = NEGOTIATING_LINES.find(line => line.value === value) ?? NEGOTIATING_LINES[1];
    return (
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6" aria-labelledby="negotiating-line">
            <h2 className="flex items-center gap-2.5 font-display text-xl font-semibold"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-foreground font-numeric text-sm text-background" aria-hidden="true">{number}</span><span id="negotiating-line">Verhandlungslinie</span></h2>
            <p className="mt-1 mb-4 text-sm text-muted-foreground">Steuert deine Delegation im Schnellmodus und den „Wert für dein Mandat“, wenn du selbst verhandelst. Sie wirkt dort, wo dein Mandat und die Flügel Verschiedenes wollen.</p>
            <div role="radiogroup" aria-labelledby="negotiating-line" className="grid grid-cols-3 gap-2">
                {NEGOTIATING_LINES.map(line => (
                    <button
                        key={line.value}
                        type="button"
                        role="radio"
                        aria-checked={line.value === current.value}
                        onClick={() => onChange(line.value)}
                        className={cn('rounded-lg border px-2 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary',
                            line.value === current.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground hover:text-foreground')}
                    >
                        {line.label}
                    </button>
                ))}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{current.hint}</p>
        </section>
    );
}

/** What the delegation is up against: seats, the partner's priorities and red lines, the member vote. */
function BargainingSituation({ ctx }: { ctx: ReturnType<typeof negotiationContext> }) {
    const partner = ctx.scenario.actors.find(actor => actor.id === ctx.partner)!;
    const salience = partner.preferences.salience;
    const priorities = [...ctx.scenario.issues].sort((a, b) => salience[b.id] - salience[a.id]).slice(0, 3);
    const { seats, memberVote } = ctx.scenario.params;
    const own = partyName(ctx, ctx.player);
    const other = partyName(ctx, ctx.partner);
    return (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5" aria-label="Verhandlungslage">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Verhandlungslage</h2>
            <div className="text-sm">
                <div className="mb-2 flex h-3 overflow-hidden rounded-full" aria-hidden="true">
                    <span style={{ width: `${ctx.weights.player * 100}%`, backgroundColor: partyColour(ctx.player) }} />
                    <span className="flex-1" style={{ backgroundColor: partyColour(ctx.partner) }} />
                </div>
                <p><strong className="font-numeric">{seats[ctx.player]}</strong> Sitze {withArticle(own, 'genitive')}, <strong className="font-numeric">{seats[ctx.partner]}</strong> Sitze: {other}.</p>
                <p className="text-muted-foreground">Verhandlungsgewicht {withArticle(own, 'genitive')}: {Math.round(ctx.weights.player * 100)} %. Ein fairer Kompromiss teilt Ämter und Kurs ungefähr in diesem Verhältnis.</p>
            </div>
            <div className="text-sm">
                <p className="font-medium">Wichtig für {withArticle(other, 'accusative')}</p>
                <ul className="mt-1 flex flex-wrap gap-1.5">
                    {priorities.map(issue => <li key={issue.id} className="rounded-full border border-border bg-background px-2.5 py-0.5">{issue.label}</li>)}
                </ul>
            </div>
            {(partner.redLines ?? []).length > 0 && (
                <details className="group text-sm">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg font-medium focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                        <span>Was {withArticle(other, 'nominative')} nicht mitmacht <span className="font-normal text-muted-foreground">({partner.redLines!.length} rote Linien)</span></span>
                        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                    </summary>
                    <ul className="mt-1 space-y-1">
                        {partner.redLines!.map(line => <li key={line.label} className="flex gap-2"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-sm bg-nein" aria-hidden="true" />{line.label}</li>)}
                    </ul>
                </details>
            )}
            <p className="text-xs text-muted-foreground">
                {ctx.player === 'SPD'
                    ? `Der Vertrag braucht eine Mehrheit im SPD-Mitgliedervotum (${memberVote.source}). Dein Gegenüber kennt diese Hürde.`
                    : `Der Vertrag braucht die Zustimmung deiner Partei (${memberVote.source}). Dein Gegenüber kennt diese Hürde.`}
            </p>
        </section>
    );
}
