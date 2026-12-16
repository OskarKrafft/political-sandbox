"use client";

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronRight, Sparkles } from 'lucide-react';
import type { Ministry } from '@/lib/types/enums';
import type { Office, PersonDefinition, World } from '@/lib/types/world';
import { PEOPLE_2025 } from '@/lib/game-data/scenario-2025/people';
import { scenarioInstitutions } from '@/lib/game-data/scenario-2025/institutions';
import { fieldMatch, officeFit, officesFor, officeTitle, recommendedTeam, validTeam, withChancellor } from '@/lib/game-engine/world/people-core';
import { withArticle } from '@/lib/game-engine/world/party-names';
import { MODEL } from '@/lib/game-engine/world/constants';
import { fitVerdict, placeInTeam, strengths } from '@/lib/game-engine/team';
import { SkillMeter, wingLabel } from '@/components/game/team/PersonCard';
import { BENCH, DraggablePerson, DropZone, OfficeBoard } from '@/components/people/OfficeBoard';
import { SceneHead } from './CoalitionFrame';
import { SKILLS } from '@/lib/game-engine/world/people-core';

interface CabinetSelectionViewProps {
    obtainedMinistries: Ministry[];
    /** Ministers by ministry, and the party's offices (parliamentary group, general secretary). */
    onFormCabinet: (assignments: Record<Ministry, string>, partyOffices: Record<string, string>) => void;
    onBack: () => void;
    /** A later term (several terms): the world's people as they are now, its statutes, and who holds an office today. */
    world?: World;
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
        // A chair who also runs a ministry gives it part of the week.
        return sum + person.skills.expertise * (fieldMatch(person, office) ? 1 : 0.8) * (team.party_chair === person.id ? MODEL.people.doubleOfficeFocus : 1);
    }, 0) / ministers.length;
    const value = Math.min(1.2, Math.max(0.8, 1 + MODEL.people.capacitySpread * (average - MODEL.people.capacityCenter) / 8));
    return { average, value };
}

/** The party's statutes at the start: whether the chair may also run a ministry or the group (owner, October 15). */
const STATUTES = { meta: { player: 'SPD' }, institutions: Object.fromEntries(scenarioInstitutions().map(institution => [institution.id, institution])) } as unknown as Pick<World, 'meta' | 'institutions'>;

/**
 * Puts a person into an office. They leave their other offices — except that
 * the chair keeps the chair (or a new chair their ministry or group) where
 * the statute allows both.
 */
function placed(team: Record<string, string>, office: string, person: string, offices: Office[], statutes: Pick<World, 'meta' | 'institutions'> = STATUTES): Record<string, string> {
    const without = (keep: string | null) => Object.fromEntries(Object.entries(team).filter(([key, value]) => value !== person || key === keep));
    const held = Object.entries(team).filter(([key, value]) => value === person && key !== office).map(([key]) => key);
    for (const keep of [...held].sort((a, b) => Number(b === 'party_chair') - Number(a === 'party_chair'))) {
        const candidate = { ...without(keep), [office]: person };
        if (validTeam(statutes, candidate, offices)) return candidate;
    }
    return { ...without(null), [office]: person };
}

/** Where a party's headquarters sit (the general secretary's office), for the screen's lead. */
const HEADQUARTERS: Record<string, string> = { SPD: 'das Willy-Brandt-Haus', CDU: 'das Konrad-Adenauer-Haus', GRUNE: 'die Bundesgeschäftsstelle', LINKE: 'das Karl-Liebknecht-Haus', AFD: 'die Bundesgeschäftsstelle' };

/** The offices of the party's team after the talks: its ministries, the group, the chair and the headquarters. */
function teamOffices(obtainedMinistries: Ministry[], world?: World): Office[] {
    const player = world?.meta.player ?? 'SPD';
    return officesFor({ meta: { player, round: world?.meta.round ?? 1, ministries: Object.fromEntries(obtainedMinistries.map(ministry => [ministry, player])) } });
}

