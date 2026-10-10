# Changelog

## Meilenstein 1 abgeschlossen: Annahmen in Erklärungen, Replay, offenes Vokabular (10. Okt. 2026)

- „Warum?“ nennt bei jedem Treiber die umstrittenen Annahmen, auf denen er beruht (z. B. „Abnutzung im Amt“ → Annahme zu den Kosten des Regierens; Problemlage Wohnen → Annahme zum Angebotseffekt der Mietpreisbremse, wenn diese gilt).
- „Welche Annahme macht den Unterschied?“: Das Spiel wird aus Startzustand und Protokoll mit denselben Entscheidungen und demselben Zufall nachgespielt, jeweils mit einer Annahme anders gesetzt; die Liste zeigt, welche Annahme die SPD-Umfrage, Zustimmung, Mitglieder oder Stabilität heute am stärksten verschoben hätte (Prüfszenario L8).
- Die Welt kennt ihren Start (`meta.start`); Annahmeänderungen des Spielers werden protokolliert. Ein gespieltes Spiel lässt sich daraus exakt wiederherstellen, ohne erneuten Modellaufruf (L9).
- Parteien, Ressorts, Politikfelder und Flügel sind offenes Vokabular statt geschlossener Typen; Umfragen und Stimmenanteile folgen den Parteien der Welt, auch neu gegründeten.

## Eigene Ziele, Verhandlungslinie, Kalibrierung auf 2025 (10. Okt. 2026)

- **Eigene Ziele:** Nach der Regierungsbildung formuliert der Spieler seine Ziele frei. Die KI übersetzt sie in prüfbare Bedingungen über die Messgrößen der Welt (Umfragen, Zustimmung, Mitglieder, Stabilität, Problemdruck, Regierungskurs, Gesetze und Programme, „bis zur Wahl im Amt“); Spieler sehen und ändern die Zielwerte vor der Übernahme. Ohne API-Key gibt es Vorschläge. Die Engine prüft jede Bedingung gegen die Welt und speichert die Rohantwort des Modells mit dem Ziel.
- **Bilanz statt Sieg:** Das feste Wahlziel (22 % / 35 / 40) entfällt. Jedes Ende (Wahl, Koalitionsbruch, Mandatsverlust) bewertet die eigenen Ziele; das Dashboard zeigt ihren aktuellen Stand. Alte Spielstände übernehmen das frühere Wahlziel als eigenes Ziel (Schema-Version 5).
- **Verhandlungslinie:** „Mandat durchsetzen“, „Ausgewogen“ oder „Basis mitnehmen“. Die Delegation wägt das Mandat gegen das Urteil der Flügel ab; die Wahl wirkt dort, wo Mandat und Flügel Verschiedenes wollen.
- **Kalibrierung auf 2025:** Ämterorientierung, Ermessen der Ressorts und offenbarte Ressortinteressen (SPD: Finanzen, Verteidigung; Union: Wirtschaft, Auswärtiges, Inneres, Landwirtschaft, Forschung) sind so eingestellt, dass der faire Kompromiss der SPD 7 Ressorts mit 44 % des Ämterwerts gibt (5 davon wie 2025) und das Standardspiel bei 7 Ressorts und 83 % Zustimmung im Mitgliedervotum landet (real 84,6 %). Das Standardmandat folgt den Ressorts der SPD 2025, Finanzen zuerst.

## Entscheidungen des Owners (10. Okt. 2026)

- **Politikfeld (Issue) und Schock-Vorlage (Shock template)** sind als Arten des Meta-Modells bestätigt.
- **Eigene Ziele werden vorgezogen** (Vision 6, ursprünglich M5): Der Spieler formuliert seine Ziele frei; die KI übersetzt sie sofort in prüfbare Bedingungen. Am Ende steht eine **Bilanz pro Ziel statt Sieg oder Niederlage**. Das feste Wahlziel (22 %) entfällt damit. Mehrere Legislaturen bleiben in M5.
- **Verhandlungslinie der Delegation ist wählbar:** Der Spieler entscheidet im Mandat, wie hart die Delegation sein Mandat gegen die Stimmung der Basis durchsetzt.
- **Verhandlung auf 2025 kalibrieren:** Das Standardspiel soll ungefähr beim realen Ergebnis landen (Ressortverteilung, Mitgliedervotum).

