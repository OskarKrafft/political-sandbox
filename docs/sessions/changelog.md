# Changelog

## Diplomatie im Rat der EU: Gespräche mit Mitgliedstaaten (14. Dez. 2026)

- **Warum:** Der Eigentümer am 14. Dezember: Die EU ist dünn. Mitgliedstaaten urteilten nur nach Regeln; man konnte im Rat niemanden umstimmen (G23). Eine deutsche Initiative, die an einer Sperrminorität hing, war ohne Zug verloren.
- **Gebaut:**
  - **Gespräche mit Regierungen** (`councilVotes`, `euHoldouts` in legislation.ts; `talkTargets` in people.ts): Fehlt einer Initiative im Rat die qualifizierte Mehrheit oder trägt sie nur knapp (weniger als zwei Staaten oder fünf Punkte über 55 %/65 %), sind die bevölkerungsreichsten Staaten, die heute nicht zustimmen, Gesprächspartner: im Baukasten als Karten („Gespräch mit Frankreich“, Grund: „Stimme im Rat der EU nötig“), im Spiel als gewöhnliche Gesprächsaufträge. Bei Vertragsänderungen (Einstimmigkeit) nur, wenn höchstens drei Regierungen fehlen. Ein Gespräch wiegt im Urteil der Regierung wie bei einer Partei (`talkPressure`) und wird genannt, wenn es die Stimme kippt („enthält sich – nach dem Gespräch mit …“). In der Ratifikation zählt es nicht: Parlamente und Referenden daheim überzeugt kein Besuch aus Berlin.
- **Tests:** eu-diplomacy.test.ts (keine Diplomatie bei sicherer Mehrheit; knapper Rat: Gegner, Karten, Gespräch kippt die Stimme; Mehrmonatstest: geplante Gespräche werden geführt und im Ratsprotokoll genannt, Replay identisch). Selbstspiel-Suite siehe PR.
- **Entschieden (Lead):** keine neue Art im Weltvertrag; Gespräche mit Mitgliedstaaten nutzen die bestehenden `talks` eines Entwurfs. Polster des Rats (zwei Staaten, fünf Prozentpunkte), höchstens drei Gesprächspartner und keine Wirkung in der Ratifikation sind Schätzungen. G23 verengt.

## Medien halten den berechneten Ton (14. Dez. 2026)

- **Warum:** Der Eigentümer am 14. Dezember: Medien sind dünn. Die Welt rechnet für jede Geschichte den Ton jeder Zeitung (`outletTone`), aber die Texte der Modelle wussten nichts davon (G16): Die Schlagzeilen der Büroleiterin konnten jubeln, wo die BILD laut Welt verreißt, und das Presseamt ließ die Zeitungen schreiben, bevor die Welt die Mitteilung überhaupt gelesen hatte.
- **Gebaut:**
  - **Schlagzeilen im Ton der Welt** (`pressTones`, `headlineTones` in press-tone.ts): der nach Aufmerksamkeit gewichtete Ton jeder Zeitung in den Geschichten des Monats über die Seite der Spielerin (die Regierung, wenn sie regiert, sonst ihre Partei). Die Erzähl-Anfrage trägt ihn (`tones`), der Prompt nennt ihn („BILD kritisch (−0,5)“), jede Schlagzeile muss ihren Ton angeben, und `parseGmNarration` verwirft eine Schlagzeile in einem anderen Ton (oder ohne Angabe), wo die Welt einen berechnet hat. Ideen-Modus und volles Spiel.
  - **Presseamt in zwei Schritten** (`/api/simulate`, `PressReleaseModule`): Erst liest die Analystin die Mitteilung (Thema, Haltung, Rahmung), dann rechnet der Browser mit `outletTone` den Ton jeder Zeitung (derselbe Ton, den die Welt der Geschichte gibt), dann schreiben BILD, taz und FAZ in diesem Ton. Die erste Zeile nennt den Ton; trifft ein Text ihn nicht, bekommt die Zeitung einen zweiten Versuch, danach wird der Text nicht gezeigt. Gleiche Zahl an Modellaufrufen wie vorher (vier), höchstens drei mehr bei Fehlversuchen. Ohne `step` und `tones` läuft der alte Durchgang (Rückwärtskompatibilität der Route).
  - Bänder: unter −0,2 kritisch, über 0,2 positiv, sonst neutral; nahe einer Grenze zählen beide Wörter (`lib/text/tone.ts`).
- **Tests:** press-tone.test.ts (Bänder, erklärter Ton, verworfene und behaltene Schlagzeilen, Prompt; Mehrmonatstest: Töne aus den Geschichten des Monats, Replay identisch), route.test.ts (erst Analyse, dann Zeitungen im Ton; Fehlversuch, zweiter Versuch, zurückgehalten).
- **Entschieden (Lead):** neue optionale Felder im Modellvertrag: `GmNarrateRequest.tones`, `tone` je Schlagzeile, `step` und `tones` im Presse-Request. Bänder ±0,2 und Spielraum 0,1 sind Darstellungsschwellen (Schätzung). Der erklärte Ton ist eine Selbstauskunft des Modells; eine Prüfung des Textes selbst (z. B. durch ein zweites Modell) wäre teurer und steht aus. G16 verengt.

## Der Keil des Tages: ein Baukasten für die Opposition (14. Dez. 2026)

- **Warum:** Der Eigentümer am 14. Dezember: „Dünn: Opposition (noch kein Baukasten)“. In der Opposition gab es Situationen und drei Züge, aber kein Spielzeug, an dem man selbst dreht. Ein Oppositionsantrag wird selten Gesetz; was er kann, ist die Regierung spalten. Das ist das Verb der Opposition.
- **Gebaut:**
  - **Keil-Baukasten** (`lib/game-engine/wedge.ts`, `components/idea/WedgeBuilder.tsx`): Welcher Antrag (Regeln, die du willst und die Union nicht, die stärksten zuerst), wie weit (nur Werte, die ein Keil sind), wen schickst du zur SPD-Fraktion (die besten freien Verhandler deines Teams). Live: die Koalition als zwei Parteien mit einer Brücke und deine Partei als Keil darüber; ein Balken „Wie sehr will die SPD deinen Antrag?“ mit der Bruchkante (100 % = sie stimmt mit dir, der Bundestag selbst: `ranksGain` über `parties.breakRanks`); der Bundestag nach heutigem Stand; Flügel deiner Partei, die nicht mitgehen.
  - **Ausgang und Punkte:** Wechselnde Mehrheit 70, Koalitionszwang 40 (die SPD will es, stimmt aber dagegen; der Koalitionsmechanismus merkt es sich), Koalition steht 0; +30, wenn der Antrag angenommen wird; −3 je Gespräch, −15 je eigener Flügel dagegen.
  - **Keil des Tages** (`lib/game-engine/wedge-daily.ts`, Karte auf der Startseite unter der Mehrheit des Tages; Nr. 1 = 14. Dezember): Grüne und Linke im Wechsel, die Welt läuft vorher 0–6 Monate nach Regeln (Zyklus von 14 verschiedenen Welten), kein Modellaufruf. „Antrag stellen“ bringt den Antrag wirklich ein, führt die Gespräche als Aufträge und lässt die Welt laufen, bis der Bundestag abgestimmt hat; gezählt wird die echte Abstimmung, erzählt mit der Szene der Welt. Teilen-Text ohne Spoiler (🟩 wechselnde Mehrheit, 🟨 Koalitionszwang, 🟥 steht), eigene Serie (`mehrheiten-wedge-v1`), „Weiterspielen“ übernimmt die Welt ins volle Spiel.
  - **Gespräche mit Regierungsfraktionen:** Bei einem Oppositionsantrag sind die Regierungsparteien jetzt Gesprächsziele (`talkTargets`), auch im vollen Spiel; ein Gespräch wiegt dort, wie Kampagnen wiegen (`pressure` in `ranksGain`).
- **Tests:** wedge.test.ts (Menü aus Präferenzen, Prognose = Bundestag, zwei Gespräche kippen die SPD, Gesprächsziele, Punkte; Mehrmonatstest: Abstimmung, Szene und Gedächtnis der Union wie prognostiziert, Replay identisch; alle 14 Tage eines Zyklus haben einen Keil mit Punkten > 0 und die Prognose hält im Spiel; Teilen-Text). WedgeMode.test.tsx und ein Playwright-Lauf (Gespräche, Antrag, Punkte, Startseite merkt das Ergebnis).
- **Entschieden (Lead):** keine neue Art im Weltvertrag. `ranksGain` ist die bisherige Rechnung aus `parliamentaryStance`, nur benannt. Neue Gesprächsziele bei Oppositionsanträgen (Berater können sie wählen; Selbstspiel siehe PR). Punkte 70/40/0, +30, −3, −15 und der Monatszyklus sind Schätzungen (G48).

## Verbände als Verhandlungspartner im Mehrheitsbaukasten (14. Dez. 2026)

- **Warum:** Der Eigentümer am 14. Dezember: Verbände sind dünn. Sie machten nach einer Regel Kampagne, aber man konnte nicht mit ihnen verhandeln (G21). Im Baukasten wirkte ihr Druck unsichtbar in den Stimmen der Parteien.
- **Gebaut:**
  - **„Wer macht mobil?“**: Der Baukasten zeigt die Kampagnen, die das Paket auslöst (dagegen zuerst, mit den Parteien, die ein Verband mitzieht; `Board.campaigns` aus den Kampagnen, die `draftProposal` dem Entwurf gibt).
  - **Angebote an Verbände** (`groupOffersFor` in majority.ts): Für die bis zu zwei gewichtigsten Verbände, die gegen die Idee mobil machen würden, sucht die Welt den kleinsten Schritt einer anderen Regel (⅛, ¼, ½ ihrer Spanne), nach dem die Klientel des Verbands nicht mehr über seiner Kampagnenschwelle verliert, aus seinen eigenen Interessen über die Verteilungskanäle. Aus den drei billigsten für die eigene Partei nimmt sie den, der die Stationen am besten lässt. Ein Schritt, der eine Prüfregel des Grundgesetzes bräche, wird nie angeboten. Im Paket hat der Verband schlicht keinen Grund mehr zur Kampagne: Die Lobby-Mechanik rechnet seine Haltung auf dem ganzen Gesetz, also hält die Welt den Deal, keine Markierung. Ein Deal kann andere Verbände auf den Plan rufen (Sanierungsförderung für die Wirtschaft macht die Sozialverbände unruhig).
  - Beispiele (Seed 42): CO₂-Preis 100 € mit Energiepreisentlastung für die Wirtschaftsverbände: Zitterpartie 74 % → sicher. Mietpreisbremse mit schwächerem Steuervollzug für die Wirtschaftsverbände: 37 % → 83 %.
  - Gleiche Grenze wie Zugeständnisse an Parteien, gleiche Punkte (`offerPrice`), das beste Paket der Bilanz kennt sie.
- **Tests:** association-deals.test.ts (Angebot aus den Interessen, Kampagne verschwindet, Chance steigt nicht ab; nie verfassungswidrig; Grammatik; Mehrmonatstest: mit Deal startet die Welt keine Kampagne des Verbands, ohne Deal schon, Replay identisch).
- **Entschieden (Lead):** keine Vertragsänderung an der Welt. `PackageJudgement.campaigns`, `Board.campaigns` und `Offer.group` sind Projektionen. Schritte ⅛/¼/½, höchstens zwei Verbände mit je einem Angebot und drei Kandidaten in der engeren Wahl sind Schätzungen. G21 verengt.

## Karlsruhe als echte Drohung: das Verfassungsgericht im Mehrheitsbaukasten und im Spiel (14. Dez. 2026)

- **Warum:** Der Eigentümer am 14. Dezember: Gerichte sind dünn. Karlsruhe kannte zwar Prüfmaßstäbe, aber im Baukasten endete der Weg beim letzten Votum, und der Ideen-Modus hörte beim Beschluss auf. Ein Gesetz, das das Grundgesetz bricht, war ein voller Sieg.
- **Gebaut:**
  - **Die Karlsruhe-Station** (`courtGate` in majority.ts, `courtOutlook` in legislation.ts): Bricht ein Paket eine Prüfregel, kommt nach dem letzten Votum eine Station „Bundesverfassungsgericht“. Sie nennt, wer klagt (ein Viertel des Bundestages, eine Landesregierung, die größte Landesregierung bei Länderrechten, Betroffene über eine Richtervorlage) und ob das Gericht heute für nichtig erklärte (keine Richtermehrheit, die die Regierung allein gewählt hat; keine anerkannte Notlage). Dieselben Antragsteller und derselbe Maßstab wie `newCourtCases` und die Gerichtsstufe, also keine zweite Meinung. Rot: Klage und Nichtigkeit, die Chance des Pakets ist 0. Gelb: angreifbar, aber heute klagt niemand (z. B. eine höhere Sperrklausel: Grüne und Linke haben zusammen kein Viertel, die AfD allein auch nicht). Grün: das Gericht ließe es stehen. Der Anteil der Idee wird so zum Weg, im Grundgesetz zu bleiben (Bürgergeld auf 0,1: ganz und zu drei Vierteln nichtig, zur Hälfte nicht).
  - **Der Ideen-Modus wartet auf das Urteil** (`IdeaRun.court`, `afterEnactment`, `courtFeed` in idea.ts): Bricht das beschlossene Gesetz eine Prüfregel, läuft das Spiel einen Monat weiter, bis jemand klagt (oder niemand), und dann bis zum Urteil (9 Monate Normenkontrolle, 18 Monate Richtervorlage; das Fenster wächst um höchstens 20 Monate). Der Verlauf sagt „Karlsruhe prüft dein Gesetz …“ und „Karlsruhe kippt dein Gesetz …“. Die Bilanz stempelt „Gekippt“, die Punkte zählen ein gekipptes Gesetz als nicht beschlossen, die Tagesaufgabe zeigt ein Feld mehr.
  - **Kosten:** Monate, die nur auf das Urteil warten, fragen weder den Game Master noch die Erzählerin; nur die Klage und das Urteil werden erzählt.