/**
 * The leadership's suggestion: fills what is free with the best fit (leading the government, the chair is the
 * candidate for the Chancellery as far as the statute allows). In a later term whoever holds an office keeps it.
 */
function suggestTeam(current: Record<string, string>, offices: Office[], roster: PersonDefinition[], statutes: Pick<World, 'meta' | 'institutions'>): Record<string, string> {
    const kept = withChancellor(statutes, current, offices, current.party_chair ?? roster.find(person => person.startOffice === 'party_chair')?.id);
    return { ...recommendedTeam(roster.filter(person => !Object.values(kept).includes(person.id)), offices.filter(office => !kept[office.id])), ...kept };
}

const rosterOf = (world?: World): PersonDefinition[] => (world?.people ? Object.values(world.people.persons) : PEOPLE_2025);
const holdersOf = (offices: Office[], world?: World): Record<string, string> => (world?.people
    ? Object.fromEntries(offices.flatMap(office => { const holder = world.people!.offices[office.id]?.holder; return holder ? [[office.id, holder]] : []; }))
    : {});

/** Ministers by ministry and the party's offices, split as `onFormCabinet` takes them. */
function splitTeam(team: Record<string, string>, offices: Office[]) {
    const ministers = Object.fromEntries(offices.filter(office => office.kind === 'minister').map(office => [office.ministry!, team[office.id]])) as Record<Ministry, string>;
    const party = Object.fromEntries(offices.filter(office => office.kind !== 'minister').map(office => [office.id, team[office.id]]));
    return { ministers, party };
}

/**
 * The team the leadership proposes, ready to swear in (December 16: the contract's screen swears it in with one tap;
 * changing it is the second way, not a required step). Each office with its holder, for the contract's summary.
 */
export function suggestedCabinet(obtainedMinistries: Ministry[], world?: World) {
    const offices = teamOffices(obtainedMinistries, world);
    const roster = rosterOf(world);
    const team = suggestTeam(holdersOf(offices, world), offices, roster, world ?? STATUTES);
    const people = new Map(roster.map(person => [person.id, person]));
    const seats = offices.filter(office => team[office.id]).map(office => ({ office: officeTitle(office), person: people.get(team[office.id])! }));
    return { ...splitTeam(team, offices), seats };
}

/**
 * Forming the team (vision pillar 5): who runs the party's ministries, leads
 * the parliamentary group and the party's headquarters. The choice counts:
 * ministers' expertise shapes how much the government can carry, the team's
 * skills decide how talks and appearances go, and people grow in office.
 */
