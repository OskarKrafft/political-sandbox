/** Read-only view and editable workshop starting points. All numbers are scenario estimates. */
import type { World } from '@/lib/types/world';
import type { AtlasDetail, AtlasLayer, AtlasMarker, AtlasRegion, AtlasRow } from './atlas';
import type { BillDraft } from './bills';
import { monthLabel } from './world/fiscal';
import { gazaBallot, voteResult } from './world/international';
import { attackView } from './world/attack';
import { abroad } from './world/abroad';

const number = (v: number, digits = 1) => v.toLocaleString('de-DE', { maximumFractionDigits: digits });
const pct = (share: number) => number(100 * share) + ' %';
const cash = (bn: number) => number(bn, 2) + ' Mrd. €';
const conflictNote = 'Fiktiver Spielverlauf. Die Anteile sind Modellwerte, keine Angaben zur aktuellen Lage.';

function gazaDetail(world: World): AtlasDetail {
  const g = world.international!.gaza;
  const last = g.last;
  const ballot = last ? { ...last, ...voteResult(last.votes) } : gazaBallot(world, g);
  const title = last ? 'Beschlusslage · ' + monthLabel(world, last.round) : 'Heutige Einschätzung für ' + monthLabel(world, g.next);
  const result = ballot.veto.length ? 'Veto von ' + ballot.veto.join(', ') : ballot.passed ? 'Mehrheit ohne Veto' : 'Mehrheit fehlt';
  const votes = (type: 'yes' | 'no' | 'abstain') => ballot.votes.filter(v => v.vote === type).map(v => v.name).join(', ') || '–';
  return {
    title: 'Gaza', eyebrow: 'Vermittlung · UN-Sicherheitsrat',
    badge: { text: g.truce ? 'Waffenruhe' : 'Kämpfe', tone: g.truce ? 'yes' : 'no' },
    sentence: 'Berlin kann humanitäre Hilfe finanzieren und für einen Text werben. Es hat im Sicherheitsrat des Szenarios keine Stimme. Eine Waffenruhe braucht die Zustimmung beider Konfliktparteien.',
    rows: [
      { label: 'Versorgung der Zivilbevölkerung in Gaza', value: pct(g.supply) + ' des Modellbedarfs', note: 'Zugang für Hilfslieferungen ' + pct(g.access) },
      { label: 'Noch in Geiselhaft', value: pct(g.held) + ' der Gruppe zu Spielbeginn' },
      { label: 'Zusätzliche deutsche Hilfe im Jahr', value: cash(world.institutions.gaza_relief.effective.bnPerYear) },
      { label: title, value: ballot.yes + ' von 15 dafür · ' + result, note: 'Nötig sind neun Ja-Stimmen und kein Veto.' },
      { label: 'Kopplung von Waffenruhe und Freilassung', value: pct(ballot.linked), note: 'Eine stärkere Kopplung erleichtert im Modell die Zustimmung der israelischen Regierung und erschwert die der Hamas.' },
      ...(last ? [
        { label: 'Antwort auf den letzten Vorschlag', value: 'Israels Regierung ' + (last.israel ? 'dafür' : 'dagegen') + ' · Hamas ' + (last.hamas ? 'dafür' : 'dagegen') },
        ...(!g.truce ? [{ label: 'Nächste Vermittlung', value: monthLabel(world, g.next) }] : []),
      ] : []),
      { label: 'Dafür', value: votes('yes') }, { label: 'Enthaltung', value: votes('abstain') }, { label: 'Dagegen', value: votes('no') },
    ],
    note: conflictNote + ' Der Sicherheitsrat behält hier die Besetzung von 2025.',
  };
}

function conflictMarkers(world: World) {
  const g = world.international!.gaza;
  const markers: AtlasMarker[] = [{ id: 'gaza', at: [34.4,31.5], pill: 'Gaza', detail: gazaDetail(world), tone: g.truce ? 'yes' : 'no' }];
  const u = abroad(world);
  if (u) markers.push({ id: 'kyiv', at: [30.5,50.45], pill: 'Ukraine', tone: u.war.phase === 'war' ? 'no' : 'yes',
    detail: { eyebrow: 'Krieg und Verhandlungen', title: 'Ukraine',
      sentence: u.war.phase === 'war' ? 'Der Krieg dauert an.' : 'Eine Waffenruhe ist in Kraft.',
      rows: [{ label: 'Vertriebene', value: number(u.ukraine.displaced, 2) + ' Mio.' }, { label: 'Zivile Hilfe aus Deutschland im Jahr', value: cash(world.institutions.ukraine_civil_aid.effective.bnPerYear) }],
      note: conflictNote } });
  const a = attackView(world);
  if (a) {
    const fighting = !!a.attack && !a.attack.ended;
    markers.push({ id: 'baltic', at: [24.7,59.4], pill: 'Baltikum', tone: fighting ? 'no' : 'open',
      detail: { eyebrow: 'Bündnis und Sicherheit', title: 'Baltikum',
        sentence: fighting ? 'Russland greift im Spiel an.' : 'Das Bündnis bereitet sich auf einen möglichen Angriff vor.',
        rows: [{ label: 'Stand des Zivilschutzes', value: pct(a.readiness) }, ...(!fighting ? [{ label: 'Angriffsrisiko binnen zwölf Monaten', value: number(a.riskYear, 2) + ' %' }] : [])],
        note: conflictNote } });
  }
  return markers;
}

