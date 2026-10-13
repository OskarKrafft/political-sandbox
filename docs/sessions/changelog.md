# Changelog

## Meilenstein 3, erster Schritt: Der Game Master (13. Okt. 2026)

- **Vom Owner entschieden (13. Okt. 2026, nachts; die Fragen wurden neu gestellt, nachdem der Gesprächsverlauf nach 17:28 Uhr verloren gegangen war):**
  - Umfang: „Alles, was ein Zug sein kann“ – nicht nur Gesetzentwürfe, auch Karten, Aufträge ans Team und Umbesetzungen.
  - Wann der Game Master rote Linien einschätzt: „wann es Sinn ergibt“ – und nach der Vorstellung der Umsetzung: **„Öfter fragen“** (siehe unten).
  - Wie weit er vom Wert nach Regel abweichen darf: ×0,25 bis ×2.
  - Ohne KI-Schlüssel oder bei einem Fehler: lokale Stichwortsuche.
- **„Ich möchte …“:** Ganz oben in „Ihr Zug“ schreibt die Spielerin, was sie erreichen will. Der Game Master antwortet mit seiner Lesart („So verstehe ich Sie“), der rechtlichen Ebene und den Rechtsgrundlagen, die er sieht (als seine Angabe gekennzeichnet – das Verfahren bestimmt die Welt), und fragt bei Mehrdeutigem mit Antworten zum Anklicken nach. Er schlägt Züge vor, wie sie das Spiel kennt: **Gesetzentwürfe als bis zu drei Wege** (etwa „Ambitioniert“, „Kompromiss“, „Erster Schritt“), **Karten** (die Pressemitteilung öffnet sich mit seinem Textentwurf), **Aufträge** an das Team (Gespräch über einen Entwurf, Auftritt, Basisarbeit, Ressortarbeit) und **Umbesetzungen**. Jeder Zug wird mit denselben Regeln geprüft wie ein Zug von Hand und von der Welt vorgerechnet: Verfahren und Urteil von heute, wer am meisten verliert, Gestaltungskraft und Zeitplan; beim Gespräch die Antwort vorher und nachher, bei der Umbesetzung die Folgen. „Einbringen“, „Spielen“, „Beauftragen“ oder „In der Werkstatt anpassen“.
- **Nie „nicht unterstützt“:** Kennt die Welt ein Instrument nicht (eine einmalige Vermögensabgabe, ein Bürgerrat per Los), schlägt der Game Master die nächstbeste Annäherung vor („Annäherung“) und vermerkt, was fehlt („Was diese Welt noch nicht kennt“). Die Lücken bleiben im Spielstand – die Arbeitsliste für den Regelschmied (M4). „Frühere Ideen“ zeigt alle Lesarten mit ihren Lücken.
- **Der Game Master als Richter über rote Linien:** Überschreitet ein Entwurf eine rote Linie, steht sie mit ihrer Festigkeit nach Regel in der Vorschau. Wo eine Einschätzung eine Entscheidung ändern kann, schätzt der Game Master auf Knopfdruck ein, wie fest die Linie *bei diesem Entwurf in dieser Lage* ist – Symbolik, Zuschnitt, Gesichtswahrung –, als Faktor ×0,25 bis ×2 mit Begründung. Der Faktor geht als „Einschätzung des Game Masters“ neben Krise, Haushaltslücke und Wahl in die Festigkeit ein; die Stimme berechnet weiterhin das Modell. Auch der Unmut, wenn der Partner eine Linie mitgetragen hat, folgt der Einschätzung zum Gesetz. Ein Beispiel für die Größenordnung: In einer normalen Lage blockiert die Union eine Vermögensteuer von 0,5 %; als weich eingeschätzt (×0,25) trägt sie sie mit.
- **Wann der Game Master gefragt wird:** Vor dem Monatsende zu jeder roten Linie, die ein Entwurf auf einer Stufe überschreitet, über die im nächsten Schritt entschieden wird („Game Master wägt ab …“) – auch dort, wo seine Einschätzung die Abstimmung nicht kippen kann (Owner: „Öfter fragen“: mehr Begründungen, mehr Aufrufe). In der Vorschau auf Knopfdruck; sie sagt vorher, wenn eine Einschätzung die Abstimmung nach heutigem Stand nicht kippen würde. Ob sie es kann, prüft das Spiel so: Ändert sich das Ergebnis der Stufe, je nachdem ob alle überschrittenen Linien weich (×0,25) oder fest (×2) eingeschätzt werden – oder würde der Partner im Koalitionsausschuss eine Linie mittragen (dann bestimmt die Festigkeit seinen späteren Unmut)? Mit dem Modellwert „Jede überschrittene rote Linie einschätzen“ auf 0 fragt das Spiel nur dort. Neu gefragt wird erst, wenn sich die Festigkeit nach Regel um mehr als ein Viertel verschoben hat oder der Entwurf geändert wurde. Die Monatsbilanz nennt die Einschätzungen, die in eine Entscheidung eingegangen sind; nach einem blockierten Entwurf schlägt „Was jetzt?“ vor, den Game Master nach einem gesichtswahrenden Weg zu fragen.
- **Ohne KI:** Das Spiel fragt einmal pro Sitzung, ob ein Modell eingerichtet ist (ohne Modellaufruf). Ohne Modell sucht der Game Master nach Stichworten in Regeln, Aktionen und Personen, schätzt Werte grob aus Wörtern wie „anheben“, „abschaffen“ oder einer Zahl und sagt das offen; rote Linien gelten mit ihrem Wert nach Regel. Eine Kampagne ohne Modell macht keinen einzigen Modellaufruf.
- **Protokoll und Nachspielen:** Jede Lesart (auch die der Stichwortsuche) und jede Einschätzung steht mit Modell, Hash der Anfrage und Antwort im Protokoll; ein Entwurf aus einer Idee trägt den Wortlaut der Idee. Eine Kampagne mit Game Master lässt sich aus Start und Protokoll exakt nachbauen, ohne ein Modell erneut zu fragen. Die Grenzen (×0,25, ×2) und die Schwelle für neue Einschätzungen sind Modellwerte (Gruppe „Game Master“).
- **Außerdem:** Der Monat in der Kopfzeile wird aus der Monatsmitte in UTC formatiert – ein Server in UTC zeigte sonst den Vormonat. Zwei neue Begriffe im Glossar (Game Master, Annäherung).
- **Tests:** Vertrag (Verweise, Bereiche, Wege, Rückfragen, Einschätzungen in den Grenzen), Engine (Vokabular, Prüfung der Züge, Stichwortsuche, Wirkung und Fälligkeit von Einschätzungen, Monatsbilanz, eine Kampagne über acht Monate exakt nachgebaut), Route (Verfügbarkeit ohne Modellaufruf, Fehler), Client, Oberfläche, Browser-Pfad mit gestubbtem Game Master. Vitest 276 Tests, Playwright 3/3.
- **Hinweis zur Arbeitsweise:** Die Arbeit nach 17:28 Uhr war nicht gepusht und ging verloren, als der Cloud-Arbeitsbereich neu aufgesetzt wurde. Seit diesem Schritt hat Claude direkten Zugriff auf GitHub und pusht nach jedem Zwischenstand.
- **Vom Owner bestätigt (13. Okt. 2026, nach der Vorstellung):**
  - Die neuen Arten im Datenmodell: Protokolleinträge `intent` (Lesart) und `judgement` (Einschätzung), `Proposal.intent` und `Proposal.judgements`, `intent` am `propose`-Akt, die Züge des Game Masters (`bill`, `card`, `assignment`, `appointment`) als Vertrag – „so festschreiben“.
  - Öfter fragen (umgesetzt, siehe oben; einstellbar).
  - Als Nächstes: Personen als eigenständige Akteure (G29).
