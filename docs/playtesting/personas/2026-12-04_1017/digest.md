# KI-Playtest mit Personas – 2026-12-04

Build `6745044` · Persona-Modell `gpt-5.4-mini (low)` · Seed 42 · Game Master live · 390×844 (Handy)

> Simulierte Spieler, kein beobachteter Playtest (Vision 11.5, Lücke G47): Die Personas finden Reibung – Wortlaut, Sackgassen, Wartezeiten, Fachsprache. Ob Menschen das Spiel verstehen und mögen, zeigen nur Menschen.

## Auf einen Blick

| Persona | Aktionen | Spielzeit | Ende | Wiederkommen | Ziel erreicht | Modell-Tokens |
|---|---|---|---|---|---|---|
| Lena, 17, Schülerin | 28 | 10,1 min | Limit | 7/10 | nein | 104.364 |
| Dr. Katrin Weiß, 46, Haushaltsexpertin | 34 | 18,5 min | aufgehört | 7/10 | ja | 135.061 |
| Murat, 29, ungeduldiger Handy-Spieler | 16 | 2,5 min | Limit | 6/10 | ja | 58.157 |
| Gisela, 68, Rentnerin und Gelegenheitswählerin | 12 | 9,2 min | aufgehört | 6/10 | ja | 47.128 |
| Jonas, 23, Strategiespieler | 32 | 8,9 min | Limit | 7/10 | nein | 126.520 |
| Selin, 34, Oppositionspolitikerin | 36 | 16,4 min | Limit | 6/10 | nein | 144.658 |

## Die wichtigsten Befunde

### 1. Einstieg bremst mit Tutorial, Rundgang und Scrollen den ersten Spielzug aus
*Gelangweilt · Abbruchgrund · katrin, murat, gisela, jonas, selin*

Mehrere Personas kommen vor dem eigentlichen Entscheiden nicht schnell genug zur Kernlogik: zu langer Rundgang/Tutorial, Hinweise/Pops, und wichtige Dinge liegen unterhalb des sichtbaren Bereichs. Das bremst die ersten Minuten direkt aus.

**Vorschlag:** Ein kurzes, überspringbares Startfenster bauen und den ersten entscheidenden Bildschirm direkt spielbereit machen: Ziele, Startknopf und der nächste politische Hebel müssen sofort sichtbar sein; Rundgang-Hinweise und Tutorialschritte erst optional danach.

- Dr. Katrin Weiß #24: „Dann nehme ich gleich die höchste Stufe; ich will die Annahmen und Zuständigkeiten sehen, nicht nur hübsche Zusammenfassungen.“ [Screenshot](katrin/24-s.jpg)
- Murat #15: „Passt, einfach erstmal leicht rein. Ich will direkt loslegen und nicht ewig in der Anleitung hängen.“ [Screenshot](murat/15-s.jpg)
- Murat #16: „Okay, kurz anschauen, dann weiter. Ich will jetzt einfach spielen und nicht an so einem Hinweis hängenbleiben.“ [Screenshot](murat/16-s.jpg)
- Gisela #3: „Na gut, dann warte ich noch einen Moment. Ich will sehen, was daraus wird, ohne gleich etwas Falsches zu drücken.“ [Screenshot](gisela/03-s.jpg)
- Gisela #6: „Ich möchte erst sehen, was da noch alles zur Auswahl steht, bevor ich etwas anklicke.“ [Screenshot](gisela/06-s.jpg)
- Jonas #26: „Okay, erst mal durch den Rundgang, sonst komme ich an die eigentlichen Stellschrauben nicht ran. Ich will wissen, was diese Anzeigen konkret bedeuten.“ [Screenshot](jonas/26-s.jpg)
- Selin #12: „Okay, das ist erstmal nur Erklärungskram. Ich drücke mich da jetzt durch, damit ich endlich zur Entscheidung komme.“ [Screenshot](selin/12-s.jpg)
- Selin #36: „Ich will jetzt nicht wieder nur den Monat abschließen. Wenn es einen Hebel gibt, dann muss ich den eigenen Zug sehen und die Regierung damit unter Druck setzen.“ [Screenshot](selin/36-s.jpg)

### 2. Klicks und Ladezustände geben zu wenig sichtbares Feedback
*Festgefahren · Abbruchgrund · jonas, gisela, lena, selin*

Buttons reagieren nicht sofort erkennbar oder es ist nicht klar, ob ein Klick funktioniert hat. Bei Lena passiert beim Aufklappen der Tausch-Details nichts sichtbar, bei Jonas hängt 'Idee lesen lassen' bzw. die Ziel-Übersetzung noch im Laden, bei Gisela ist am Anfang nicht klar, wann sie drücken soll, und bei Selin wirkt der erste Klick auf die Vermögensteuer-Formulierung sperrig.

**Vorschlag:** Jeden Interaktionsschritt mit sofortigem sichtbarem Feedback bestätigen: Klickzustand, Ladezustand und ein klarer Hinweis, dass die Aktion angenommen wurde. Aufklappbare Bereiche sichtbarer markieren und bei Wartephasen eine eindeutige Zwischenanzeige zeigen.