export function internationalLayer(world: World, theme: 'konflikte' | 'technik', themes: AtlasLayer['themes']): AtlasLayer {
  const state = world.international!;
  const regions: Record<string, AtlasRegion> = {};
  if (theme === 'konflikte') {
    const markers = conflictMarkers(world);
    const g = state.gaza;
    const rows: AtlasRow[] = markers.map(m => ({ label: m.detail.title, value: m.detail.badge?.text ?? m.detail.sentence ?? '' }));
    return { level: 'welt', theme, themes, regions, markers, focus: { ids: markers.map(m => m.id), label: 'Konflikte' }, legend: [],
      summary: { eyebrow: 'Konflikte & UNO', title: 'Wo kann Berlin etwas bewegen?',
        sentence: g.truce ? 'In Gaza hält die Waffenruhe. Hilfslieferungen brauchen weiterhin Zugang.' : 'Gaza · Nächster Vermittlungsversuch im ' + monthLabel(world, g.next) + '. Der UN-Sicherheitsrat und die Konfliktparteien entscheiden getrennt.',
        rows } };
  }
  const access = world.institutions.compute_access.effective;
  const countries: Record<string,string> = { DE: 'Deutschland', US: 'USA', CN: 'China' };
  const ranking = [...state.labs].sort((a,b) => b.capability - a.capability);
  const uses = (share: number) => pct(share * (1 - state.independent));
  for (const lab of ranking) {
    const id = lab.country;
    const gap = ranking[0].capability - lab.capability;
    regions[id] = {
      id, name: countries[id], pill: lab.name, fill: { kind: 'scale', t: lab.share }, detail: {
        eyebrow: countries[id] + ' · Fiktives KI-Labor', title: lab.name,
        sentence: (gap > 0 ? 'Der Rückstand erhöht den Investitionsdruck.' : 'Das Labor liegt technisch vorn.') + ' Finanzierungskosten begrenzen den Ausbau. Den geschlossenen Teil der öffentlichen Rechner teilen sich die Anbieter nach Marktanteil.',
        rows: [
          { label: 'Anteil an der Nutzung in Deutschland', value: uses(lab.share) },
          { label: 'Technischer Stand · Modellindex', value: number(lab.capability), note: gap ? number(gap) + ' Punkte Rückstand' : 'Spitzenwert' },
          { label: 'Eigene Investition im Monat', value: cash(lab.investment) },
          { label: 'Verfügbare Mittel', value: cash(lab.cash) },
          { label: 'Rendite als Zinsmaßstab', value: number(world.variables['macro.bondYield'], 2) + ' %', note: 'Zinsempfindlichkeit × ' + number(lab.exposure) },
          { label: 'Offen nutzbare öffentliche Anlagen', value: cash(state.stock * access.openPct / 100) },
        ], note: 'Drei fiktive Anbieter. Der Index steht für Forschungsfortschritt im Spiel. Die Rechenzentren werden zum Bauwert abzüglich Verschleiß bewertet.',
      },
    };
  }
  return { level: 'welt', theme, themes, regions, markers: [], focus: { ids: ranking.map(l => l.country), label: 'KI-Labore' },
    legend: [{ fill: { kind:'scale', t:0.2 }, label: 'kleinerer Marktanteil' }, { fill: { kind:'scale', t:0.9 }, label: 'größerer Marktanteil' }],
    summary: { eyebrow: 'KI & Konzerne', title: 'Wer betreibt die Rechenleistung?',
      sentence: 'Der Bund kann öffentliche Anlagen bauen. Über den Zugang entscheidet ein Gesetz. Offene Kapazität ermöglicht den Eigenbetrieb außerhalb der drei Anbieter.',
      rows: [{ label: 'Öffentliche Anlagen · Restwert', value: cash(state.stock), note: pct(access.openPct / 100) + ' offen' },
        { label: 'Eigenbetrieb in Deutschland', value: pct(state.independent) },
        ...ranking.map(l => ({ label: l.name + ' · ' + countries[l.country], value: uses(l.share), note: 'der Nutzung' }))] } };
}

/** Suggestions open an editable draft, never enact it. */
export function atlasDrafts(world: World, level: string, theme: string, id: string) {
  const choices: { label: string; draft: BillDraft }[] = [];
  function add(institution: string, parameter: string, value: number, label: string) {
    const rule = world.institutions[institution];
    if (!rule || rule.parameters[parameter] === value) return;
    choices.push({ label, draft: { changes: [{ institution, parameter, value }] } });
  }
  if (level === 'kommune') add('shared_revenue','bnPerYear',10,'Verteilung der Umsatzsteuer prüfen');
  if (level === 'welt' && theme === 'konflikte') {
    if (id === 'gaza') {
      add('gaza_relief','bnPerYear',1,'Humanitäre Hilfe prüfen');
      add('gaza_mediation','linked',0,'Getrennte Forderungen prüfen');
      add('gaza_mediation','linked',1,'Engere Kopplung prüfen');
    }
    if (id === 'kyiv') add('ukraine_civil_aid','bnPerYear',5,'Zivile Hilfe prüfen');
    if (id === 'baltic') add('civil_protection','bnPerYear',5,'Zivilschutz prüfen');
  }
  if (level === 'welt' && theme === 'technik') {
    add('compute_access','bnPerYear',world.institutions.compute_access.parameters.bnPerYear > 0 ? 0 : 4,'Öffentlichen Ausbau prüfen');
    add('compute_access','openPct',100,'Offenen Zugang prüfen');
    add('compute_access','openPct',0,'Vergabe an Anbieter prüfen');
  }
  return choices;
}