- **Noch zu bestätigen:**
  - Die Schwelle für neue Einschätzungen (25 %).
  - Die Schätzregeln der Stichwortsuche (+25 % des Spielraums für „anheben“, Minimum für „abschaffen“).
  - Weiterhin offen: die neuen Arten des achten Schritts (Person, Amt, Auftrag), zusammengesetzte Verfahren, Dauer des Eilverfahrens, `World.settings`, Gewichte der Empfehlungen, Zahlen der Festigkeit roter Linien, `WorldMeta.electionRound`.

## Meilenstein 2, achter Schritt: „Mehrheiten“, das Team und die Startwerte (13. Okt. 2026)

- **Vom Owner entschieden (13. Okt. 2026):**
  - Nächster Schritt „zwischen den Karten und Personalpolitik (personalauswahl ist aktuell, hat konsequenzen, fühlt sich an wie ein Football Manager Game aber halt für die Politik; Entwicklung, etc)“.
  - „Echte Startbesetzung, fiktiver Nachwuchs“: reale Personen mit dem Amt, das sie Anfang 2025 hatten, ohne erfundene Skandale oder Privates; Talente aus der zweiten Reihe sind fiktiv.
  - „Deine Leute sind dein Budget“: Wer ein Amt hat, hat Aufträge pro Monat.
  - Die Startseite „viel ansprechender“, SOTA, nutzerzentriert, gern umbenannt: Der Name ist **Mehrheiten**.
  - Zu den roten Linien: „ich mag diese festen werte immer noch nicht so ganz … maybe something for the game master to decide? Wann wird der überhaupt gebaut?“ – Vorschlag dazu unten.
- **Startseite „Mehrheiten“:** Oben steht der Bundestag von 2025 als Halbrund mit 630 Sitzen. Nach einem kurzen Auftakt füllen sich die Sitze einer Koalition von links, eine goldene Linie markiert 316. Wer Parteien an- und abwählt, sieht sofort, ob es reicht („328 Sitze – eine rechnerische Mehrheit.“ oder „Es fehlen … Sitze zur Mehrheit.“). Darunter: wie ein Monat abläuft (lesen, handeln, Mehrheiten finden, Folgen sehen), was das Modell ehrlich kann und was nicht, ein Aufruf „Mit dem Wahlergebnis beginnen“. Eine einzige Animation; wer reduzierte Bewegung eingestellt hat, sieht gleich das Ergebnis. Die alte Dokumentationsseite ist entfernt.
- **Startwerte korrigiert:** Wahlergebnis und erste Umfragen enthielten die Sitzanteile (CDU/CSU 33,0 %, SPD 19,0 %) statt der Stimmenanteile. Jetzt gilt das vorläufige amtliche Ergebnis: CDU/CSU 28,6, AfD 20,8, SPD 16,4, Grüne 11,6, Linke 8,8, BSW 4,97, FDP 4,3, SSW 0,2, Sonstige 4,4. Die Welt kennt keine „Sonstigen“ und rechnet die Anteile auf 100 % hoch (SPD 17,2; G14).
- **Ihr Team bilden:** Nach dem Koalitionsvertrag besetzen Sie die SPD-Ministerien, den Fraktionsvorsitz und das Generalsekretariat. Zur Wahl stehen 21 reale Personen (etwa Klingbeil, Miersch, Pistorius, Heil, Kukies, Schwesig, Bas) und sechs fiktive Talente. Jede Person hat vier Fähigkeiten (Verhandlung, Auftritt, Fachkenntnis, Organisation, 1–20, als Kästchen und Wort gezeigt), Fachgebiete, Potenzial, Ehrgeiz, Loyalität, Beliebtheit und oft einen Flügel. Der Teamcheck zeigt, was die Wahl bewirkt: Die Fachkenntnis der Ministerinnen und Minister bestimmt die Gestaltungskraft mit (×0,8 bis ×1,2; fachfremd zählt weniger). „Team vorschlagen“ füllt nur freie Ämter: wer ein Amt schon hatte, behält es; die übrigen gehen an die Passendsten.
- **Zwischen den Karten: Aufträge.** Fraktionsvorsitz und Generalsekretariat haben je zwei Aufträge pro Monat, jedes Ministerium einen. Jeder Auftrag zeigt vorher, was er voraussichtlich bewirkt, und danach sofort das Ergebnis:
  - **Gespräch über einen Entwurf** mit jemandem, der darüber entscheidet (Union im Koalitionsausschuss, Parteien im Bundestag, Länder): Es zählt bei genau dieser Entscheidung – umso mehr, je besser die Person verhandelt und wenn das Thema ihr Fachgebiet ist; ein zweites Gespräch mit derselben Seite wiegt halb so viel. Die Antwort nennt den Preis, etwa „CDU/CSU wäre dabei mit Schieneninvestitionen: Zusätzliche Mittel 0 → … Mrd. €/Jahr“ – den größten Teil des Vorhabens, den diese Seite mittragen würde.
  - **Entwurf ändern:** Den Preis zahlen Sie, indem Sie den Entwurf abschwächen; die nächste Entscheidung fällt über die geänderte Fassung.
  - **Auftritt in den Medien:** ein prominenter Sendeplatz pro Monat für die Partei – wen schicken Sie? Die Wirkung folgt der Auftrittsstärke, die eigene Beliebtheit wächst mit.
  - **Basisarbeit:** ein Gespräch mit einem Flügel (vertraulicher, wenn die Person ihm nahesteht) oder einmal im Monat ein Aufruf an die Mitglieder.
  - **Ressortarbeit:** Ministerinnen und Minister ziehen die Umsetzung beschlossener Regeln ihres Fachgebiets um einen Monat vor.
- **Menschen entwickeln sich:** Wer übt, wird besser (bis zum Potenzial), wer ein Amt hat, wächst in dem, was das Amt verlangt. Wer ehrgeizig ist und ohne Amt bleibt, wird unruhig; wer dann wenig loyal ist, kritisiert die Parteiführung öffentlich – eine Geschichte in den Medien, und der Flügel merkt es sich. Jeden Januar ab dem zweiten Jahr kommt ein neues fiktives Talent nach.
- **Umbesetzen:** Im neuen Reiter „Team“ sehen Sie jedes Amt, die Entwicklung, den Verlauf und die Leute ohne Amt. Vor jeder Umbesetzung stehen die Folgen da: Wer verliert das Amt, welcher Flügel nimmt es übel, welcher sieht ein Zugeständnis, wer muss sich einarbeiten (drei Monate zählt die Fachkenntnis weniger). Ein Tausch lässt beide im Amt.
- **Beraterinnen und Berater, Monatsbilanz, Lagevortrag:** Die Berater schlagen ein Gespräch vor, wenn ein eigener Entwurf heute abgelehnt würde, und nennen, wer am besten verhandelt. Der Lagevortrag zeigt freie Aufträge und Unruhe im Team, die Monatsbilanz, was das Team bewirkt hat.
- **Aufgeräumt:** Die alte Politikerliste, das Kabinett mit „Chemie“ ohne Wirkung und die alte Koalitionslogik sind entfernt; das Verhandlungsteam besteht aus den realen Personen.
- **Alles einstellbar:** 27 neue Modellwerte des Teams (Gewicht eines Gesprächs, Sendeplätze, Wachstum, Unruhe …) und sieben Werte je Person (Fähigkeiten, Potenzial, Ehrgeiz, Loyalität) – zusammen jetzt 500 Werte in 16 Gruppen. Jede Zuweisung, Umbesetzung und Änderung steht im Protokoll und wird beim Nachspielen wiederholt.
- **Bot-Simulationen (Seeds 3 und 8, mit den neuen Startwerten):** passiv 13,7/13,9 % SPD, kooperativ 15,7/15,8 %, Konfrontation zerbricht in Monat 17, Berater-Bot 20,7/20,4 %. Ein Berater-Bot, der zusätzlich jeden Auftrag nutzt, endet bei 24,5/25,3 %, mit weniger gescheiterten Entwürfen (5/6 statt 8/11). Ohne Begrenzung der Sendeplätze kam derselbe Bot auf 33,6/32,9 % – Fernsehauftritte aller Leute jeden Monat wogen mehr als die Monatskarte. Deshalb gibt es einen Sendeplatz und einen Mitgliederaufruf pro Monat (beides einstellbar).
- **Vom Owner bestätigt (13. Okt. 2026, nach der Vorstellung):**
  - Der Game Master kommt als Nächstes („Game Master (Empfohlen)“).
  - Die Wirkung des Teams passt so (rund 4–5 Punkte für ein gut genutztes Team).
  - Die geschätzten Fähigkeiten realer Personen passen so.
  - Personen als eigenständige Akteure: „Nein, bald nachziehen“ – kein Dauerzustand, in einem der nächsten Schritte.
