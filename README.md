# Mehrheiten

**Mehrheiten** (Repository: Political Sandbox) ist eine rundenbasierte politische Simulation: Die Spielerin führt die SPD nach der Bundestagswahl 2025 durch Koalitionsbildung und Regierungsalltag. Der aktuelle Stand ist eine **lokale Private Alpha**, kein veröffentlichungsreifes Spiel.

Ziel ist ein KI-natives Politikspiel, in dem jede politische Idee vorgeschlagen, erkämpft und umgesetzt werden kann und danach die Spielwelt tatsächlich verändert – bis hin zu den Spielregeln selbst. Das Ziel und der Maßstab für alle Arbeit stehen in der [Produktvision](docs/ai_context/product_vision.md). Auf den Feature-Branches (zuletzt `feature/m3-game-master`) steht das Spiel auf Stufe 1 der dort beschriebenen Reifegrad-Leiter, Stufe 2 ist in Arbeit, Stufe 3 begonnen: Karten, Entwürfe und Ideen in eigenen Worten ändern Gesetze, Programme, Botschaften und Beziehungen; Zustimmung, Umfragen, Mitgliederzustimmung und Stabilität berechnet ein Weltmodell.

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

Der Game Master, die Pressemitteilungs-Karte und die Übersetzung eigener Ziele nutzen die OpenAI API. Dafür optional eine lokale, nicht eingecheckte Datei `.env.local` anlegen:

```text
OPENAI_API_KEY=...
# optional: Modell des Game Masters (Standard gpt-5-mini)
GM_MODEL=gpt-5-mini
```

Ohne API-Key ist der restliche Spielablauf weiterhin lokal spielbar: Der Game Master sucht dann nur nach Stichworten (und sagt das), rote Linien gelten mit ihrer Festigkeit nach Regel, die Pressemitteilung liefert eine Fehlermeldung, und Ziele werden aus Vorschlägen gewählt statt frei übersetzt.

## Eine vollständige Kampagne spielen

