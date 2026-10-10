# Progressive Politics Sandbox

Eine rundenbasierte politische Simulation: Die Spielerin führt die SPD nach der Bundestagswahl 2025 durch Koalitionsbildung und Regierungsalltag. Der aktuelle Stand ist eine **lokale Private Alpha**, kein veröffentlichungsreifes Spiel.

## Spiel starten

Voraussetzungen: Node.js 20+ und npm.

```bash
npm install
npm run dev
```

Danach [http://localhost:3000/de](http://localhost:3000/de) öffnen. Falls Port 3000 belegt ist:

```bash
npm run dev -- -p 3100
```

Dann [http://localhost:3100/de](http://localhost:3100/de) öffnen.

Die Pressemitteilungs-Karte nutzt die OpenAI API. Dafür optional eine lokale, nicht eingecheckte Datei `.env.local` anlegen:

```text
OPENAI_API_KEY=...
```

Ohne API-Key ist der restliche Spielablauf weiterhin lokal spielbar; nur dieses KI-Modul liefert eine Fehlermeldung.

## Aktuell spielbarer Vertical Slice

1. Simulation starten und Wahlergebnis ansehen.
2. Große Koalition auswählen.
3. Verhandlungsmandat definieren und die schnelle Simulation nutzen.
4. Koalitionsvertrag prüfen, SPD-Ministerien besetzen und Regierung bilden.
5. Im Dashboard Karten ziehen und ausspielen.
6. Effekte auf Zustimmung, Parteiflügel, Umfragen und Koalitionsstabilität verfolgen.

Koalitionsvertrag, Kabinett, Kartenwirkungen, Ablagestapel, Ereignisse und Umfrageverlauf werden im kanonischen Spielzustand gespeichert. Der Browser persistiert den Spielstand in `localStorage` unter `political-sandbox-v5`; einfache Schema-Ergänzungen werden beim Laden migriert, über „Reset“ beginnt man neu.

## Qualitätschecks

```bash
npm run lint
npx tsc --noEmit
npm run test:run
npm run test:coverage
npm run build
```

Für die Browser-Tests einmal Chromium installieren und dann den vollständigen Spielpfad prüfen:

```bash
npx playwright install chromium
npm run test:e2e
```

Die Browser-Tests bauen die Produktionsversion, starten einen eigenen Server auf Port 3100 und verwenden frische Browser-Spielstände. Ein bereits laufender Server auf diesem Port wird nicht übernommen. Der getestete Pfad benötigt keinen API-Key und blockiert API-Aufrufe. Bei Fehlern enthält `playwright-report/` Screenshots und Traces; `npm run test:e2e:report` öffnet den Bericht.

Für eine begleitete Session gibt es eine [kurze Playtest-Anleitung](docs/playtesting/private-alpha.md) mit Aufgaben und Feedback-Fragen.

Die aktuelle Einordnung und die nächsten Schritte stehen in [docs/ai_context/roadmap.md](docs/ai_context/roadmap.md). Das kanonische Datenmodell ist in [docs/ai_context/data_model.md](docs/ai_context/data_model.md) beschrieben.
