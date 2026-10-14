"use client";

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronRight, Sparkles } from 'lucide-react';
import type { Ministry } from '@/lib/types/enums';
import type { Office, PersonDefinition } from '@/lib/types/world';
import { PEOPLE_2025 } from '@/lib/game-data/scenario-2025/people';
import { fieldMatch, officeFit, officesFor, officeTitle, recommendedTeam } from '@/lib/game-engine/world/people-core';
import { MODEL } from '@/lib/game-engine/world/constants';
import { fitVerdict, placeInTeam, strengths } from '@/lib/game-engine/team';
import { SkillMeter, wingLabel } from '@/components/game/team/PersonCard';
import { BENCH, DraggablePerson, DropZone, OfficeBoard } from '@/components/people/OfficeBoard';
import { SKILLS } from '@/lib/game-engine/world/people-core';

interface CabinetSelectionViewProps {
    obtainedMinistries: Ministry[];
    /** Ministers by ministry, and the party's offices (parliamentary group, general secretary). */
    onFormCabinet: (assignments: Record<Ministry, string>, partyOffices: Record<string, string>) => void;
    onBack: () => void;
}

/** The offices people held at the start, for the bench ("bisher: Fraktionsvorsitz"). */
const START_OFFICES: Record<string, string> = { party_chair: 'Parteivorsitz', group_leader: 'Fraktionsvorsitz', general_secretary: 'Generalsekretariat' };

const selectClass = 'w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** The ministers' expertise as the government's capacity will count it (the world's rule, data model 2.10). */
function expertiseFactor(offices: Office[], team: Record<string, string>, people: Map<string, PersonDefinition>) {
    const ministers = offices.filter(office => office.kind === 'minister' && team[office.id]);
    if (!ministers.length) return null;
    const average = ministers.reduce((sum, office) => {
        const person = people.get(team[office.id])!;
        return sum + person.skills.expertise * (fieldMatch(person, office) ? 1 : 0.8);
    }, 0) / ministers.length;
    const value = Math.min(1.2, Math.max(0.8, 1 + MODEL.people.capacitySpread * (average - MODEL.people.capacityCenter) / 8));
    return { average, value };
}

/**
 * Forming the team (vision pillar 5): who runs the SPD's ministries, leads
 * the parliamentary group and the party's headquarters. The choice counts:
 * ministers' expertise shapes how much the government can carry, the team's
 * skills decide how talks and appearances go, and people grow in office.
 */