- **Noch zu bestätigen:**
  - **Neue Arten im Datenmodell:** Person, Amt und Auftrag (mit Gespräch und Änderung am Entwurf) und drei neue Protokolleinträge. Personen sind vorerst keine eigenständigen Akteure: Sie stimmen nicht gegen die Fraktion und wechseln nicht die Partei. Das wäre der nächste Schritt (G29).
  - **Der Plan für den ersten Game-Master-Schritt** (folgt als eigener Vorschlag vor dem Bauen).
  - Weiterhin offen aus dem siebten Schritt: zusammengesetzte Verfahren, Dauer des Eilverfahrens, `World.settings`, Gewichte der Empfehlungen, Zahlen der Festigkeit roter Linien, `WorldMeta.electionRound`.

## Meilenstein 2, siebter Schritt: Das Lagezentrum, eigene Modellwerte und die Befunde R1–R3 (13. Okt. 2026)

- **Anlass:** Der Review von Codex (R1–R3) und der eigene Playtest des Owners: Das Spiel ist „noch nicht ausreichend spielbar“. Seit dem 12. Oktober ist Spielerlebnis eine Säule der Vision (Säule 10, Abschnitt 9.1: orientieren → wählen → handeln → Folgen sehen → einordnen).
- **Vom Owner entschieden (13. Okt. 2026):**
  - Spielbildschirm als Lagezentrum („dem SOTA (and pushing the limits). 1 klingt aber erstmal ganz gut“): oben der Lagevortrag, darunter „Ihr Zug“, die Tiefe in Dossiers als Reiter.
  - Monatsende: ein Monatsbilanz-Fenster nach „Monat beenden“.
  - Karten: ein Aktionsmenü statt Ziehen auf die Hand.
  - R2: ein Eilverfahren für den Nachtragshaushalt.
- **Lagezentrum:** Jeder Monat beginnt mit dem Lagevortrag: Monat, Phase und Monate bis zur Wahl, „Auf dem Tisch“ (was drängt, nach Dringlichkeit nummeriert, etwa „Kein Haushalt für 2025“), „Im Blick“ (drängendstes Thema, freie Gestaltungskraft) und der Stand jedes eigenen Ziels. Darunter „Ihr Zug“: eine wartende Entscheidung zuerst (sie sperrt das Monatsende), dann bis zu drei Empfehlungen der Beraterinnen und Berater, dann alle Aktionen. Gesetzgebung, Haushalt & Wirtschaft, Lage & Akteure, Warum?, Chronik und Spielregeln sind Reiter darunter; Experten bekommen den Reiter „Modellwerte“.
- **Aktionsmenü statt Ziehen:** Alle Aktionen stehen nach Themen bereit, jede mit dem Verfahren, das sie auslöst, und wie es heute ausginge; gesperrte nennen den Grund. Die Beraterprognose rechnet auf Knopfdruck. Weiter gilt: eine Karte pro Monat. Ist sie gespielt, klappt das Menü ein (aufklappbar „Für den nächsten Monat ansehen“), und „Ihr Zug“ bestätigt, was gespielt und was eingebracht wurde – mit der Stufe, in der als Nächstes entschieden wird. Ein eingebrachter Entwurf holt das Dossier Gesetzgebung nach vorn.
- **Monat beenden und Monatsbilanz:** Eine Karte zu spielen beendet den Monat nicht mehr; das tut „Monat beenden“ (oben und am Ende von „Ihr Zug“). Danach zeigt die Monatsbilanz, was Gesetze in diesem Monat erreicht haben, welche Zahlen sich warum bewegt haben (die größten Treiber), Ereignisse, was jetzt voll in Kraft ist und den Stand der Ziele. Nach einem eigenen Rückschlag nennt sie unter „Was jetzt?“ mögliche Antworten. Mit Enter geht es in den nächsten Monat; „Bilanz des Vormonats“ öffnet sie erneut.
- **Empfehlungen der Beraterinnen und Berater:** bis zu drei, mit Gründen und Risiko. Karten zählen je Zielbedingung, der sie näherkommen (+3) oder von der sie wegführen (−3), und das Verfahren heute (±1); die vier besten bekommen eine Prognose, gewichtet nach den Zielen. Zielt ein Ziel auf eine Regel, schlagen die Berater einen Entwurf in der Werkstatt vor. Das ist eine Heuristik über berechnete Größen, keine Wahrheit; sie ist als Empfehlung gekennzeichnet. Ein Bot, der stets der ersten Empfehlung folgt, endet bei rund 22 % für die SPD (Seeds 3 und 8), deutlich über der kooperativen Kartenstrategie (16,6–16,8 %) und Passivität (14,7–14,8 %); die Koalition hält.
- **Detailstufen:** Einfach, Fortgeschritten, Experte – das Weltmodell rechnet immer gleich. Einfach blendet die Maschinerie aus (Faktoren der Lage, Annahmen, Bestandteile der Schuldenbremse, Stimmenauszählungen, Treiber über die drei größten hinaus); Experte zeigt zusätzlich alle Modellwerte. Ein Begrüßungsdialog fragt beim ersten Regierungsmonat; die Stufe lässt sich jederzeit oben wechseln und gilt für diesen Browser, nicht für den Spielstand.
- **Begriffe im Kontext:** 17 Begriffe (etwa Einspruchsgesetz, Zustimmungsgesetz, Notlagenbeschluss, Gestaltungskraft, rote Linie, Festigkeit) erklären sich beim Zeigen oder per Tastatur.
- **Eigene Modellwerte (Schritt G, Kern):** 284 Werte sind einsehbar und für Experten einstellbar: 140 Grundhaltungen der Akteure, 35 Gewichte von Grundhaltung × Lage und 109 Koeffizienten des Modells, in 14 Gruppen, mit Suche, Regler und genauem Wert. Jede Änderung gilt ab der nächsten Berechnung, steht im Protokoll („CDU/CSU: Haushaltsdisziplin (Grundhaltung) 1 → 0,4“) und wird beim Nachspielen wiederholt; „Eigene Werte“ listet die Abweichungen, die Bilanz am Ende vermerkt „Gespielt mit eigenen Modellwerten“. Noch nicht einstellbar: Dauer der Verfahrensstufen und die Wirkungen der Regeln.
- **R1 – Satzung und Gesetz in einem Entwurf:** Ein Entwurf, der mehrere Entscheidungsrechte berührt, braucht alle. Das Verfahren wird zusammengesetzt („Einspruchsgesetz mit Satzungsänderung auf dem Parteitag“): fehlende Stufen kommen an ihre Stelle, gemeinsame übernehmen die härtere Regel und die längere Dauer, ein Verfahren, das ein anderes ganz abdeckt, fällt weg. Ein Mehrrunden-Test sichert, dass ohne Parteitag nichts beschlossen wird.
- **R2 – Nachtragshaushalt im Eilverfahren:** Koalitionsausschuss (1 Monat), Kabinett im selben Monat, Bundestag mit der Mehrheit seiner Mitglieder (1 Monat), Bundesrat im selben Monat; Notlagenkredite wirken sofort. Die Werkstatt zeigt bei jedem Entwurf den Zeitplan („Beschluss frühestens im Dezember 2025, sofort wirksam · Kreditermächtigung für 2025“) und lehnt einen Entwurf ab, der erst im nächsten Jahr beschlossen wäre („Käme zu spät …“) – ab November.
- **R3 – Kabinettschemie:** als Vorschau gekennzeichnet; das Spiel behauptet keine Wirkung mehr, solange einzelne Personen im Weltmodell nicht handeln (G26).
- **Werkstatt:** neben jedem Regler ein Feld für den genauen Wert.
- **Mobil:** Startseite, Koalitionsvorbereitung und Spielbildschirm passen ohne seitliches Scrollen auf 390 px; auf dem Telefon klebt die Kopfzeile nicht mehr (sie nahm ein Drittel des Bildschirms ein). „General Strategy“ heißt „Gesamtstrategie“.
- **Bot-Simulationen (Seeds 3 und 8):** Die Kartenstrategien bleiben wie im sechsten Schritt (passiv 14,7–14,8 %, kooperativ 16,6–16,8 %, Konfrontation zerbricht in Monat 17); der Berater-Bot siehe oben.
- **Noch zu bestätigen:**
  - Zusammengesetzte Verfahren mit dem Feld `Procedure.addendum` (Zusatz im Namen) und Stufen mit 0 Monaten (im selben Monat entschieden) als Vokabular.
  - Die Dauern des Eilverfahrens (1 + 0 + 1 + 0 Monate, sofortige Wirkung).
  - `World.settings` und der Protokolleintrag `setting` als Vertrag für eigene Modellwerte.
  - Die Gewichte der Beraterempfehlung (±3 je Ziel, ±1 Verfahren).
  - Weiterhin offen aus dem sechsten Schritt: die Zahlen der Festigkeit roter Linien und `WorldMeta.electionRound`.