- Jonas #3: „Dann zieh ich das jetzt direkt durch. Ich will sehen, ob das System bei einer echten SPD-Provokation sauber reagiert.“ [Screenshot](jonas/03-s.jpg)
- Jonas #21: „Ich warte noch kurz, ob die Übersetzung gleich reinkommt. Wenn das hängt, ist das ein echter Bremsklotz, aber noch nicht genug zum Aufgeben.“ [Screenshot](jonas/21-s.jpg)
- Gisela #3: „Na gut, dann warte ich noch einen Moment. Ich will sehen, was daraus wird, ohne gleich etwas Falsches zu drücken.“ [Screenshot](gisela/03-s.jpg)
- Lena #18: „Uff, das ist schon wieder so ein Kompromiss-Ding. Ich klapp erst mal auf, was da genau drinsteht, damit ich checke, was ich da überhaupt tauschen soll.“ [Screenshot](lena/18-s.jpg)
- Selin #16: „Genau so was will ich: ein Angriffspunkt, der die Regierung nervös macht. Ich nehm die Vermögensteuer und will sehen, wen das in der Koalition ins Schwitzen bringt.“ [Screenshot](selin/16-s.jpg)

### 3. Eigene Idee wird zu abstrakt übersetzt; Wirkung und Tauschlogik bleiben zu wenig erklärt
*Wunsch · deutlich · lena, katrin, jonas, gisela*

Mehrere Personen sehen die Übersetzung ihrer eigenen Idee, verstehen aber die politische Mechanik noch nicht schnell genug: Lena will wissen, warum ein Tausch nötig ist; Katrin will die prüfbaren Zielwerte vollständig sehen; Jonas will die Zahlen hinter dem Verteidigungsausgaben-Feld; Gisela will einfach erklärt bekommen, was ein Tauschgeschäft politisch bedeutet.

**Vorschlag:** Bei der Übersetzung eigener Ziele direkt daneben eine kurze Erklärung anzeigen: Was wird getauscht, warum ist es nötig, welche messbaren Folgen hat es, und wo stehen die relevanten Zahlen. Die Ziel-Übersetzung vollständig ohne Scrollen zeigen.

- Lena #26: „Ah, jetzt ist wenigstens klar, was der Haken ist. Ich will sehen, ob das am Ende wirklich durchgeht oder wo es kippt.“ [Screenshot](lena/26-s.jpg)
- Dr. Katrin Weiß #20: „Das ist immerhin sauberer als befürchtet: „vollständig ausnimmt“ und 1,5 % strukturelle Grenze passt in die Richtung. Ich will nur noch prüfen, ob der zweite Wert korrekt übernommen ist, bevor ich das so stehen lasse.“ [Screenshot](katrin/20-s.jpg)
- Dr. Katrin Weiß #34: „Das ist immerhin nachvollziehbar aufgedröselt; die Annahmen stehen da, und die Richtung wirkt plausibel. Für einen Monatsabschluss reicht mir das jetzt, ich schaue nicht noch weiter herum.“ [Screenshot](katrin/34-s.jpg)
- Jonas #10: „Okay, das ist immerhin ehrlich abgebildet: Das Wahlalter wird nicht direkt umgesetzt, sondern in einen Tausch übersetzt. Ich will sehen, was das konkret im Spiel auslöst, also scrolle ich runter zu den auswählbaren Wegen.“ [Screenshot](jonas/10-s.jpg)
- Jonas #16: „Das ist genau mein Ding: Wenn das System schon Nebenfolgen ausspuckt, will ich die Zahl sehen. Vielleicht ist das nur Kosmetik – oder eine echte Gegenleistung für die Demokratieförderung.“ [Screenshot](jonas/16-s.jpg)
- Gisela #5: „Das klingt erst mal vernünftig, aber ich möchte genauer sehen, was die da eigentlich ändern wollen.“ [Screenshot](gisela/05-s.jpg)
- Gisela #7: „Dann probiere ich den Tausch mal aus. Ich will sehen, ob das am Ende eher durchgeht oder nur wieder an den Parteien scheitert.“ [Screenshot](gisela/07-s.jpg)

### 4. Vergleich 'mit deiner Idee' vs. 'ohne' ist zu unscheinbar, wenn sich Werte kaum sichtbar ändern
*Verwirrt · deutlich · lena*

Auf dem Bildschirm mit 'Mit deiner Idee und ohne' sieht Lena bei 'SPD in den Umfragen', 'Zufriedenheit der CDU/CSU' und 'Stabilität der Koalition' exakt dieselben Werte wie ohne ihre Idee und erkennt keinen Unterschied.

**Vorschlag:** Den Vergleich visuell stärker trennen: Änderungen farbig markieren oder eine klare Mini-Zusammenfassung ergänzen, die ausdrücklich sagt, was sich durch die Idee verändert hat und was gleich geblieben ist.

- Lena #27: „Mist, das hat gerade gar nichts verändert. Ich will jetzt wissen, ob das noch irgendwo festhängt oder ob einfach die anderen erst noch dran sind.“ [Screenshot](lena/27-s.jpg)

### 5. Blockaden werden politisch zwar sauber, aber für den Moment nicht schnell genug lesbar
*Begeistert · deutlich · katrin, selin, lena*

Der politische Ort der Blockade oder Zustimmung ist interessant und motivierend, aber die Lesbarkeit könnte noch direkter sein: Koalitionsausschuss, Bundestag und Tauschgeschäft werden als Mechanik verstanden, dennoch wollen die Spielerinnen schneller sehen, warum etwas hängt oder durchgeht.

**Vorschlag:** Bei jeder Blockade oder Zustimmung sofort einen klaren Ort und Grund anzeigen, zum Beispiel direkt am Status: Koalition, Bundestag, Bundesrat, Verfassung oder Fachzuständigkeit. Dazu eine kurze Ein-Zeilen-Zusammenfassung, was der Schritt politisch bedeutet.