1. Auf der Startseite „Regierung bilden“ wählen und das Wahlergebnis ansehen.
2. Große Koalition auswählen.
3. Verhandlungsmandat definieren (Ressort-Prioritäten, das oberste gilt als unverhandelbar; Schwerpunkte je Politikfeld; Verhandlungslinie von „Mandat durchsetzen“ bis „Basis mitnehmen“) und dann die Delegation verhandeln lassen („Simulation (Schnell)“) oder selbst verhandeln: Angebote der Union prüfen, Gegenangebote bauen, annehmen.
4. Koalitionsvertrag prüfen: Ressorts, Schwerpunkte, Mitgliedervotum der SPD, Startbedingungen und Verhandlungsverlauf. Dann Ihr Team bilden: wer die SPD-Ministerien, die Fraktion und das Willy-Brandt-Haus führt – reale Personen mit dem Amt, das sie Anfang 2025 hatten, und fiktive Talente, jede mit Fähigkeiten (Verhandlung, Auftritt, Fachkenntnis, Organisation), Potenzial, Ehrgeiz und Loyalität. Die Fachkenntnis der Ministerinnen und Minister bestimmt die Gestaltungskraft mit; „Team vorschlagen“ füllt die freien Ämter. Dann die Regierung vereidigen.
5. Eigene Ziele für die Legislatur festlegen: frei formulieren und von der KI in prüfbare Bedingungen übersetzen lassen (Stimmenanteile, Zustimmung, Problemdruck, Regierungskurs, Wirtschaft und Haushalt, das Nettoeinkommen einzelner Gruppen, Gesetze und Programme, „bis zur Wahl im Amt“) oder Vorschläge übernehmen; Zielwerte lassen sich anpassen.
6. Detailstufe wählen (Einfach, Fortgeschritten oder Experte; jederzeit oben umschaltbar – die Welt rechnet immer gleich). Jeder Monat beginnt mit dem Lagevortrag: was auf dem Tisch liegt, was im Blick zu behalten ist und wo Ihre Ziele stehen. Ganz oben in „Ihr Zug“ sagen Sie dem **Game Master** in eigenen Worten, was Sie wollen („Ich möchte die Vermögensteuer wieder einführen“, „… Pistorius in eine Talkshow schicken“). Er antwortet mit seiner Lesart, fragt bei Mehrdeutigem nach und schlägt Züge vor – Gesetzentwürfe als bis zu drei Wege, Karten, Aufträge an Ihr Team, Umbesetzungen –, die die Welt vorher durchrechnet; was die Welt noch nicht kennt, vermerkt er als Lücke. Wo es eine Abstimmung entscheiden kann, schätzt er ein, wie fest eine rote Linie im konkreten Fall ist (×0,25 bis ×2 auf den Wert nach Regel) – ob etwas durchkommt, entscheiden weiterhin die Akteure und Verfahren. Jede Antwort steht im Protokoll und wird beim Nachspielen nicht neu erfragt. Darunter schlagen Ihre Beraterinnen und Berater bis zu drei Züge mit Gründen und Prognose vor; alle Aktionen stehen nach Themen im Aktionsmenü – eine Karte pro Monat. Oder in der „Gesetzeswerkstatt“ einen eigenen Gesetzentwurf schreiben: jede geltende Regel in ihrem Spielraum einstellen (Steuersätze, Programme, Mindestlohn, Schuldenbremse, Mandat der EZB, auch mehrere zugleich) und vorher sehen, welches Verfahren nötig ist, wie es heute ausginge, was es den Bund und die Länder kostet, wer gewinnt und wer verliert und welche Verbände Kampagne machen. Ein eigener Entwurf verbraucht keinen Monat, bindet aber Gestaltungskraft, bis er entschieden ist – wie viel Ihre Regierung zugleich tragen kann, hängt von Ihren Ministerien und der Stabilität der Koalition ab; auch ein Nachtragshaushalt mit Notlagenbeschluss lässt sich entwerfen. Jede Karte zeigt, was sie tut, und eine Beraterprognose für die nächsten sechs Monate und – bei Gesetzentwürfen – welches Verfahren nötig ist, ob es nach heutigem Stand eine Mehrheit fände, ob es verfassungsrechtlich angreifbar ist und welche Gruppe pro Haushalt und Monat am meisten gewinnt oder verliert. Fremde Begriffe erklären sich beim Zeigen. Zwischen den Karten arbeitet Ihr Team: Jede Person in einem Amt hat Aufträge pro Monat – ein Gespräch mit denen, die über Ihre Entwürfe entscheiden (es zählt bei dieser Entscheidung, und Sie erfahren den Preis eines Kompromisses, den Sie mit einer Änderung des Entwurfs zahlen können), ein Fernsehauftritt pro Monat für die Partei, Basisarbeit mit den Flügeln oder den Mitgliedern, Ressortarbeit, die die Umsetzung beschleunigt. Im Reiter „Team“ sehen Sie, wie sich Ihre Leute entwickeln, wer ohne Amt unruhig wird, und können umbesetzen – mit den Folgen vor der Entscheidung. Wenn Sie fertig sind: „Monat beenden“ – die Monatsbilanz zeigt, was Gesetze erreicht haben, welche Zahlen sich warum bewegt haben und was nach einem Rückschlag möglich ist.
7. In den Reitern unter „Ihr Zug“ (Gesetzgebung, Team, Haushalt & Wirtschaft, Lage & Akteure, Warum?, Chronik, Spielregeln) in die Tiefe gehen; im Bereich „Warum hat sich das verändert?“ nachvollziehen, was Zustimmung, SPD-Umfrage, Mitglieder und Stabilität bewegt hat; im „Lagebild“ drängende Themen, die Union und die Parteiflügel verfolgen, unter „Verhalten nach Lage“ sehen, wie die aktuelle Lage das Verhalten der Akteure verändert, und die umstrittenen Annahmen des Modells einstellen. In der Detailstufe „Experte“ lassen sich unter „Modellwerte“ alle Werte des Modells einsehen und ändern (Grundhaltungen der Akteure, Gewichte der Lage, Koeffizienten); jede Änderung wird protokolliert, und die Bilanz vermerkt, dass mit eigenen Werten gespielt wurde.
8. Politische Entscheidungen treffen: Sie entstehen aus dem Kalender, aus Krisen, aus Problemdruck und aus der eigenen Agenda der Union. Jeden Sommer stellt das Finanzministerium den Haushalt für das nächste Jahr auf: Die Welt projiziert die Lücke unter der Schuldenbremse (oder den Spielraum), und Sie entscheiden zwischen Kürzungen, Steuererhöhungen, einer Mischung oder einer Notlage – führt die Union das Finanzministerium, stimmen Sie ihrem Entwurf zu, verhandeln nach oder blockieren. Fehlt zu Jahresbeginn ein Haushalt, ruhen neue Vorhaben (vorläufige Haushaltsführung).
9. Freigeschaltete Reformen aus dem Koalitionsvertrag einbringen und im Bereich „Gesetzgebung“ verfolgen, wie sie Koalitionsausschuss, Kabinett, Bundestag und Bundesrat durchlaufen – wer wie abstimmt und warum, und welche Verbände dafür werben oder dagegen mobil machen. Beschlossene Gesetze wirken nach ihrer Umsetzungszeit; gescheiterte lassen sich nach vier Monaten erneut einbringen. Verstößt ein Gesetz gegen Grenzen, die das Bundesverfassungsgericht gezogen hat, kann es in Karlsruhe landen – über einen Normenkontrollantrag eines Viertels des Bundestags oder einer Landesregierung, oder über eine Richtervorlage; Monate später entscheidet das Gericht.
10. Die Wahl im September 2029 erreichen — oder bei Koalitionsbruch beziehungsweise Verlust des Parteimandats vorzeitig ausscheiden. Am Ende steht eine Bilanz pro Ziel, kein festes Gewonnen oder Verloren.