## Player experience as a product-vision pillar (October 12, 2026)

- **Owner decision after playing:** pursue state-of-the-art player experience, user-centred game design and enjoyment for the category; include the player's perspective and diverse player needs in every design. The current version is not yet sufficiently playable in the owner's assessment.
- Added pillar 10 to the product vision, expanded Section 9 and made player experience part of the definition of done and acceptance scenarios. Meaningful reward comes from agency, mastery and consequences in the causal world, with player-chosen goals and optional depth preserved.
- Appended the owner's interim feedback to the existing M2 review, distinguished it from the agent's observations, and opened G27. Aligned design principles, the roadmap's cross-cutting track and observed-playtest guidance with the new benchmark.
- Documentation only. No gameplay, model contracts, milestone completion claims or existing pending design approvals changed.

## Review and playtest of the current M2 alpha (October 12, 2026)

- Reviewed `58dd7c6` against the updated vision and played a fresh seed-42 campaign from coalition formation through August 2025. The initial working tree was clean; slice F is handed off as complete, slice G is still planned.
- Existing checks passed: 215 Vitest tests, lint, TypeScript, production build and 3 Playwright tests including a complete campaign. Three temporary engine probes reproduced the additional findings; removed after recording results.
- Recorded actionable findings: mixed party/public bills bypass the party conference; late-year emergency borrowing can expire before implementation; cabinet chemistry is advertised as consequential but does not enter the world. Added G26 and two engineering-debt entries, plus a focused owner playtest route.
- Detailed report: `docs/reviews/20261012_review_m2_alpha.md`. Documentation only; no gameplay changes, design approvals, merge or push.

## Meilenstein 2, sechster Schritt: Grundhaltung × Lage und Gestaltungskraft (11. Okt. 2026)

- **Neue Designregel des Owners:** Jeder Verhaltensparameter ist Grundhaltung × Lage – und transparent, wo er das Spielgeschehen beeinflusst. Die Grundhaltung kommt aus Programmen, dem Koalitionsvertrag oder einer umstrittenen Annahme; die Lage skaliert sie jedes Mal neu. Jeder Faktor trägt einen Namen, damit das Spiel zeigen kann, warum ein Wert ist, wie er ist.
- **Haushaltsdisziplin nach Lage:** strenger bei wachsendem Haushaltsdruck (Problemdruck Haushalt gegenüber dem Start, ×0,5–1,5) und für die Partei, die das Finanzministerium führt (×1,2); lockerer in einer Krise (×0,6) und je näher die Wahl (bis ×0,7). Ein Merkmal „Opportunismus“ gibt es nicht – nur die Lage wirkt.
- **Toleranz für Steuererhöhungen nach Lage:** Die Grenze (CDU/CSU und AfD 0,2 % des BIP, FDP 0,05 %) weitet sich mit einer Lücke unter der Schuldenbremse (×(1 + Lücke in % des BIP)) und in der Krise (×1,5) und verengt sich vor der Wahl (bis ×0,5). Die Begründung nennt das: „keine Steuererhöhung dieser Größenordnung (78 Mrd. € pro Jahr, toleriert 11,8 Mrd. € – Lücke unter der Schuldenbremse ×1,33)“.
- **Reichweite des Koalitionsvertrags nach Lage:** Das Band (hoch 0,2, mittel 0,12, niedrig 0,06) weitet sich im guten Koalitionsklima und nach Zugeständnissen und verengt sich nach Streit (×0,5–1,5) und vor der Wahl (bis ×0,6). Ein Entwurf darüber hinaus nennt, was den Spielraum verengt hat.
- **Geldbeutel nach Lage:** Wie stark eine Wählergruppe die Regierung an ihrem Einkommen misst, folgt der Annahme, verstärkt bei knappem Budget (√(Durchschnittseinkommen ÷ eigenes Einkommen)), doppelt bei Verlusten, bei hoher Teuerung (×0,5–2) und vor der Wahl (bis ×1,5). Die Stufen der Annahme sind dafür neu gesetzt (1,5 / 4 / 7,5).
- **Rote Linien auf Regeln:** Eine rote Linie kann jetzt auch an einer Regel hängen statt an einem Thema. CDU/CSU, FDP und AfD: „Keine (Wiedereinführung der) Vermögensteuer“.
- **Rote Linien sind fest, aber nicht absolut** (Owner: „Parteien sind flexibler, als man denkt“): Eine Linie zu überschreiten kostet eine Partei so viel, wie sie gerade fest ist (Grundhaltung 1). Eine Krise (×0,6) und – bei Haushaltslinien – eine Lücke unter der Schuldenbremse (÷(1 + 0,5 × Lücke in % des BIP)) machen sie weicher, die nahende Wahl härter (bis ×1,5). Die Partei stimmt zu, wenn das, was sie gewinnt (Politik, Vertrag, Koalitionsklima, frühere Zugeständnisse), schwerer wiegt. Das gilt auch für die Steuer-Grenze, deren Kosten mit der Überschreitung wachsen (bis zum Doppelten). Das Koalitionsklima zählt nicht doppelt: Es macht die Union ohnehin williger, deshalb weicht es die Linie nicht zusätzlich auf. Beispiel: Eine Vermögensteuer schluckt die Union nur bei Krise, großer Lücke und sehr gutem Klima zugleich. Eine überschrittene Linie schmerzt die Partei weiter, nur halb so stark, wenn sie das Gesetz selbst mitgetragen hat. Begründungen nennen die Festigkeit („Festigkeit 0,36 (Krise ×0,6 · Lücke unter der Schuldenbremse ×0,6)“, „überschreitet ihre rote Linie …, trägt es aber mit“); „Verhalten nach Lage“ listet jede Linie.
- **Gestaltungskraft statt „ein Entwurf pro Monat“:** Eigene Entwürfe aus der Werkstatt verbrauchen keinen Monat mehr. Jeder bindet Gestaltungskraft, bis er entschieden ist – je nach Verfahren (Verordnung 15, Gesetz 25, Zustimmungsgesetz 35, Grundgesetzänderung 50, EU-Vertrag 60) plus Größe (bis 30). Die Regierung trägt 100 × Ministerien (0,6 + 0,9 × Anteil der eigenen Ressorts) × Stabilität (0,6 + 0,4 × Stabilität ÷ 70); beim Start rund 112. Die Werkstatt zeigt frei, gebunden und die Faktoren; ein zu großer Entwurf wird mit Begründung abgelehnt.
- **Nachtragshaushalt:** In der Werkstatt lässt sich ein Nachtragshaushalt mit Notlagenbeschluss für das laufende Jahr entwerfen (Notlagenkredite; das Jahr setzt die Werkstatt). Das jährliche Haushaltsgesetz bleibt bei der Haushaltsaufstellung im Sommer.
- **Transparenz:** Im Lagebild zeigt „Verhalten nach Lage“ für Gestaltungskraft, Haushaltsdisziplin, Steuer-Toleranz, Reichweite des Vertrags und Geldbeutel je Akteur: Grundhaltung → heute, mit den Faktoren dazwischen.
- **Bot-Simulationen (Seeds 3 und 8, dasselbe Skript zum Vergleich auch auf dem Stand des fünften Schritts):** Die Kartenstrategien ändern sich nur um Zehntel (kooperativ etwa 16,7 %, passiv etwa 14,8 %, Konfrontation zerbricht in Monat 17). Ein Bot, der blind drei Entwürfe pro Monat einbringt, stößt 7- bis 8-mal an die Gestaltungskraft und sprengt die Koalition in Monat 27 (SPD dabei um 26 %). Einer, der nur einbringt, was laut Vorschau durchgeht, bringt 8–10 Entwürfe ein und endet bei etwa 17,3 %.
- **Vom Owner entschieden (11. Okt. 2026):**
  - Faktoren und Zahlen der Gestaltungskraft: „möglichst dynamisch und transparent machen, aber passt sonst“ – gelten als Startwerte, werden im nächsten Schritt einstellbar.
  - Rote Linie Vermögensteuer: „sollte schon dynamisch sein, Parteien sind flexibler als man denkt, transparent machen“ – umgesetzt als Festigkeit (oben).
  - Nächster Schritt: Die Detailstufe ändert Anzeige und Einstellbarkeit, das Modell rechnet immer gleich; Werte sind jederzeit änderbar, jede Änderung wird protokolliert, Replay und „Warum?“ folgen ihr, die Bilanz markiert die Partie als „mit eigenen Werten“.