- Dr. Katrin Weiß #5: „Wenn das Modell ernst meint, muss es mir erklären, wer warum zustimmt oder blockiert – nicht nur pauschal „scheitert“.“ [Screenshot](katrin/05-s.jpg)
- Dr. Katrin Weiß #9: „Gut, jetzt wird es konkret. Ich will sehen, ob das Spiel die Zweidrittelmehrheit und den weiteren Verfahrensweg sauber auseinanderhält, bevor ich irgendetwas annehme.“ [Screenshot](katrin/09-s.jpg)
- Selin #22: „Dann nicht nur Papier – ich will jetzt einen Hebel, der in der Koalition etwas aufbricht. Ein Tauschgeschäft klingt nach Druck statt bloßer Symbolik.“ [Screenshot](selin/22-s.jpg)
- Selin #27: „Wenn ich Druck machen will, ist das der klare Zug: mit der Linken stimmen und sehen, ob das in der Koalition knirscht. Nur abwinken bringt mir hier gar nichts.“ [Screenshot](selin/27-s.jpg)
- Lena #5: „Krass, so direkt wird schon gesagt, dass es scheitert. Ich klick mal auf „Durchspielen“, damit ich sehe, woran es hängt und ob es noch einen Weg gibt.“ [Screenshot](lena/05-s.jpg)
- Lena #7: „Nice, das ging ja wirklich durch. Ich will direkt wissen, was als Nächstes passiert, nicht nur diese Erklärung lesen.“ [Screenshot](lena/07-s.jpg)

### 6. Ergebnis und Folgen am Ende eines Zuges könnten klarer zusammenfassen, damit der nächste Schritt verständlich ist
*Wunsch · deutlich · lena, murat, gisela, selin*

Wenn ein Vorschlag erfolgreich oder gescheitert ist, möchten mehrere Personas sofort wissen, was genau passiert ist und was das für den weiteren Verlauf bedeutet. Murat sieht zwar schnell 'Beschlossen nach 5 Monaten', will aber auch sofort die Folgen; Gisela und Selin wollen den Weg bis zum Beschluss bzw. die Auswirkungen auf Regierung und Partei übersichtlicher sehen.

**Vorschlag:** Am Ende eines Zuges eine kompakte Abschlusskarte zeigen: beschlossen/gescheitert, wichtigste Effekte, und was als Nächstes passiert. Zusätzlich den weiteren Weg als kurze Zeitlinie darstellen.

- Lena #28: „Okay, das ist schon mal ein gutes Zeichen. Ich scroll noch ein Stück runter, ich will den nächsten Haken sehen.“ [Screenshot](lena/28-s.jpg)
- Murat #8: „Okay, läuft ja wirklich durch. Ich will sehen, was das jetzt am Ende für mich bringt und ob da noch was Kniffliges kommt.“ [Screenshot](murat/08-s.jpg)
- Murat #9: „Okay, immerhin sieht man sofort was passiert. Ich klick mal die Zahlen an, vielleicht kommt da noch was Greifbares statt nur so ein Polit-Blob.“ [Screenshot](murat/09-s.jpg)
- Gisela #12: „Na bitte, das ist schon mal ein Ergebnis. Ich will nicht ewig auf dem Handy herumdrücken, wenn das jetzt erst einmal beschlossen ist.“ [Screenshot](gisela/12-s.jpg)
- Selin #28: „Das Ergebnis ist klar weg – dann will ich jetzt wenigstens sehen, ob ich über die Parteiführung noch Druck aufbauen kann. Die Wahl der Linie interessiert mich mehr als dieser abgeblockte Antrag.“ [Screenshot](selin/28-s.jpg)
- Selin #32: „Aha, der Führungswechsel und der Streit um Haushalt und Vermögensteuer schlagen also tatsächlich durch. Ich will sehen, ob daraus im April mehr Druck oder nur innerparteiliches Gerangel wird.“ [Screenshot](selin/32-s.jpg)

### 7. Die eigentliche politische Hebelwirkung kommt gut an und sollte bleiben
*Begeistert · klein · katrin, murat, gisela, selin, lena*

Wenn die Spielsysteme greifen, erzeugen sie sofort politisches Verständnis und Belohnung: Blockaden sind an einem Ort verortet, Mehrheiten werden sichtbar, Tauschgeschäfte funktionieren, und erfolgreiche Ergebnisse fühlen sich plausibel an.

**Vorschlag:** Diese Stärken beibehalten: konkrete politische Orte, sichtbare Mehrheitslogik und sofort lesbare Ergebnisse. Verbesserungen sollten darauf aufbauen, nicht diese Transparenz wieder verstecken.

- Dr. Katrin Weiß #15: „Das ist in sich stimmig genug; ich will jetzt sehen, ob das Spiel nach der Verfassungsänderung politisch sauber weiterdenkt und nicht nur den Abschlussbildschirm zeigt.“ [Screenshot](katrin/15-s.jpg)
- Dr. Katrin Weiß #31: „Das ist plausibel dargestellt; ich will kurz nachsehen, welche Länder die 35 Stimmen tragen und ob das sauber erklärt ist, bevor ich den Monat abschließe.“ [Screenshot](katrin/31-s.jpg)
- Murat #5: „Geht ja fix. Will sehen, ob das jetzt wirklich was verändert oder ob da noch jemand blockt.“ [Screenshot](murat/05-s.jpg)
- Murat #8: „Okay, läuft ja wirklich durch. Ich will sehen, was das jetzt am Ende für mich bringt und ob da noch was Kniffliges kommt.“ [Screenshot](murat/08-s.jpg)
- Gisela #12: „Na bitte, das ist schon mal ein Ergebnis. Ich will nicht ewig auf dem Handy herumdrücken, wenn das jetzt erst einmal beschlossen ist.“ [Screenshot](gisela/12-s.jpg)
- Selin #27: „Wenn ich Druck machen will, ist das der klare Zug: mit der Linken stimmen und sehen, ob das in der Koalition knirscht. Nur abwinken bringt mir hier gar nichts.“ [Screenshot](selin/27-s.jpg)
- Lena #7: „Nice, das ging ja wirklich durch. Ich will direkt wissen, was als Nächstes passiert, nicht nur diese Erklärung lesen.“ [Screenshot](lena/07-s.jpg)
- Lena #11: „Okay, das ging wirklich durch. Ich will jetzt noch die genauen Zahlen sehen, damit ich checke, was sich außer dem Ticket noch verändert hat.“ [Screenshot](lena/11-s.jpg)