Die Kampagne umfasst 56 Monatsrunden, zwölf wiederkehrende Aktionskarten (darunter eine Reform der Schuldenbremse, die zwei Drittel in Bundestag und Bundesrat braucht, und zwei Vorstöße zur EZB, die eine Änderung der EU-Verträge verlangen), fünf einmalige Reformen, 13 politische Situationen, sechs Initiativen der Union und jährlich den Bundeshaushalt. Reformen benötigen ein passendes SPD-Ministerium oder einen hohen SPD-Schwerpunkt im Vertrag. Normale Karten kehren nach vier Runden zurück. Ein Nachtragshaushalt mit Notlagenbeschluss läuft im Eilverfahren (rund zwei Monate) und muss im selben Jahr beschlossen sein; ein Entwurf, der zugleich die Parteisatzung und ein Gesetz ändert, braucht Parteitag und Parlament.

Kein Gesetz gilt, weil eine Karte gespielt wurde: Jede Änderung ist ein Gesetzentwurf, der das Verfahren durchläuft, das die betroffenen Regeln verlangen – Einspruchsgesetz, Zustimmungsgesetz (etwa Steuern, deren Aufkommen auch den Ländern zusteht), Grundgesetzänderung mit Zweidrittelmehrheiten, Verordnung oder Satzungsänderung auf dem Parteitag. Im Koalitionsausschuss entscheidet die Union nach ihren Interessen, roten Linien (darunter: keine größeren Steuererhöhungen, keine Vermögensteuer – fest, aber nicht absolut: in Krise und Haushaltsnot werden sie weicher, vor der Wahl härter), dem Koalitionsvertrag – er bindet sie nur bei maßvollen Vorhaben in Ihrem Feld – und ihren Erfahrungen mit Ihnen; wie streng sie auf Haushaltsdisziplin pocht, wie viel Steuer sie mitträgt, wie fest ihre roten Linien sind und wie weit der Vertrag reicht, hängt von der Lage ab: Haushaltsdruck, Krisen, Koalitionsklima und die nahende Wahl; im Bundestag zählen die 630 Sitze von 2025, im Bundesrat die 69 Stimmen der Landesregierungen von 2025. Ein blockierter Entwurf hinterlässt Streit. Verbände (Wirtschaftsverbände, Gewerkschaften, Sozialverbände, Mieterbund, Eigentümerverbände) machen Kampagnen zu Entwürfen, die ihre Klientel treffen, und setzen die Parteien unter Druck, die ihnen nahestehen.

In der Koalitionsverhandlung bewerten die Union und die SPD-Flügel jedes Paket mit denselben Präferenzen und roten Linien, mit denen sie später regieren. Maßstab ist ein fairer Kompromiss nach Sitzanteilen; die Union fordert anfangs mehr und gibt erst spät nach. Die SPD-Mitglieder stimmen über den Vertrag ab. Ein Vertrag, der besser oder schlechter als der faire Kompromiss ist, verschiebt die Startzufriedenheit der Union, die Stimmung der Flügel und die Stabilität. Die Verhandlung ist auf 2025 kalibriert: Im Standardspiel erhält die SPD sieben Ressorts, darunter Finanzen, Arbeit, Verteidigung und Wohnen, und rund 83 % der Mitglieder stimmen zu (real: 84,6 %).