- **Tests:** court-gate.test.ts (Station rot, halber Anteil ohne Station; Antragsteller und gefangenes Gericht; das beste Paket meidet die Nichtigkeit; Mehrmonatstest: Vermögensteuer auf alten Einheitswerten wird beschlossen, vorgelegt, gekippt, die alte Regel gilt, Replay identisch; ein sauberes Gesetz endet beim Beschluss).
- **Entschieden (Lead):** keine Vertragsänderung an der Welt (`courtOutlook` ist eine Projektion). `IdeaRun.court` ist ein neues Feld des Ideen-Containers (Client, kein Weltzustand; alte Spielstände laufen ohne es). G19 verengt.

## Docs pruned: outdated context removed (14. Dez. 2026)

- **Warum:** Der Eigentümer am 14. Dezember: veraltete und unnötige Dokumentation soll weg, damit Agenten nur aktuellen Kontext lesen. Git behält alles; Links auf Entferntes zeigen jetzt auf den Stand `dcd748f` auf GitHub.
- **Entfernt:** alte Persona-Läufe (Digests und ~18 MB Bildschirmfotos; nur der letzte Lauf `2026-12-08_0134` bleibt), unbenutzte Beispielbilder (`docs/assets/images/`), die erledigte Datenanfrage zur Bundestagswahl, `docs/archive/README.md`, die Reviews vom 12. und 25. Oktober, der Leitfaden `private-alpha.md` (sein Abschnitt zu Playtest-Notizen steht jetzt in `feedback-loop.md`, Abschnitt 5), Sitzungen vor 76 im Session-Log und Changelog-Einträge vor dem 3. Dezember.
- **Bleibt:** Vision, AGENTS.md, `now.md` (unverändert bis auf zwei Links), Datenmodell, Architektur, Roadmap, Teststrategie, Designsystem, Lückenregister, das Koalitionsmodul, die Wahlprogramme und der Wahlbericht als Quellen, die Messberichte vom 22. und 26. Oktober.
- **README:** neues englisches `README.md` für die Veröffentlichung (Pitch, Bilder, Funktionen, Schnellstart, Technik, Mitmachen, Lizenz) und die deutsche Fassung `README.de.md`; die lange Spielanleitung liegt in der Git-Historie.
- **Entschieden (Lead):** keine Vertragsänderung; Persona-Digests werden künftig nur für den letzten Lauf im Repository gehalten.

## Gespräche als Zug im Mehrheitsbaukasten (14. Dez. 2026)

- **Warum:** Die Tagesform machte „knapp“ zum Wagnis, aber der Spieler konnte nur mit Zugeständnissen dagegenhalten. In der Politik schickt man vor der Abstimmung Leute ins Gespräch; im Spiel gab es das nur als Gabelung nach dem Einbringen.
- **Gebaut:** „Wen schickst du ins Gespräch?“: für jeden, der über das Paket entscheidet (Koalitionspartner, Parteien, deren Stimmen im Bundestag oder in den Ländern nötig sind, Flügel auf einem Parteitag; `talkTargets`), die beste freie Verhandlerin oder der beste freie Verhandler des Teams. Jede Karte zeigt, was sie an den Stationen ändert („Koalitionsausschuss: 74 % → sicher“), und kostet 3 Punkte. Höchstens zwei Gespräche. Beim Einbringen werden die Gespräche sofort als gewöhnliche Aufträge auf dem neuen Entwurf geführt (`introducePackage`); die nächste Entscheidung wiegt sie, wie ein Gespräch aus der Gabelung. Das beste Paket der Bilanz kennt Gespräche.
- **Tests:** majority.test.ts (Karte je Entscheider, Chance steigt, Punkte; Mehrmonatstest: das Gespräch steht am Entwurf, der Koalitionsausschuss nennt es, Replay identisch). Vitest 754, Lint, Typen, Playwright 8/8. Selbstspiel unberührt (keine Mechanik geändert).
- **Entschieden (Lead):** keine Vertragsänderung. `judgePackage` nimmt geplante Gespräche (Projektion). 3 Punkte je Gespräch und höchstens zwei sind Schätzungen (G49).

## „Knapp“ wird ein Wagnis: die Tagesform im Koalitionsausschuss (13. Dez. 2026)

- **Warum:** „Knapp“ und „mit Puffer“ fühlten sich gleich an. Gemessen: Kein knappes Paket der 18 Tagesaufgaben scheiterte je im Spiel; das Knappe lag immer im Koalitionsausschuss, und dort entschied ein Urteil ohne jede Unsicherheit. Die Vision verlangt, Unsicherheit zu zeigen statt sie zu verstecken (Abschnitt 6, 9.1).
- **Gebaut:**
  - **Tagesform** (`dayForm`, `yesChance`, `coalitionChance` in legislation.ts): Wenn der Koalitionsausschuss wirklich entscheidet (der Monatsmechanismus, `decideStage(…, { onTheDay: true })`), kommt zum Urteil des Partners seine Tagesform dazu, ein Zug aus dem Seed je Partei und Monat, gleichverteilt in ±0,1 (kein Zug aus dem Zufallsstrom der Welt). Jenseits dieser Spanne ist das Urteil sicher, innerhalb ist es eine gewichtete Münze; eine überschrittene rote Linie biegt sich nie. Kippt die Tagesform ein Urteil, sagt der Grund es („am Tag der Entscheidung knapp dagegen“). Jede Vorschau zieht nicht, sie zeigt die Chance.
  - **Der Baukasten zeigt die Chance:** eine knappe Station hat einen Balken mit Prozent („Heute knapp dafür – 74 % Chance, dass es am Tag der Entscheidung hält“); eine knapp scheiternde Station ist ein Wagnis mit Außenseiterchance. Unten steht „Zitterpartie: 74 % Chance“ und „im Schnitt 74“ neben den Punkten.
  - **Das beste Paket** wiegt die Punkte mit ihrer Chance (sichere 50 schlagen eine Münze um 100 nicht immer: CO₂-Preis 100 % bei 74 % ist im Schnitt 74). Die Bilanz zeigt „Zitterpartie gewonnen/verloren“, der Teilen-Text eine Zeile 🎲.
- **Tests:** majority.test.ts (Chance nach Formel, Spanne aus, rote Linie; 400 Seeds treffen die Chance des Bretts auf ±8 Punkte, Grund bei gekipptem Urteil; bestes Paket nach Erwartungswert; 🎲 im Teilen-Text). ideaStore-Test: Nach dem Monat darf der nächste Monat vorab gefragt werden (vorher zufällig ausgeschlossen). Selbstspiel und Vitest siehe PR.
- **Entschieden (Lead):** neuer Modellwert `legislation.dayForm` 0,1 (Schätzung, gleich dem Puffer `bargains.cushionCoalition`, damit „mit Puffer“ „sicher“ heißt; 0 schaltet ihn ab). Keine neue Art im Weltvertrag. Die Tagesform gilt in jedem Modus, nicht nur in der Tagesaufgabe: Regierungen, Berater und Parteien erleben dieselbe Unsicherheit. Bundestag und Bundesrat bleiben ohne Zug (G49).

## Mehrheiten als Spiel: der Mehrheitsbaukasten und die Mehrheit des Tages (13. Dez. 2026)

- **Warum:** Owner: „very ambitious … great design and focus on playability … creative, out of the box“. Gespielt auf dem Handy wirkte der Ideen-Modus wie ein Rechner: drei feste Wege („Wie willst du es versuchen?“, im Stimmzettel c07/c16 zweimal „Nein“), dann ein langer Verlauf. Der Name des Spiels war kein Verb, das man spielt.
- **Gebaut:**
  - **Der Mehrheitsbaukasten** ersetzt die drei Wegkarten. Du stellst ein, wie viel deiner Idee (100/75/50/25 %), und legst Zugeständnisse in dein Paket: was die Parteien wollen, die noch Nein sagen (aus ihren eigenen Zielen, `priceMenu`; nie eine geschriebene Wunschliste). Der ganze Weg rechnet sofort neu: Koalitionsausschuss (beide Partner), Kabinett, Bundestag als Sitzbalken mit der Linie, die überschritten werden muss, Bundesrat als 16 Länderkacheln. Jede Station wird grün, „knapp“ oder rot; Stationen nach der ersten Niederlage sind „nicht erreicht“. Die Wege der Büroleiterin sind jetzt Vorschläge mit einem Tipp.
  - **Punkte, die den Tausch lehren:** 100 für die ganze Idee als Gesetz, ab −5 je Zugeständnis (mehr, wenn es der eigenen Partei wehtut oder neue Schulden macht), −20 je eigene rote Linie, −15, wenn der Parteitag nicht folgt. Gezählt wird, was die Welt am Ende beschließt; ein Gesetz, das mehr gekostet hat, als es trägt, ist ein Pyrrhussieg unter null. Die Punkte ändern nichts an der Welt.
  - **Mehrheit des Tages:** eine Idee am Tag (18 im Pool, Nr. 1 am 13. Dezember), dieselbe Welt für alle (Seed je Tag), ohne KI-Aufruf (kostenlos, sofort, fair), Bilanz mit Punkten, Stationen als 🟩🟥⬜, dem besten heute denkbaren Paket, Teilen-Text ohne Lösung und einer Serie (🔥). Die Karte steht auf der Startseite unter dem Eingabefeld.
- **Tests:** majority.test.ts (Brett = Verfahren, Angebote nur von Neinsagern, Punkte, gleiche Regel ersetzt, Mehrmonatstest: das Paket als gewöhnlicher Entwurf bis zum Gesetz, Replay identisch; alle 18 Tagesaufgaben lösbar in ihrer Welt; Teilen-Text, Serie). IdeaMode-Test und e2e auf den Baukasten umgestellt, neuer e2e für die Tagesaufgabe. Vitest 118 Dateien, Lint, Typen, Playwright 8/8. Selbstspiel unberührt (keine Weltmechanik geändert; `evaluate` merkt sich nur zusätzlich knappe Stufen).
- **Entschieden (Lead):** keine neue Art im Weltvertrag. Neu sind reine Projektionen (`judgePackage`, `priceMenu` in bargains.ts; `majority.ts`, `daily.ts`) und UI-Zustand (`IdeaPlan`, Tagesergebnisse im Browser). Punktgewichte und die Auswahl des Pools sind Schätzungen des Leads (G49).

## Der Rundgang führt direkt zur Entscheidung (8. Dez. 2026)

- **Warum:** Schnellcheck 17: Der zweite Rundgang-Schritt zeigte auf „Zur Entscheidung“, aber Selins Tipp auf den hervorgehobenen Knopf schloss nur den Rundgang; sie musste ihn ein zweites Mal tippen.
- **Gebaut:** Wartet eine Entscheidung, heißt der letzte Knopf des Rundgangs „Zur Entscheidung“ und führt hin. Ein Tipp auf das hervorgehobene Element schließt den Rundgang und tut, was das Element verspricht.
- **Tests:** CockpitTour (Knopf führt zur Entscheidung, Tipp im Spotlight geht durch). Selbstspiel unberührt.
- **Entschieden (Lead):** keine Vertragsänderung.

## Die Regierung antwortet auf deine Oppositionszüge (7. Dez. 2026)

- **Warum:** Owner: "more ambitious", Züge sollen Folgen und Reaktionen auslösen. Schnellcheck 16: Selin wollte nach jedem Zug sehen, wen er trifft und wer reagiert („SPD reagiert“).
- **Gebaut:** eine neue Art Parteihandlung, `respond` (parties.ts). Im Monat nach deinem Zug antwortet die Regierung vor allem anderen:
  - **Gesprächsangebot:** Ist die SPD unzufrieden (unter 50), lässt sie die Tür offen. Die Union nimmt ihr das übel; der Groll geht über das Gedächtnis in die Koalitionsmechanik, die Koalition wackelt. Ist sie zufrieden, weist sie das Angebot zurück.
  - **Aktuelle Stunde:** Die Union schlägt öffentlich zurück (eine Geschichte gegen dich). Ist die SPD unzufrieden, springt sie nicht bei, und die Union merkt sich das.
  - **Spaltantrag:** Vor der Abstimmung äußert sich die SPD: unzufrieden mit Sympathie für deinen Antrag (die Union nimmt es übel), zufrieden stellt sie sich dagegen.
  - Beides sind Optionen; der Game Master kann die andere Antwort wählen.