export const CabinetSelectionView = ({ obtainedMinistries, onFormCabinet, onBack }: CabinetSelectionViewProps) => {
    const offices = useMemo(() => officesFor({ meta: { player: 'SPD', round: 1, ministries: Object.fromEntries(obtainedMinistries.map(ministry => [ministry, 'SPD'])) } }), [obtainedMinistries]);
    const people = useMemo(() => new Map(PEOPLE_2025.map(person => [person.id, person])), []);
    const [team, setTeam] = useState<Record<string, string>>({});

    const chosen = new Set(Object.values(team));
    const complete = offices.every(office => team[office.id]);
    const factor = expertiseFactor(offices, team, people);
    const wings = Object.values(team).map(id => wingLabel(people.get(id)?.wing)).filter((wing): wing is string => !!wing);
    const wingCounts = [...new Set(wings)].map(wing => `${wing} ${wings.filter(entry => entry === wing).length}`);

    const choose = (office: string, person: string) => setTeam(current => {
        const next = { ...current };
        for (const [key, value] of Object.entries(next)) if (value === person) delete next[key];
        if (person) next[office] = person; else delete next[office];
        return next;
    });
    /** A drop: onto the bench frees the person; onto an office seats them there, and whoever sat there takes their old place. */
    const drop = (person: string, place: string) => setTeam(current => placeInTeam(current, person, place, BENCH));
    const submit = () => {
        const ministers = Object.fromEntries(offices.filter(office => office.kind === 'minister').map(office => [office.ministry!, team[office.id]])) as Record<Ministry, string>;
        const party = Object.fromEntries(offices.filter(office => office.kind !== 'minister').map(office => [office.id, team[office.id]]));
        onFormCabinet(ministers, party);
    };
    const officeById = new Map(offices.map(office => [office.id, office]));
    const placeName = (id: string) => (id === BENCH ? 'die Bank (ohne Amt)' : officeTitle(officeById.get(id)!));
    const boardPeople = useMemo(() => new Map(PEOPLE_2025.map(person => [person.id, { id: person.id, name: person.name, party: person.party, real: person.real }])), []);
    const benchPeople = PEOPLE_2025
        .filter(person => !chosen.has(person.id))
        .sort((a, b) => Number(!!b.startOffice) - Number(!!a.startOffice) || b.popularity - a.popularity);
    const startLabel = (id: string) => (id.startsWith('minister:') ? `Ministerium ${id.slice('minister:'.length)}` : START_OFFICES[id] ?? id);

    return (
        <OfficeBoard people={boardPeople} placeName={placeName} onDrop={drop}>
          {dragging => (
            <div className="space-y-8 animate-fade-in">
            <div className="text-center space-y-3">
                <h1 className="font-display text-3xl lg:text-4xl tracking-tight">Ihr Team</h1>
                <p className="text-muted-foreground max-w-2xl mx-auto">
                    Wer führt die SPD-Ministerien, die Fraktion und das Willy-Brandt-Haus? Ziehen Sie Ihre Leute in die Ämter – oder wählen Sie im Feld darunter. Die Fachkenntnis Ihrer Ministerinnen und Minister bestimmt, wie viel Ihre Regierung tragen kann; Verhandlungsgeschick, Auftritt und Organisation entscheiden, wie Ihre Aufträge laufen. Menschen wachsen im Amt.
                </p>
                <p className="text-xs text-muted-foreground max-w-2xl mx-auto">Reale Personen erscheinen mit dem Amt, das sie zu Beginn 2025 hatten; ihre Fähigkeiten sind Schätzungen des Spiels, keine Urteile, und unter „Modellwerte“ einstellbar. Ohne lizenziertes Foto zeigt das Spiel reale Personen als Silhouette; Talente aus der zweiten Reihe sind fiktiv und gezeichnet.</p>
            </div>

            <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)] gap-8">
                <div className="grid gap-4 md:grid-cols-2 content-start">
                    {offices.map(office => {
                        const title = officeTitle(office);
                        const selected = team[office.id] ? people.get(team[office.id]) : undefined;
                        const candidates = PEOPLE_2025
                            .map(person => ({ person, fit: officeFit(person, office) }))
                            .sort((a, b) => b.fit - a.fit || b.person.popularity - a.person.popularity);
                        const hint = dragging ? fitVerdict(people.get(dragging.id)!, office) : null;
                        return (
                            <DropZone key={office.id} id={office.id} hint={hint?.text} tone={hint?.tone} className="rounded-2xl">
                              <div role="group" aria-label={office.kind === 'minister' ? office.ministry : title} className="rounded-2xl border border-border bg-card p-4 space-y-3 h-full">
                                <h3 className="font-display font-semibold">{title}</h3>
                                {selected ? (
                                    <div className="space-y-2">
                                        <DraggablePerson person={boardPeople.get(selected.id)!} note={fitVerdict(selected, office).text} />
                                        <div className="space-y-1 px-1">{SKILLS.map(skill => <SkillMeter key={skill} skill={skill} value={selected.skills[skill]} />)}</div>
                                    </div>
                                ) : (
                                    <div className="flex h-[58px] items-center justify-center rounded-xl border-2 border-dashed border-border text-sm text-muted-foreground">Person hierher ziehen</div>
                                )}
                                <select className={selectClass} value={team[office.id] ?? ''} onChange={event => choose(office.id, event.target.value)} aria-label={`Besetzung: ${title}`}>
                                    <option value="">Person wählen</option>
                                    {candidates.map(({ person }) => {
                                        const elsewhere = chosen.has(person.id) && team[office.id] !== person.id;
                                        const note = office.kind === 'minister' ? (fieldMatch(person, office) ? 'kennt das Fachgebiet' : 'fachfremd') : strengths(person)[0];
                                        return <option key={person.id} value={person.id}>{person.name}{person.startOffice === office.id ? ' – im Amt' : ''} – {note}{elsewhere ? ' (anderswo eingeplant)' : ''}</option>;
                                    })}
                                </select>
                              </div>
                            </DropZone>
                        );
                    })}
                </div>

                <div className="space-y-6">
                    <DropZone id={BENCH} hint={dragging && chosen.has(dragging.id) ? 'zurück auf die Bank' : null} className="rounded-2xl">
                      <section aria-labelledby="bench-title" className="rounded-2xl border border-border bg-card p-4">
                        <h3 id="bench-title" className="font-display font-semibold">Ihre Leute ohne Amt</h3>
                        <p className="text-xs text-muted-foreground mb-3">In ein Amt ziehen; hierher zurückziehen gibt das Amt frei.</p>
                        {benchPeople.length ? (
                            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 max-h-[420px] overflow-y-auto pr-1">
                                {benchPeople.map(person => (
                                    <li key={person.id}><DraggablePerson person={boardPeople.get(person.id)!} note={person.startOffice ? `bisher: ${startLabel(person.startOffice)}` : strengths(person)[0]} /></li>
                                ))}
                            </ul>
                        ) : <p className="text-sm text-muted-foreground">Alle sind eingeplant.</p>}
                      </section>
                    </DropZone>
                    <div className="rounded-2xl border border-border bg-card p-6 lg:sticky lg:top-8 border-t-4 border-t-party-spd space-y-5">
                        <h3 className="font-display font-semibold text-xl">Teamcheck</h3>
                        <Button variant="outline" className="w-full gap-2" onClick={() => setTeam(current => ({
                            ...recommendedTeam(PEOPLE_2025.filter(person => !Object.values(current).includes(person.id)), offices.filter(office => !current[office.id])),
                            ...current,
                        }))}>
                            <Sparkles className="w-4 h-4" aria-hidden="true" />Team vorschlagen
                        </Button>
                        <p className="text-xs text-muted-foreground -mt-3">Füllt die noch freien Ämter mit den Passendsten; Ihre Wahl bleibt.</p>
                        <dl className="space-y-3 text-sm">
                            <div>
                                <dt className="text-muted-foreground">Besetzt</dt>
                                <dd className="font-medium tabular-nums">{Object.keys(team).length} von {offices.length} Ämtern</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Fachkenntnis der Ministerinnen und Minister</dt>
                                <dd className="font-medium">{factor ? `Ø ${factor.average.toLocaleString('de-DE', { maximumFractionDigits: 1 })} – Gestaltungskraft ×${factor.value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '–'}</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Flügel im Team</dt>
                                <dd className="font-medium">{wingCounts.length ? wingCounts.join(' · ') : '–'}</dd>
                            </div>
                        </dl>
                        <div className="pt-2 space-y-3">
                            <Button size="lg" className="w-full group" disabled={!complete} onClick={submit}>
                                Regierung vereidigen
                                <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                            </Button>
                            <Button variant="ghost" className="w-full" onClick={onBack}>← Zurück zum Koalitionsvertrag</Button>
                        </div>
                    </div>
                </div>
            </div>
            </div>
          )}
        </OfficeBoard>
    );
};