## Was trägt

- Konkrete politische Orte und Mechaniken sind nachvollziehbar, wenn sie erscheinen
- Mehrheitslogik wird an Bundestag und Bundesrat verständlich sichtbar
- Tauschgeschäfte und Kompromisse erzeugen ein starkes politisches Aha-Erlebnis
- Erfolgreiche Beschlüsse fühlen sich plausibel und belohnend an
- Eigene Ideen werden grundsätzlich als ernsthafte, systemische Eingriffe wahrgenommen

## Die Personas

### Lena, 17, Schülerin

> „Das war schon irgendwie spannend, weil ich echt sehen konnte, warum was durchgeht oder nicht. Aber bei meiner eigenen Idee hab ich am Ende mehr den Kompromiss gesehen als mein eigentliches Ziel.“

Ich hab erst meine eigene Idee ausprobiert und es war cool zu sehen, dass das Spiel nicht direkt sagt „geht nicht“, sondern mit Kompromissen weiterläuft. Beim Deutschlandticket hat es schnell geklappt und ich hab verstanden, woran es lag, aber bei meinem eigentlichen Ziel mit kostenlosem Bus und Bahn für Schüler und Azubis bin ich am Ende nicht wirklich bei einem klaren Ergebnis angekommen, sondern eher bei einem Tausch mit höheren Verteidigungsausgaben. Die Sache war spannend, wenn man die politischen Hintergründe lesen wollte, aber an ein paar Stellen hab ich zu lange auf Details geklickt, ohne dass sichtbar was passierte.

**Verstanden:** Es geht darum, politische Entscheidungen nachzuspielen und zu checken, ob Ideen wirklich durchkommen oder an Parteien, Koalitionen und Kompromissen scheitern. Ich hab verstanden, dass man oft nicht einfach das kriegt, was man will, sondern etwas tauschen muss, und dass das Spiel zeigen will, warum sowas in der echten Politik passiert.  
**Ziel:** Nicht ganz. Ich wollte etwas für Klimaschutz und günstigeren Nahverkehr ändern und verstehen, ob die Politik das blockiert oder möglich macht. Beim günstigerem Deutschlandticket hab ich gesehen, dass es geht, aber meine eigene Idee mit kostenloser Bahn für Schüler und Azubis wurde am Ende nur als Kompromiss mit höheren Verteidigungsausgaben sichtbar und nicht als klar durchgesetzte Lösung.

| # | Moment | | Screenshot |
|---|---|---|---|
| 5 | Begeistert (2) | Ich sah direkt, dass Vorschläge im Koalitionsausschuss scheitern können, und wollte deshalb unbedingt den Durchspiel-Button testen. | [ansehen](lena/05-s.jpg) |
| 7 | Begeistert (3) | Das Deutschlandticket ging plötzlich durch und ich hab verstanden, warum beide Seiten zustimmen konnten. | [ansehen](lena/07-s.jpg) |
| 11 | Begeistert (3) | Die Bilanz mit 29 Euro für das Deutschlandticket war ein richtiges Erfolgserlebnis. | [ansehen](lena/11-s.jpg) |
| 18 | Festgefahren (2) | Ich wollte die Details vom Tauschgeschäft aufklappen, aber es passierte nichts sichtbar. | [ansehen](lena/18-s.jpg) |
| 26 | Wunsch (3) | Endlich sah ich die Zahlen zum Tausch: billigeres Ticket gegen mehr Verteidigungsausgaben. | [ansehen](lena/26-s.jpg) |
| 27 | Verwirrt (3) | Bei „mit deiner Idee und ohne“ standen bei SPD, CDU/CSU und Koalition exakt die gleichen Werte, da hab ich keinen Unterschied gesehen. | [ansehen](lena/27-s.jpg) |
| 28 | Wunsch (2) | Ich wollte direkt wissen, ob der Entwurf jetzt wirklich weiterkommt oder wieder hängenbleibt. | [ansehen](lena/28-s.jpg) |

Wünsche:
- Zeig den Unterschied zwischen „mit deiner Idee“ und „ohne“ deutlicher, wenn sich Zahlen oder Stimmung ändern.
- Mach die aufklappbaren Details sichtbarer oder bestätige direkt, wenn ein Klick funktioniert hat.
- Erklär an einer Stelle kurz, warum genau ein Tausch nötig ist, damit man nicht nur Zahlen sieht.
- Gib am Ende einer erfolgreichen oder gescheiterten Idee eine klarere Zusammenfassung, was genau passiert ist.
- Zeig schneller, ob meine eigene Idee wirklich beschlossen wird oder nur als Kompromiss in abgeschwächter Form landet.

### Dr. Katrin Weiß, 46, Haushaltsexpertin

> „Das ist für ein Spiel erstaunlich nah an echter Politiklogik. Wenn ihr mir erklärt, warum etwas am Koalitionsausschuss, im Bundestag oder im Bundesrat hängt, dann nehme ich euch das ab.“