- **Noch zu bestätigen:** Die Größen der Festigkeit (Krise ×0,6, Lücke ÷(1 + 0,5 × Lücke), Wahl bis ×1,5, Kosten 1, Steuer-Überschreitung bis ×2, selbst mitgetragen ×0,5); rote Linien an Regeln (`RedLine.institution`/`parameter`) und `WorldMeta.electionRound` als Vokabular.

## Meilenstein 2, fünfter Schritt: Die Gesetzeswerkstatt – Instrumente selbst einstellen (11. Okt. 2026)

- **Kern von Stufe 2 der Reifegrad-Leiter:** Spielerinnen stellen echte Instrumente selbst ein. In der „Gesetzeswerkstatt“ lässt sich jede geltende Regel in ihrem Spielraum ändern – Steuersätze und Bemessung, Programme, Mindestlohn, Mietregulierung, Schuldenbremse, Mandat der EZB, die eigene Parteisatzung –, auch mehrere Regeln in einem Entwurf. Ausgenommen sind Haushaltsgesetz und Notlagenkredite; sie laufen über den jährlichen Haushalt.
- **Vorschau ohne Versprechen:** Vor dem Einbringen zeigt das Weltmodell das nötige Verfahren und wie es heute ausginge, ein Verfassungsrisiko, die Wirkung auf Bund und Länder, Gewinner und Verlierer pro Haushalt und Monat, welche Verbände Kampagne machen würden, und die Beraterprognose für sechs Monate. Alles wird berechnet, nichts ist vorgegeben.
- **Ein Entwurf ist ein Gesetzentwurf wie jeder andere:** Er verbraucht wie eine Karte den Monat, bekommt einen Titel im Stil der Gesetzgebung („Gesetz zur Änderung des Grundgesetzes (Schuldenbremse)“, „Initiative zur Änderung der EU-Verträge (…)“) oder einen eigenen, kündigt den angestrebten Kurs öffentlich an und durchläuft dasselbe Verfahren. Ein zweiter Entwurf zu einer Regel, die schon im Verfahren ist, ist nicht möglich. Das Protokoll speichert ihn, das Spiel lässt sich exakt nachspielen.
- **Der Koalitionsvertrag bindet nur bei maßvollen Vorhaben:** Freie Instrumente zeigten eine Lücke (G12). Der Vertrag deckte jedes Vorhaben im eigenen Feld. Jetzt bindet er die Union nur, wenn ein Entwurf das Hauptthema des Felds nicht weiter bewegt als die Reformen, die der Schwerpunkt freischaltet (hoch 0,2, mittel 0,12, niedrig 0,06). Darüber hinaus „geht er über den Koalitionsvertrag hinaus“.
- **Keine größeren Steuererhöhungen:** Union und AfD lehnen Entwürfe ab, deren höhere Steuern mehr als 0,2 % des BIP im Jahr einbringen (alle Ebenen), die FDP schon ab 0,05 %. Ein besserer Steuervollzug zählt nicht als Steuererhöhung. Das trifft auch die Steuerbausteine des jährlichen Haushalts: Größere Steuerpakete scheitern an der Union, das Haushaltsgesetz selbst geht durch.
- **Bot-Simulationen (Seeds 3 und 8):** Kooperativ etwa 20,5 % für die SPD bei einer Stabilität von 50–55 (vorher um 60, weil die Steuerpakete jetzt an der Union scheitern). Passiv etwa 15 %. Konfrontation lässt die Koalition in Monat 17 zerbrechen. Alle Haushalte werden beschlossen; ab dem verhandelten Start fehlt am Ende der Haushalt 2029 wie bisher.
- **Entscheidungen, die der Bestätigung bedürfen:**
  - Die Grenzen der Vertragsbindung (0,2 / 0,12 / 0,06).
  - Die Steuer-Grenzen (CDU/CSU und AfD 0,2 % des BIP, FDP 0,05 %) und dass Vollzug nicht zählt.
  - Haushaltsgesetz und Notlagenkredite sind von der Werkstatt ausgenommen.
  - Ein Entwurf verbraucht den Monat wie eine Karte.
  - Das neue Feld `enforcement` an Einnahmewirkungen und das Partei-Merkmal `taxIncreaseLimitPct`. Beides ist Vokabular, keine neue Art.
- **Vom Owner entschieden (11. Okt. 2026):**
  - Vertragsbindung und Steuer-Grenzen: ja, aber mit der Lage („Mit der Lage“, „Ja, mit der Lage“) – umgesetzt im sechsten Schritt.
  - Kosten eines Entwurfs: Gestaltungskraft statt eines Monats („Gestaltungskraft“).
  - Haushalt: Jahreshaushalt über die Haushaltsaufstellung, dazu ein Nachtragshaushalt mit Notlage in der Werkstatt („Jahreshaushalt plus Nachtragshaushalt“).
  - Haushaltsdisziplin dynamisch, nur aus der Lage, ohne Opportunismus-Merkmal („Nur die Lage“); der Geldbeutel mit allen vier Faktoren.