- **Sichtbar:** Direkt nach dem Zug steht unter „Was dein Zug auslöst“ „Wer antwortet: …“ (Projektion nach heutigem Stand). Die Antwort selbst steht in der Monatsbilanz unter „Streit in der Koalition“.
- **Tests:** Mehrmonatstest (Nein bei zufriedener SPD, offene Tür und Groll bei unzufriedener, Gegenschlag der Union, nur einmal je Zug, keine Antworten an eine Regierung). Vitest, Lint, Typen und Selbstspiel siehe PR.
- **Schnellcheck 17** (Selin, 0,12 $, [Digest](../playtesting/personas/2026-12-08_0134/digest.md), 6/10): Sie spielt jetzt jeden Monat einen Zug und sah „Wer antwortet“. Sie will die Reaktion noch im selben Bildschirm statt im nächsten Monat, einen klareren Weg zum Bruch und weniger Rundgang-Fenster vor der ersten Entscheidung.
- **Entschieden (Lead):** neue Art `PartyAction.respond` (data_model.md). `parties.responseMotive` 10, `parties.respondOpenBelow` 50 und `parties.responseCooldown` 4 Monate sind Schätzungen (G48). Ohne Abklingzeit stürzte ein Jahr monatlicher Gesprächsangebote die Regierung allein über den Groll der Union; Antworten nutzen sich jetzt ab wie Angebote.

## Welche Wahl in einer Lage am meisten Druck macht (7. Dez. 2026)