Ich habe das Spiel ziemlich gezielt auf seine politische Ernsthaftigkeit getestet, vor allem an der Schuldenbremse und am Bundesrat. Das hat an vielen Stellen getragen: Verfassungsänderung, Mehrheiten, Monatsbilanz und sogar die Umfrageeffekte waren nachvollziehbar erklärt. Gehakelt hat es eher am Drumherum – viel Tutorial, viel Klicken – und an ein paar Stellen, wo ich erst die eigentliche Modellannahme suchen musste.

**Verstanden:** Das Spiel will politische Mehrheiten und Regierungsarbeit als simulationsnahes Taktieren abbilden: Reformen müssen an Koalition, Parlament, Bundesrat und teils Verfassungsrecht vorbeikommen, und die Folgen werden über Zahlen, Umfragen und Monatsbilanzen sichtbar gemacht.  
**Ziel:** Ja, im Wesentlichen schon: Ich wollte prüfen, ob das Spiel eine Reform der Schuldenbremse und die politischen Hürden ernst nimmt, und genau das hat es größtenteils getan. Die Hürden wurden plausibel dort verortet, wo sie hingehören, und Ursachen wurden nicht nur behauptet, sondern teilweise erklärt.

| # | Moment | | Screenshot |
|---|---|---|---|
| 5 | Begeistert (2) | Die Spielanzeige hing die Grundgesetzänderung an den Koalitionsausschuss und zeigte nicht nur ein pauschales „scheitert“, sondern einen konkreten politischen Ort der Blockade. | [ansehen](katrin/05-s.jpg) |
| 9 | Begeistert (2) | Im Bundestag wurde deutlich, dass der weitere Verfahrensweg und die Mehrheitsfrage getrennt gedacht werden; das wirkte verfassungsrechtlich und parlamentarisch sauber. | [ansehen](katrin/09-s.jpg) |
| 15 | Begeistert (1) | Die Abschlussseite zur Schuldenbremsen-Reform mit Klimaschutz, SPD, CDU/CSU und Koalitionsstabilität war in sich stimmig und politisch plausibel. | [ansehen](katrin/15-s.jpg) |
| 17 | Wunsch (1) | Ich wollte ein eigenes Ziel eingeben, um die Schuldenbremse präzise zu testen; das war sinnvoll, weil ich damit die Simulation auf eine messbare Reform zuschneiden konnte. | [ansehen](katrin/17-s.jpg) |
| 20 | Festgefahren (1) | Die KI-Übersetzung meines Ziels war zuerst nicht vollständig sichtbar; ich musste scrollen, um die eigentlichen Messwerte und den Übernehmen-Button zu sehen. | [ansehen](katrin/20-s.jpg) |
| 24 | Gelangweilt (2) | Der längere Rundgang durch die Einführung bremste den Zugang zur eigentlichen Regierungslogik spürbar aus. | [ansehen](katrin/24-s.jpg) |
| 31 | Begeistert (1) | Die Bundesrat-Anzeige mit 22 sicheren Stimmen und 35 nötigen Stimmen machte die Mehrheitslogik sofort sichtbar. | [ansehen](katrin/31-s.jpg) |
| 34 | Begeistert (1) | Die Erklärung zur SPD-Umfrage mit den Beiträgen von Medienecho, Steuern & Haushalt und Abnutzung im Amt war nachvollziehbar zerlegt und wirkte nicht willkürlich. | [ansehen](katrin/34-s.jpg) |

Wünsche:
- Die Einführung kürzen oder überspringbarer machen, damit man schneller an die politische Kernlogik kommt.
- Bei jeder Blockade direkt die Ursache anzeigen: Koalition, Bundesrat, Verfassung oder Fachzuständigkeit, statt nur den Status.
- Die Bundesrat-Arithmetik noch sichtbarer machen, idealerweise mit einer klaren Begründung pro Land oder Stimmenblock.
- Mehr Transparenz bei den Modellannahmen für Umfrage- und Haushaltsfolgen, damit man Ursachen noch schneller prüfen kann.
- Die Übersetzung eigener Ziele in prüfbare Bedingungen noch klarer und vollständiger darstellen, ohne Scroll-Frust.

### Murat, 29, ungeduldiger Handy-Spieler

> „Ich will in zwei Minuten sehen, ob das hier überhaupt was kann – und ja, der Mindestlohn auf 15 Euro hat sofort sichtbar was verändert. Aber ich will nicht erst fünf Bildschirme gegen ein Tutorial kämpfen, bevor ich wirklich loslegen kann.“

Ich hab direkt am Anfang was angeklickt, was mich betrifft, und das Spiel hat dann auch sichtbar gezeigt, was daraus wird – das fand ich erstmal gut. Es lief schnell durch den Gesetzesweg, das war verständlich, aber die Erklärung und das Tutorial am Ende haben kurz gebremst, bevor man wirklich frei spielen konnte.