## Meilenstein 2, vierter Schritt: Geld und Europa – die EZB, Erwartungen und die Mitgliedstaaten (11. Okt. 2026)

- **Die EZB als Akteur (Vision Abschnitt 7, Prüfszenario L1):** Ein Zins für den ganzen Euroraum, gesetzt nach einer Taylor-Regel: neutraler Realzins plus erwartete Inflation, plus Reaktion auf Inflation und Produktionslücke im Euroraum. Die Gewichte stehen im neuen Vertragsrecht `ecb_mandate` (Unabhängigkeit, Gewicht von Wachstum und Beschäftigung). Der übrige Euroraum ist eine zweite kleine Volkswirtschaft neben Deutschland; Deutschland hat rund 28 % Gewicht. Start im Frühjahr 2025 mit einem Einlagesatz von 2,25 %; die Regel senkt ihn im Juni 2025 auf 2 % – wie die EZB.
- **Erwartungen und Glaubwürdigkeit:** Die Inflation bewegt sich zu den langfristigen Inflationserwartungen statt zu einem festen Ziel. Die Erwartungen bleiben bei 2 %, solange die EZB glaubwürdig ist. Verliert sie ihre Unabhängigkeit, erwarten Menschen und Märkte, dass Regierungen Inflation zulassen (Barro-Gordon); die Glaubwürdigkeit sinkt schnell und erholt sich langsam. Wie stark das Vertrauen an der Unabhängigkeit hängt, ist eine neue umstrittene Annahme (wenig, spürbar, entscheidend). Der Zins wirkt auf die Produktionslücke, die Renditen der Bundesanleihen folgen Zins, Erwartungen und einem Inflationsaufschlag – und damit die Zinsausgaben des Bundes.
- **Teuerung als Thema:** Das dreizehnte Thema „Geld & Preise“ (Preisstabilität und unabhängige Zentralbank gegenüber Wachstum zuerst und politisch gesteuerter Geldpolitik). Sein Problemdruck folgt der Inflation und den Erwartungen, gemessen vom Start; Wählergruppen, Parteien, Flügel und Medien haben Positionen dazu. Es ist ein EU-Thema: Die Koalitionsverhandlung kann es nicht bewegen und lässt es aus.
- **Änderung der EU-Verträge:** Neues Verfahren nach Art. 48 EUV: Koalitionsausschuss, Kabinett, Regierungskonferenz der 26 anderen Mitgliedstaaten (Einstimmigkeit), Zweidrittelmehrheiten in Bundestag und Bundesrat (Art. 23 Abs. 1 Satz 3, Art. 79 Abs. 2 GG; Art. 88 GG), Ratifikation in allen Mitgliedstaaten. Die Mitgliedstaaten urteilen nach ihrer geldpolitischen Linie, einer Hürde gegen Vertragsänderungen und – bei der Ratifikation – dem Risiko eines Referendums (Irland, Dänemark) oder eines Neins im Parlament.
- **Märkte reagieren auf die Ankündigung:** Schon ein Entwurf, der die Unabhängigkeit beschneidet oder das Mandat erweitert, weckt Zweifel; die Glaubwürdigkeit sinkt und die Renditen steigen, auch wenn der Entwurf sofort scheitert. Die Zweifel verblassen mit einer Halbwertszeit von rund einem Jahr. Die EZB warnt öffentlich.
- **Karten:** „EZB auf Beschäftigung verpflichten“ (Doppelmandat) und „Unabhängigkeit der EZB beschneiden“ im Stapel Wirtschaftspolitik – Zwischenschritte für L1, bis der Spielleiter freie Vorschläge versteht. Die Union hat eine rote Linie: „Keine Aufweichung von Unabhängigkeit und Stabilitätsauftrag der EZB“.
- **Oberfläche:** Bereich „Geldpolitik der EZB“ im Haushalt (Einlagesatz, Inflation im Euroraum, Inflationserwartungen, Glaubwürdigkeit, Mandat, Warnung bei Zweifeln). Stimmen der Mitgliedstaaten mit Bevölkerung und Begründung in der Gesetzgebung. Einlagesatz, Erwartungen und Rendite in der Schlussbilanz.
- **Bot-Simulationen (Seeds 3 und 8):** Kooperativ etwa 20 % für die SPD, Stabilität um 60. Passiv etwa 15 %. Konfrontation lässt die Koalition in Monat 17 zerbrechen. Wer bei jeder Gelegenheit die EZB-Karten spielt, scheitert 14-mal an der Union, endet bei etwa 17 % mit einer Stabilität um 40, und die Glaubwürdigkeit der EZB sinkt auf 80 %. Die kooperativen Bots und der Browsertest meiden diese Karten.
- **Vom Owner bestätigt (11. Okt. 2026):**
  - Neue Arten im Meta-Modell: Akteursarten `central_bank` und `member_state`; Stufenart `member_states` mit der Entscheidungsregel `ratification` (Einstimmigkeit gibt es schon); Feld `level` an Themen (`eu`).
  - Ein dreizehntes Thema „Geld & Preise“ als Instanz (Positionen aller Akteure geschätzt, z. B. CDU 0,15, SPD 0,35, Linke 0,7).
  - Geschätzt: Positionen, Hürden und Referendumsrisiken der 26 Mitgliedstaaten; die Taylor-Regel (Inflation 1,5, Produktionslücke 1,0 × Mandatsgewicht), der Zinseffekt (0,03 pro Monat), der politische Zinsabschlag (1,5 Punkte), der Inflationsaufschlag einer weisungsgebundenen Bank (2 Punkte), Startglaubwürdigkeit 0,9, Halbwertszeit des Marktgedächtnisses rund ein Jahr; der neutrale Realzins 0 % nach Schätzungen der EZB.
  - Die rote Linie der Union zur EZB und die Annahme, dass Doppelmandat und Weisungsrecht nur per Vertragsänderung gehen.

## Meilenstein 2, dritter Schritt: Wer gewinnt, wer verliert – Karlsruhe und die Verbände (11. Okt. 2026)