Das Weltmodell kennt dreizehn Themen mit Regierungskurs und Problemdruck, acht Wählersegmente, drei SPD-Flügel, fünf Medien, die Union mit roten Linien und eigener Agenda, 32 Gesetze, Programme und Regeln sowie elf umstrittene Annahmen. Dazu kommen eine kleine Konjunktur (Wachstum, Inflation, Arbeitslosigkeit, Anleiherenditen), der Bundeshaushalt 2025 mit seinen Posten, Schulden und Zinsen und die Europäische Zentralbank: Sie setzt einen Zins für den ganzen Euroraum nach einer Regel, die ihr Mandat vorgibt, und senkt ihn – wie in Wirklichkeit – im Juni 2025 auf 2 %. Teuerung ist ein eigenes Thema, das Wählerinnen spüren. Wer das Mandat der EZB ändern will, braucht eine Änderung der EU-Verträge: alle 26 anderen Mitgliedstaaten, Zweidrittelmehrheiten in Bundestag und Bundesrat und Ratifikation überall. Schon die Ankündigung bewegt die Märkte, und Zweifel an der Unabhängigkeit der Notenbank bleiben auch nach einem gescheiterten Versuch. Die Schuldenbremse ist eine Verfassungsregel mit den Ausnahmen vom März 2025. Jede Regel gibt an, welche Haushalte sie trifft – über Konsum, Vermögen, Löhne, Mieten, Renten, Transfers oder öffentliche Leistungen –, und die acht Wählersegmente sind Haushalte mit typischen Nettoeinkommen von 2025: So zeigt das Spiel, wer gewinnt und wer verliert, und Wählerinnen urteilen auch nach dem eigenen Geldbeutel. Eine Vermögensteuer hat eine Ausgestaltung (Freibetrag, Verschonung von Betriebsvermögen, Bewertung), von der Aufkommen, Belastung und ihr Bestand vor Gericht abhängen. Wie stark Ausgaben die Wirtschaft anschieben, wie Anleger auf Schulden reagieren, wie sehr Menschen nach dem eigenen Geldbeutel wählen und wie stark stabile Preise an der Unabhängigkeit der Zentralbank hängen, sind umstrittene Annahmen, die Sie einstellen. Probleme wachsen, wenn niemand handelt; Programme wirken erst nach ihrer Umsetzungszeit. Fällt die Koalitionsstabilität unter 20, verlässt die Union die Regierung; bei einer Mitgliederzustimmung von 20 oder weniger verliert die Führung ihr Amt. Ein festes Wahlziel gibt es nicht mehr: Bewertet werden Ihre eigenen Ziele. Das ist ein Modell mit ausgewiesenen, überwiegend geschätzten Annahmen, keine Wahlprognose.

Mit `?seed=<Zahl>` in der Adresse (zum Beispiel `/de?seed=42`) wird der Zufall der Welt reproduzierbar. Spielstand und Welt werden im Browser unter `political-sandbox-v5` gespeichert (Schema-Version 5; ältere Spielstände erhalten eine Welt, die auf ihren Stand kalibriert ist, und das frühere Wahlziel als eigenes Ziel). Über „Spiel zurücksetzen“ oder „Neue Kampagne starten“ beginnt man neu.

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

Die Browser-Tests bauen die Produktionsversion, starten einen eigenen Server auf Port 3100 und verwenden frische Browser-Spielstände. Ein bereits laufender Server auf diesem Port wird nicht übernommen. Der getestete Pfad benötigt keinen API-Key: Er blockiert API-Aufrufe und ersetzt die Antworten der Zielübersetzung und des Game Masters durch feste Antworten; die vollständige Kampagne läuft ohne Modell und ohne einen einzigen Modellaufruf. Bei Fehlern enthält `playwright-report/` Screenshots und Traces; `npm run test:e2e:report` öffnet den Bericht.

Für eine begleitete Session gibt es eine [kurze Playtest-Anleitung](docs/playtesting/private-alpha.md) mit Aufgaben und Feedback-Fragen.

Die aktuelle Einordnung und die nächsten Schritte stehen in [docs/ai_context/roadmap.md](docs/ai_context/roadmap.md). Das kanonische Datenmodell ist in [docs/ai_context/data_model.md](docs/ai_context/data_model.md) beschrieben. Arbeitsregeln für KI-Agents stehen in [AGENTS.md](AGENTS.md).
