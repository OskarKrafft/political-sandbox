import type { Assumption } from '@/lib/types/world';

/*
 * Contested relationships (vision pillar 4). Every mechanic that depends on
 * one of these reads the player's current option, and explanations name it.
 * Values are in the units of the mechanic that uses them.
 */
export function scenarioAssumptions(): Assumption[] {
  const list: Omit<Assumption, 'current'>[] = [
    {
      id: 'opinion_inertia',
      question: 'Wie schnell passen Wählerinnen und Wähler ihr Urteil an neue Politik an?',
      usedBy: ['opinion', 'party', 'coalition'],
      defaultOption: 'medium',
      options: [
        { id: 'slow', label: 'Langsam', value: 0.15, rationale: 'Parteibindungen und Gewohnheiten dämpfen Reaktionen; Umfragen bewegen sich träge.', sources: ['Autorenschätzung; Kalibrierung an Umfragezeitreihen steht aus'] },
        { id: 'medium', label: 'Mittel', value: 0.25, rationale: 'Etwa ein Viertel der Lücke zwischen Meinung und neuer Lage schließt sich pro Monat.', sources: ['Autorenschätzung; Kalibrierung an Umfragezeitreihen steht aus'] },
        { id: 'fast', label: 'Schnell', value: 0.4, rationale: 'Volatile Wählerschaft mit schwachen Bindungen reagiert rasch.', sources: ['Autorenschätzung; Kalibrierung an Umfragezeitreihen steht aus'] },
      ],
    },
    {
      id: 'cost_of_ruling',
      question: 'Verlieren Regierungsparteien allein durch das Regieren an Zustimmung?',
      usedBy: ['opinion'],
      defaultOption: 'moderate',
      options: [
        { id: 'none', label: 'Nein', value: 0, rationale: 'Nur Leistung und Positionen zählen.', sources: [] },
        { id: 'moderate', label: 'Moderat', value: 0.003, rationale: 'Regierungsparteien verlieren in vielen Demokratien im Mittel rund zwei Prozentpunkte pro Wahlperiode.', sources: ['Nannestad & Paldam (2002): The Cost of Ruling. In: Dorussen & Taylor (Hrsg.), Economic Voting'] },
        { id: 'strong', label: 'Stark', value: 0.006, rationale: 'Starke Abnutzung, etwa bei hoher Unzufriedenheit mit der politischen Klasse.', sources: ['Nannestad & Paldam (2002)'] },
      ],
    },
    {
      id: 'retrospective_voting',
      question: 'Wie stark machen Wähler Regierungsparteien für die Lage verantwortlich?',
      usedBy: ['opinion'],
      defaultOption: 'medium',
      options: [
        { id: 'weak', label: 'Schwach', value: 1.5, rationale: 'Koalitionen verwischen Verantwortung; Wähler strafen und belohnen wenig.', sources: ['Powell & Whitten (1993), American Journal of Political Science'] },
        { id: 'medium', label: 'Mittel', value: 3, rationale: 'Leistungsbilanz der Regierung prägt die Wahl spürbar.', sources: ['Fiorina (1981): Retrospective Voting in American National Elections'] },
        { id: 'strong', label: 'Stark', value: 5, rationale: 'Wahlen als Abrechnung mit der Regierung.', sources: ['Fiorina (1981)'] },
      ],
    },
    {
      // G58 (December 15, 2026): without it a strong term and a weak one ended in the same polls.
      id: 'credit_for_results',
      question: 'Rechnen Wählerinnen und Wähler einer Regierung an, was ihre Gesetze gegen die Probleme bewirken?',
      usedBy: ['opinion'],
      defaultOption: 'moderate',
      options: [
        { id: 'none', label: 'Nein', value: 0, rationale: 'Wähler sehen nur, wie es ihnen geht, nicht, wer etwas dagegen getan hat; sie strafen und belohnen auch für Dinge, die keine Regierung beeinflusst.', sources: ['Achen & Bartels (2016): Democracy for Realists'] },
        { id: 'moderate', label: 'Teilweise', value: 1, rationale: 'Sichtbare Gesetze mit spürbarer Wirkung bringen Ansehen, vor allem der Partei, die das Ressort führt; vergessen wird, was lange zurückliegt.', sources: ['Mayhew (1974): Congress. The Electoral Connection (credit claiming)', 'Healy & Malhotra (2009), American Political Science Review'] },
        { id: 'strong', label: 'Weitgehend', value: 2, rationale: 'Wähler verfolgen, was die Regierung angepackt hat, und urteilen nach der Bilanz.', sources: ['Fiorina (1981): Retrospective Voting in American National Elections'] },
      ],
    },
    {
      // G58 (December 16, 2026): a quarrelling coalition paid nothing in the polls; a united one gained nothing.
      id: 'disunity_punishment',
      question: 'Strafen Wählerinnen und Wähler eine Koalition ab, die sich sichtbar streitet?',
      usedBy: ['opinion'],
      defaultOption: 'moderate',
      options: [
        { id: 'none', label: 'Nein', value: 0, rationale: 'Wähler urteilen nach Ergebnissen und Positionen; wie viel gestritten wird, ist ihnen gleich.', sources: [] },
        { id: 'moderate', label: 'Ja, spürbar', value: 1, rationale: 'Parteien und Regierungen, die zerstritten wirken, verlieren an Ansehen; Geschlossenheit gilt als Zeichen von Regierungsfähigkeit.', sources: ['Greene & Haber (2016): The consequences of appearing divided, Electoral Studies', 'Forschungsgruppe Wahlen, Politbarometer 2022–2024 (Ampel)'] },
        { id: 'strong', label: 'Stark', value: 2, rationale: 'Streit überlagert die Sacharbeit: Eine Koalition, die sich öffentlich bekämpft, verliert mehr als durch jede einzelne Entscheidung.', sources: ['Greene & Haber (2016)'] },
      ],
    },
    {
      // L10, T1 (December 23, 2026): whether organising changes the balance of power is what the game lets players find out.
      id: 'membership_power',
      question: 'Wie sehr hängt die Durchsetzungskraft eines Verbands an der Zahl seiner Mitglieder?',
      usedBy: ['lobbying'],
      defaultOption: 'partly',
      options: [
        { id: 'none', label: 'Kaum', value: 0, rationale: 'Geld, Zugang und die Abhängigkeit der Politik von Investitionen entscheiden; kleine, gut organisierte Gruppen setzen sich gegen große durch.', sources: ['Olson (1965): The Logic of Collective Action', 'Lindblom (1977): Politics and Markets'] },
        { id: 'partly', label: 'Teilweise', value: 0.5, rationale: 'Mehr Mitglieder machen eine Kampagne stärker, aber nicht im gleichen Maß: Viermal so viele verdoppeln ihre Kraft.', sources: ['Autorenschätzung zwischen beiden Positionen'] },
        { id: 'strong', label: 'Entscheidend', value: 1, rationale: 'Organisationsmacht ist die Ressource derer, die kein Kapital haben: Wer doppelt so viele organisiert, kann doppelt so viel Druck machen.', sources: ['Korpi (1983): The Democratic Class Struggle', 'Wright (2000): Working-Class Power, Capitalist-Class Interests, and Class Compromise, American Journal of Sociology 105(4)'] },
      ],
    },
    {
      // L10, T2 (December 23, 2026): what a large programme can build is contested between supply-side and demand-side readings.
      id: 'construction_capacity',
      question: 'Wie viele Wohnungen entstehen, wenn der Staat mehr Geld gibt, als die Bauwirtschaft freie Kapazität hat?',
      usedBy: ['housing'],
      defaultOption: 'partly',
      options: [
        { id: 'elastic', label: 'So viele wie bezahlt', value: 0, rationale: 'Verlässliche Aufträge holen Betriebe, Beschäftigte und serielles Bauen zurück; die Kapazität wächst mit der Nachfrage.', sources: ['Autorenschätzung'] },
        { id: 'partly', label: 'Etwa die Hälfte', value: 0.5, rationale: 'Ein Teil des Geldes treibt Baupreise oder verdrängt privaten Neubau, der Rest schafft zusätzliche Wohnungen.', sources: ['Autorenschätzung zwischen beiden Positionen'] },
        { id: 'fixed', label: 'Kaum mehr', value: 0.9, rationale: 'Fachkräfte, Bauland und Genehmigungen sind der Engpass; mehr Geld verteuert vor allem das Bauen.', sources: ['Autorenschätzung'] },
      ],
    },
    {
      // L10, T2 (December 23, 2026): whether a say in one's home builds organised power, or replaces it, is contested.
      id: 'tenant_say',
      question: 'Was bringen Mieterräte der Organisation der Mieterinnen und Mieter?',
      usedBy: ['organisations'],
      defaultOption: 'partly',
      options: [
        { id: 'token', label: 'Nichts', value: 0, rationale: 'Die Räte sind Beteiligung ohne Macht: Sie binden Engagierte in die Verwaltung ein, statt sie zu organisieren.', sources: ['Arnstein (1969): A Ladder of Citizen Participation'] },
        { id: 'partly', label: 'Einiges', value: 0.5, rationale: 'Räte kennen ihre Nachbarschaft und senken die Schwelle, sich zu organisieren; wie weit, hängt an den Aktiven vor Ort.', sources: ['Autorenschätzung zwischen beiden Positionen'] },
        { id: 'strong', label: 'Viel', value: 1, rationale: 'Wer mitentscheidet, erlebt, dass Organisation etwas bewirkt; Rechte geben Verbänden Zugang, wie Betriebsräte den Gewerkschaften.', sources: ['Rogers und Streeck (1995): Works Councils', 'Wright (2010): Envisioning Real Utopias'] },
      ],
    },
    {
      // L10, T5 (December 23, 2026): whether councils at work carry the unions or stand in for them is contested.
      id: 'workplace_say',
      question: 'Was bringen Betriebsräte der Organisation der Gewerkschaften?',
      usedBy: ['organisations'],
      defaultOption: 'partly',
      options: [
        { id: 'replaces', label: 'Sie schwächt', value: -0.3, rationale: 'Der Betriebsrat vertritt alle, auch ohne Beitrag, und bindet die Beschäftigten an das Wohl des Betriebs; wozu dann noch eintreten?', sources: ['Autorenschätzung', 'Olson (1965): The Logic of Collective Action'] },
        { id: 'none', label: 'Nichts', value: 0, rationale: 'Dass es einen Betriebsrat gibt, macht für sich genommen niemanden zum Mitglied; es kommt darauf an, wer darin sitzt.', sources: ['Goerke und Pannenberg (2007): Trade union membership and works councils in West Germany'] },
        { id: 'partly', label: 'Einiges', value: 0.5, rationale: 'Betriebsräte werben Mitglieder und öffnen den Gewerkschaften die Tür; wie weit, hängt am Betrieb und an den Gewählten.', sources: ['Behrens (2009)', 'Jirjahn und Smith (2017): Nonunion Employee Representation'] },
        { id: 'strong', label: 'Viel', value: 1, rationale: 'In Betrieben mit Betriebsrat sind deutlich mehr Beschäftigte organisiert; Mitbestimmung ist der wichtigste Zugang der Gewerkschaften.', sources: ['FitzRoy und Kraft (1985)', 'Klodt und Meyer (1998)'] },
      ],
    },
    {
      // L10, T5 (December 23, 2026): what councils mean for firms is contested between employers, unions and economists.
      id: 'works_council_firms',
      question: 'Was bedeutet mehr Mitbestimmung für die Betriebe?',
      usedBy: ['problems'],
      defaultOption: 'neutral',
      options: [
        { id: 'burden', label: 'Eine Last', value: 1, rationale: 'Entscheidungen dauern länger, Umbau wird teurer, und wer investieren will, tut es anderswo.', sources: ['Position der Arbeitgeberverbände'] },
        { id: 'neutral', label: 'Es gleicht sich aus', value: 0, rationale: 'Kosten und Nutzen hängen an Größe, Tarifbindung und Führung des Betriebs; im Schnitt bleibt wenig übrig.', sources: ['Autorenschätzung zwischen beiden Positionen'] },
        { id: 'gain', label: 'Ein Gewinn', value: -1, rationale: 'Weniger Beschäftigte gehen, Wissen bleibt im Betrieb, und die Produktivität steigt eher.', sources: ['Jirjahn und Smith (2017): Nonunion Employee Representation', 'Müller (2012)'] },
      ],
    },
    {
      // L10, T3 (December 23, 2026): whether losing organises people is contested.
      id: 'threat_mobilisation',
      question: 'Treibt ein Gesetz gegen ihre Interessen Menschen in den Verband, der dagegen gekämpft hat?',
      usedBy: ['organisations'],
      defaultOption: 'some',
      options: [
        { id: 'none', label: 'Nein', value: 0, rationale: 'Wer verloren hat, zieht sich eher zurück; Mitglied wird man wegen der Beratung, nicht wegen der Politik.', sources: ['Olson (1965): The Logic of Collective Action'] },
        { id: 'some', label: 'Etwas', value: 0.5, rationale: 'Ein Teil der Betroffenen sucht nach einer Niederlage Schutz im Verband; nach einigen Monaten lässt das nach.', sources: ['Autorenschätzung zwischen beiden Positionen'] },
        { id: 'strong', label: 'Ja, deutlich', value: 1, rationale: 'Menschen reagieren auf drohende Verluste stärker als auf mögliche Gewinne; Bedrohung füllt Verbände.', sources: ['Hansen (1985): The Political Economy of Group Membership, American Political Science Review 79(1)'] },
      ],
    },
    {
      // L10, T3 (December 23, 2026): reforms can absorb a movement or build it.
      id: 'victory_effect',
      question: 'Was macht ein gewonnenes Gesetz mit dem Verband, der dafür gekämpft hat?',
      usedBy: ['organisations'],
      defaultOption: 'neutral',
      options: [
        { id: 'lulls', label: 'Es macht ihn träge', value: -0.6, rationale: 'Wer bekommen hat, was er wollte, braucht den Verband nicht mehr: Reformen nehmen Bewegungen den Schwung.', sources: ['Piven und Cloward (1977): Poor People’s Movements'] },
        { id: 'neutral', label: 'Beides hebt sich auf', value: 0, rationale: 'Manche treten ein, weil es sich lohnt, andere lassen es, weil es erledigt ist.', sources: ['Autorenschätzung zwischen beiden Positionen'] },
        { id: 'carries', label: 'Es gibt ihm Schwung', value: 0.6, rationale: 'Erfolg zeigt, dass Organisation etwas bewirkt, und schafft Menschen, die ihn verteidigen.', sources: ['Pierson (1993): When Effect Becomes Cause, World Politics 45(4)'] },
      ],
    },
    {
      // L10, T3 (December 23, 2026): whether results reach voters, or only their camp's account of them.
      id: 'lived_experience',
      question: 'Lernen Menschen aus dem, was der Staat vor ihrer Haustür liefert oder schuldig bleibt?',
      usedBy: ['experience'],
      defaultOption: 'some',
      options: [
        { id: 'little', label: 'Kaum', value: 0.2, rationale: 'Menschen sehen Ergebnisse durch die Brille ihrer Partei; dieselbe Lage gilt den einen als Erfolg, den anderen als Versagen.', sources: ['Bartels (2002): Beyond the Running Tally, Political Behavior 24(2)'] },
        { id: 'some', label: 'Etwas', value: 1, rationale: 'Was man selbst erlebt, ändert das Urteil über den Staat, aber langsam und vor allem bei den Betroffenen.', sources: ['Autorenschätzung zwischen beiden Positionen'] },
        { id: 'strong', label: 'Deutlich', value: 2, rationale: 'Programme prägen, was Menschen vom Staat erwarten und wofür sie sich einsetzen.', sources: ['Mettler und Soss (2004): The Consequences of Public Policy for Democratic Citizenship, Perspectives on Politics 2(1)'] },
      ],
    },
    {
      // L10, T4 (December 24, 2026): the way from what people learnt to what parties do.
      id: 'voter_responsiveness',
      question: 'Folgen Parteien, wenn ihre eigenen Wählerinnen und Wähler etwas anderes wollen als bisher?',
      usedBy: ['voters', 'parties'],
      defaultOption: 'partly',
      options: [
        { id: 'hardly', label: 'Kaum', value: 0.1, rationale: 'Eher übernehmen Menschen die Haltung ihrer Partei als umgekehrt.', sources: ['Lenz (2012): Follow the Leader?'] },
        { id: 'partly', label: 'Zum Teil', value: 0.5, rationale: 'Parteien bewegen sich mit ihren Wählern, aber Programm, Mitglieder und Bündnisse halten sie fest.', sources: ['Autorenschätzung zwischen beiden Positionen'] },
        { id: 'largely', label: 'Weitgehend', value: 1, rationale: 'Politik folgt spürbaren Verschiebungen der öffentlichen Meinung.', sources: ['Stimson, MacKuen und Erikson (1995): Dynamic Representation, American Political Science Review 89(3)'] },
      ],
    },
    {
      // L10, T4 (December 24, 2026): a reform can wear out the wish for more, or become the ground the next one stands on.
      id: 'reform_habituation',
      question: 'Gewöhnen sich Parteien an Gesetze, die sie nicht wollten?',
      usedBy: ['voters', 'parties'],
      defaultOption: 'partly',
      options: [
        { id: 'hardly', label: 'Kaum', value: 0, rationale: 'Jede Reform verbraucht Zustimmung: Je weiter ein Kurs geht, desto lauter wird der Ruf nach dem Gegenteil.', sources: ['Wlezien (1995): The Public as Thermostat, American Journal of Political Science 39(4)'] },
        { id: 'partly', label: 'Zum Teil', value: 0.5, rationale: 'Ein Gesetz, mit dem Menschen leben, wird zum Teil hingenommen, bleibt aber umstritten.', sources: ['Autorenschätzung zwischen beiden Positionen'] },
        { id: 'largely', label: 'Weitgehend', value: 1, rationale: 'Eingeführte Leistungen schaffen Betroffene, die sie verteidigen. Gegner richten sich nach einigen Jahren darin ein.', sources: ['Pierson (1993): When Effect Becomes Cause, World Politics 45(4)'] },
      ],
    },
    {
      // L10, T3 (December 23, 2026): relief can end a movement or feed it.
      id: 'relief_organising',
      question: 'Was tun Mieterinnen und Mieter, wenn öffentliches Bauen ihnen hilft?',
      usedBy: ['organisations'],
      defaultOption: 'neutral',
      options: [
        { id: 'lulls', label: 'Sie brauchen den Verband weniger', value: -1, rationale: 'Wer versorgt ist, hat weniger Grund, sich zu organisieren; bleibt Hilfe aus, wächst der Druck.', sources: ['Piven und Cloward (1977): Poor People’s Movements'] },
        { id: 'neutral', label: 'Beides hebt sich auf', value: 0, rationale: 'Die einen treten ein, weil sich etwas bewegt, die anderen lassen es, weil es ihnen besser geht.', sources: ['Autorenschätzung zwischen beiden Positionen'] },
        { id: 'carries', label: 'Sie trauen sich mehr zu', value: 1, rationale: 'Leistungen geben Menschen Mittel und Selbstvertrauen, sich politisch zu beteiligen; Enttäuschung lähmt.', sources: ['Campbell (2003): How Policies Make Citizens'] },
      ],
    },
    {
      id: 'rent_control_supply',
      question: 'Bremst strengere Mietregulierung den Wohnungsneubau?',
      usedBy: ['problems'],
      defaultOption: 'moderate',
      options: [
        { id: 'none', label: 'Nein', value: 0, rationale: 'Regulierung dämpft Mieten ohne nennenswerten Angebotseffekt.', sources: [] },
        { id: 'moderate', label: 'Etwas', value: 0.5, rationale: 'Ein Teil der Entlastung geht langfristig durch weniger Angebot verloren.', sources: ['Mense, Michelsen & Kholodilin (2023), Journal of Urban Economics'] },
        { id: 'strong', label: 'Deutlich', value: 1, rationale: 'Vermieter ziehen Wohnungen vom Markt ab; das Angebot schrumpft.', sources: ['Diamond, McQuade & Qian (2019), American Economic Review'] },
      ],
    },
    {
      id: 'wealth_tax_yield',
      question: 'Welcher Teil des erwarteten Vermögensteueraufkommens kommt tatsächlich an?',
      usedBy: ['public_finances'],
      defaultOption: 'medium',
      options: [
        { id: 'high', label: 'Fast alles', value: 1, rationale: 'Gute Bewertung und Vollzug begrenzen Ausweichen.', sources: [] },
        { id: 'medium', label: 'Rund zwei Drittel', value: 0.7, rationale: 'Bewertungsspielräume und Gestaltung mindern das Aufkommen.', sources: ['Jakobsen et al. (2020), Quarterly Journal of Economics'] },
        { id: 'low', label: 'Weniger als die Hälfte', value: 0.4, rationale: 'Starke Ausweich- und Abwanderungsreaktionen großer Vermögen.', sources: ['Brülhart et al. (2022), American Economic Journal: Economic Policy'] },
      ],
    },
    {
      id: 'minimum_wage_employment',
      question: 'Kostet ein höherer Mindestlohn Arbeitsplätze?',
      usedBy: ['problems'],
      defaultOption: 'small',
      options: [
        { id: 'none', label: 'Nein', value: 0, rationale: 'In Deutschland führte der Mindestlohn vor allem zu einer Umverteilung hin zu produktiveren Betrieben.', sources: ['Dustmann et al. (2022), Quarterly Journal of Economics'] },
        { id: 'small', label: 'Kaum', value: 0.4, rationale: 'Bei deutlichen Erhöhungen geraten einzelne Branchen unter Druck.', sources: ['Autorenschätzung'] },
        { id: 'large', label: 'Ja, spürbar', value: 1, rationale: 'Höhere Lohnuntergrenzen verdrängen gering produktive Beschäftigung.', sources: ['Neumark & Wascher (2008): Minimum Wages'] },
      ],
    },
    {
      id: 'fiscal_multiplier',
      question: 'Wie stark wirken zusätzliche Staatsausgaben und Steuersenkungen kurzfristig auf die Wirtschaftsleistung?',
      usedBy: ['economy'],
      defaultOption: 'medium',
      options: [
        { id: 'low', label: 'Schwach', value: 0.3, rationale: 'Private Nachfrage wird verdrängt, Haushalte sparen in Erwartung künftiger Steuern; Ausgaben verpuffen weitgehend.', sources: ['Barro & Redlick (2011), Quarterly Journal of Economics'] },
        { id: 'medium', label: 'Mittel', value: 0.8, rationale: 'Ein Euro zusätzlicher Ausgaben erhöht die Wirtschaftsleistung um etwas weniger als einen Euro.', sources: ['Ramey (2019), Journal of Economic Perspectives'] },
        { id: 'high', label: 'Stark', value: 1.5, rationale: 'Bei unterausgelasteter Wirtschaft und niedrigen Zinsen lösen Ausgaben zusätzliche private Nachfrage aus.', sources: ['Blanchard & Leigh (2013), American Economic Review', 'Auerbach & Gorodnichenko (2012), American Economic Journal: Economic Policy'] },
      ],
    },
    {
      id: 'debt_yield_sensitivity',
      question: 'Wie stark verlangen Anleger höhere Zinsen, wenn die Schulden des Bundes steigen?',
      usedBy: ['economy'],
      defaultOption: 'medium',
      options: [
        { id: 'none', label: 'Kaum', value: 0, rationale: 'Bundesanleihen bleiben der sichere Hafen des Euroraums; die Zinsen folgen der Geldpolitik.', sources: ['Autorenschätzung'] },
        { id: 'medium', label: 'Etwas', value: 0.03, rationale: 'Rund drei Basispunkte mehr je Prozentpunkt höherer Schuldenquote.', sources: ['Laubach (2009), Journal of the European Economic Association'] },
        { id: 'high', label: 'Deutlich', value: 0.07, rationale: 'Steigende Schulden lösen Risikoaufschläge aus, wie im Euroraum 2010–2012.', sources: ['De Grauwe & Ji (2013), Journal of International Money and Finance'] },
      ],
    },
    {
      // Emissions (October 28): how strongly heating and driving answer a carbon price.
      id: 'carbon_price_response',
      question: 'Wie stark senkt ein höherer CO₂-Preis die Emissionen in Gebäuden und Verkehr?',
      usedBy: ['emissions'],
      defaultOption: 'medium',
      options: [
        { id: 'weak', label: 'Kaum', value: 0.5, rationale: 'Wer pendelt oder mit Öl heizt, kann kurzfristig wenig ausweichen; die Nachfrage nach Kraftstoff reagiert schwach auf Preise.', sources: ['Dahl (2012), Energy Policy'] },
        { id: 'medium', label: 'Spürbar', value: 1, rationale: 'Langfristig, mit neuen Heizungen und Autos, sinkt der Verbrauch um rund ein Drittel bis zwei Drittel des Preisanstiegs.', sources: ['Labandeira, Labeaga & López-Otero (2017), Energy Policy'] },
        { id: 'strong', label: 'Stark', value: 1.6, rationale: 'Eine CO₂-Abgabe wirkt stärker als ein gleich hoher Marktpreis, weil sie als dauerhaft gilt: Schwedens Steuer senkte die Emissionen des Verkehrs um rund 11 %.', sources: ['Andersson (2019), American Economic Journal: Economic Policy'] },
      ],
    },
    {
      id: 'pocketbook_voting',
      question: 'Wie stark urteilen Wählerinnen und Wähler über die Regierung nach dem eigenen Geldbeutel?',
      usedBy: ['opinion'],
      defaultOption: 'medium',
      options: [
        { id: 'weak', label: 'Kaum', value: 1.5, rationale: 'Menschen urteilen eher über die Lage des Landes als über das eigene Portemonnaie (soziotropes Wählen).', sources: ['Kinder & Kiewiet (1981), British Journal of Political Science'] },
        { id: 'medium', label: 'Spürbar', value: 4, rationale: 'Ein Prozent weniger Haushaltseinkommen kostet die Regierung in einer durchschnittlichen Gruppe etwa zwei Prozentpunkte Zustimmung; Gewinne wirken halb so stark, knappe Budgets, Teuerung und die nahende Wahl verstärken den Effekt.', sources: ['Lewis-Beck & Stegmaier (2000), Annual Review of Political Science; Autorenschätzung'] },
        { id: 'strong', label: 'Stark', value: 7.5, rationale: 'Spürbare Einbußen im eigenen Haushalt entscheiden das Urteil über die Regierung.', sources: ['Autorenschätzung'] },
      ],
    },
    {
      id: 'norm_punishment',
      question: 'Wie stark bestrafen Wählerinnen und Wähler eine Partei, die die Regeln des Wettbewerbs zu ihren Gunsten ändert?',
      usedBy: ['opinion'],
      defaultOption: 'medium',
      options: [
        { id: 'weak', label: 'Kaum', value: 0.3, rationale: 'Parteibindung schlägt Demokratie: Nur wenige wenden sich von der eigenen Partei ab, wenn sie Normen bricht.', sources: ['Graham & Svolik (2020), American Political Science Review'] },
        { id: 'medium', label: 'Spürbar', value: 1, rationale: 'In Experimenten in fünf Ländern kosten undemokratische Vorhaben Kandidaten Zustimmung, auch kompetente; Ältere bestrafen deutlich stärker als Jüngere.', sources: ['Frederiksen (2022), American Political Science Review', 'Frederiksen (2024), British Journal of Political Science'] },
        { id: 'strong', label: 'Stark', value: 2, rationale: 'Wird ein Angriff auf demokratische Regeln öffentlich, wenden sich viele ab – wie im Januar 2024, als nach den Correctiv-Recherchen die größte Protestwelle gegen Rechtsextremismus in der Geschichte der Bundesrepublik folgte.', sources: ['Rucht (2024), Forschungsjournal Soziale Bewegungen plus', 'Autorenschätzung'] },
      ],
    },
    {
      id: 'promise_punishment',
      question: 'Wie stark rechnen Wählerinnen und Wähler einer Partei gebrochene Wahlversprechen an?',
      usedBy: ['opinion'],
      defaultOption: 'medium',
      options: [
        { id: 'weak', label: 'Kaum', value: 0.5, rationale: 'Wähler kennen die Versprechen kaum und verzeihen Kompromisse in Koalitionen.', sources: ['Thomson et al. (2017), American Journal of Political Science'] },
        { id: 'medium', label: 'Spürbar', value: 1, rationale: 'Regierungsparteien, die ihre Versprechen halten, werden belohnt; wer sie bricht, verliert vor allem bei den eigenen Anhängern.', sources: ['Matthieß (2020), European Journal of Political Research', 'Naurin, Royed & Thomson (Hrsg., 2019): Party Mandates and Democracy'] },
        { id: 'strong', label: 'Stark', value: 2, rationale: 'Ein gebrochenes Versprechen wird zum Glaubwürdigkeitsproblem der ganzen Partei.', sources: ['Autorenschätzung'] },
      ],
    },
    {
      // December 2026 (opposition as a full role): whether a firewall bends is contested; the player decides, not the model.
      id: 'firewall',
      question: 'Hält die Brandmauer? Stimmen Parteien Anträgen einer Partei zu, mit der sie die Zusammenarbeit ausschließen?',
      usedBy: ['parties', 'legislation'],
      defaultOption: 'holds',
      options: [
        { id: 'holds', label: 'Sie hält', value: 0, rationale: 'Wer die Zusammenarbeit ausschließt, stimmt keinem Antrag dieser Partei zu – auch nicht einem, dessen Inhalt er selbst will. So erklärten es die Parteien 2025.', sources: ['Unvereinbarkeitsbeschluss des CDU-Bundesparteitags vom Dezember 2018 (gegen AfD und Linke)'] },
        { id: 'bends', label: 'Sie bröckelt', value: 0.4, rationale: 'Ist ein Anliegen wichtig genug, nimmt eine Partei die Stimmen in Kauf – und den Streit mit ihrem Koalitionspartner und der Öffentlichkeit. Mit dem halben Gewicht ihres Interesses.', sources: ['29. Januar 2025: Ein Entschließungsantrag der Union zur Migration erhält im Bundestag mit Stimmen der AfD eine Mehrheit', 'Autorenschätzung'] },
        { id: 'gone', label: 'Es gibt keine', value: 1, rationale: 'Jede Partei stimmt nach dem Inhalt ab, egal wer den Antrag stellt.', sources: ['Gedankenexperiment'] },
      ],
    },
    {
      // December 22, 2026 (G55): how edited media cover a party every other party keeps out is contested; the player decides.
      // The value is the highest tone a newsroom gives such a party (`toneCeiling` in world/media-norm.ts); social media have no newsroom.
      id: 'media_firewall',
      question: 'Wie berichten Zeitungen und Sender über eine Partei, mit der alle anderen die Zusammenarbeit ausschließen?',
      usedBy: ['narratives'],
      defaultOption: 'distance',
      options: [
        { id: 'like_any', label: 'Wie über jede Partei', value: 1, rationale: 'Die Redaktionen messen die Partei an ihren Positionen und Erfolgen wie jede andere; wer ihre Linie teilt, feiert auch ihre Siege.', sources: ['Gedankenexperiment'] },
        { id: 'distance', label: 'Mit kritischer Distanz', value: -0.2, rationale: 'Was alle Parteien ablehnen, liegt für Redaktionen außerhalb der legitimen Debatte: Sie berichten über die Partei und ihre Erfolge, aber nie wohlwollend, auch wo sie ihre Linie teilen. Nach dem Rekordergebnis der AfD in Sachsen-Anhalt schrieb BILD von einer „Implosion der politischen bürgerlichen Mitte“, die taz „Sie wächst und wächst“.', sources: ['Hallin (1986): The „Uncensored War“, Oxford University Press, S. 116–118 (Sphären von Konsens, legitimer Kontroverse und Abweichung)', 'HORIZONT, 7. September 2026: Medienschau zur Landtagswahl in Sachsen-Anhalt', 'Media Tenor, berichtet von der Frankfurter Rundschau, 4. September 2025: Von Mai bis August 2025 erhielt keine relevante Oppositionspartei mehr positive als negative Berichte'] },
        { id: 'cordon', label: 'Keine Bühne ohne Warnung', value: -0.6, rationale: 'Die Redaktionen grenzen die Partei aus: kein Auftritt ohne Einordnung, jede Meldung über sie gerät zur Warnung. Vorbild ist der „cordon sanitaire médiatique“ der französischsprachigen Sender in Belgien seit 1991 (keine Live-Auftritte rechtsextremer Parteien).', sources: ['Biard (2024): Le cordon sanitaire : une réalité unique en Europe, Les @nalyses du CRISP en ligne'] },
      ],
    },
    {
      // December 22, 2026 (G55): how far social media show each group only its own side is contested; the player decides.
      // The value is how much of a story's tone on a platform a segment sees through its own eyes (`echoOf` in world/model.ts); the rest is the users' common mood.
      id: 'social_echo',
      question: 'Was sehen Nutzer sozialer Medien, wenn über Politik gestritten wird?',
      usedBy: ['narratives', 'opinion'],
      defaultOption: 'own_side',
      options: [
        { id: 'shared', label: 'Alle dasselbe Meinungsbild', value: 0, rationale: 'Die Plattform zeigt jedem dieselbe Mischung der Reaktionen: Wer anders denkt, sieht so viel Widerspruch wie alle anderen. Die Sorge vor Filterblasen und Echokammern sei stark übertrieben.', sources: ['Bruns (2019): Are Filter Bubbles Real?, Polity'] },
        { id: 'own_side', label: 'Vor allem die eigene Seite', value: 0.7, rationale: 'Freunde und Kanäle denken meist ähnlich: Von den politischen Nachrichten, die Facebook-Nutzer von Freunden sehen, kommt nur etwa ein Viertel bis ein Drittel von der anderen Seite. Jede Gruppe sieht vor allem ihre eigene Reaktion, die eine begeistert, die andere empört; im Mittel wirkt das Netz gespalten. Die Blase entsteht aus den Netzwerken, nicht erst aus dem Algorithmus: Ein chronologischer Feed änderte die Polarisierung nicht.', sources: ['Bakshy, Messing & Adamic (2015): Exposure to ideologically diverse news and opinion on Facebook, Science 348(6239), 1130–1132 (24 % der von Freunden geteilten harten Nachrichten kommen bei Liberalen von der anderen Seite, 35 % bei Konservativen)', 'Cinelli u. a. (2021): The echo chamber effect on social media, PNAS 118(9), e2023301118', 'Guess u. a. (2023): How do social media feed algorithms affect attitudes and behavior in an election campaign?, Science 381(6656), 398–404'] },
        { id: 'bubble', label: 'Nur die eigene Seite', value: 1, rationale: 'Jede Gruppe sieht nur, was sie ohnehin denkt; Widerspruch dringt nicht mehr durch.', sources: ['Gedankenexperiment'] },
      ],
    },
    {
      // Level 5 (October 27): a contested reading of the constitution decides whether the court guards the rule for changing it.
      id: 'eternity_scope',
      question: 'Schützt die Ewigkeitsklausel (Art. 79 Abs. 3 GG) auch die Zweidrittelmehrheit für Grundgesetzänderungen?',
      usedBy: ['court'],
      defaultOption: 'wording',
      options: [
        { id: 'wording', label: 'Nur, was sie nennt', value: 0, rationale: 'Die Klausel schützt die Gliederung in Länder, ihre grundsätzliche Mitwirkung an der Gesetzgebung und die Grundsätze der Art. 1 und 20 GG – nicht die Mehrheit des Art. 79 Abs. 2; das Gericht legt sie eng aus.', sources: ['BVerfGE 30, 1 (Abhörurteil): Art. 79 Abs. 3 GG verbietet keine systemimmanente Modifikation elementarer Grundsätze'] },
        { id: 'identity', label: 'Auch die erschwerte Änderung', value: 1, rationale: 'Die erschwerte Änderbarkeit gehört zur Identität der Verfassung; wer die Hürde senkt, öffnet jede andere Garantie der einfachen Mehrheit.', sources: ['BVerfGE 123, 267 (Lissabon): Verfassungsidentität als Grenze', 'Lehre vom Selbstschutz des Art. 79 GG (umstritten)'] },
      ],
    },
    {
      id: 'central_bank_credibility',
      question: 'Wie stark hängt das Vertrauen in stabile Preise an der Unabhängigkeit der Zentralbank?',
      usedBy: ['monetary_policy'],
      defaultOption: 'medium',
      options: [
        { id: 'weak', label: 'Wenig', value: 0.25, rationale: 'Preisstabilität ruht auf einer stabilitätsorientierten Gesellschaft und Politik; das Statut der Notenbank erklärt wenig.', sources: ['Posen (1995), NBER Macroeconomics Annual', 'Campillo & Miron (1997), in: Romer & Romer (Hrsg.), Reducing Inflation'] },
        { id: 'medium', label: 'Spürbar', value: 0.5, rationale: 'Unabhängigkeit verankert die Erwartungen; wer sie beschneidet, verliert einen Teil des Vertrauens.', sources: ['Klomp & de Haan (2010), Journal of Economic Surveys (Meta-Regression)'] },
        { id: 'strong', label: 'Entscheidend', value: 0.8, rationale: 'Ohne Unabhängigkeit erwarten Menschen und Märkte, dass Regierungen Inflation zulassen; die Erwartungen lösen sich vom Ziel.', sources: ['Alesina & Summers (1993), Journal of Money, Credit and Banking', 'Cukierman, Webb & Neyapti (1992), World Bank Economic Review'] },
      ],
    },
    {
      id: 'news_half_life',
      question: 'Wie lange prägt ein Thema die Berichterstattung?',
      usedBy: ['narratives'],
      defaultOption: 'medium',
      options: [
        { id: 'short', label: 'Ein Monat', value: 1, rationale: 'Schneller Nachrichtenzyklus.', sources: ['Autorenschätzung'] },
        { id: 'medium', label: 'Zwei Monate', value: 2, rationale: 'Themen hallen einige Wochen nach.', sources: ['Autorenschätzung'] },
        { id: 'long', label: 'Vier Monate', value: 4, rationale: 'Erzählungen verfestigen sich.', sources: ['Autorenschätzung'] },
      ],
    },
    {
      id: 'countertariff_response',
      question: 'Wie antwortet Washington, wenn die EU mit Gegenzöllen antwortet?',
      usedBy: ['geopolitics'],
      defaultOption: 'mixed',
      options: [
        { id: 'backs_down', label: 'Es lenkt ein', value: -1, rationale: 'Wer glaubhaft zurückschlägt, wird ernst genommen: Gegenzölle auf politisch sensible Waren brachten die USA 2018–2021 an den Verhandlungstisch.', sources: ['Fajgelbaum et al. (2020), Quarterly Journal of Economics', 'EU-Gegenzölle auf Bourbon und Motorräder 2018, Einigung 2021'] },
        { id: 'mixed', label: 'Mal so, mal so', value: 0, rationale: 'Gegenzölle verbessern die Verhandlungsposition, provozieren aber auch neue Drohungen; unterm Strich ändern sie wenig am Druck.', sources: ['Autorenschätzung'] },
        { id: 'escalates', label: 'Es eskaliert', value: 1, rationale: 'Eine Regierung, die Zölle als Machtmittel versteht, antwortet auf Widerstand mit höheren Zöllen; 2025 setzte die EU ihre vorbereiteten Gegenzölle deshalb aus.', sources: ['Einigung EU–USA vom 27. Juli 2025 (15 % Basiszoll)', 'Autorenschätzung'] },
      ],
    },
    {
      // T5.2 (December 24, 2026): how many industrial jobs cheap goods from China cost is contested.
      id: 'china_shock',
      question: 'Was machen billige Waren aus China mit der deutschen Industrie?',
      usedBy: ['industry', 'distribution'],
      defaultOption: 'costs',
      options: [
        { id: 'adapts', label: 'Sie passt sich an', value: 0.4, rationale: 'Betriebe nutzen billigere Vorprodukte und weichen auf anderes aus; im ersten China-Schock gewann die deutsche Industrie durch den Handel mit dem Osten unterm Strich Stellen.', sources: ['Dauth, Findeisen und Suedekum (2014): The Rise of the East and the Far East'] },
        { id: 'costs', label: 'Sie verliert Stellen', value: 1, rationale: 'China stellt inzwischen dieselben Autos und Maschinen her; rund 400.000 Industriestellen gingen 2019 bis 2025 so verloren, nach einer groben Schätzung.', sources: ['IW-Kurzbericht 2026: Chinas Beitrag zur Deindustrialisierung'] },
        { id: 'hollows', label: 'Sie höhlt aus', value: 1.6, rationale: 'Mit einem Werk gehen Zulieferer, Wissen und Ausbildung; Regionen, die der Schock trifft, erholen sich über Jahrzehnte kaum.', sources: ['Autor, Dorn und Hanson (2021): On the Persistence of the China Shock', 'Autorenschätzung'] },
      ],
    },
    {
      id: 'russia_escalation',
      question: 'Wie hart antwortet Moskau auf mehr Waffen für die Ukraine?',
      usedBy: ['geopolitics'],
      defaultOption: 'measured',
      options: [
        { id: 'bluff', label: 'Vor allem mit Worten', value: 0.3, rationale: 'Russlands rote Linien haben sich wiederholt als verschiebbar erwiesen: Panzer, F-16 und ATACMS kamen, ohne dass die angedrohte Eskalation folgte.', sources: ['Autorenschätzung nach dem Verlauf 2022–2024'] },
        { id: 'measured', label: 'Spürbar, im Verborgenen', value: 1, rationale: 'Moskau antwortet unterhalb der Schwelle zum Krieg: Sabotage, Drohnen, Cyberangriffe und Desinformation in den Ländern, die liefern.', sources: ['Bundesamt für Verfassungsschutz, Verfassungsschutzbericht 2024'] },
        { id: 'escalates', label: 'Mit offener Eskalation', value: 2, rationale: 'Weitreichende Waffen gelten in Moskau als Kriegsbeteiligung; die Antwort trifft den Lieferanten direkt und härter.', sources: ['Erklärungen der russischen Regierung zu Taurus, 2024', 'Autorenschätzung'] },
      ],
    },
    {
      // T5.3, second half (December 24, 2026): deterrence and escalation are two channels, and how strong the second is, is contested.
      id: 'arms_spiral',
      question: 'Was macht Aufrüstung mit Moskau?',
      usedBy: ['attack'],
      defaultOption: 'both',
      options: [
        { id: 'deters', label: 'Sie schreckt ab', value: 0, rationale: 'Wer angreift, sucht Schwäche; ein Gegner, der sich sichtbar wehren kann, wird nicht angegriffen.', sources: ['Schelling (1966): Arms and Influence', 'Autorenschätzung'] },
        { id: 'both', label: 'Beides, unterm Strich schreckt sie ab', value: 0.5, rationale: 'Aufrüstung schließt Lücken und verschärft zugleich das Misstrauen; bei klar defensiver Aufstellung überwiegt die Abschreckung.', sources: ['Jervis (1978): Cooperation under the Security Dilemma', 'Autorenschätzung'] },
        { id: 'provokes', label: 'Sie treibt die Eskalation', value: 2, rationale: 'Jede Seite liest die Rüstung der anderen als Vorbereitung auf einen Angriff; im Wettrüsten wächst die Kriegsgefahr.', sources: ['Jervis (1978): Cooperation under the Security Dilemma', 'Autorenschätzung'] },
      ],
    },
  ];
  return list.map(assumption => ({ ...assumption, current: assumption.defaultOption }));
}