- **Verteilung nach Haushaltsgruppen (Vision Abschnitt 7, Prüfszenario L2):** Jede Regel gibt an, über welchen Kanal sie Haushalte erreicht: Konsum, hohe Einkommen, Vermögen, Unternehmen, niedrige Löhne, Löhne, Renten, Transfers, pro Kopf, Mieten, Familien, öffentliche Leistungen. Kosten und Einnahmen tragen einen Kanal (die Mehrwertsteuer trifft alle über den Konsum, die Vermögensteuer die Vermögenden); was nicht durch den Bundeshaushalt läuft, steht als Inzidenz an der Regel (Mindestlohn, Mietregulierung, Rentenniveau, Deutschlandticket, Kürzungen). Die acht Wählersegmente sind Haushalte mit Nettoeinkommen von 2025 und einer Betroffenheit je Kanal. Ein Kanal verteilt sich nach Betroffenheit relativ zum Durchschnitt, sodass die Summe dem Aufkommen entspricht (13 Mrd. € Mehrwertsteuer = rund 26 € pro Haushalt und Monat bei 41,3 Mio. Haushalten).
- **Wählen nach dem Geldbeutel:** Eine Gruppe urteilt auch nach ihrem eigenen Einkommen über die Regierung. Wie stark, ist eine neue umstrittene Annahme (kaum, spürbar, stark; „Warum?“ nennt sie als „Einkommen der Haushalte“).
- **Vermögensteuer mit Ausgestaltung:** Freibetrag (2 Mio. €), Verschonung von Betriebsvermögen (50 %) und Bewertung (Verkehrswerte oder alte Einheitswerte) sind Parameter. Aufkommen und Belastung folgen daraus und aus der Ausweich-Annahme.
- **Bundesverfassungsgericht:** Neuer Akteur mit abstrakter (9 Monate) und konkreter Normenkontrolle (18 Monate). Regeln tragen die Grenzen, die Karlsruhe gezogen hat: gleichheitsgerechte Bewertung bei der Vermögensteuer (1995, 2 BvL 37/91), das Existenzminimum beim Bürgergeld (2010, 1 BvL 1/09; 2019, 1 BvL 7/16) und Notlagenkredite nur bei einer echten Notlage (2023, 2 BvF 1/22). Ein beschlossenes Gesetz, das eine Grenze verletzt, landet in Karlsruhe, wenn ein Viertel des Bundestags (ohne gemeinsame Anträge mit der AfD) oder eine Landesregierung ohne Bundesregierungsparteien klagt oder ein Gericht vorlegt; sonst bleibt es bestehen. Verletzt es die Grenze bei der Entscheidung noch, erklärt das Gericht es für nichtig und setzt die betroffenen Parameter zurück (eine Notlage nach einer echten Krise hält). Vorschauen warnen: „mehrheitsfähig, aber verfassungsrechtlich angreifbar“.
- **Verbände:** Wirtschaftsverbände, Gewerkschaften, Sozialverbände, Mieterbund und Haus & Grund sprechen für Kanäle und stehen Parteien nahe. Trifft ein Entwurf ihre Klientel über eine Schwelle, starten sie einmal eine Kampagne: öffentlich (eine Geschichte, die die Medien als Konflikt oder Mobilisierung rahmen) und gegenüber ihren Parteien, deren Haltung im Koalitionsausschuss, Bundestag und Bundesrat sich verschiebt („Druck von Wirtschaftsverbände“, „Rückenwind von Gewerkschaften“).
- **Oberfläche:** Karten, Entscheidungen und laufende Entwürfe nennen, wer pro Haushalt und Monat am meisten gewinnt und verliert, und welche Verbände dafür werben oder dagegen mobil machen. Der Bereich „Haushalt und Konjunktur“ zeigt „Wer gewinnt, wer verliert“ seit Regierungsbeginn; die Gesetzgebung zeigt Urteile aus Karlsruhe getrennt von Gesetzen; die Bilanz listet Urteile und Gewinner und Verlierer. Ziele lassen sich auf das Nettoeinkommen einer Gruppe setzen (Vorschlag: „Geringverdiener spürbar entlasten“).
- **Bot-Simulationen (Seeds 3 und 8):** Kooperativ etwa 19,8 % für die SPD, Stabilität um 60, 28–30 beschlossene Gesetze, rund 40 Verbandskampagnen, alle Haushalte beschlossen. Passiv etwa 15 %. Konfrontation lässt die Koalition in Monat 17 zerbrechen. Ab einem verhandelten Start scheitert der Haushalt 2029 mehrfach im Koalitionsausschuss, unter anderem unter dem Druck der Sozialverbände auf die Union; am Ende gilt die vorläufige Haushaltsführung (emergent, nicht korrigiert).
- **Entscheidungen, die der Bestätigung bedürfen:**
  - Neue Arten im Meta-Modell: Akteursarten `court` und `interest_group`; Akteursfelder `household` (Nettoeinkommen, Betroffenheit je Kanal) und `interests`; Stufenart `court` mit Entscheidungsregel `judicial_review` (im Datenmodell 2.4 als Ziel schon genannt); `Proposal.campaigns`; an Regeln `incidence` und `review`.
  - Geschätzt: Nettoeinkommen und Betroffenheit der acht Gruppen (z. B. Prekäre 1.900 €, Selbstständige 6.000 €), die Inzidenzen (Mindestlohn 170 € pro Jahr und Euro, Mietregulierung 240 €, Rentenniveau +290/−190 €, die Hälfte der Kürzungen erreicht Haushalte), die Faktoren der Vermögensteuer (Freibetrag −5 % je Mio. €, Verschonung −50 %, Bewertung +30 %).
  - Gewichte der Geldbeutel-Annahme (3, 8, 15) und der Verbände (Stärke 0,3–0,8; Schwelle 3 € pro Durchschnittshaushalt und Monat; Gewicht 0,15).
  - Die Lesart der Urteile als Prüfregeln und die Regel, dass niemand gemeinsam mit der AfD klagt.
- **Vom Owner bestätigt (11. Okt. 2026):** alle Punkte oben („Bestätigen“). Die Gewichte der Geldbeutel-Annahme sind im sechsten Schritt neu gesetzt und situationsabhängig geworden.

## Meilenstein 2, zweiter Schritt: Haushalt, Konjunktur und Schuldenbremse (11. Okt. 2026)