**Verstanden:** Es ist ein Politikspiel, in dem man Ziele für eine Regierung auswählt und dann durchspielt, wie ein Gesetz durch Koalition, Kabinett, Bundestag und Bundesrat läuft. Man sieht am Ende konkrete Folgen und kann danach in einer weiteren Runde Regierungsziele festlegen.  
**Ziel:** Ja, ich hab in den ersten Minuten schon gesehen, dass eine Entscheidung direkt sichtbar wirkt: Der Mindestlohn auf 15 Euro wurde durchgesetzt und das Spiel hat klar gezeigt, was sich dadurch ändert. Genau das wollte ich.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Begeistert (1) | Direkt einen konkreten Vorschlag wie „Mindestlohn auf 15 Euro“ gesehen, ohne suchen zu müssen. | [ansehen](murat/01-s.jpg) |
| 3 | Begeistert (1) | Der große Durchspielen-Button hat schnell klar gemacht, was zu tun ist. | [ansehen](murat/03-s.jpg) |
| 5 | Begeistert (1) | Der Koalitionsausschuss hat den Plan schon angenommen, das wirkte zügig und greifbar. | [ansehen](murat/05-s.jpg) |
| 8 | Begeistert (1) | Im Bundestag stand schon 629 Ja-Stimmen und dann direkt „Beschlossen nach 5 Monaten“. | [ansehen](murat/08-s.jpg) |
| 9 | Begeistert (1) | Das Ergebnis war sofort sichtbar: Mindestlohn rauf, plus Zahlen und Effekte dazu. | [ansehen](murat/09-s.jpg) |
| 13 | Festgefahren (2) | Die Ziele und der Startknopf waren nicht sofort im Blick, ich musste nochmal runter scrollen. | [ansehen](murat/13-s.jpg) |
| 15 | Verwirrt (2) | Die Erklärung und die Detailstufe kamen nochmal vor dem eigentlichen Spiel, obwohl ich schon loslegen wollte. | [ansehen](murat/15-s.jpg) |
| 16 | Gelangweilt (2) | Das Tutorial stand noch im Weg, obwohl ich jetzt einfach spielen wollte. | [ansehen](murat/16-s.jpg) |

Wünsche:
- Den ersten Spielstart noch schneller machen, damit man ohne Tutorial-Umweg direkt eine Entscheidung trifft.
- Die wichtigsten Ziele und den Startknopf noch früher und immer sichtbar anzeigen.
- Mehr sofort sichtbare Folgen jeder Entscheidung zeigen, nicht erst nach mehreren Zwischenschritten.
- Das Tutorial kürzer und optionaler machen, damit man nicht aus dem Flow fällt.
- Für Handyspielerei Buttons größer und klarer machen, damit man mit einer Hand schneller durchkommt.

### Gisela, 68, Rentnerin und Gelegenheitswählerin

> „Ich wollte einfach verstehen, warum die sich da oben nie einigen, und was aus so einer Idee am Ende wird. Das war schon interessant, weil man sieht, wer mitzieht und wer nicht.“

Ich habe erst mal meine Sorge um Rente und Pflege eingegeben und mir dann Schritt für Schritt angesehen, wie daraus im Spiel ein politischer Vorschlag wird. Am meisten geholfen hat, dass ich sehen konnte, was die Parteien daraus machen und wie sich das durch den Bundestag zieht. Etwas hakelig war nur das Warten am Anfang und dass ich erst scrollen musste, bis ich die anderen Möglichkeiten und den weiteren Verlauf richtig gesehen habe.

**Verstanden:** Es geht darum, eine eigene politische Idee einzubringen und dann nachzuvollziehen, wie daraus je nach Parteien, Tauschgeschäften und Mehrheiten ein echter Gesetzesweg wird. Ich habe verstanden, dass Politik hier nicht nur aus einer schönen Forderung besteht, sondern daraus, wer was dafür hergibt und ob es im Bundestag am Ende Mehrheiten gibt.  
**Ziel:** Ja, ich wollte verstehen, was mit meinem Thema Rente und Pflege passiert und warum das so kompliziert ist. Das habe ich erreicht, weil ich den Weg bis zum Beschluss verfolgen konnte und gesehen habe, welche Parteien mitgehen und welche eigene Wege gehen.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Wunsch (1) | Ich habe meine Sorge um sichere Rente und bezahlbare Pflege direkt als eigene Idee eingegeben. | [ansehen](gisela/01-s.jpg) |
| 3 | Verwirrt (2) | Am Anfang war nicht sofort klar, wann ich etwas drücken soll; ich musste erst warten, bis die Idee gelesen wurde. | [ansehen](gisela/03-s.jpg) |
| 5 | Begeistert (1) | Die Erklärung mit dem empfohlenen Weg und dem Tauschgeschäft hat mein Interesse geweckt, weil ich sehen wollte, wie das politisch läuft. | [ansehen](gisela/05-s.jpg) |
| 6 | Festgefahren (2) | Ich musste nach unten scrollen, um die anderen Möglichkeiten zu sehen; das war nicht gleich auf einen Blick verständlich. | [ansehen](gisela/06-s.jpg) |
| 7 | Begeistert (1) | Den Tauschweg auszuprobieren war spannend, weil ich wissen wollte, ob so etwas wirklich durchgeht. | [ansehen](gisela/07-s.jpg) |
| 9 | Begeistert (1) | Als ich gesehen habe, dass die SPD beim Pflegegeld und bei den Verteidigungsausgaben etwas ändern will, wurde es konkret und nachvollziehbar. | [ansehen](gisela/09-s.jpg) |
| 10 | Wunsch (1) | Ich wollte unbedingt sehen, ob der Bundestag am Ende mitzieht, also den weiteren Gesetzesweg verfolgen. | [ansehen](gisela/10-s.jpg) |
| 12 | Begeistert (1) | Dass der Pflege-Entwurf im Bundestag angenommen wurde, gab mir das Gefühl, dass ich wirklich ein Ergebnis gesehen habe. | [ansehen](gisela/12-s.jpg) |

Wünsche:
- Den Anfang noch klarer machen, damit ich sofort weiß, wann ich klicken darf und was gerade passiert.
- Die wichtigen Auswahlmöglichkeiten besser sichtbar zeigen, ohne dass ich erst scrollen muss.
- Noch einfacher erklären, was ein Tauschgeschäft politisch bedeutet, am besten mit einem kurzen Beispiel.
- Den Weg vom Vorschlag bis zum Beschluss noch übersichtlicher als Zeitlinie zeigen.
- Weniger Fachworte oder sie gleich kurz in einfachen Worten erklären.

### Jonas, 23, Strategiespieler

