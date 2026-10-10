# Political Sandbox

Eine rundenbasierte politische Simulation: Die Spielerin führt die SPD nach der Bundestagswahl 2025 durch Koalitionsbildung und Regierungsalltag. Der aktuelle Stand ist eine **lokale Private Alpha**, kein veröffentlichungsreifes Spiel.

Ziel ist ein KI-natives Politikspiel, in dem jede politische Idee vorgeschlagen, erkämpft und umgesetzt werden kann und danach die Spielwelt tatsächlich verändert – bis hin zu den Spielregeln selbst. Das Ziel und der Maßstab für alle Arbeit stehen in der [Produktvision](docs/ai_context/product_vision.md). Die Alpha steht auf Stufe 0 der dort beschriebenen Reifegrad-Leiter: Karten und Ereignisse wirken noch über fest eingetragene Werte.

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

## Eine vollständige Kampagne spielen

1. Simulation starten und Wahlergebnis ansehen.
2. Große Koalition auswählen.
3. Verhandlungsmandat definieren und die schnelle Simulation nutzen.
4. Koalitionsvertrag prüfen, SPD-Ministerien besetzen und Regierung bilden.
5. Im Dashboard Karten ziehen und ausspielen.
6. Effekte auf Zustimmung, Parteiflügel, Umfragen und Koalitionsstabilität verfolgen.
7. Politische Dilemmata entscheiden und die sofortigen sowie späteren Folgen abwägen.
8. Freigeschaltete Reformen aus dem Koalitionsvertrag umsetzen und den Wahlkampf bestehen.
9. Die Wahl im September 2029 erreichen — oder bei Koalitionsbruch beziehungsweise Verlust des Parteimandats vorzeitig ausscheiden.

Die Kampagne umfasst 56 Monatsrunden, neun wiederkehrende Aktionskarten, fünf einmalige Reformen und 13 Dilemmata mit 39 Entscheidungen. Reformen benötigen ein passendes SPD-Ministerium oder einen hohen SPD-Schwerpunkt im Vertrag. Normale Karten kehren nach vier Runden zurück; die Hand fasst fünf Karten.

Jeder Regierungsmonat kostet einen Punkt Zustimmung, Mitgliederzustimmung und Stabilität. Zum Wahlsieg müssen mindestens 25 % normierter SPD-Stimmenanteil, 35 Stabilität und 40 Mitgliederzustimmung erreicht werden. Diese transparenten Spielregeln sind keine Wahlprognose; das Balancing ist vorläufig. Regeln, anstehende Folgen und freigeschaltete Reformen stehen direkt im Dashboard.

Koalitionsvertrag, Kabinett, Kartenwirkungen, Entscheidungen, verzögerte Folgen und Ergebnis werden im Browser unter `political-sandbox-v5` gespeichert. Schema-Version 2 übernimmt bestehende Alpha-Spielstände und aktualisiert Karteninhalte sowie die Rundendaten. Über „Spiel zurücksetzen“ oder „Neue Kampagne starten“ beginnt man neu.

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

Die aktuelle Einordnung und die nächsten Schritte stehen in [docs/ai_context/roadmap.md](docs/ai_context/roadmap.md). Das kanonische Datenmodell ist in [docs/ai_context/data_model.md](docs/ai_context/data_model.md) beschrieben. Arbeitsregeln für KI-Agents stehen in [AGENTS.md](AGENTS.md).