## Koalitionsverhandlung auf dem Weltmodell (10. Okt. 2026)

- Verhandlung als Spiel zwischen Delegationen: CDU/CSU und SPD-Flügel bewerten Pakete aus Ministerien und Schwerpunkten mit denselben Präferenzen und roten Linien, mit denen sie später regieren. Fairer Bezugspunkt ist die Nash-Verhandlungslösung nach Sitzanteilen (Gamson-Gesetz als Spezialfall).
- Die Union als Verhandlungsagentin: überhöhte Eröffnung, späte Zugeständnisse (Boulware), Gegenangebote als Tauschgeschäfte, letztes Angebot in Runde 5, berechnete Begründungen für jeden Zug. Sie respektiert das erklärte Ressort der SPD und rechnet mit dem Mitgliedervotum.
- Schnellmodus: Die SPD-Delegation verhandelt selbst nach dem Mandat (Ressort-Prioritäten, Schwerpunkte). Interaktiver Modus („Selbst verhandeln“): Angebote prüfen, Gegenangebote bauen, annehmen; Prognose des Mitgliedervotums für jedes Paket.
- SPD-Mitgliedervotum als Verfahren (Ankerwert 2025: 84,6 %); bei Ablehnung verhandelt die Union einmal nach.
- Der Vertrag bestimmt den Start: Zufriedenheit der Union, Stimmung der Flügel und Stabilität folgen daraus, ob er besser oder schlechter als der faire Kompromiss ist. Die Werte berechnet die Engine, nicht die Oberfläche.
- Entfernt: `aggressionModifier`, `patience`, fester Vertrauenswert 65, Verhandlungsmacht-Formel, zufällige Ministerienverteilung, fest verdrahteter Vertrag, `partyStates` und `negotiation` im Spielstand (Schema-Version 4).
- **Entscheidungen, die der Bestätigung bedürfen:** Parameter der Verhandlung (Verschiebung nach Schwerpunkt 0,45/0,25/0,1, Konkavität 0,5, Eröffnungsaufschlag 0,12, Empfindlichkeit 6, Startstabilität 0,55) sind geschätzt und mit Bot-Simulationen geprüft; Ermessen der Ressorts und Ämterorientierung sind inzwischen auf 2025 kalibriert (siehe oben).

## Meilenstein 1: Kausaler Kern (10. Okt. 2026)

- Weltmodell statt fester Werte: Karten, Reformen und Entscheidungen ändern Gesetze, Programme, Botschaften und Beziehungen; Zustimmung, Umfragen, Mitglieder und Stabilität werden aus Wählersegmenten, Parteiflügeln und der Union abgeleitet. `GameEffect` und verzögerte Festwert-Folgen entfernt.
- Zwölf Themen mit Regierungskurs und Problemdruck, 26 Institutionen mit Umsetzungszeiten, sieben umstrittene Annahmen mit Quellen, exogene Schocks mit festem Seed, Wiederholbarkeit (Replay).
- Entscheidungen entstehen aus Kalender, Krisen, Problemdruck und der Agenda der Union (zustimmen, abschwächen, blockieren). Die Union verlässt die Koalition, wenn die Stabilität unter 20 fällt.
- Pressemitteilung: Die KI liefert nur noch eine Deutung (Thema, Haltung, Rahmung), keine Zahlen.
- Oberfläche: Beraterprognosen auf Karten und Entscheidungen, „Warum hat sich das verändert?“, Lagebild mit Annahmen, Umsetzungsstand, veränderte Regeln in der Bilanz.
- Spielstände Schema-Version 3 mit Migration; Wahlziel auf 22 % normiert gesetzt; Projektname in der Oberfläche auf „Political Sandbox“ umgestellt.