- **Bundeshaushalt mit echten Posten:** Kernhaushalt und Sondervermögen 2025 in einer vereinfachten Gliederung (Rente und Soziales, Verteidigung, Zinsen, Investitionen, Sondervermögen, Bildung, Übriges; Steuern, sonstige Einnahmen). Grundlage sind Ausgaben von 502,55 Mrd. €, Steuern von 386,84 Mrd. € und eine Nettokreditaufnahme von 81,87 Mrd. €. Jede Regel erklärt, was sie kostet und wem ihre Einnahmen zustehen: Die Vermögensteuer geht an die Länder, der Solidaritätszuschlag an den Bund, die Mehrwertsteuer an beide.
- **Schulden und Zinsen:** Die Neuverschuldung erhöht die Schulden des Bundes. Der Durchschnittszins folgt beim Refinanzieren der Marktrendite. Diese steigt mit der Schuldenquote; wie stark, ist eine umstrittene Annahme (kaum, etwas, deutlich).
- **Konjunktur:** Die Produktionslücke schließt sich mit der Zeit. Fiskalimpulse bewegen sie, gewichtet mit dem umstrittenen Multiplikator (0,3, 0,8 oder 1,5), ebenso Schocks. Daraus folgen Wachstum, Inflation (Phillips-Kurve), Arbeitslosigkeit (Okun) und das nominale BIP. Ein Teil zusätzlicher Ausgaben kommt als Steuer zurück, umso mehr, je größer der Multiplikator. Konjunktur und Haushalt wirken auf den Problemdruck bei Haushalt, Wirtschaft und Arbeit, gemessen vom Start.
- **Schuldenbremse als Verfassungsinstitution:** Strukturelle Grenze von 0,35 % des BIP und Konjunkturkomponente. Dazu kommen die Ausnahmen vom März 2025: Verteidigung über 1 % des BIP und das Sondervermögen nach Art. 143h GG. Eine Investitionsregel und „in Kraft“ sind als Parameter änderbar, aber nur per Grundgesetzänderung mit Zweidrittelmehrheiten. Notlagenkredite (Art. 115 Abs. 2 GG) brauchen die Mehrheit der Mitglieder des Bundestages und gelten nur für ihr Jahr.
- **Haushaltszyklus:** Jeden Juni legt das Finanzministerium den Entwurf für das nächste Jahr vor. Die Lücke oder den Spielraum berechnet die Welt. Hält die SPD das Ministerium, wählt der Spieler: ausgewogen, Kürzungen, Steuern oder Notlage, bei Spielraum Investitionen oder Entlastungen. Führt die Union es, stimmt der Spieler ihrem Entwurf zu, verhandelt nach oder blockiert. Das Haushaltsgesetz ist ein Einspruchsgesetz mit sechs Monaten Laufzeit; Steueränderungen laufen als eigene Gesetze. Fehlt zu Jahresbeginn ein Haushalt, gilt die vorläufige Haushaltsführung: Neue frei bestimmbare Ausgaben ruhen, Rechtsansprüche laufen weiter. Im Frühjahr 2025 gibt es noch keinen Haushalt, wie in der Wirklichkeit.
- **Parteien urteilen fiskalisch:** Die Eigenschaften Haushaltsdisziplin und Steuerskepsis entscheiden mit, ob eine Partei einen Entwurf trägt („nicht gegenfinanziert“, „hilft, die Schuldenbremse einzuhalten“, „lockert die Schuldenbremse“, „keine außergewöhnliche Notlage erkennbar“). Maßstab ist der geplante Spielraum im nächsten Haushaltsjahr. Länder enthalten sich bei Einnahmeausfällen über 2 Mrd. €. Oppositionsparteien in Landesregierungen wiegen die Einnahmen der Länder. Der Koalitionsvertrag deckt keine Lockerung der Schuldenbremse.
- **Oberfläche:** Neuer Bereich „Haushalt und Konjunktur“ mit Kennzahlen, Schuldenbremse samt Komponenten, Projektion fürs nächste Jahr und Haushaltsposten (davon durch beschlossene Regeln). Die Beraterprognose zeigt die Änderung der Neuverschuldung. Ziele lassen sich auf Wachstum, Arbeitslosigkeit, Inflation, Schulden, Neuverschuldung, Zinsen und Investitionen setzen. Die Bilanz zeigt „Haushalt und Wirtschaft“ vom Start bis zum Ende. Neue Karte: „Schuldenbremse reformieren“.
- **Bot-Simulationen (Seeds 3 und 8):** Kooperativ etwa 19,5 % für die SPD, fünf beschlossene Haushalte und Bundesschulden um 51 % des BIP 2029. Passiv etwa 15 %. Bei Konfrontation zerbricht die Koalition in Monat 19.
- **Entscheidungen, die der Bestätigung bedürfen:**
  - Die Budgettabelle liegt als deklarative Mechanik in `World.fiscal` (keine neue Art im Meta-Modell).
  - Geschätzt sind die Wachstumsraten der Posten (Soziales 4 %, Übriges 2 %), die Steuerwirkungen je Prozentpunkt und die Konjunkturparameter (Persistenz der Lücke, Okun 0,5, Phillips 0,25).
  - Der Rest der Schuldenbremse („finanzielle Transaktionen u. a.“, rund 39 Mrd. €) ist so kalibriert, dass der Haushalt 2025 die Regel einhält.
  - Weitere Schätzungen: die Höchstwerte, bis zu denen das Finanzministerium Steuern erhöht (Vollzug 0,7, Spitzensteuersatz 48 %, Mehrwertsteuer 21 %), die Haushaltsdisziplin (CDU 1, FDP 1,3, AfD 0,6, SPD 0,4, Grüne 0,25, Linke 0) und die Steuerskepsis (CDU 0,75, FDP 1).
  - Ein vom Partner blockierter Entwurf zählt jetzt als Alleingang statt als öffentlicher Konflikt; die Streitspirale war zu stark.
  - Die Kürzungen sind bis 60 Mrd. € möglich, das Sondervermögen ist auf 25 Mrd. € zusätzlichen Abfluss pro Jahr begrenzt.
- **Vom Owner bestätigt (11. Okt. 2026), mit Auflage:** „passt, aber dies sollte anpassbar sein … bzw. transparent, wenn es das Spielgeschehen beeinflusst“. Daraus folgen die Designregel Grundhaltung × Lage (sechster Schritt) und der vereinbarte nächste Schritt: Alle Werte werden einstellbar und übersichtlich, die Spielerin wählt die Detailstufe.

## Meilenstein 2, erster Schritt: Gesetzgebungsverfahren (10. Okt. 2026)

- **Kein Gesetz per Karte mehr.** Karten, Reformen und Entscheidungen bringen Gesetzentwürfe ein. Ein Entwurf durchläuft Monat für Monat das Verfahren, das die geänderten Regeln verlangen: Koalitionsausschuss, Kabinett, Bundestag, Bundesrat – oder den Parteitag bei Satzungsänderungen. Erst wenn er alle Stufen übersteht, ändert sich etwas.
- **Verfahren nach Grundgesetz:** Einspruchsgesetz, Zustimmungsgesetz (z. B. Vermögensteuer, Einkommen- und Körperschaftsteuer nach Art. 105 Abs. 3 GG; Bürgergeld wegen der Jobcenter-Verwaltung; Finanzhilfen an Länder nach Art. 104c/104d GG), Grundgesetzänderung mit Zweidrittelmehrheiten, Regierungshandeln (Verordnung, Haushaltsvollzug), Satzungsänderung. Jede Regel nennt ihre Rechtsgrundlage.
- **Wer entscheidet:** Im Koalitionsausschuss urteilt die Union nach ihren Interessen, roten Linien, dem Koalitionsvertrag (wer das Feld führt), ihrer Zufriedenheit und ihren Erfahrungen mit der SPD. Im Bundestag zählen die 630 Sitze von 2025, im Bundesrat die 69 Stimmen der 16 Landesregierungen von 2025; uneinige Landeskoalitionen enthalten sich. Einsprüche kann der Bundestag mit absoluter Mehrheit zurückweisen.
- **Vorschau und Nachvollzug:** Jede Karte und jede Entscheidung zeigt, welches Verfahren nötig ist und ob der Entwurf nach heutigem Stand eine Mehrheit fände – mit Begründung („scheitert im Koalitionsausschuss – CDU/CSU blockiert: gegen ihre Linie · greift in ihr Vertragsfeld ein“). Der neue Bereich „Gesetzgebung“ zeigt Entwürfe mit Stufen, Restlaufzeit und Prognose sowie entschiedene Gesetze mit jeder Stimme und ihrem Grund. Die Bilanz am Ende listet beschlossene und gescheiterte Gesetze.
- **Folgen:** Ein von der Union blockierter Entwurf hinterlässt Streit in ihrem Gedächtnis. Gescheiterte Reformen lassen sich nach vier Monaten erneut einbringen; laufende oder beschlossene nicht. Die Initiativen der Union durchlaufen dieselben Verfahren und können im Bundesrat scheitern.
- **Bot-Simulationen (Seeds 3 und 8):** Kooperatives Regieren bringt rund 26–28 Gesetze durch (20–22 der SPD), 7–10 scheitern, die SPD endet bei etwa 19 %; Passivität bei etwa 15 %; Konfrontation lässt 12–13 Entwürfe im Koalitionsausschuss scheitern und die Koalition in Monat 17 zerbrechen. Ab einem verhandelten Start (Union führt Wirtschaft und Finanzen) scheitert die Steuergerechtigkeitsreform an der Union.
- Die Beraterprognose reicht sechs Monate weit, damit die ersten Stufen eines Entwurfs hineinfallen. Spielstände aus der Zeit vor dem Verfahren setzen Gesetze weiter sofort in Kraft und lassen sich nicht unter den neuen Regeln nachspielen.
- **Entscheidungen, die der Bestätigung bedürfen:** Dauer der Stufen (Koalitionsausschuss 1, Kabinett 1, Bundestag 2, Bundesrat 1, Parteitag 2 Monate), Gewichte im Koalitionsausschuss (Politik 100, Grundwohlwollen 0,05, Koalitionsklima 0,3, Gedächtnis 1, Vertragsbindung 0,3/0,15/0,05 nach Schwerpunkt), die Zuordnung der Institutionen zu Verfahren (eine juristische Lesart), die Regel „uneinige Landeskoalition enthält sich“ und die viermonatige Sperre nach einem Scheitern.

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