- **Warum:** Schnellcheck 15: Bei Lagen in der Opposition (Bündnis mit der Linken, Haushalt) stand unter jeder Wahl „Kaum messbare Wirkung erwartet“. Gemessen ist das ehrlich: Eine einzelne Abstimmung bewegt die Koalition in sechs Monaten um weniger als 0,1 (Haushalt „Dagegen – und laut“ +0,08 Druck). Die Wahl blieb aber blind.
- **Gebaut:** `strongestPressure` (forecast.ts) vergleicht die Möglichkeiten einer Lage untereinander. Liegt eine beim Druck auf die Koalition klar vorn (mindestens 0,02 und über null), trägt sie „Im Vergleich der meiste Druck auf die Koalition“, auch auf der Karte „Entschieden“. Ist die Prognose in der Opposition leer, erklärt der Text, warum eine einzelne Abstimmung wenig bewegt und was sich summiert.
- **Tests:** opposition.test.ts (Vergleich; echte Welt: „Dagegen – und laut“ beim Haushalt), Komponente (Erklärung nur in der Opposition). Selbstspiel unberührt (Projektion).
- **Schnellcheck 16** (Selin, 0,11 $, [Digest](https://github.com/OskarKrafft/political-sandbox/blob/dcd748f52a43283db91f018c631ca3597881bd32/docs/playtesting/personas/2026-12-08_0025/digest.md), 7/10): Nach der ersten Lage tippte sie „Jetzt Druck machen“ und spielte im selben Monat den Spaltantrag (Schritt 14). Neue Wünsche: nach jedem Zug sagen, wen er trifft und wer reagiert; die Züge als Eskalationsstufen lesbar machen.
- **Entschieden (Lead):** keine Vertragsänderung; Zahlen werden nicht vergrößert. Abstand 0,02 als Schwelle (Schätzung).

## Die Kette nennt den nächsten Druckpunkt statt „noch nichts“ (7. Dez. 2026)

- **Warum:** Schnellcheck 13: In den ersten Monaten stand unter „Was die SPD gerade stört“ nur „noch nichts“. Das ist richtig, liest sich aber flach und sagt nicht, wo man ansetzen kann.
- **Gebaut:** `breakChain` liefert `nearest`, die Gruppe der Koalitionsmechanik, die die Stimmung am stärksten drückt, auch wenn sie noch unter der Schwelle liegt. Die Kette sagt dann „noch kaum etwas; am ehesten …. Dort setzt dein Druck an.“
- **Tests:** opposition.test.ts (nearest nur ohne Druckpunkte). Lint, Typen grün. Selbstspiel unberührt (Projektion).
- **Entschieden (Lead):** Feld `BreakChain.nearest` (Projektion, kein Zustand).

## Nach einer Entscheidung: wo die Koalition steht, und der Weg zum offenen Zug (7. Dez. 2026)

- **Warum:** Schnellcheck 15 (Selin, 0,12 $, [Digest](https://github.com/OskarKrafft/political-sandbox/blob/dcd748f52a43283db91f018c631ca3597881bd32/docs/playtesting/personas/2026-12-07_2046/digest.md), 6/10, Ziel erreicht): erste Entscheidung nach 12 Schritten (vorher 13–14). Sie entschied die Lagen des Monats und beendete den Monat, ohne einen Oppositionszug zu spielen, denn die großen Knöpfe lagen weiter unten. Folgen kamen ihr „zu spät“.
- **Gebaut:** Die Karte „Entschieden · …“ nennt in der Opposition „Die Koalition jetzt“ (Stabilität, Ausstiegsschwelle, Zufriedenheit des Juniorpartners aus `breakChain`) und, solange der Monatszug offen ist, „Jetzt Druck machen: dein Zug ist noch offen ↓“. Das springt zu „Druck auf die Koalition“.
- **Tests:** Komponente (Opposition mit Zeile und Sprung, Regierung ohne). Lint, Typen, Komponenten grün. Selbstspiel unberührt (nur Anzeige).
- **Entschieden (Lead):** keine Vertragsänderung.

## Ein Oppositionsantrag bindet halb so viel Gestaltungskraft (7. Dez. 2026)

- **Warum:** Schnellcheck 14: Der Spaltantrag der Grünen band 42 von 60 Gestaltungskraft, danach scheiterte Selins eigener Klimaentwurf. Ein Antrag der Fraktion ist kein Regierungsentwurf, der durch Ministerium und Koalitionsausschuss muss.
- **Gebaut:** `billCost` (situation.ts) nimmt in der Opposition den Anteil `oppositionMotionShare` (0,5) der Kosten eines Regierungsentwurfs. Der Spaltantrag der Grünen bindet jetzt 21, und ein eigener Entwurf passt daneben. Der Wert ist eine Spielereinstellung.
- **Tests:** Mehrmonatstest (opposition.test.ts): nach dem Spaltantrag mindestens 30 frei, ein Mindestlohn-Entwurf nicht blockiert, nach der Abstimmung wird die Kraft wieder frei. Vitest, Lint, Typen grün; Selbstspiel 24/24 grün.
- **Entschieden (Lead):** `situation.oppositionMotionShare` = 0,5 (Schätzung, nicht historisch kalibriert, G48).

## Der Spaltantrag sagt, was er bindet, und die Opposition startet mit einem Tipp (7. Dez. 2026)

- **Warum:** Schnellcheck 14: Nach dem Spaltantrag waren nur noch 18 von 60 Gestaltungskraft frei, und Selins eigener Klimaentwurf scheiterte daran, ohne dass sie es vorher wusste. Außerdem brauchte sie noch 13 Schritte bis zur ersten Entscheidung.
- **Gebaut:** Der Spaltantrag-Knopf nennt vor dem Zug „Bindet 42 von 60 Gestaltungskraft, bis abgestimmt ist“. In der Opposition ist das erste Ziel bei der Zielwahl schon übernommen; man kann es entfernen oder weitere hinzufügen.
- **Tests:** Vorschauzeile des Spaltantrags, vorbelegtes Ziel in der Opposition, e2e any-party und accessibility. Vitest 730, Lint, Typen grün. Selbstspiel unberührt (Anzeige und Startbildschirm).
- **Entschieden (Lead):** keine Vertragsänderung. Ob ein Oppositionsantrag so viel binden soll wie ein Regierungsentwurf, bleibt eine offene Kalibrierungsfrage (now.md).

## Prognose auf den Oppositionszügen (7. Dez. 2026)

- **Warum:** Die Einsätze sollen vor dem Zug sichtbar sein (Vision 9.1), und danach soll stehen, was er in Zahlen auslöst. Bisher hatten die großen Knöpfe keine Prognose; nur die Berater zeigten sie.
- **Gebaut:** Jeder Oppositionszug unter den Empfehlungen der Berater trägt „Gewinn und Preis für 6 Monate“, also z. B. „Druck auf die Koalition +3,7“. Nach dem Zug steht dieselbe Prognose unter „Was dein Zug auslöst“. Die Zahlen kommen aus dem schon gerechneten, je Spielstand zwischengespeicherten `adviceFor`.
- **Kürzerer Einstieg:** In der Opposition fällt das Fenster „Wie möchtest du Opposition machen?“ weg. Sie startet in Einfach, und die Detailstufe bleibt oben umschaltbar.
- **Schnellcheck 14** (Selin, 0,11 $, [Digest](https://github.com/OskarKrafft/political-sandbox/blob/dcd748f52a43283db91f018c631ca3597881bd32/docs/playtesting/personas/2026-12-07_1927/digest.md), 6/10): erste Entscheidung nach 13 statt 14 Schritten. „Was dein Zug auslöst“ lag unter der Kette und damit unterhalb des Bildschirms; es steht jetzt nach dem Zug oben. Offen bleibt: Der Spaltantrag bindet 42 von 60 Gestaltungskraft, danach scheiterte ihr eigener Entwurf daran (now.md).
- **Tests:** Komponente (Prognose auf den Zügen). Vitest 729, Lint, Typen grün. Selbstspiel unberührt.
- **Entschieden (Lead):** keine Vertragsänderung. Prognosen gibt es nur für die Top-3 der Berater, damit nichts zusätzlich gerechnet wird.

## Was dein Oppositionszug auslöst, gleich nach dem Zug (7. Dez. 2026)

- **Warum:** In den Schnellchecks 9–13 wollte Selin nach einem Zug sofort sehen, was er in der Koalition bewirkt. Bisher stand dort nur „Gespielt: …“, die Folgen kamen erst in der Monatsbilanz.
- **Gebaut:** Ist der Monatszug ein Oppositionszug, steht unter „Druck auf die Koalition“ jetzt „Was dein Zug auslöst“:
  - **Spaltantrag:** die Abstimmung nach heutigem Stand mit den Fraktionen (`lineOutlook`) und der Koalitionszwang, der die Zufriedenheit der SPD drückt.
  - **Gesprächsangebot:** der Ausweg, den die SPD sieht, und dass ein weiteres Angebot schwächer wirkt.
  - **Aktuelle Stunde:** Schlagzeilen gegen die Regierung, die über die Umfragen der SPD auf die Koalition durchschlagen.
- **Tests:** Komponente (Spaltantrag gespielt → Abstimmung und Koalitionszwang), e2e (any-party). Selbstspiel unberührt (nur Anzeige). Vitest 728, Lint, Typen grün. Kein Persona-Check (Budget); er ist der erste Punkt der Übergabe.
- **Entschieden (Lead):** `moveConsequences` (opposition-cards.ts) als Projektion in Sätzen, ohne Zahlen. Die Prognose in Zahlen ist der nächste Schritt (now.md).

## Druck auf die Koalition: die Oppositionszüge als große Knöpfe, mit dem Weg zum Bruch (4. Dez. 2026)

- **Warum:** Selins Wünsche aus Schnellcheck 12 ([Digest](https://github.com/OskarKrafft/political-sandbox/blob/dcd748f52a43283db91f018c631ca3597881bd32/docs/playtesting/personas/2026-12-04_1411/digest.md), 7/10): die Hebel früher und klarer zeigen, Ziel und Züge enger verbinden, „Koalitionsbruch als mögliche Kette deutlicher vorbereiten“ und den Einstieg kürzen (14 Schritte von der Parteiwahl bis zur ersten Entscheidung).
- **Gebaut:**
  - **„Druck auf die Koalition“** oben in „Dein Zug“ (nur in der Opposition): Spaltantrag, Aktuelle Stunde und Gesprächsangebot als große Knöpfe, jeder mit seinem Hebel („Hebel: Streit und Koalitionszwang“, „… Schlagzeilen und Umfragen der Regierung“, „… Angebote der Opposition“). Während eine Entscheidung wartet, stehen sie gesperrt da („Erst die Entscheidung oben, dann dein Zug.“); ist die Karte gespielt, ein Satz statt der Knöpfe.
  - **Der Weg zum Bruch** darüber, aus der Koalitionsmechanik gelesen (`breakChain`): was den Juniorpartner gerade stört (die Gruppen der Mechanik, die seine Zufriedenheit drücken, höchstens drei), „SPD zufrieden 54 von 100“ mit der Schwelle, unter der die Kanzlerpartei im Koalitionsausschuss entgegenkommt (45), und „Die Koalition hält“ mit der Ausstiegsschwelle des Partners und der Neuwahl. In den letzten sechs Monaten vor der Wahl steht dort, dass niemand mehr aussteigt.
  - **Werkstatt nach Schnellcheck 13:** Selin stellte den Spaltantrag zum Deutschlandticket und wollte gleich einen eigenen Entwurf zur selben Regel. „Gesetzentwurf einbringen“ blieb grau, und in zehn Schritten verstand sie den Grund nicht („… ändert diese Regel bereits und ist noch im Verfahren“). Jetzt steht der Grund an der Regel selbst: „Dein Antrag „…“ ändert diese Regel schon und ist im Verfahren; die nächste Entscheidung fällt …“, dazu der Knopf „Regel herausnehmen“. In der Regelauswahl tragen solche Regeln „(im Verfahren)“.
  - **Kürzerer Einstieg:** Der Wahlabend lässt sich schon im Countdown überspringen; der Startknopf der Zielwahl bleibt am unteren Rand sichtbar („Übernimm ein Ziel, dann geht es los.“); der Rundgang in der Opposition hat zwei statt drei Schritte (die Anzeigen erklärt jetzt der Zug selbst).
- **Schnellcheck 13** (Selin auf diesem Stand, 28 Schritte, 0,11 $, [Digest](https://github.com/OskarKrafft/political-sandbox/blob/dcd748f52a43283db91f018c631ca3597881bd32/docs/playtesting/personas/2026-12-04_1443/digest.md)): 5/10. Die erste Entscheidung kam nach 14 statt 18 Schritten. Sie spielte den Spaltantrag gleich über den großen Knopf („Das ist genau mein Hebel“), blieb danach aber zehn Schritte in der Werkstatt hängen (siehe oben, behoben). Ihr Wunsch: Nach einem Zug sofort sehen, was er in der Koalition auslöst.
- **Tests:** `breakChain` (Werte und Schwellen aus der Welt, keine Kette in der Regierung; Mehrrunden-Test: Angebot und Spaltantrag erscheinen als „Angebote der Opposition“ und „Streit und Koalitionszwang“), Hebel auf jeder Karte, Komponente (Knöpfe, Sperre, gespielt, Regierung ohne), Rundgang in zwei Schritten, Werkstatt nennt den eigenen Antrag an der Regel; e2e: die Grünen spielen den Spaltantrag über den großen Knopf. Selbstspiel unberührt (nur Anzeige und eine Vorschauzeile). Vitest 727, Lint, Typen grün.
- **Entschieden (Lead):** `breakChain` (opposition.ts) und `LEVER` (opposition-cards.ts) als Projektionen, keine Vertragsänderung; die Zuordnung Karte → Hebel ist eine Lesart der Mechanik (Koalitionszwang landet im Gedächtnis des Partners, Angebote in `courted`, eine Debatte erreicht ihn nur über seine eigene Umfrage). `pendingClash` und `clashText` (bills.ts) exportiert; die Sperre bleibt je Parameter, wie bisher.

## Die Berater empfehlen die Oppositionszüge, und die Testspielerin kann Listen bedienen (4. Dez. 2026)

- **Warum:** Schnellcheck 11 mit Selin (28 Schritte, 0,09 $, [Digest](https://github.com/OskarKrafft/political-sandbox/blob/dcd748f52a43283db91f018c631ca3597881bd32/docs/playtesting/personas/2026-12-04_1301/digest.md), 5/10): Die Berater empfahlen „Social-Media-Kampagne“ und „Fernsehinterview“, nicht die neuen Oppositionszüge. Zwei Gründe: Ein Antrag, der im Bundestag scheitert, zählte als Risiko (−1), obwohl das in der Opposition die Regel ist. Und nur die vier besten Karten bekommen eine Prognose; bei Gleichstand entschied das Alphabet, die Oppositionskarten kamen nie dran. Danach tippte Selin neunmal auf die Auswahlliste „Regel wählen …“ der Werkstatt, ohne dass etwas geschah. Das lag am Testaufbau: Die Testspielerin konnte eine native Auswahlliste nicht bedienen, ein Handy öffnet dafür seine eigene Auswahl.
- **Gebaut:**
  - **Berater:** In der Opposition ist ein scheiternder Antrag kein Risiko mehr, der Hinweis bleibt stehen. Bei Gleichstand werden die eigenen Züge der Rolle zuerst geprognostiziert. Grüne im ersten Monat: „Gesprächsangebot an die SPD“ (Druck auf die Koalition +3,7, Unmut der SPD +2,7), „Spaltantrag: Deutschlandticket“, „Aktuelle Stunde: Klima & Energie“.
  - **Testspielerin:** Sie sieht die Optionen einer Auswahlliste und wählt eine davon. Ein Tippen auf die Liste nennt die Optionen.
- **Tests:** Empfehlungen in der Opposition, Optionen im Schritt-Prompt. Selbstspiel: SPD unverändert, die Opposition spielt jetzt öfter die eigenen Züge; alle 24 Selbstspiel-Ziele und das Leistungsbudget halten. Vitest 720, Lint, Typen grün.
- **Entschieden (Lead):** keine Vertragsänderung. Die Strafe für einen scheiternden Antrag gilt nur in der Regierung. Bei Gleichstand gehen die Oppositionskarten vor.

## Opposition vom ersten Monat an, und der Streit der Koalition auf einen Blick (4. Dez. 2026)

- **Warum:** Selins übrige Wünsche aus Schnellcheck 10: früher direkte Werkzeuge der Opposition („Anträge, Debattenzuspitzung … mit klar erkennbaren Effekten“) und sichtbarer Streit in der Koalition („Koalitionsbruch, Fraktionszwang und parteiinterne Spannungen“). Bisher kamen Spaltantrag und Angebot an den Juniorpartner nur als Lagen (im Selbstspiel der Spaltantrag erst in Monat 7), und im Parlamentsdeck lagen Regierungskarten. Der Streit stand verstreut in „Ereignisse“ und „Personen“, zwischen Lobbykampagnen.
- **Gebaut:**
  - **Drei Oppositionszüge ab Monat 1**, oben im Deck „Parlament“, aus der Welt berechnet: **Spaltantrag** (das Thema, das der Juniorpartner will und der Kanzlerpartei nicht passt; für die AfD „Beim Wort nehmen“), **Aktuelle Stunde** (das Thema, bei dem die Regierung am weitesten von dir entfernt ist; Streit mit der Kanzlerpartei), **Gesprächsangebot an den Juniorpartner** (nicht hinter dessen Brandmauer). Gewöhnliche Karten mit vorhandenen Akten; die Berater und der Game Master sehen sie mit. Beispiel Grüne, Saat 42: Der Spaltantrag Deutschlandticket scheitert im Bundestag, die SPD stimmt per Koalitionszwang dagegen; nach vier Monaten Stabilität 58 statt 61, SPD-Zufriedenheit 52 statt 55.
  - **Monatsbilanz „Streit in der Koalition“** (nur in der Opposition): „Die Koalition bröckelt: Stabilität −1,1 (Umgang miteinander …)“, „Die SPD wird unzufriedener: −2 (Jetzt 53 von 100; fällt die Stabilität unter 20, steigt die SPD aus)“, Koalitionszwang, Abweichler und Kritik aus den Regierungsparteien. Sonst: „Die Koalition hält diesen Monat still.“
  - **Cockpit:** „SPD zufrieden“ als eigene Zahl in der Opposition (ein Fall ist gut für dich).
  - **Texte:** Abweichler anderer Parteien heißen nicht mehr „Du brichst mit der Linie der Fraktion“, sondern „Gegen die Linie der eigenen Fraktion“; der Antrag einer anderen Partei heißt nicht mehr „Initiative des Koalitionspartners“.
- **Tests:** Deck in der Opposition (Grüne, AfD, Regierung ohne), Mehrrunden-Test Spaltantrag → Koalitionszwang, Stabilität und Zufriedenheit unter dem Lauf ohne Antrag, Abklingzeit, Cockpit-Zahl; e2e: die Grünen stellen im ersten Oppositionsmonat einen Spaltantrag. Selbstspiel: SPD (Regierung) unverändert (c94d1e19); Grüne und AfD spielen jetzt die neuen Karten (5685aea5, d3d23104; Grüne-Umfrage nach 18 Monaten 15,1 statt 14,8); alle 24 Selbstspiel-Ziele und das Leistungsbudget halten. Vitest 718, Lint, Typen grün.
- **Entschieden (Lead):** Oppositionskarten als aus der Welt berechnete `ActionCard`s (`menuDecks`, `findCard(id, world)`), keine neue Art; `MonthReport.coalition` als Projektion; KPI `satisfaction.<Juniorpartner>` in der Opposition. Ein gespielter Spaltantrag zählt nicht zur Abklingzeit der Spaltantrag-Lage (Schuld in G48).

## Eine gesetzte Linie bleibt gesetzt, und die Abstimmung steht gleich da (4. Dez. 2026)

- **Warum:** Schnellcheck 10 mit Selin (28 Schritte, 0,11 $, [Digest](https://github.com/OskarKrafft/political-sandbox/blob/dcd748f52a43283db91f018c631ca3597881bd32/docs/playtesting/personas/2026-12-04_1211/digest.md), 7/10 statt 6/10, Ziel erreicht): Sie stimmte „Gemeinsam mit der Linken“ für deren Vermögensteuer-Antrag. Gleich darunter fragte die Abstimmungskarte unter „Jetzt entscheiden“ noch einmal „Wie stimmen die Grünen?“, und sie wechselte auf „Ablehnen“. Die Karte „Was das auslöst“ sagte nur „Kaum messbare Wirkung erwartet“, obwohl die Abstimmung selbst die Folge war.
- **Gebaut:**
  - Eine schon gesetzte Linie (in einer Entscheidung oder auf der Karte) steht als „Deine Linie: Zustimmen. Abstimmung im Mai 2025, heute abgelehnt (150 Ja, 480 Nein).“ da. „Linie ändern“ öffnet die Stimmkarten wieder. „Jetzt entscheiden“ steht nur noch über offenen Abstimmungen.
  - Eine Entscheidung, die eine Linie setzt, zeigt bei der Wahl und auf der Karte danach die Abstimmung nach heutigem Stand mit den Fraktionen: „Abstimmung im Mai 2025: heute abgelehnt (150 Ja, 480 Nein). Dafür: Grüne, Die Linke, SSW. Dagegen: …“.
- **Tests:** gesetzte Linie kompakt und wieder zu öffnen, Abstimmungsausblick vor dem Beitritt, e2e (freigegebene Abstimmung erscheint als gesetzte Linie). Selbstspiel unberührt (nur Anzeige). Vitest 712, Lint, Typen grün.
- **Entschieden (Lead):** keine Vertragsänderung; `groupsByVote` exportiert, `lineOutlook` (motions.ts) als Projektion.

## Die Berater zählen von deiner Seite aus (4. Dez. 2026)

- **Warum:** Die Berater einer Oppositionspartei werteten eine steigende Zustimmung zur Regierung und eine stabilere Koalition als eigenen Gewinn (fest +0,3 und +0,15 für jede Rolle). Ein Zug, der der Regierung half, rutschte dadurch in ihren Empfehlungen nach oben; die Chips zeigten seit gestern schon „Ablehnung der Regierung“, die Rangfolge aber nicht.
- **Gebaut:** Die Gewichte der Prognose hängen an der Rolle. In der Regierung bleibt alles, wie es war. In der Opposition zählen „Ablehnung der Regierung“ (0,3), „Druck auf die Koalition“ (0,15) und „Unmut“ des Juniorpartners (0,1); die eigene Umfrage (1) und die Parteibasis (0,2) führen in jeder Rolle. Ein Ziel auf eine dieser Größen gewichtet sie 2,5-fach in die Richtung, die das Ziel will: Wer als Opposition die Regierung stützen will („Zustimmung ≥ 50“), dessen Berater wollen das auch. Das Modell bleibt offen; die Absicht setzt der Spieler.
- **Tests:** Gewichte in Regierung und Opposition, ein Angebot an die SPD zählt in der Opposition als Gewinn, ein Ziel dreht das Vorzeichen. Selbstspiel: SPD (Regierung) unverändert, Grüne und AfD (Opposition) spielen jetzt anders (Fingerabdrücke b49e3cd7, e556643f statt cd2dbfb7, 4231836a; Saat 3, 18 Monate), alle 24 Selbstspiel-Ziele und das Leistungsbudget halten. Vitest 711, Lint, Typen grün.
- **Entschieden (Lead):** Gewichte der Opposition 0,3 / 0,15 / 0,1 (Spiegel der Regierungsgewichte, Schätzung); Ziele auf eine Variable kehren das Vorzeichen ihrer Prognose-Größen um (betrifft auch eine Regierung mit einem Ziel „Zustimmung ≤ …“, bisher falsch herum gewichtet). Schuld „The advisers' weights in opposition“ geschlossen.

## Was dein Zug auslöst: gleich nach der Entscheidung (4. Dez. 2026)

- **Warum:** Selins größter Wunsch im Schnellcheck 9: „Nach Abstimmung oder Antrag direkt zeigen, was der Zug auslöst: welche Seite nervös wird, wer umschwenkt und was in der Koalition kippt.“ Bisher verschwand die Karte nach der Wahl, das Abstimmungsergebnis kam erst einen Monat später ohne Namen („150 Ja, 480 Nein“), und die Prognose der Berater zeigte in der Opposition nichts über die Regierung, dafür die Zustimmung zur Regierung als eigenen Gewinn.
- **Gebaut:**
  - **Karte „Was das auslöst“** gleich nach der Entscheidung, bis der Monat endet: die Abstimmung nach heutigem Stand (wer dafür, wer dagegen) und die Prognose der Berater.
  - **Prognose in der Opposition:** „Druck auf die Koalition“ (die gesunkene Stabilität) und „Unmut der SPD“ (die gesunkene Zufriedenheit des Juniorpartners), dazu „Ablehnung der Regierung“ statt „Zustimmung“. Ein Plus ist ein Gewinn für die Opposition. Beispiel Spaltantrag Deutschlandticket: „Druck auf die Koalition +2,2 · Unmut der SPD +1,6“; mit einem Angebot an die SPD +5,9 und +4,1.
  - **Abstimmungen nennen die Fraktionen:** „150 Ja, 480 Nein … Dafür: Grüne, Die Linke, SSW. Dagegen: SPD, CDU/CSU, AfD.“
  - **Grammatik:** „Linie der Grünen“ statt „Linie der Grüne“; die Umfrage-Chips tragen den Parteinamen („Grüne-Umfrage“ statt „GRUNE-Umfrage“).
- **Tests:** Prognose der Opposition (Druck und Unmut als Gewinn, Zustimmung nur invertiert), Fraktionen in der Abstimmung, die Karte nach der Entscheidung bis Monatsende. Selbstspiel-Fingerabdrücke unverändert (SPD, Grüne, AfD; 18 Monate). Vitest 708, Lint, Typen grün.
- **Entschieden (Lead):** Prognose-Größen `opposition.disapproval`, `opposition.pressure`, `opposition.unrest.<Partei>` (invertierte Anzeige, nicht in den Gewichten der Berater); die Gewichte der Berater in der Opposition bleiben vorerst (neue Schuld im Register).

## Der Rundgang endet bei der wartenden Lage (4. Dez. 2026)

- **Warum:** Schnellcheck mit Selin (28 Schritte, 0,11 $, [Digest](https://github.com/OskarKrafft/political-sandbox/blob/dcd748f52a43283db91f018c631ca3597881bd32/docs/playtesting/personas/2026-12-04_1103/digest.md), 6/10 statt 5/10): „Zur Entscheidung“ trug, sie kam aus dem Rundgang zur ersten Lage, stimmte mit der Linken für die Vermögensteuer und baute danach einen eigenen Entwurf. Aber der letzte Schritt des Rundgangs hieß „Monat beenden – Fertig? Dann beende den Monat“, während dort schon „Zur Entscheidung“ stand und die erste Lage wartete; Selin wollte den Monat nicht beenden und blieb am Hinweis hängen.
- **Gebaut:** Wartet schon eine Entscheidung, heißt der letzte Schritt „Zur Entscheidung“ und nennt die Lage; „Los geht’s“ (und jedes Schließen) führt zu ihrer Karte.
- **Tests:** Rundgang mit wartender Lage. Vitest, Lint, Typen grün.
- **Entschieden (Lead):** keine Vertragsänderung.

## „Warum?“ erklärt schon den ersten Monat (4. Dez. 2026)

- **Warum:** Im Persona-Lauf 8 war Selin im zweiten Monat in „Warum?“ und las nur „Die erste Erklärung erscheint nach dem nächsten Monat“. Sie nannte das eine Sackgasse. Der erste Schritt nach einem Start (oder einer neuen Regierung) hat keine früheren Terme zum Vergleichen, darum blieb seine Erklärung leer.
- **Gebaut:** Im ersten Monat erklären Zustimmung, Umfrage, Parteibasis und Stabilität ihre Bewegung mit einem Treiber: „Erster Monat: Die Meinung bewegt sich zum Stand, den die Lage nahelegt“ (die ganze Änderung, mit Zielwert). Ab dem zweiten Monat stehen wieder die Ursachen da. Vor dem ersten Monat sagt das Dossier, was dort stehen wird.
- **Tests:** Erklärung im ersten Monat (Summe der Treiber = Änderung), ab Monat zwei wieder Ursachen. Selbstspiel-Fingerabdrücke unverändert (SPD und Grüne, 12 Monate). Vitest 700, Lint, Typen grün.
- **Entschieden (Lead):** Treiber-Id `start` in `MetricExplanation.drivers` (nur Erklärung, kein Weltzustand).

## Die Wege als Spielkarten (4. Dez. 2026)

- **Warum:** Geschmackstest c16: Die Wege waren immer noch „nein“, und auf die Frage, was stört, antwortete der Eigentümer „alles“: zu viel Text, zu weit unten, nicht schön, und unklar, was ein Weg überhaupt ist.
- **Gebaut:** Die Wege stehen ganz oben, darüber nur eine Zeile mit der eigenen Idee und ein Satz, was ein Weg ist („pur, als halber Schritt oder als Tausch“). Jede Karte trägt ein Symbol, einen kurzen Namen (Pur, Halber Schritt, Tausch), eine Zeile, das Urteil der Welt und den Knopf; alles andere liegt hinter „Was das heißt“. Die Lesart der Büroleiterin folgt unter den Wegen.
- **Entschieden (Lead):** die kurzen Namen und Symbole der Wege.

## Weniger OpenAI-Kosten: Personas sehen den Bildschirm in Handygröße, jeder Lauf nennt seine Kosten und hat ein Limit (4. Dez. 2026)

- **Warum:** Der Eigentümer zahlte seit dem 2. Dezember über 10 $ (~6,3 Mio. Tokens, fast nur ungecachter Input). Treiber: neun Persona-Läufe in einer Nacht (~3,4 Mio. Tokens laut Digests) und der Game Master, den jeder Lauf live aufruft.
- **Gebaut:**
  - **Screenshot in Handygröße** (390×844 statt 780×1688) an das Persona-Modell: ~430 statt ~1.600 Tokens pro Schritt, Schritt ~2.450 statt ~3.700 Tokens. Der Text des Bildschirms und die Bedienelemente gehen wie bisher mit; die Galerie behält die scharfe Fassung.
  - **Kosten sichtbar:** `usageCost` (Listenpreise gpt-5.4-mini/-nano/-5.4), Kosten pro Persona und pro Lauf im Digest (Personas und Game Master getrennt); der Server schreibt bei `MODEL_USAGE_LOG` jede Modellnutzung als JSON-Zeile.
  - **Limit:** `PERSONA_BUDGET_USD` (Standard 1,50 $) beendet die Personas eines Laufs, sobald es erreicht ist (Ende „Kostenlimit“).
  - **`prompt_cache_key`** pro Aufgabe (`gm-interpret`, `goals-…`, `press-…`). Gemessen: Aufrufe, die nur den Systemprompt teilen, bekommen 0 gecachte Tokens; Caching ist hier kein Hebel.
  - **Regeln in now.md:** erst Schnellcheck mit 1–2 Personas, höchstens ein voller Lauf pro Änderung, etwa 3 $ pro Tag über alle Threads.
- **Entschieden (Lead):** Limit 1,50 $ pro Lauf, Tagesrahmen ~3 $ (Schätzungen); Persona-Modell bleibt `gpt-5.4-mini` (nano gemessen: billiger, aber unzuverlässigere Befunde).

## „Zur Entscheidung“ statt eines grauen „Monat beenden“; ein kürzerer Rundgang in der Opposition (4. Dez. 2026)

- **Warum:** Persona-Lauf 8 (Selin, Grüne, Opposition, Build `6f235b0`, [Digest](https://github.com/OskarKrafft/political-sandbox/blob/dcd748f52a43283db91f018c631ca3597881bd32/docs/playtesting/personas/2026-12-04_0957/digest.md)): Im zweiten Monat wartete die erste Lage („Die Linke beantragt: Vermögensteuer“), Selin war im Dossier „Länder“ und tippte viermal auf ein graues „Monat beenden“. Daneben stand „Erst entscheidest du: … – die Karte steht oben im Monat“, aber sie war gar nicht im Monat, und kein Knopf führte hin (5/10, Abbruchgrund). Derselbe Befund wie im ersten Persona-Lauf.
- **Gebaut:** Wartet eine Entscheidung, heißt der Knopf des Monats (Kopfzeile, Leiste am Daumen, Ende des Monats) „Zur Entscheidung ↑“: Er wechselt aus jedem Dossier in den Monat und scrollt zur Karte. Team-Dialog und Werkstatt führen genauso dorthin, auch wenn sie aus einem anderen Dossier geöffnet wurden.
- **Rundgang in der Opposition:** drei Schritte statt sechs (Anzeigen mit „wie fest die Regierung hält“, der Zug „Die Regierung hat die Mehrheit; du suchst die Risse“, Monat beenden). Selin fand sechs Schritte vor dem ersten politischen Zug zu lang, und die Texte sprachen von „deinem Partner“.
- **Tests:** Vitest (aus der Gesetzgebung zurück zur Entscheidung; Rundgang der Opposition), E2E (Kopfzeile führt zur Karte). Vitest, Lint, Typen grün.
- **Entschieden (Lead):** keine Vertragsänderung; der Knopf des Monats ist bei wartender Entscheidung ein Weg, keine Sperre; der Rundgang der Opposition lässt Dossiers und Lagespalte aus.

## Der Rundgang durchs Cockpit startet mit drei Schritten (4. Dez. 2026)

- **Warum:** Persona-Lauf 8 (Build `6745044`, sechs Personas): Wiederkommen 6,5 im Schnitt, Ziel erreicht 3 von 6 (Lauf 5: 1 von 5). Das stärkste Thema für fünf von sechs: Vor dem ersten Zug im Cockpit stehen die Wahl der Detailstufe und ein Rundgang mit sechs Schritten.
- **Gebaut:** Der Rundgang, der von selbst startet, zeigt nur noch die Anzeigen, deinen Zug und „Monat beenden“. Der volle Rundgang mit Dossiers, Agenda und Lage bleibt unter „Rundgang starten“.
- **Entschieden (Lead):** drei Schritte im Einstiegs-Rundgang.

## Geschmackstest c12–c14 umgesetzt, der Zug des Game Masters schneller (4. Dez. 2026)

- **Warum:** Antworten des Eigentümers am 4. Dezember: Bilanz mit Stempel ja (c14); Mandat als ein Satz nein, „iwas dazwischen wäre gut“ (c12); Wege nein, „kann ich nicht sehen, sollte besser aussehen“ (c13). Und die Wartezeit nach dem Einbringen (Persona-Lauf 5, Murat).
- **Gebaut:**
  - **Mandat in der Mitte:** Unter dem Satz der Delegation stehen die zwei Entscheidungen direkt als Knöpfe (das Ressort aus den ersten vier der Delegation, wie hart verhandelt wird); der Satz folgt der Wahl. Das volle Mandat bleibt hinter „Mandat im Detail anpassen“. Der Zwischenschritt „Selbst festlegen“ entfällt.
  - **Wege:** Oben steht die Idee in den eigenen Worten, die Lesart der Büroleiterin als kurzer Absatz (drei Zeilen, „ganz lesen“), die Gesetzesänderung, Rechtsgrundlage und Notiz einen Tipp tiefer. Jeder Weg trägt sein Urteil als farbiges Band oben, der empfohlene Weg steht zuerst, der Knopf ist auf dem Handy breit. Vorher füllte die Lesart als Überschrift den ganzen ersten Bildschirm.
  - **Game Master:** Der Zug der Personen fragt das Modell mit minimalem Nachdenken (gemessen: ~3 s statt 3–6 s, gleicher Vertrag); die Höchstwartezeit im Ideenmodus sinkt von 20 auf 10 s.
- **Entschieden (Lead):** Standard-Denkaufwand je Aufgabe (`Job.effort`, Personen: minimal), überschrieben von der Wahl des Spielers oder `GM_REASONING`; 10 s Höchstwartezeit (Schätzung).

## Die Brandmauer als Annahme des Spielers; jede gesperrte Handlung nennt die wartende Entscheidung (4. Dez. 2026)

- **Warum:** Persona-Lauf 7 (Selin, Grüne, Opposition, Build `ec3d933`, [Digest](https://github.com/OskarKrafft/political-sandbox/blob/dcd748f52a43283db91f018c631ca3597881bd32/docs/playtesting/personas/2026-12-04_0934/digest.md)): Der Team-Dialog führte jetzt zur Entscheidung, aber Selin kam über die Büroleiterin („Übersetzen“) in die Gesetzeswerkstatt, baute einen Vermögensteuerantrag und stand vor einem grauen „Gesetzentwurf einbringen“ mit „Zuerst die politische Entscheidung treffen.“ – sie legte das Handy weg (5/10). Vorher tippte sie zweimal auf ein graues „Übersetzen“, weil sie den Platzhalter im leeren Feld für ihren Text hielt. Und ob die Brandmauer hält, war im Modell fest verdrahtet, obwohl es eine umstrittene Annahme ist (das Weltmodell ist ideologisch offen).
- **Gebaut:**
  - **Eine Entscheidung wartet – jede Sperre sagt welche:** Werkstatt, Karten, Team, Anträge und „Monat beenden“ sagen „Erst entscheidest du: „<Titel>“ – die Karte steht oben im Monat.“ (`decisionFirst`). In der Werkstatt ersetzt „Zur Entscheidung“ den toten Knopf: Sie schließt, scrollt zur Karte und behält den Entwurf.
  - **Werkstatt in der Opposition:** „In der Opposition entwirft deine Fraktion die Anträge, ohne Ministerien“ statt „Sie hängt von deinen Ministerien … ab“.
  - **Platzhalter der Büroleiterin:** „zum Beispiel: die Mietpreisbremse …“ statt „… die Mietpreisbremse …“, das wie eingetippter Text aussah.
  - **„Hält die Brandmauer?“** als Annahme im Dossier „Lage & Akteure“: *Sie hält* (Standard, Unvereinbarkeitsbeschluss der CDU 2018), *Sie bröckelt* (Bereitschaft 0,4; Entschließungsantrag vom 29. Januar 2025), *Es gibt keine* (Gedankenexperiment). Eine erklärte Brandmauer (`cooperation_<Partei>` = 0) gilt mit dem Wert der Annahme; Abstimmungsverhalten, Spaltanträge, Bündnisse und Gespräche lesen ihn. Der Brandmauer-Antrag bleibt eine Lage der AfD, solange die Union die Zusammenarbeit erklärt ausschließt; seine Szene erzählt, was geschieht: „Brandmauer hält“, „Koalitionsdisziplin: … stimmt gegen die eigene Forderung“ (die Brandmauer ist weg, aber der Partner hält die Union) oder „Brandmauer gebrochen: … stimmt mit der AfD“ mit Pressegeschichte und Streit um die Brandmauer.
- **Tests:** die drei Fälle der Annahme in einem Spaltantrag der AfD; Block-Text der Werkstatt; „Zur Entscheidung“ in der Werkstatt. Vitest 698, Lint, Typen grün.
- **Entschieden (Lead):** neue Annahme `firewall` (Optionen `holds` 0, `bends` 0,4, `gone` 1; die Werte sind die Bereitschaft zur Zusammenarbeit, Autorenschätzung) – keine neue Art, eine Instanz von 2.5; `cooperationWith(world, party, author)` als einziger Leser einer Kooperationsbereitschaft; Text `decisionFirst` für jede Sperre durch eine wartende Entscheidung. Lücke in G48 angepasst.

## Persona-Lauf in der Opposition: Weg zur Entscheidung statt toter Knopf; die AfD nimmt die Union beim Wort (4. Dez. 2026)

- **Warum:** Selin (Grüne, Opposition) fand im neuen Lauf den Hebel sofort („den Juniorpartner weichklopfen“), tippte dann aber fünfzehnmal auf ein graues „Auftrag erteilen“: Im zweiten Monat wartete die erste Lage, und der Dialog sagte nur „Zuerst die politische Entscheidung treffen“. Und die AfD hatte das dünnste Oppositionsspiel (fünf Lagen in zwei Jahren), weil jede Brandmauer Spaltanträge und Bündnisse ausschließt.
- **Gebaut:**
  - **Team-Dialog:** Wartet eine Entscheidung, nennt er sie („Erst entscheidest du: „…““) und bietet „Zur Entscheidung“ an, das zur Karte scrollt; kein Formular mit totem Knopf mehr.
  - **Brandmauer-Antrag** (`firewall:<Regel>`): für eine Partei, mit der keine Regierungspartei zusammenarbeitet. Eine Regel, die die Kanzlerpartei selbst fordert und ihr Partner ablehnt; gestellt, stimmt die Union gegen die eigene Forderung. Erzählt als Szene („Brandmauer hält: Die CDU/CSU stimmt gegen die eigene Forderung“) und als Pressegeschichte über die Union im Konfliktrahmen. Alternativen: in den sozialen Medien vorführen (mit Mobilisierung) oder die Regierung im Fernsehen zur Rede stellen. AfD: 5 → 8 Lagen in zwei Jahren, die erste im zweiten Monat.
  - **Flügel in Texten:** „Dagegen in der eigenen Partei: Lager um …“ statt „ist Lager um … dagegen“.
  - **Persona-Digest:** Ein erneut gerenderter Lauf überschreibt nicht mehr den Digest eines anderen Laufs am selben Tag.
- **Tests:** Brandmauer-Antrag gefunden (nur hinter jeder Brandmauer), Abstimmung mit Szene und Pressegeschichte, zwei Jahre AfD mit mindestens sieben Lagen; der Dialog in der Opposition (Fraktion, Anfrage, keine Ressortarbeit) und bei wartender Entscheidung. Vitest 694, Lint, Typen grün.
- **Entschieden (Lead):** neue Lagenfamilie `firewall:` (keine neue Art; teilt die Abkühlzeit der Spaltanträge); die Brandmauer bleibt absolut (Modellwert `cooperation_<Partei>` = 0): Ob sie bröckeln kann, ist eine umstrittene Annahme und gehört in eine Spielereinstellung, nicht ins Modell. Töne der Pressegeschichte: −0,1 − 0,3 × Zustimmung des Mediums zur Regel.

## Das Team der Opposition arbeitet: Gespräche mit anderen Fraktionen, Kleine Anfragen, die erste Lage im zweiten Monat (4. Dez. 2026)

- **Warum:** Im Persona-Lauf als Oppositionsspielerin nannte Selin die Team-Aufträge „tote Hebel“: Der Fraktionsvorsitz hatte nichts zu tun (Gespräche brauchten einen eigenen Entwurf, Ressortarbeit gibt es nicht, die Mitglieder waren schon mobilisiert). Und keine Persona erreichte Monat 3, in dem die erste Lage der Opposition kam. Vision 4.2 (Opposition als volle Rolle), Säule 5 (Politik als Management).
- **Gebaut:**
  - **Gespräch mit einer anderen Fraktion** (jede Person im Amt, nur in der Opposition): Mit dem Juniorpartner der Regierung ist es ein Angebot, das die Koalitionsmechanik als Ausweg liest (`courted`); mit anderen Fraktionen eine Zusammenarbeit, die sie sich merken. Nicht hinter einer Brandmauer, einmal im Monat je Fraktion. Werben um die SPD erzählt keine Geschichte einer geeinten Regierung mehr.
  - **Kleine Anfrage** (Fraktionsvorsitz): Die Regierung muss antworten, die Presse berichtet ihren Kurs zum Thema als Streit (ein `communicate`-Akt über die Regierung mit ihrem eigenen Kurs als Haltung). Vorgeschlagen ist das Thema, bei dem die Regierung am weitesten von deiner Partei weg ist.
  - **Angebote nutzen sich ab:** `courted` wirkt jetzt gesättigt (tanh). Ohne das hätte ein Gespräch im Monat die Regierung in zehn Monaten allein gestürzt; jetzt sinkt die Zufriedenheit der SPD um 10–14 Punkte, gestürzt wird sie erst mit Spaltanträgen, Krisen und Wahlen dazu.
  - **Die erste Lage im zweiten Monat** statt im vierten (`FIRST_OPPOSITION_ROUND`); eine Regierung beginnt weiter im vierten.
  - **Game Master und Berater:** Das Vokabular kennt `groups[]` und `persons[].inquiry`, die Züge `task: 'group' | 'inquiry'`; delegiert stellt der Fraktionsvorsitz eine Anfrage zum wundesten Thema.
- **Tests:** Erste Lage im zweiten Monat; Werben um die SPD (Gedächtnis, Zufriedenheit sinkt gegenüber der Kontrolle, keine Einigkeitsgeschichte, einmal im Monat); ein Jahr monatlicher Angebote verunsichert, stürzt aber nicht allein (Mehrrunden-Simulation); Brandmauer und Regierungsrolle sperren; die Anfrage (nur Fraktionsvorsitz, Konfliktgeschichte über die Regierung mit ihrem Kurs, einmal je Thema); Berater und Game-Master-Vokabular; Vertrag des Game Masters mit beiden Zügen. Vitest 689, Lint, Typen grün.
- **Entschieden (Lead):** zwei neue `AssignmentTask`-Arten `group { party }` und `inquiry { issue }` (data_model 2.10); `courted` gesättigt (`courtingWeight` × tanh); keine Einigkeitsgeschichte, wenn eine Oppositionspartei einen anderen Regierungspartner als die Kanzlerpartei umwirbt; erste Lage der Opposition in Runde 2; Größe des Gesprächs aus der Verhandlungsstärke (ab `baseMedium` 2), Stärke der Anfrage aus dem Fachwissen (Schwellen wie beim Auftritt). Lücke in G48 ergänzt.

## Opposition spielbar machen: Szene zum Spaltantrag, Einstieg nach dem Persona-Test (4. Dez. 2026)

- **Warum:** Nach dem Merge der Opposition als volle Rolle (PR 4) spielte eine neue Persona, Selin (34, Grüne im Stadtrat, will „die Regierung vor sich hertreiben“), zusammen mit Jonas auf dem Handy. Lauf 1: Beide fanden den Weg in die Opposition nicht – die Startseite nannte sie nirgends; Selin landete im Ideenmodus, in dem man mitregiert. Lauf 2 (nach geänderter Startseite): Selin kam in die Opposition, blieb aber im Rundgang hängen (die Karte rutschte auf dem Handy unter ein hohes Feld, der Hintergrund schluckte jeden Tipp), wurde gefragt „Wie möchtest du regieren?“, bestätigte ihre Ziele mit „Regierungsarbeit beginnen“ und fand im ersten Stapel „Regierungsgeschäfte“ nur Reformen aus dem Koalitionsvertrag und Karten, die von der SPD sprachen.
- **Gebaut:**
  - **Der Spaltantrag als Szene:** Stimmt der Bundestag über deinen Antrag ab, erzählt eine Meldung, was geschah – „Koalitionszwang: Die SPD stimmt gegen den eigenen Wunsch“ (mit dem Ergebnis und dem, der die Reihen schließt), „Wechselnde Mehrheit: Die SPD stimmt mit den Grünen“ oder „Die Koalition steht“. Erzählt wird nur, was Abstimmung und Koalitionsmechanik entschieden haben.
  - **Startseite:** „Lieber eine ganze Partei führen – regieren oder die Regierung vor dir hertreiben“; der Knopf heißt „In die Opposition: mit dem Wahlabend beginnen“; Grüne und Linke nennen ihre Hebel (Keil in die Koalition, Länder im Bundesrat, Anträge, bei denen die SPD Farbe bekennen muss).
  - **Rundgang:** Die Karte bleibt immer ganz auf dem Bildschirm; ein Tipp daneben beendet den Rundgang, statt ins Leere zu gehen.
  - **In der Opposition:** „Wie möchtest du Opposition machen?“ mit eigenem Monatsablauf, „Oppositionsarbeit beginnen“, der erste Stapel heißt „Parlament“, und was nur eine Regierung beginnen kann, liegt eingeklappt darunter („6 Vorhaben nur für die Regierung“). Spielbares steht oben.
  - **Karten parteineutral:** „Deine Partei bringt eine Anhebung des Mindestlohns ein“ statt „Die SPD …“; die Meldungen der Karten ohne Parteinamen.
  - **Vorschau eines Oppositionsantrags:** Sie begann im Koalitionsausschuss („scheitert nach heutigem Stand im Koalitionsausschuss – CDU/CSU blockiert“), obwohl ein Antrag der Opposition direkt in den Bundestag geht (`draftProposal` setzt die erste Stufe jetzt wie `firstStageFor`).
  - **Persona Selin** in `playtest/personas/personas.mjs`.
- **Tests:** Szene im Spaltantragstest (sie erscheint als Ereignis), das Menü in der Opposition, der Rundgang endet bei einem Tipp daneben; Vitest, Lint, Typen grün.
- **Entschieden (Lead):** `MenuEntry.governmentOnly` (eine Projektion, kein Weltzustand); die Szene als `decision`-Eintrag im Logbuch (`wedge-vote:<Antrag>:<Stufe>`, Ton positiv, wenn der Partner zuckt oder ausschert); neutrale Kartentexte. Die Anforderungen und Partner der Karten bleiben die der SPD (G39).

## Nach der Bilanz geht es weiter: die nächste Idee, ein Ergebnis zum Teilen, ein Gesicht am Wahlabend (4. Dez. 2026)

- **Warum:** Die Bilanz war ein Ende: Wer eine Idee durchgespielt hatte, sah keinen nächsten Schritt außer „Neu beginnen“. Vision 3 (ein Spiel, das man wieder öffnet) und die Persona-Läufe (Lena und Katrin hörten auf, sobald sie ihre Antwort hatten).
- **Gebaut:** Unter der Bilanz „Noch eine Idee?“ mit drei anderen Beispielen und „Eigene Idee schreiben“ (ein Tipp startet die nächste Runde); „Ergebnis teilen“ teilt Stempel, Idee und Grund in einem Satz (Teilen-Menü des Handys, sonst Zwischenablage). Am Wahlabend ruft der Herausforderer mit Porträt statt Initialen an.
- **Entschieden (Lead):** Der geteilte Text nennt das Spiel und hängt den Link der Seite an (auf der geschützten Vercel-Bereitstellung öffnet er nur für Eingeloggte).

## Fürs Handy: klare Wege, eine Bilanz mit Stempel, ein leichter Koalitionsstart (4. Dez. 2026)

- **Warum:** Geschmackstest des Eigentümers: die drei Wege im Ideenmodus „nicht klar“ (c07), die Bilanz auf dem Handy unlesbar (c08), das Mandat in Minute zwei „überfordernd“ (c06), Gesichter und kurze KI-Zitate ja (c04), der Preis eines Deals „wie im Vorschlag, Zahlen auf Antippen“ (c11).
- **Gebaut:**
  - **Wege:** „Wie willst du es versuchen?“ mit einem Satz, was jetzt passiert; jeder Weg sagt in Worten, was er bedeutet („Deine Idee, so wie sie ist“, „Ein Tausch: …“), der Weg, der heute trägt, ist markiert. Die Rechtsgrundlage steht einen Tipp tiefer.
  - **Bilanz:** beginnt oben mit einem Stempel (Beschlossen / Gescheitert / Offen), drei großen Zahlen und den Knöpfen; der Rest folgt darunter.
  - **Preise in Worten:** `parameterChangeWords` („Restriktivität deutlich höher“, „Anteil am BIP verdoppelt“, „Monatspreis auf null“), die Zahlen auf Antippen. Die eigene Idee behält ihre Zahlen, sie sind ihre Politik.
  - **Koalitionsstart:** zuerst der Vorschlag der Delegation in einem Satz mit „So verhandeln“; die zwei Entscheidungen und das volle Mandat hinter „Selbst festlegen“.
  - **Zitate:** Stimmen mit Zitat erscheinen als Sprechblase mit Gesicht, markiert als „Erfundenes Zitat · Spiel“.
  - **Live-Link:** Der Geschmackstest zeigt auf `political-sandbox-git-main-…vercel.app` (folgt `main`); der zuerst geteilte Link war eine feste, alte Bereitstellung.
- **Entschieden (Lead):** Wortstufen für Regeländerungen (Anteil an der Spanne < 10 % „etwas“, < 30 % „deutlich“, sonst „viel“; Verhältnisse für verdoppelt/halbiert – Schätzung); der Vorschlag der Delegation nutzt das bestehende Standardmandat.
  - **Funde der dritten Personas-Runde:** Ein Scheitern steht in einem Satz da („Gescheitert im Koalitionsausschuss: CDU/CSU sagt Nein, denn … ist für sie eine rote Linie.“, `failureSentence`); ruhige Monate falten sich zu einer Zeile („März – Mai 2025: ruhig“) und laufen in 350 ms statt 1,5 s durch; Fachbegriffe erklären sich auch auf Antippen (vorher nur bei Hover); die Lücken-Notizen des Modells stehen einen Tipp tiefer.
- **Noch offen:** Gesichter auch in Kampagnen-Feed und Wahlabend; Zitate ohne KI-Verbindung (heute nur mit Game Master).

## Die KI antwortet in Sekunden: schnelleres Standardmodell, der Game Master fragt vorab (4. Dez. 2026)

- **Warum:** Drei Persona-Läufe am 4. Dezember: Warten auf die KI war am Ende das einzige Thema, das alle fünf Personas trafen (Idee lesen ~40 s, ein Zug des Game Masters ~30 s); Murat und Gisela gaben deswegen auf.
- **Gemessen** (dieselbe Anfrage „Bus und Bahn für Schüler und Azubis kostenlos“, 38 KB): `gpt-5-mini` low 55 s, minimal 15 s; `gpt-4.1-mini` 9 s; `gpt-5.4-nano` low 5 s; **`gpt-5.4-mini` low 3 s**. Mit `gpt-5.4-mini` bestehen alle 14 Fälle der Live-Eval (`npm run eval:live`, 2–14 s je Fall); die Lesart nennt ehrlicher, was die Welt nur annähert (`approximate`, Lücken).
- **Gebaut:** Standardmodell `gpt-5.4-mini` für alle KI-Rollen (`DEFAULT_MODEL`); wer in den KI-Einstellungen ein Modell gewählt hat, behält es. Im Ideenmodus fragt das Spiel den Game Master nach dem nächsten Monat, sobald der Monat davor auf dem Schirm ist (übernommen aus dem Erfahrungs-Thread, `401efa7`): nicht vor einer Weggabelung, höchstens 20 s Warten, späte Antworten verfallen statt einen anderen Monat zu treffen. Test: `lib/store/ideaStore.test.ts` (scheitert ohne das Vorab-Fragen).
- **Nicht gebaut:** eine Sofort-Einschätzung der Welt vor der Lesart und gestreamter Text – bei ~3 s lohnt sich weder ein zweiter Zwischenbildschirm noch das Streaming eines validierten JSON-Vertrags. Wieder prüfen, falls ein Lauf erneut lange Wartezeiten zeigt.
- **Entschieden (Lead):** `gpt-5.4-mini` als Standard (ein `GM_MODEL` beim Hosting überschreibt ihn – auf Vercel prüfen); 20 s Höchstwartezeit für den Zug des Game Masters im Ideenmodus (Schätzung).

## Opposition als volle Rolle: eine Regierung, die man unter Druck setzen kann (4. Dez. 2026)

- **Warum:** Das Self-Play vom 3. Dezember: Wer in der Opposition spielte, traf in zwei Jahren kaum eine politische Entscheidung (die Grünen: drei Halte im Jahr, keiner davon politisch). Und es gab nichts, wogegen die Opposition hätte arbeiten können: Eine Regierung ohne die Spielerpartei hatte keine Stimmung, keine Koalitionsstabilität, keinen Bruch – sie konnte nicht fallen. Vision 4.2: Opposition ist eine volle Rolle.
- **Gebaut:**
  - **Die Regierung der anderen ist eine Koalition mit eigener Stimmung** (`coalitionPair`): In der Opposition beobachtet die Koalitionsmechanik den Juniorpartner gegenüber der Kanzlerpartei – Kurs, rote Linien, Umfragen, Profilierung, Erinnerungen in beide Richtungen. Neu: **Angebote von außen** (Kooperationen der Opposition mit dem Partner machen das Bleiben weniger nötig), der **Koalitionsausschuss** (sinkt die Zufriedenheit des Partners, kommt die Kanzlerpartei ihm entgegen – derselbe Akt, den die Spielerin hat, keine Zahl), und **niemand geht im letzten halben Jahr** vor der regulären Wahl. Fällt die Stabilität unter die Schwelle, verlässt der Partner die Regierung, und es gibt Neuwahlen.
  - **Regierungen ohne die Spielerin blockieren sich nicht mehr selbst:** Eine Regierungspartei bringt nur Initiativen ein, die ihr Partner im Koalitionsausschuss nicht ablehnt (vorab mit dessen eigener Prüfung), und das alle drei Monate. Vorher scheiterte fast jede Initiative am Partner, und jede Ablehnung zehrte an der Koalition.
  - **Koalitionszwang:** Stellt die Opposition einen Antrag, den der Juniorpartner will, und stimmt er ihn mit der Koalition nieder, merkt er sich das gegen die Kanzlerpartei.
  - **Fünf Lagen der Opposition, gefunden in der Welt, für jede Partei** (`lib/game-engine/opposition.ts`, Texte in `lib/game-data/opposition-events.ts`): der **Spaltantrag** (eine Regel, die du und der Juniorpartner wollen und die Kanzlerpartei nicht: stellen, stellen und dem Partner die Hand reichen, oder nur öffentlich Druck machen); der **Bundesrat** (ein Regierungsgesetz, über das die Länder entscheiden, in denen deine Partei mitregiert: blockieren, zustimmen lassen oder den Ländern überlassen); das **Bündnis** (ein Antrag einer anderen Oppositionspartei, bei dem deine Stimmen oder Flügel zählen); die **Generaldebatte** in der Haushaltswoche jedes Septembers (Abrechnung beim wundesten Thema, ein Gegenentwurf, ein Angebot zur Zusammenarbeit); die **Regierungskrise** (die Koalition nahe dem Bruch: Neuwahlen fordern, dem Partner eine Brücke bauen, staatstragend bleiben). Jede Wahl ist eine Menge von Akten; was folgt, rechnet die Welt.
  - **Cockpit aus Sicht der Opposition:** „Zustimmung zur Regierung“ und die neue Anzeige „Regierung hält“ lesen sich umgekehrt (eine schwache Regierung ist deine Chance, `Kpi.inverse`); Monatsbilanz, Farben und Lagebeurteilung („Die Regierung wackelt“) folgen; die Delegation hält an, wenn die Regierung wackelt oder fällt.
- **Wirkung im Self-Play:** 48 Monate, zwei Seeds, zwei Strategien je Partei: In der Opposition **3,3–5,0 politische Entscheidungen im Jahr** (Grüne 4,5–5,0, Linke 4,5–5,0, AfD 3,3–3,8; vorher etwa eine), kein leerer Monat. In drei von vier Läufen der Grünen zerbrach die Regierung aus Union und SPD, es gab Neuwahlen, und die Grünen regierten danach mit (21 % der Monate). SPD und CDU in der Regierung unverändert (2,8–5,3); ein Monat 280–400 ms im Median.
- **Tests:** `lib/game-engine/opposition.test.ts` – das Paar nach der Bildung, Bruch und Neuwahl, Koalitionsausschuss, Krise, Spaltantrag bis zur Abstimmung und zur Erinnerung beim Partner, zwei Jahre als Grüne (9 Entscheidungen in vier Familien, exakt wiederholbar), das umgekehrte Cockpit; Campaign- und Delegationstests angepasst; Benchmark grün.
- **Entschieden (Lead):** `coalitionPair` als Paar der Koalitionsmechanik auch ohne die Spielerin (die Bildung legt `satisfaction.<Junior>`, `trust.<Junior>` und `coalition.stability` dafür an); Modellwerte `parties.courtingWeight` 0,8, `disciplineStake` 0,6, `conciliateBelow` 45, `conciliateCooldown` 4, `exitHorizon` 6 (Schätzungen, im Self-Play gestimmt: eine ruhige Opposition bringt etwa jede dritte Regierung zu Fall, eine angriffslustige die meisten – nicht an der deutschen Geschichte geeicht, in der Koalitionen selten brechen); die Agenda einer Regierung ohne die Spielerin alle 3 Monate mit Vorabprüfung durch den Partner; Abstände der Lagen (Spaltantrag 6, Krise 8 Monate, Krisenband 15 Punkte, Generaldebatte im September); die Lagen als Familien von `CampaignDilemma` (`wedge:`, `bundesrat:`, `alliance:`, `general-debate:`, `government-crisis:`), keine neue Art; `Kpi.inverse`. Lücken in G48.

## Ein Monat in 0,4 statt 1 Sekunde, und der Bildschirm friert nicht mehr ein (3. Dez. 2026)

- **Warum:** Das erste Self-Play maß 1,0–1,5 s je Monat, fast alles in den Prognosen der Berater (eine Grundlinie und die vier besten Karten, je sechs Monate: etwa 30 Weltschritte je Monat). Auf dem Bildschirm rechnete das auf dem Hauptthread: Nach jedem Monat und in jedem delegierten Monat stand die Oberfläche still.
- **Gebaut:**
  - **Weniger doppelte Arbeit im Weltschritt**, ohne eine Regel zu ändern: Jedes Mitglied einer Partei beurteilte die Linie seiner Partei zu jedem Gesetz neu (eine volle Haushalts- und Machtprüfung) – jetzt einmal je Partei und Gesetz, mit gemeinsamer Wirkung, sodass auch die Haushaltswirkung nur einmal gerechnet wird; die Sitzverteilung nach Sainte-Laguë für dieselben Umfragen wird erinnert (rein in ihren Argumenten); die Haushaltswirkung spiegelt nur die zwei Institutionen, die die Schuldenbremse liest, statt aller; `applyActs` kopiert die Variablendefinitionen nicht mehr (jeder Prognosezweig begann sonst mit leerem Cache) und die Variablen flach; Zahlen in Begründungen nutzen einen gemeinsamen Formatierer statt je Aufruf eines neuen.
  - **Fingerprint im Self-Play:** ein Hash jeder Monatswelt. Vorher und nachher identisch für SPD (Seed 42), Grüne (7), CDU (42) je 24 Monate und AfD (7) 12 Monate – das Spiel ist dasselbe, nur schneller: Median je Monat 993 → ~420 ms (SPD), 843 → 373 ms (Grüne).
  - **Berater im Web Worker** (`lib/advisers-client.ts`, `lib/workers/advisers.worker.ts`): Die Empfehlungen im Cockpit und die Züge der delegierten Monate rechnet ein Worker mit denselben Engine-Funktionen auf einer Kopie des Spiels; ohne Worker (Tests, alter Browser, Fehler) rechnet der Hauptthread wie bisher. Landet während der Rechnung etwas im Spiel (eine Antwort des Game Masters), entscheiden die Berater neu auf dem Spiel, wie es dann ist.
  - **Leistungsbremse in CI:** `npm run bench` (eigener Job `perf`) spielt SPD und Grüne je zwölf Monate und scheitert über 800 ms im Median oder 1200 ms im 95. Perzentil je Monat; die Tabelle steht in der Job-Zusammenfassung.
  - **Nebenbei gefunden:** Die Zeile der Stabschefin zum Monat verschwand, sobald im Monat etwas geschah (eine Karte, die Hintergrundantwort des Game Masters), weil ihr Schlüssel die Länge des Logbuchs enthielt; jetzt zählt nur, was vor dem Monat geschah. Dasselbe Rennen machte einen Playwright-Test auf `main` seit Oktober wackelig (40 gegen 41 Einträge); der Test wartet jetzt auf die Hintergrundantwort, statt mit ihr zu wetteifern (8 von 8 Läufen unter Last grün).
- **Tests:** Delegation mit Beratern „anderswo“ (eine strukturierte Kopie hinein, wie im Worker) erreicht dieselbe Welt wie die Engine; landet etwas während der Rechnung, zählt das Spiel von jetzt; Fingerprints wie oben; Vitest, Lint, Typen, Build und Playwright grün.
- **Noch offen:** Aktionsmenü, Werkstatt, Entscheidungen und die Kartensuche der Lagebeurteilung prognostizieren noch auf dem Hauptthread (auf Anfrage, ein bis drei Zweige); ein Prognoseschritt klont weiter Institutionen, Akteure und Personen und baut die Erklärspur, die keine Prognose liest (siehe Engineering debt, „Forecast cost“).
- **Entschieden (Lead):** `SelfPlayResult.fingerprint`; die optionale Teilung `SharedJudgement` für `judgeProposal`; `DelegationIo.moves`; die Budgets des Benchmarks (800/1200 ms).

## Du im ganzen Spiel, Modellwerte in Worten, Funde der Testpersonen (3. Dez. 2026)

- **Warum:** Geschmackstest des Eigentümers: „Du“ statt „Sie“; Modellwerte „in Worten, Zahlen erst auf Antippen“ (gezeigt war „CDU/CSU blockiert: … · Festigkeit 0,85 (Lücke unter der Schuldenbremse ×0,85)“).
- **Gebaut:**
  - **Du:** Alle Texte im Spiel duzen (Komponenten, Engine-Texte, Prompts der KI-Stimmen, Tests).
  - **Worte zuerst:** Engine-Texte markieren Modellzahlen mit `numbers(…)` (`lib/text/model-numbers.ts`: Klammern mit unsichtbaren Wortverbindern). `GlossaryText` faltet sie hinter einen kleinen „123“-Knopf; auf der Stufe „Experte“ stehen sie offen. Wer die Markierung nicht kennt, zeigt gewöhnliche Klammern. Rote Linien sagen jetzt „hält fest daran“, „wackelt“, „lässt mit sich reden“ statt einer Zahl.
  - **Funde der KI-Testpersonen:** Wartet eine Entscheidung, steht statt des ausgegrauten „Bis zur nächsten Entscheidung“ (bis zu siebenmal angetippt) „Deine Entscheidung wartet ↓“, das zur Karte springt; Vorspulen zeigt „Spult vor …“. Während die Idee gelesen wird (~25 s), läuft ein Balken mit Schritten („sucht die Gesetze, die deine Idee berührt …“). Die Startseite springt mit einem deutlichen Knopf zur Kampagne („Lieber eine ganze Partei führen“), die keine Testperson gefunden hatte.
  - **Geschmackstest:** Karten können `link` tragen („Live ausprobieren“); die Seite verlinkt das gehostete Spiel.
- **Entschieden (Lead):** Wortstufen der Festigkeit (≥1,4 unverrückbar, ≥0,9 hält fest daran, ≥0,6 wackelt, ≥0,35 lässt mit sich reden, darunter hält kaum noch daran fest – Schätzung); die Markierung als Textkonvention statt eines neuen Felds im Vertrag, damit Erklärungen weiter einfache Zeichenketten bleiben.
- **Noch offen:** Weitere Zahlen in Erklärungen (Gestaltungskraft, Zustimmung, Prognosen) auf dasselbe Muster umstellen.

## KI-Playtester: fünf Personas spielen auf dem Handy (4. Dez. 2026)

- **Warum:** Der Eigentümer gibt Geschmack, nicht Testzeit; die Selbsttests maßen Tempo und Stabilität, aber nicht, wo Menschen hängen bleiben. Die Personas testen die ersten zehn Minuten im echten Browser mit dem live Game Master – so oft, wie sich die Oberfläche ändert.
- **Gebaut:** `npm run playtest:personas` (`playtest/personas/`): Lena (17), Dr. Katrin Weiß (46, Haushalt), Murat (29, ungeduldig), Gisela (68), Jonas (23, Strategiespieler) spielen auf 390×844 px gegen einen Produktions-Build. Jede Runde sieht ein Modell Screenshot, sichtbaren Text und nummerierte Bedienelemente (sichtbar / unterhalb / oberhalb) und antwortet als Persona mit Gefühl, Befund und einer Aktion; danach ein Bericht je Persona und Themen für das Backlog. Ausgabe: `digest.md`, eine Handy-Galerie aller Schritte, `run.json`, jeder Modellaufruf mit Rohantwort (`calls.jsonl`); `--publish` legt Digest und zitierte Screenshots unter `docs/playtesting/personas/<Datum>/` ab, `--render=<Lauf>` fasst einen Lauf neu zusammen.
- **Erster Lauf** (Build `c78ede5`, 122 Aktionen, ~0,45 Mio. Tokens, 10 min): der ausgegraute „Bis zur nächsten Entscheidung“, ~25 s Warten beim Lesen der Idee, Modellwerte als Zahlen in der Entscheidungskarte, „Sie“ im Ideenmodus, niemand fand die Kampagne. Details in `now.md` und im [Digest](https://github.com/OskarKrafft/political-sandbox/blob/dcd748f52a43283db91f018c631ca3597881bd32/docs/playtesting/personas/2026-12-04/digest.md).
- **Entschieden (Lead):** Persona-Modell `gpt-5.4-mini` mit niedrigem Denkaufwand (2–3 s je Aktion; `PERSONA_MODEL`); fünf Personas und ihre Geduld (Schritte, Minuten, Lesetempo) sind Schätzungen des Leads; die Spielzeit ist geschätzt (Lesetempo × gelesener Anteil + 4 s + echte Wartezeit); die Personas laufen nicht in CI (Kosten, Schlüssel), nur ihre Verträge (`agent.test.ts`); Lücke G47.

## Die Idee zuerst, Selbsttests, Haushalte und Opposition (3. Dez. 2026)

- **Warum:** Der Eigentümer im Geschmackstest am 3. Dezember: die eigene Idee als Haupteingang (Ja), „du“ statt „Sie“, das Mandat in Minute zwei „überfordernd“. Die Selbsttests desselben Tages: Eine KI-geführte Regierung beschloss nie einen Haushalt, und wer in der Opposition spielte, traf in zwei Jahren keine politische Entscheidung; ein Monat kostete 1,3 s.
- **Gebaut:**
  - **Startseite:** „Was würdest du in Deutschland ändern?“ – ein Feld, Beispiele zum Antippen (ein Tipp startet sofort), daneben, was der Idee begegnet (Koalition, Bundestag, Bundesrat, Öffentlichkeit, Folgen). Darunter „Oder führ eine ganze Partei“ mit Parteiwahl und Halbrund. Die Startseite duzt; das übrige Spiel folgt.
  - **Selbsttests:** `npm run playtest` (jede Partei, mehrere Seeds und Strategien), Screenshot-Touren (`playtest/tour*.mjs`), der Geschmackstest des Eigentümers (`docs/playtesting/feedback-loop.md`).
  - **Haushalt einer Regierung ohne die Spielerpartei:** Das Finanzministerium entwirft nach der sitzgewichteten Linie der Koalition und geht nach jedem gescheiterten Entwurf für dasselbe Jahr halb auf den fernsten Partner zu (`coalitionBudgetLine`). Vorher scheiterte jeder Entwurf im Koalitionsausschuss.
  - **Opposition:** Kommt ein Gesetz der Regierung in den Bundestag, fragt eine Situation, wie die Partei stimmt und kämpft (`oppositionBillDilemma`: laut dagegen, aus Überzeugung zustimmen, Abstimmung freigeben).
  - **Tempo:** Variablendefinitionen werden zwischen Schritten geteilt statt geklont (ein Weltschritt 40 → 31 ms), Prognosen je Welt gespeichert (eine wiederholte Empfehlung 1 s → 10 ms).
  - **Hosting:** Die KI-Routen dürfen 300 s laufen (Grenze des Hobby-Plans von Vercel).
- **Entschieden (Lead):** `coalitionBudgetLine` (Sitzgewichtung, halber Schritt je Fehlversuch – Schätzung); die Situation `opposition:<proposal>` (eine neue Familie von Situationen, keine neue Art); `maxDuration` 300 statt 900 (die Wartezeit von 10 und 15 Minuten gilt nur lokal).
- **Noch offen:** Koalitionspartner der KI blockieren einander fast jede Initiative; Prognosen eines neuen Monats kosten weiter ~1 s (Worker); „du“ im ganzen Spiel; Modellwerte in Worten; Gesichter und Zitate; ein leichterer Einstieg in die Koalitionsverhandlung.

## Claude führt, der Eigentümer prüft danach (3. Dez. 2026)

- **Warum:** Der Eigentümer am 3. Dezember: „push the project forward as ambitiously as you can … remove any obstacles … including my governance and me as a bottleneck … I really want to only review later.“ Seit dem 28. Oktober stand das Projekt fünf Wochen still: 41 Punkte warteten auf „Noch zu bestätigen“, jeder Merge und jeder Plan auf seine Zustimmung, und der nächste Schritt war in jeder Übergabe sein Playtest.
- **Entschieden:** Die Entscheidungsrechte stehen in `AGENTS.md` („Decision rights“): Der Eigentümer entscheidet die Vision und gibt Geschmack und Spielerfahrung ein; Claude als Lead entscheidet Pläne, neue Arten und Felder, Modell- und Startwerte und merged bei grüner CI. Statt „Noch zu bestätigen“ endet jeder Eintrag mit „Entschieden (Lead)“; ein Einwand des Eigentümers ändert den Punkt im nächsten Schritt.
- **Alle 41 offenen Punkte** dieses Changelogs (27. Okt. – 2. Nov. und früher) sind damit entschieden: Sie liefen seit Wochen auf `main`, die Tests sind grün, und keiner tauscht einen Pfeiler der Vision ein. Offen bleibt nur die Designfrage im Eintrag „Game Master live“ (wie oft Amtsträger öffentlich Stellung nehmen) – sie geht als Geschmacksfrage auf die Feedback-Seite.

## Notizen sicher heraus: Export mit Rückmeldung, Notizen als Text (31. Okt. – 2. Nov. 2026)

- **Warum:** Nach dem ersten kurzen Playtest fand der Eigentümer keine exportierte Datei; der Export-Knopf sagte weder, ob er etwas geschrieben hatte, noch warum nicht. Die Notizen selbst lagen sicher im Browser.
- **Gebaut:** „Alle exportieren“ zeigt, dass es arbeitet, nennt Dateiname und Größe, lässt die Datei danach als Link „Datei speichern“ im Dialog (ein Klick, den jeder Browser zulässt – der automatische Download kommt erst, nachdem die Datei mit Aufnahmen und Spielständen gebaut ist) und sagt bei einem Fehler, was schiefging. Neu ist **„Als Text kopieren“**: alle Notizen mit Zeit, Moment, Einordnung, Text, Transkript und dem, was zuletzt geschah, in der Zwischenablage – zum Einfügen in einen Chat, ohne Datei.
- **Tests:** die Notizen als Text in Spielreihenfolge; Export mit Rückmeldung und Link, ein Fehler mit Grund, Kopieren mit und ohne Zugriff auf die Zwischenablage; in Chromium auf einem Produktions-Build: Download (0,6 MB mit zwei Notizen und ihren Spielständen) und Text.

## Earlier entries

Entries before December 3, 2026 (Milestones 1–4 up to the polish round of October 28, with their decisions) are in git history: [the changelog as of December 14, 2026](https://github.com/OskarKrafft/political-sandbox/blob/dcd748f52a43283db91f018c631ca3597881bd32/docs/sessions/changelog.md).
