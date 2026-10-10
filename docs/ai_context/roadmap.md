# Roadmap

**Stand:** 10. Oktober 2026
**Ziel des aktuellen Meilensteins:** Eine stabile Private Alpha, die lokal mit anderen Personen geteilt und beobachtet getestet werden kann.

## Aktueller Produktstand

| Bereich | Status | Einordnung |
|---|---|---|
| Koalitionsbildung | Spielbar | Wahlergebnis → Vorbereitung → schnelle/experimentelle interaktive Verhandlung → Vertrag → Kabinett |
| Kanonisches Datenmodell | Implementiert | Eine Quelle für Enums, statische Daten, Spielzustand, AI-Verträge und UI-View-Models |
| Regierungs-Dashboard | Spielbar | Kennzahlen, vier Kartendecks, Hand, Ereignisse und Umfrageverlauf |
| Karten-Feedback-Loop | Implementiert | Karte → typisierte Effekte → zentraler GameLoop → Ereignis → neue Runde |
| Pressemitteilungs-Modul | Spielbar mit API-Key | Drei Medienreaktionen plus Analyst; Auswirkungen fließen in den GameState |
| Speicherung | Lokal | Zustand-Persistenz im Browser mit einfacher Schema-Migration; noch keine Save-Slots |
| Balancing und Langzeitspiel | Offen | Die 55 Runden existieren zeitlich, aber Ereignisdichte, Sieg/Niederlage und Wirtschaft fehlen |

## Definition der Private Alpha

Die Version ist teilbar, wenn:

- der oben beschriebene Vertical Slice ohne Entwicklerwerkzeuge durchspielbar ist;
- TypeScript, ESLint, Tests und Produktions-Build grün sind;
- ein kompletter Browser-Smoke-Test ohne Console-Fehler durchläuft;
- `main` den getesteten Stand enthält und `dev` nicht davon abweicht;
- bekannte Grenzen in README und Technical Debt sichtbar sind.

Die Private Alpha ist ausdrücklich noch keine Veröffentlichung: Sie ist für wenige Testpersonen in einer begleiteten Session gedacht.

## Nächste Schritte

### P0 – Vor dem ersten externen Playtest

- [x] Automatisierte Browser-Tests für den schnellen Koalitionspfad einschließlich Kabinett, Kartenwirkungen, Umfragen, Reload und Reset ergänzen.
- [x] Interaktive Verhandlungen im Alpha-UI als experimentell kennzeichnen; schnelle Simulation empfehlen.
- [ ] Die einfache `localStorage`-Migration mit expliziten Migrationen für komplexe künftige Schemawechsel ausbauen.
- [x] Inaktive UI-Schaltflächen (Settings, Sound, Help) entfernen.
- [x] Eine [kurze Playtest-Anleitung und Feedback-Fragen](../playtesting/private-alpha.md) vorbereiten.

Die Browser-Abdeckung läuft gegen einen frischen Produktions-Build auf Deutsch in Chromium. Mobile Layouts, der interaktive Verhandlungsmodus und echte KI-Antworten sind noch nicht abgedeckt.

### P1 – Nach dem ersten Playtest

1. Kartenwerte anhand beobachteter Entscheidungen balancieren.
2. Ereignisse und Dilemmata einführen, damit Runden nicht nur Kartenwahl sind.
3. Koalitionsvertrag und Ministerien als echte Freischaltbedingungen für Karten verwenden.
4. Sieg-, Niederlagen- und Endwahlbedingungen definieren.
5. Testabdeckung der Koalitions-UI und kritischen Nutzerpfade schrittweise erhöhen.

### Später

- Wirtschafts- und Haushaltsmodul
- Opposition als alternative Spielerrolle
- Save-Slots beziehungsweise serverseitige Persistenz
- Deployment, Datenschutz, Kostenlimits und Monitoring

## Produktentscheidung: Datenmodell oder Mechanik?

Beides entwickelt sich iterativ, aber nicht gleichberechtigt: Das Datenmodell stellt das Vokabular und die zulässigen Zustandsänderungen bereit; eine Mechanik gilt erst als fertig, wenn sie einen vollständigen, sichtbaren Feedback-Loop durch dieses Modell erzeugt. Neue Felder ohne spielerische Verwendung und UI-Mutationen außerhalb des `GameLoop` sind deshalb zu vermeiden.