> „Das Spiel hat meine Idee nicht einfach abgebügelt, das fand ich stark. Aber ich will nicht durch Pop-ups und Ladepausen kämpfen, ich will sofort sehen, was mein politischer Hebel wirklich auslöst.“

Ich habe direkt mit einer eigenen Provokation gestartet und wollte testen, ob das Spiel auf eine echte Oppositionsidee reagiert: Wahlalter 14 und Bürgerversammlung per Los. Das Trug am Anfang schon halbwegs, weil die Idee sauber übersetzt und parlamentarisch durchgezogen wurde, aber es hakte immer wieder an Ladezuständen, Tutorial-Overlays und daran, dass ich viel klicken musste, bevor ich an echte Stellschrauben kam.

**Verstanden:** Für mich ist das ein Politikspiel, in dem man nicht nur eine Regierung zusammenklickt, sondern konkrete Forderungen formuliert, in prüfbare Ziele übersetzt und dann mit echten Mehrheitsverhältnissen, Fraktionen und Nebenwirkungen umsetzt. Es geht darum, ob politische Ideen im System durch Parlament, Kompromiss und Timing wirklich Folgen haben.  
**Ziel:** Teilweise, aber nicht vollständig: Ich wollte die ganze Partie spielen, gern aus der Opposition heraus mit Grünen oder Linken, und prüfen, ob man dort wirklich etwas bewirken kann. Bis zum Ende der Sitzung habe ich vor allem die Struktur getestet und bin dann in die Regierungsarbeit gestartet, statt eine komplette Oppositionspartie mit echten Langzeitfolgen zu spielen.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Begeistert (1) | Direkt eigene Idee eingegeben statt Standardvorschlag: Wahlalter 14 plus Bürgerversammlung per Los. | [ansehen](jonas/01-s.jpg) |
| 3 | Festgefahren (2) | Der Button 'Idee lesen lassen' reagiert nicht, weil der Ladezustand noch läuft. | [ansehen](jonas/03-s.jpg) |
| 10 | Begeistert (1) | Die Idee wird in ein Modell übersetzt; das Spiel wirkt erstmal ehrlich und systemisch statt nur kosmetisch. | [ansehen](jonas/10-s.jpg) |
| 15 | Begeistert (1) | Der Gesetzentwurf läuft durch den Bundestag und zeigt messbare Effekte auf SPD, CDU/CSU und Koalitionsstabilität. | [ansehen](jonas/15-s.jpg) |
| 16 | Wunsch (1) | Ich will die Zahlen hinter dem Verteidigungsausgaben-Feld sehen; das wirkt wie eine echte Nebenwirkung, die ich verstehen will. | [ansehen](jonas/16-s.jpg) |
| 21 | Festgefahren (2) | Die Übersetzung des eigenen Ziels hängt noch im Ladevorgang, bevor ich überhaupt damit arbeiten kann. | [ansehen](jonas/21-s.jpg) |
| 26 | Gelangweilt (2) | Das Tutorial blockiert den Zugriff auf die eigentliche Monatsansicht und zieht sich über mehrere Schritte. | [ansehen](jonas/26-s.jpg) |
| 32 | Wunsch (1) | Endlich im Spielstand mit freien Aufträgen und Fraktionssteuerung; jetzt will ich echte politische Stellschrauben anfassen. | [ansehen](jonas/32-s.jpg) |

Wünsche:
- Tutorial stark verkürzen oder als überspringbaren Schnellmodus anbieten, damit ich schneller zu den politischen Hebeln komme.
- Mehr direkte Rückmeldung geben, wenn eine eigene Idee in ein Spielziel übersetzt wird: was genau ändert sich, wer blockiert, was kostet es?
- Oppositionsspiel stärker ausbauen: klare Werkzeuge für Druck, Anträge, Medienwirkung und Koalitionszerstörung statt nur Regierungslogik.
- Lade- und Übergangsphasen glatter machen; die Wartebilder bremsen das taktische Gefühl aus.
- Mehr sichtbare Ketten von Ursache und Wirkung bei Entscheidungen, damit ich nachvollziehen kann, warum sich Mehrheiten, Werte und Fraktionsstimmung ändern.

### Selin, 34, Oppositionspolitikerin

> „Ich wollte die Regierung vor mir hertreiben, nicht drei Mal auf „Weiter“ klicken, bis ich an den eigentlichen Konflikt komme. Wenn dann aber die Vermögensteuer wirklich an der Koalition kratzt, ist das genau der Moment, der Spaß macht.“

Ich bin ziemlich direkt in die Oppositionsrolle gegangen: erst Grünen gewählt, dann ein Wohnen-Ziel genommen und vor allem die Vermögensteuer als Hebel gesucht. Am Anfang wirkte es so, als könnte ich wirklich an der Regierung ziehen, aber dann hing ich lange in Erklärfenstern und Rundgang-Hinweisen fest, und der eigentliche Druck auf die Koalition kam nur teilweise sichtbar durch. Spannend war, dass der Antrag tatsächlich Konflikt und Reaktionen auslöste, aber ich musste zu viel scrollen und mich durch Tutorials kämpfen, bevor ich das überhaupt sauber sehen konnte.

**Verstanden:** Das Spiel ist für mich ein Politiksimulator, in dem man als Opposition mit Themen, Anträgen, Debatten, Tauschgeschäften und Parteiintrigen versucht, Mehrheiten zu verschieben oder die Regierung unter Druck zu setzen. Ich habe verstanden: Es geht nicht nur um Abstimmungen, sondern darum, sichtbar Folgen auszulösen – in der Koalition, im Parlament und vielleicht sogar bis zum Bruch.  
**Ziel:** Nicht ganz. Ich wollte als Oppositionspartei die Regierung spürbar unter Druck setzen und sehen, ob meine Züge mehr bewegen als nur interne Parteisachen. Das ist ansatzweise gelungen, weil die Vermögensteuer als Konfliktpunkt auftauchte und Folgen bei den Grünen sichtbar wurden, aber ich kam zu oft in Tutorials, Monatsmasken und Scrollerei fest und habe den eigentlichen politischen Hebel nicht durchgehend selbst bestimmen können.