## Produktvision als Benchmark und Doku-Konsolidierung (10. Okt. 2026)

- `product_vision.md` neu: offenes, KI-natives Politikspiel statt progressivem Workshop-Tool; veränderbare Institutionen, einstellbare Weltmodell-Annahmen, KI-generierte Mechaniken, mehrere Legislaturen; Benchmark mit neun Prüfszenarien, verbotenen Abkürzungen, Reifegrad-Leiter (aktuell Stufe 0) und Definition of Done.
- Datenmodell als Meta-Modell neu gefasst („Grammatik fest, Vokabular offen“); Architektur, Roadmap (Meilensteine M1–M5) und Teststrategie an die Vision angepasst.
- `AGENTS.md` als einzige Anweisungsdatei für alle Agents; `CLAUDE.md` importiert sie. `technical_debt.md` ist jetzt Lückenregister plus technische Schulden.
- Entfernt: `ANTIGRAVITY.md`, `principles.md`, `user_persona.md`, `campaign_design.md`, alte Reviews, `docs/_temp`, `docs/fixtures`, Loveable-Prototyp im Archiv.

## Private-Alpha Playtest Preparation (10. Okt. 2026)

- Playwright-Browser-Tests für den vollständigen schnellen Koalitionspfad, Kabinettsbesetzung, Kartenwirkungen, Umfrageverlauf, Reload und Reset ergänzt.
- Separater Browser-Test für Politikbudget, Mindestzahl an Ministerien und Abbruch der Moduswahl ergänzt.
- Experimentellen Verhandlungsmodus gekennzeichnet und die schnelle Simulation für die Alpha empfohlen.
- Funktionslose Settings-, Sound- und Help-Schaltflächen entfernt; zugängliche Namen für Verhandlungseingaben und Kabinettsauswahl ergänzt.
- Reproduzierbare Browser-Testbefehle und eine begleitete Playtest-Anleitung mit Feedback-Fragen dokumentiert.

## v0.3 – Private-Alpha Vertical Slice (18. Aug. 2026)

### Neu

- Kanonisches Datenmodell in `lib/types/` und kanonische Inhalte in `lib/game-data/` konsolidiert.
- Typisierte Kartenwirkungen und zentrale Auflösung durch den `GameLoop` eingeführt.
- Vier Decks mit neun spielbaren Karten erstellt.
- Pressemitteilungs-Modul an denselben Wirkungs- und Ereignispfad angeschlossen.
- Umfrage-Snapshots und sichtbare Veränderungen zwischen Runden ergänzt.
- Koalitionsvertrag und Kabinettsbesetzung werden beim Regierungsstart persistiert.
- API-Eingaben und KI-generierte Auswirkungen werden validiert und begrenzt.

### Qualität

- Alte Typ-Shims entfernt; TypeScript- und Build-Fehler beseitigt.
- Kritische Engine-, Store-, API- und UI-Pfade durch 54 Tests abgesichert.
- ESLint auf aktive Quellen und nicht auf generierte Archive/Coverage ausgerichtet.
- Startanleitung, Roadmap, Datenmodell und Technical Debt aktualisiert.

### Bekannte Grenzen

- Der interaktive Verhandlungsmodus ist experimentell.
- Globale Testabdeckung liegt deutlich unter dem langfristigen Ziel, vor allem in der Koalitions-UI.
- Es gibt noch keine Save-Migration, Endbedingungen oder vollständige Langzeitmechanik.

## v1.0 – Core Game Engine (26. Dez. 2025)

- Rundenbasierter `GameLoop`, Zustandstypen und Zustand-Persistenz eingeführt.
- Vitest und Testing Library als Testinfrastruktur eingerichtet.

## v0.2 – Press Release Prototype (9. Dez. 2025)

- Erster Frontend-/Backend-Loop für simulierte Medienreaktionen.
- BILD-, taz-, FAZ- und Analyst-Personas parallel beziehungsweise sequenziell orchestriert.
- Modellwahl und erstes strukturiertes Analysten-JSON eingeführt.
