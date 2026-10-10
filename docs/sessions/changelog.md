# Changelog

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