| # | Moment | | Screenshot |
|---|---|---|---|
| 8 | Wunsch (1) | Ich habe bewusst das Thema Wohnen genommen, weil ich einen politischen Hebel wollte, der die Regierung tatsächlich nervös machen kann. | [ansehen](selin/08-s.jpg) |
| 12 | Festgefahren (3) | Mehrere Hinweis-Popups und Rundgang-Fenster haben mich aus dem Spielfluss gezogen, bevor ich überhaupt an die eigentliche Oppositionsarbeit kam. | [ansehen](selin/12-s.jpg) |
| 16 | Fehler (2) | Der erste Versuch mit der Vermögensteuer hakte beim Klick auf die konkrete Formulierung; das wirkte kurz sperrig und unklar. | [ansehen](selin/16-s.jpg) |
| 22 | Begeistert (1) | Als ich sah, dass die Vermögensteuer als Tauschgeschäft und Konfliktpunkt mitliefert, hatte ich zum ersten Mal das Gefühl: Jetzt greife ich wirklich in die Koalition ein. | [ansehen](selin/22-s.jpg) |
| 27 | Begeistert (1) | Die Abstimmung mit den Optionen gegenhalten, freigeben oder mit den Linken zustimmen war genau der Moment, in dem das Spiel politisch interessant wurde. | [ansehen](selin/27-s.jpg) |
| 28 | Wunsch (1) | Ich wollte nach dem gescheiterten Antrag sofort sehen, was das für die Regierung und die Parteilinie bedeutet, statt in den Monatsfluss zurückzufallen. | [ansehen](selin/28-s.jpg) |
| 32 | Begeistert (2) | Die Monatsbilanz mit Verlusten bei den Grünen zeigte, dass mein Zug nicht folgenlos war – das war der erste sichtbare politische Rückschlag im Spiel. | [ansehen](selin/32-s.jpg) |
| 36 | Festgefahren (2) | Gegen Ende war ich wieder am Scrollen und suchte den nächsten Hebel; da wurde klar, dass die eigentlichen Züge zu versteckt liegen. | [ansehen](selin/36-s.jpg) |

Wünsche:
- Tutorials und Rundgang-Hinweise deutlich kürzen oder in ein einziges, überspringbares Einstiegsfenster packen.
- Die Folgen eines Oppositionszugs sofort sichtbarer machen: Was kippt in der Koalition, was ändert sich in Umfragen, wer gerät unter Druck?
- Den nächsten politischen Hebel stärker hervorheben, damit man nicht so viel scrollen muss, um von der Übersicht zur Entscheidung zu kommen.
- Mehr direkte Rückmeldung nach Abstimmungen und Tauschgeschäften: kurz, klar und sichtbar auf Regierungsebene.
- Opposition sollte sich noch mehr wie ein Werkzeugkasten anfühlen, nicht wie ein Monatskalender mit viel Erklärung dazwischen.

## Technische Fehler

Keine Seitenfehler, Konsolenfehler oder Serverfehler (5xx).

## Für now.md und das Backlog

- **Einstieg bremst mit Tutorial, Rundgang und Scrollen den ersten Spielzug aus** (katrin, murat, gisela, jonas, selin; Abbruchgrund): Ein kurzes, überspringbares Startfenster bauen und den ersten entscheidenden Bildschirm direkt spielbereit machen: Ziele, Startknopf und der nächste politische Hebel müssen sofort sichtbar sein; Rundgang-Hinweise und Tutorialschritte erst optional danach.
- **Klicks und Ladezustände geben zu wenig sichtbares Feedback** (jonas, gisela, lena, selin; Abbruchgrund): Jeden Interaktionsschritt mit sofortigem sichtbarem Feedback bestätigen: Klickzustand, Ladezustand und ein klarer Hinweis, dass die Aktion angenommen wurde. Aufklappbare Bereiche sichtbarer markieren und bei Wartephasen eine eindeutige Zwischenanzeige zeigen.
- **Eigene Idee wird zu abstrakt übersetzt; Wirkung und Tauschlogik bleiben zu wenig erklärt** (lena, katrin, jonas, gisela; deutlich): Bei der Übersetzung eigener Ziele direkt daneben eine kurze Erklärung anzeigen: Was wird getauscht, warum ist es nötig, welche messbaren Folgen hat es, und wo stehen die relevanten Zahlen. Die Ziel-Übersetzung vollständig ohne Scrollen zeigen.
- **Vergleich 'mit deiner Idee' vs. 'ohne' ist zu unscheinbar, wenn sich Werte kaum sichtbar ändern** (lena; deutlich): Den Vergleich visuell stärker trennen: Änderungen farbig markieren oder eine klare Mini-Zusammenfassung ergänzen, die ausdrücklich sagt, was sich durch die Idee verändert hat und was gleich geblieben ist.
- **Blockaden werden politisch zwar sauber, aber für den Moment nicht schnell genug lesbar** (katrin, selin, lena; deutlich): Bei jeder Blockade oder Zustimmung sofort einen klaren Ort und Grund anzeigen, zum Beispiel direkt am Status: Koalition, Bundestag, Bundesrat, Verfassung oder Fachzuständigkeit. Dazu eine kurze Ein-Zeilen-Zusammenfassung, was der Schritt politisch bedeutet.
