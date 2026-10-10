# Political Sandbox

Eine rundenbasierte politische Simulation: Die Spielerin führt die SPD nach der Bundestagswahl 2025 durch Koalitionsbildung und Regierungsalltag. Der aktuelle Stand ist eine **lokale Private Alpha**, kein veröffentlichungsreifes Spiel.

Ziel ist ein KI-natives Politikspiel, in dem jede politische Idee vorgeschlagen, erkämpft und umgesetzt werden kann und danach die Spielwelt tatsächlich verändert – bis hin zu den Spielregeln selbst. Das Ziel und der Maßstab für alle Arbeit stehen in der [Produktvision](docs/ai_context/product_vision.md). Auf dem Branch `feature/m1-causal-core` steht das Spiel auf Stufe 1 der dort beschriebenen Reifegrad-Leiter: Karten und Entscheidungen ändern Gesetze, Programme, Botschaften und Beziehungen; Zustimmung, Umfragen, Mitgliederzustimmung und Stabilität berechnet ein Weltmodell.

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
3. Verhandlungsmandat definieren (Ressort-Prioritäten, das oberste gilt als unverhandelbar; Schwerpunkte je Politikfeld) und dann die Delegation verhandeln lassen („Simulation (Schnell)“) oder selbst verhandeln: Angebote der Union prüfen, Gegenangebote bauen, annehmen.
4. Koalitionsvertrag prüfen: Ressorts, Schwerpunkte, Mitgliedervotum der SPD, Startbedingungen und Verhandlungsverlauf. Dann SPD-Ministerien besetzen und Regierung bilden.
5. Im Dashboard Karten ziehen und ausspielen; jede Karte zeigt, was sie tut, und eine Beraterprognose für die nächsten drei Monate.
6. Im Bereich „Warum hat sich das verändert?“ nachvollziehen, was Zustimmung, SPD-Umfrage, Mitglieder und Stabilität bewegt hat; im „Lagebild“ drängende Themen, die Union und die Parteiflügel verfolgen und die umstrittenen Annahmen des Modells einstellen.
7. Politische Entscheidungen treffen: Sie entstehen aus dem Kalender, aus Krisen, aus Problemdruck und aus der eigenen Agenda der Union.
8. Freigeschaltete Reformen aus dem Koalitionsvertrag umsetzen, ihre Umsetzungszeit abwarten und den Wahlkampf bestehen.
9. Die Wahl im September 2029 erreichen — oder bei Koalitionsbruch beziehungsweise Verlust des Parteimandats vorzeitig ausscheiden.

Die Kampagne umfasst 56 Monatsrunden, neun wiederkehrende Aktionskarten, fünf einmalige Reformen, 13 politische Situationen und sechs Initiativen der Union. Reformen benötigen ein passendes SPD-Ministerium oder einen hohen SPD-Schwerpunkt im Vertrag. Normale Karten kehren nach vier Runden zurück; die Hand fasst fünf Karten.

In der Koalitionsverhandlung bewerten die Union und die SPD-Flügel jedes Paket mit denselben Präferenzen und roten Linien, mit denen sie später regieren. Maßstab ist ein fairer Kompromiss nach Sitzanteilen; die Union fordert anfangs mehr und gibt erst spät nach. Die SPD-Mitglieder stimmen über den Vertrag ab. Ein Vertrag, der besser oder schlechter als der faire Kompromiss ist, verschiebt die Startzufriedenheit der Union, die Stimmung der Flügel und die Stabilität.

Das Weltmodell kennt zwölf Themen mit Regierungskurs und Problemdruck, acht Wählersegmente, drei SPD-Flügel, fünf Medien, die Union mit roten Linien und eigener Agenda, 26 Gesetze und Programme sowie sieben umstrittene Annahmen. Probleme wachsen, wenn niemand handelt; Programme wirken erst nach ihrer Umsetzungszeit. Fällt die Koalitionsstabilität unter 20, verlässt die Union die Regierung; bei einer Mitgliederzustimmung von 20 oder weniger verliert die Führung ihr Amt. Zum Wahlsieg müssen mindestens 22 % normierter SPD-Stimmenanteil, 35 Stabilität und 40 Mitgliederzustimmung erreicht werden. Das ist ein Modell mit ausgewiesenen, überwiegend geschätzten Annahmen, keine Wahlprognose.

Mit `?seed=<Zahl>` in der Adresse (zum Beispiel `/de?seed=42`) wird der Zufall der Welt reproduzierbar. Spielstand und Welt werden im Browser unter `political-sandbox-v5` gespeichert (Schema-Version 4; ältere Spielstände erhalten eine Welt, die auf ihren Stand kalibriert ist). Über „Spiel zurücksetzen“ oder „Neue Kampagne starten“ beginnt man neu.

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