export const CabinetSelectionView = ({ obtainedMinistries, onFormCabinet, onBack, world }: CabinetSelectionViewProps) => {
    const player = world?.meta.player ?? 'SPD';
    const partyLabel = world?.actors[player]?.displayName ?? 'SPD';
    const offices = useMemo(() => teamOffices(obtainedMinistries, world), [obtainedMinistries, world]);
    // The 2025 roster, or in a later term the party's people as the world holds them (grown, aged in office, new talents).
    const roster = useMemo<PersonDefinition[]>(() => rosterOf(world), [world]);
    const statutes = world ?? STATUTES;
    const people = useMemo(() => new Map(roster.map(person => [person.id, person])), [roster]);
    // The leadership's suggestion fills what is free (October 28: the screen opens with a whole team to change, not ten
    // empty slots). In a later term whoever holds an office that continues keeps it unless the player changes it.
    const suggest = (current: Record<string, string>) => suggestTeam(current, offices, roster, statutes);
    const [team, setTeam] = useState<Record<string, string>>(() => suggest(holdersOf(offices, world)));
    const heldNow = (id: string) => (world?.people ? Object.values(world.people.offices).find(office => office.holder === id) : undefined);

    const chosen = new Set(Object.values(team));
    const complete = offices.every(office => team[office.id]);
    const factor = expertiseFactor(offices, team, people);
    const wings = Object.values(team).map(id => wingLabel(people.get(id)?.wing)).filter((wing): wing is string => !!wing);
    const wingCounts = [...new Set(wings)].map(wing => `${wing} ${wings.filter(entry => entry === wing).length}`);

    const choose = (office: string, person: string) => setTeam(current => {
        if (person) return placed(current, office, person, offices, statutes);
        const next = { ...current };
        delete next[office];
        return next;
    });
    const chair = team.party_chair ? people.get(team.party_chair) : undefined;
    const chairSecond = chair ? offices.find(office => office.id !== 'party_chair' && team[office.id] === chair.id) : undefined;
    /** A drop: onto the bench frees the person; onto an office seats them there, and whoever sat there takes their old place. */
    const drop = (person: string, place: string) => setTeam(current => placeInTeam(current, person, place, BENCH));
    const submit = () => {
        const { ministers, party } = splitTeam(team, offices);
        onFormCabinet(ministers, party);
    };
    const officeById = new Map(offices.map(office => [office.id, office]));
    const placeName = (id: string) => (id === BENCH ? 'die Bank (ohne Amt)' : officeTitle(officeById.get(id)!));
    const boardPeople = useMemo(() => new Map(roster.map(person => [person.id, { id: person.id, name: person.name, party: person.party, real: person.real }])), [roster]);
    const benchPeople = roster
        .filter(person => !chosen.has(person.id))
        .sort((a, b) => Number(!!(heldNow(b.id) ?? b.startOffice)) - Number(!!(heldNow(a.id) ?? a.startOffice)) || b.popularity - a.popularity);
    const startLabel = (id: string) => (id.startsWith('minister:') ? `Ministerium ${id.slice('minister:'.length)}` : START_OFFICES[id] ?? id);
    const benchNote = (person: PersonDefinition) => {
        const held = heldNow(person.id);
        if (held) return `bisher: ${officeTitle(held)}`;
        if (person.role) return person.role;
        return !world && person.startOffice ? `bisher: ${startLabel(person.startOffice)}` : strengths(person)[0];
    };
    /** Minister-presidents taken into the team: their Land campaigns without them (G38). */
    const fromLaender = roster.filter(person => person.role && chosen.has(person.id));

    return (
        <OfficeBoard people={boardPeople} placeName={placeName} onDrop={drop}>
          {dragging => (
            <div className="space-y-8 animate-fade-in">
            <SceneHead kicker="Vor der Vereidigung" title="Dein Team"
                lead={`Wer führt die Ministerien ${withArticle(partyLabel, 'genitive')}, die Fraktion und ${HEADQUARTERS[player] ?? 'die Parteizentrale'}? Deine Parteiführung schlägt dieses Team vor. Zieh Personen um, wenn du anders besetzen willst: Fachkenntnis bestimmt, wie viel deine Regierung tragen kann; Verhandlungsgeschick und Auftritt, wie deine Aufträge laufen.`}>
                <p className="max-w-3xl text-xs text-muted-foreground">Alle Personen sind erfunden: echte Parteien und Ämter, ausgedachte Menschen. Ihre Fähigkeiten sind Werte des Spiels und unter „Modellwerte“ einstellbar; der gestrichelte Ring markiert den Nachwuchs.</p>
            </SceneHead>

            <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)] gap-8">
                <div className="grid gap-4 md:grid-cols-2 content-start">
                    {offices.map(office => {
                        const title = officeTitle(office);
                        const selected = team[office.id] ? people.get(team[office.id]) : undefined;
                        const candidates = roster
                            .map(person => ({ person, fit: officeFit(person, office) }))
                            .sort((a, b) => b.fit - a.fit || b.person.popularity - a.person.popularity);
                        const hint = dragging ? fitVerdict(people.get(dragging.id)!, office) : null;
                        return (
                            <DropZone key={office.id} id={office.id} hint={hint?.text} tone={hint?.tone} className="rounded-2xl">
                              <div role="group" aria-label={office.kind === 'minister' ? office.ministry : title} className="rounded-2xl border border-border bg-card p-4 space-y-3 h-full">
                                <h2 className="font-display font-semibold">{title}</h2>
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
                                        const both = elsewhere && validTeam(statutes, { ...team, [office.id]: person.id }, offices);
                                        const note = office.kind === 'minister' ? (fieldMatch(person, office) ? 'kennt das Fachgebiet' : 'fachfremd') : strengths(person)[0];
                                        return <option key={person.id} value={person.id}>{person.name}{person.startOffice === office.id ? ' – im Amt' : ''} – {note}{person.role ? ` (${person.role})` : ''}{both ? ` (zusätzlich zum ${office.kind === 'party_chair' ? 'bisherigen Amt' : 'Parteivorsitz'})` : elsewhere ? ' (anderswo eingeplant)' : ''}</option>;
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
                        <h2 id="bench-title" className="font-display font-semibold">Deine Leute ohne Amt</h2>
                        <p className="text-xs text-muted-foreground mb-3">In ein Amt ziehen; hierher zurückziehen gibt das Amt frei.</p>
                        {benchPeople.length ? (
                            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 max-h-[420px] overflow-y-auto pr-1">
                                {benchPeople.map(person => (
                                    <li key={person.id}><DraggablePerson person={boardPeople.get(person.id)!} note={benchNote(person)} /></li>
                                ))}
                            </ul>
                        ) : <p className="text-sm text-muted-foreground">Alle sind eingeplant.</p>}
                      </section>
                    </DropZone>
                    <div className="rounded-2xl border border-border bg-card p-6 lg:sticky lg:top-8 space-y-5">
                        <h2 className="font-display font-semibold text-xl">Teamcheck</h2>
                        {/* Only when an office is free: a button that does nothing on a full team is noise (December 16). */}
                        {!complete && <>
                            <Button variant="outline" className="w-full gap-2" onClick={() => setTeam(current => suggest(current))}>
                                <Sparkles className="w-4 h-4" aria-hidden="true" />Team vorschlagen
                            </Button>
                            <p className="text-xs text-muted-foreground -mt-3">Füllt freie Ämter mit den Passendsten; deine Wahl bleibt.</p>
                        </>}
                        <dl className="space-y-3 text-sm">
                            <div>
                                <dt className="text-muted-foreground">Besetzt</dt>
                                <dd className="font-medium tabular-nums">{Object.keys(team).length} von {offices.length} Ämtern</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Fachkenntnis der Ministerinnen und Minister</dt>
                                <dd className="font-medium">{factor ? `Ø ${factor.average.toLocaleString('de-DE', { maximumFractionDigits: 1 })} – Gestaltungskraft ×${factor.value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '–'}</dd>
                            </div>
                            {chair && chairSecond && (
                                <div>
                                    <dt className="text-muted-foreground">Doppelrolle</dt>
                                    <dd className="font-medium">{chair.name}: Parteivorsitz und {officeTitle(chairSecond)}</dd>
                                    <dd className="text-xs text-muted-foreground">Die Satzung {withArticle(partyLabel, 'genitive')} erlaubt das. Zwei Ämter, ein Kalender: je Amt ein Auftrag weniger{chairSecond.kind === 'minister' ? `, ${Math.round(MODEL.people.doubleOfficeFocus * 100)} % der Fachkenntnis fürs Ressort, dafür mehr Gewicht im Koalitionsausschuss – und die Kompromisse der Regierung fallen auf den Vorsitz zurück` : ''}.</dd>
                                </div>
                            )}
                            {fromLaender.length > 0 && (
                                <div>
                                    <dt className="text-muted-foreground">Aus den Ländern geholt</dt>
                                    {fromLaender.map(person => (
                                        <dd key={person.id} className="text-xs text-warning">{person.name} gibt das Amt auf ({person.role}): Bei der nächsten Landtagswahl tritt dort ein neues Gesicht ohne den Amtsbonus an.</dd>
                                    ))}
                                </div>
                            )}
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
                            <Button variant="ghost" className="w-full" onClick={onBack}>Zurück zum Koalitionsvertrag</Button>
                        </div>
                    </div>
                </div>
            </div>
            </div>
          )}
        </OfficeBoard>
    );
};
