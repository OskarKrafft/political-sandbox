# KI-Playtest mit Personas – 2026-12-22

Build `cad0ce1` · Persona-Modell `gpt-5.4-mini (low)` · Seed 42 · Game Master live · 390×844 (Handy)

Kosten: 0,63 $ (Personas 0,47 $, Game Master 0,16 $) · Limit 1,50 $

> Simulierte Spieler, kein beobachteter Playtest (Vision 11.5, Lücke G47): Die Personas finden Reibung – Wortlaut, Sackgassen, Wartezeiten, Fachsprache. Ob Menschen das Spiel verstehen und mögen, zeigen nur Menschen.

## Auf einen Blick

| Persona | Aktionen | Spielzeit | Ende | Wiederkommen | Ziel erreicht | Modell-Tokens | Kosten |
|---|---|---|---|---|---|---|---|
| Lena, 17, Schülerin | 13 | 4,0 min | aufgehört | 5/10 | nein | 36.279 | 0,04 $ |
| Dr. Katrin Weiß, 46, Haushaltsexpertin | 24 | 12,6 min | aufgehört | 7/10 | ja | 74.643 | 0,08 $ |
| Murat, 29, ungeduldiger Handy-Spieler | 16 | 2,7 min | Limit | 5/10 | nein | 43.862 | 0,05 $ |
| Gisela, 68, Rentnerin und Gelegenheitswählerin | 22 | 14,7 min | Limit | 6/10 | nein | 58.883 | 0,06 $ |
| Jonas, 23, Strategiespieler | 31 | 8,4 min | aufgehört | – | – | 92.709 | 0,10 $ |
| Selin, 34, Oppositionspolitikerin | 36 | 16,6 min | Limit | 6/10 | nein | 110.006 | 0,12 $ |

## Die wichtigsten Befunde

### 1. Frühe Totalsperre im Koalitionsausschuss ohne genug Vorwarnung
*Festgefahren · Abbruchgrund · lena, murat, gisela*

Auf dem Bildschirm steht früh schon, dass der Entwurf im Koalitionsausschuss scheitert, während die relevanten nächsten Buttons schon grau oder blockiert sind. Beispiele: „dein Entwurf würde heute scheitern“, „Scheitert im Koalitionsausschuss“, „CDU/CSU sagt Nein“. Das kommt für mehrere Personen zu abrupt und fühlt sich wie eine frühe Sackgasse an.

**Vorschlag:** Vor dem Blockieren klarer anzeigen, woran es hängt: direkt auf dem Koalitionsausschuss-Screen kurz in einfachen Worten nennen, wer dagegen ist und warum. Außerdem erst dann auf „scheitert“ wechseln, wenn der Spieler die Ursache gesehen hat, statt die Blockade schon vor dem eigentlichen Verhandeln zu markieren.

- Lena #13: „Mist, das ist jetzt komplett festgefahren. Ich will eigentlich wissen, wie man das noch retten kann, aber gerade geht nichts mehr.“ [Screenshot](lena/13-s.jpg)
- Lena #12: „Okay, das hängt an genau diesem einen Punkt. Ich schmeiß die Vermögensteuer raus und versuch es nur mit Deutschlandticket und Wärmewende.“ [Screenshot](lena/12-s.jpg)
- Murat #5: „Dann ist das Ding gerade direkt tot. Ich klick jetzt auf den Block, vielleicht kann ich die Leute doch noch irgendwie drehen.“ [Screenshot](murat/05-s.jpg)
- Murat #6: „Na toll, das knallt sofort gegen die Wand. Ich klick jetzt da drauf, wo der Streit sitzt, sonst ist das nur Gelaber.“ [Screenshot](murat/06-s.jpg)
- Gisela #6: „Na, dann ist das ja gleich abgeblockt. Ich schaue mal, ob ich das kleiner oder vernünftiger machen kann, damit es überhaupt durchkommt.“ [Screenshot](gisela/06-s.jpg)

### 2. Erster Tipp auf „Abstimmen lassen“ wirkt oft wie kein Feedback
*Verwirrt · Abbruchgrund · lena, katrin, murat*

Mehrere Personen tippen direkt auf „Abstimmen lassen“, bekommen aber zunächst kein sichtbares Ergebnis. Das wirkt so, als ob das Spiel nicht reagiert oder man den Button nochmal drücken müsse.

**Vorschlag:** Nach dem ersten Tipp sofort eine sichtbare Rückmeldung geben: Button kurz in „wird geprüft“ wechseln oder direkt den nächsten Schritt einblenden. Kein stilles Warten ohne sichtbare Reaktion.

- Lena #1: „Cool, ich will direkt sehen, ob das durchgeht oder wieder an den Parteien scheitert.“ [Screenshot](lena/01-s.jpg)
- Lena #2: „Okay, dann nochmal direkt da drauf — ich will endlich das Ergebnis sehen.“ [Screenshot](lena/02-s.jpg)
- Dr. Katrin Weiß #1: „Ich schaue mir erst an, ob das Modell sauber reagiert. Bei der Vermögensteuer ist die Frage ja sofort: Mehrheit, Koalition und später wohl Bundesrat beziehungsweise Verfassungsrahmen – mal sehen, wie weit das Spiel das abbildet.“ [Screenshot](katrin/01-s.jpg)
- Murat #1: „Sieht direkt nach Politik-Puzzle aus, ohne großes Gelaber. Ich will jetzt einfach sehen, ob das Ding was ausspuckt.“ [Screenshot](murat/01-s.jpg)
- Murat #2: „Okay, dann hau ich nochmal auf den Abstimmen-Knopf. Wenn da jetzt endlich was passiert, bleib ich dran.“ [Screenshot](murat/02-s.jpg)

### 3. Weiterkommen und nächste Schritte sind zu oft unsichtbar oder ausgegraut
*Festgefahren · Abbruchgrund · lena, katrin, gisela, selin, jonas*

Der nächste sinnvolle Schritt ist nicht klar sichtbar: Buttons sind grau, ein Weiter-Button fehlt zeitweise, oder ein Eingabefeld ist da, aber der Absenden-Knopf nicht sichtbar. Dadurch hängen Leute fest, obwohl sie weiterspielen wollen.

**Vorschlag:** Den jeweils nächsten Aktionsknopf immer sichtbar und eindeutig benennen. Ausgegraute Buttons mit kurzer Begründung versehen und bei Texteingaben den Absenden-/Bestätigungsweg direkt im sichtbaren Bereich platzieren.

- Lena #13: „Mist, das ist jetzt komplett festgefahren. Ich will eigentlich wissen, wie man das noch retten kann, aber gerade geht nichts mehr.“ [Screenshot](lena/13-s.jpg)
- Dr. Katrin Weiß #15: „Das wirkt erstmal koalitionslogisch sauber: Die Union bleibt bei ihrem Nein, und die kleinen Effekte sind nachvollziehbar. Ich gehe weiter zur nächsten Entscheidung, um zu sehen, ob das Spiel den Verfahrensweg noch sauber hält.“ [Screenshot](katrin/15-s.jpg)
- Gisela #10: „Na gut, dann schaue ich, wie es weitergeht. Ich will sehen, ob sich da noch etwas zum Guten bewegt.“ [Screenshot](gisela/10-s.jpg)
- Selin #17: „Genau das ist mein Hebel: Wenn der Antrag die Koalition nervös macht, will ich das jetzt ausspielen und nicht nur auf dem Papier haben.“ [Screenshot](selin/17-s.jpg)
- Jonas #29: „Das ist gerade etwas hakelig. Wenn mein eigener Vorschlag schon drinsteht, will ich erstmal sehen, ob ich mit einem Scrollen den eigentlichen Bestätigungs- oder Auswahlknopf wiederbekomme.“ [Screenshot](jonas/29-s.jpg)

### 4. Zugeständnisse und Preise sind zu schwer lesbar, bevor man weiterspielt
*Wunsch · deutlich · lena, murat, gisela*

Mehrere Personen müssen erst lange probieren oder Zugeständnisse dazunehmen, damit überhaupt etwas möglich wird. Das wirkt zäh, weil nicht klar ist, welche Gegenleistung reicht und welche nur Punkte kostet.

**Vorschlag:** Bei jedem Angebot kurz und direkt anzeigen, was das Zugeständnis politisch bewirkt: reicht es, öffnet es den Weg, oder kostet es nur Punkte. Zusätzlich eine klare, knappe Einschätzung geben, welche Variante am ehesten weiterführt.

- Lena #12: „Okay, das hängt an genau diesem einen Punkt. Ich schmeiß die Vermögensteuer raus und versuch es nur mit Deutschlandticket und Wärmewende.“ [Screenshot](lena/12-s.jpg)
- Lena #6: „Okay, das geht gerade direkt gegen die Wand. Ich will jetzt sehen, ob ich da irgendwie noch was drehen kann.“ [Screenshot](lena/06-s.jpg)
- Murat #8: „Okay, da muss ich wohl erst was dazulegen. Ich klick jetzt einfach auf den Plus bei dem Preis, dann sehe ich sofort, ob das was bringt.“ [Screenshot](murat/08-s.jpg)
- Gisela #7: „Wenn das nur wenig kostet, nehme ich lieber das kleinere Übel. Ich will ja, dass es überhaupt durchkommt.“ [Screenshot](gisela/07-s.jpg)

### 5. Politische Wirkung ist anfangs da, verschwindet aber zu schnell in der Abfolge
*Begeistert · deutlich · katrin, murat, selin, gisela*

Wenn das Spiel politische Zusammenhänge sichtbar macht, kommt das sehr gut an: klare Ablehnung der CDU/CSU, Mehrheit im Bundestag vs. Blockade im Koalitionsausschuss, konkrete Zahlen wie 1,15 oder 413 Ja. Danach geht diese Wirkung aber teilweise in mehreren Schritten oder Monatsmeldungen wieder verloren.

**Vorschlag:** Die unmittelbare Folge eines Zuges direkt nach der Aktion zeigen, nicht erst später in einer entfernten Auswertung. Jede wichtige Entscheidung sollte sofort mit Ergebnis, Ursache und Folge verknüpft werden.

- Dr. Katrin Weiß #5: „Das ist politisch plausibel: Eine Wiedereinführung der Vermögensteuer wäre für die Union erst einmal eine rote Linie. Ich teste, ob das Spiel bei weniger Härte sofort eine realistischere Mehrheit findet.“ [Screenshot](katrin/05-s.jpg)
- Dr. Katrin Weiß #6: „Das passt erst einmal: Gesetzgebung hängt nicht am Parlament, sondern an der Koalition. Ich probiere jetzt ein realistisches Preisangebot – wenn das Modell sauber ist, sollte sich daran zeigen, ob es den Engpass wirklich versteht.“ [Screenshot](katrin/06-s.jpg)
- Dr. Katrin Weiß #19: „Die Koalitionsblockade wirkt bisher plausibel, aber ich will die Herleitung sehen — gerade, ob die Festigkeit und der Abschlag sauber begründet sind.“ [Screenshot](katrin/19-s.jpg)
- Murat #3: „Perfekt, sowas interessiert mich sofort. Ich nehm was mit Wumms, damit ich sehe, ob da gleich was abgeht.“ [Screenshot](murat/03-s.jpg)
- Murat #10: „Wenn das jetzt was startet, bleib ich dran. Sonst ist das hier nur rumgeklicke.“ [Screenshot](murat/10-s.jpg)
- Selin #11: „Genau sowas will ich: nicht nur zugucken, sondern der Koalition und der SPD zeigen, dass es links daneben noch was gibt. Ein gemeinsamer Auftritt mit der Linken ist ein Signal, damit die Regierung merkt, dass sie Druck bekommt.“ [Screenshot](selin/11-s.jpg)
- Selin #13: „Genau dafür bin ich hier: Wenn ich Druck machen will, dann nicht nur symbolisch. Ich will sehen, ob ein Spaltantrag die Koalition wirklich wackeln lässt.“ [Screenshot](selin/13-s.jpg)
- Gisela #19: „Ach, das sieht ja schon gut aus. Dann will ich jetzt sehen, was passiert, wenn ich das durchspiele.“ [Screenshot](gisela/19-s.jpg)

### 6. Parteitag-, Redeliste- und Änderungsantragswege sind schwer bedienbar
*Fehler · deutlich · selin, katrin*

In den parteiinternen Szenen laufen Klicks ins Leere, timeouten oder sind nicht klar als nächster Schritt lesbar. Auch die Redeliste mit mehreren Namen ist interessant, aber der Weg zur Abstimmung oder Bindung ist nicht sauber nachvollziehbar.

**Vorschlag:** Parteitag- und Änderungsantragsszenen interaktiver und eindeutiger machen: jeden Schritt mit sichtbarer Rückmeldung versehen und klar anzeigen, wie man von Redeliste zu Abstimmung kommt.

- Selin #25: „Das ist endlich kein reines Zuschauen mehr: Wenn die Basis mir die Hände bindet, will ich wissen, wie hart dieser Beschluss wirklich wird. Ich klicke auf die Änderungsantrags-Stelle, damit ich sehe, was da konkret auf dem Spiel steht.“ [Screenshot](selin/25-s.jpg)
- Selin #28: „Jetzt will ich sehen, ob die Debatte wirklich Bewegung macht und ob sich der Beschluss noch drehen lässt. Wenn da was kippt, bleibe ich dran.“ [Screenshot](selin/28-s.jpg)
- Selin #36: „Gut, dann will ich jetzt sehen, ob aus der Debatte wirklich eine bindende Linie wird oder ob das nur Theater bleibt. Ich gehe einen Schritt weiter in die Sache.“ [Screenshot](selin/36-s.jpg)
- Dr. Katrin Weiß #21: „Ich brauche hier gerade keine Notiz, ich will zurück ins eigentliche Verfahren. Das Fenster ist okay, aber im Weg.“ [Screenshot](katrin/21-s.jpg)

### 7. Spiel erklärt Scheitern und Folgegründe erst zu spät oder zu abstrakt
*Verwirrt · deutlich · katrin, gisela, lena*

Einige Befunde zeigen, dass die Ursache für das Scheitern erst spät oder nur in Zahlen sichtbar wird. Das hilft zwar beim Verständnis, aber nicht früh genug, um den nächsten Zug sinnvoll zu planen.

**Vorschlag:** Nach jedem Schritt eine kurze Zusammenfassung einblenden: wer will was, wer blockiert, was hat der letzte Klick geändert. Die Zahlenansicht zusätzlich mit einer kurzen Erklärung der Herleitung versehen.

- Dr. Katrin Weiß #13: „Ich will mir die Herleitung der Werte ansehen, bevor ich weiterklicke. Gerade bei so einem gescheiterten Entwurf interessiert mich, ob das Modell die Ursachen sauber auseinanderzieht.“ [Screenshot](katrin/13-s.jpg)
- Dr. Katrin Weiß #19: „Die Koalitionsblockade wirkt bisher plausibel, aber ich will die Herleitung sehen — gerade, ob die Festigkeit und der Abschlag sauber begründet sind.“ [Screenshot](katrin/19-s.jpg)
- Gisela #21: „Das ist ja schon fast auf der Kippe. Ich will erst sehen, warum das so knapp ist, bevor ich weiterklicke.“ [Screenshot](gisela/21-s.jpg)
- Lena #13: „Mist, das ist jetzt komplett festgefahren. Ich will eigentlich wissen, wie man das noch retten kann, aber gerade geht nichts mehr.“ [Screenshot](lena/13-s.jpg)

## Was trägt

- Wenn politische Blockaden klar benannt werden, wirkt das sofort glaubwürdig und motivierend.
- Konkrete Zahlen wie Festigkeit, Prozentwerte oder Ja-Stimmen machen die Logik greifbar.
- Mehrere Personen schätzen es, wenn Bundestag, Bundesrat und Koalitionsausschuss als unterschiedliche Hürden sichtbar werden.
- Wenn eine Entscheidung direkt eine politische Folge auslöst, fühlt sich das nach echter Wirkung an.
- Opposition und innerparteilicher Druck kommen stark an, wenn die Kette aus Aktion, Reaktion und Folge sichtbar ist.

## Die Personas

### Lena, 17, Schülerin

> „Ich wollte einfach wissen: Geht das oder blockiert die Politik wieder alles? Das war ehrlich spannend, aber irgendwann hing ich nur noch fest und wusste nicht, wie ich es retten soll.“

Ich hab direkt erst mal auf "Abstimmen lassen" gedrückt, weil ich sofort sehen wollte, ob sowas wirklich durchgeht. Dann bin ich tiefer reingegangen, hab an den Zugeständnissen rumprobiert und gemerkt: Das Spiel zeigt schon ganz gut, woran es politisch hängt, aber es bremst einen auch ziemlich schnell aus, wenn man den falschen Punkt erwischt. Am Ende war ich festgefahren, weil der Koalitionsausschuss bei der Vermögensteuer dichtgemacht hat und ich nicht mehr sauber rauskam.

**Verstanden:** Man versucht in dem Spiel, politische Mehrheiten und Kompromisse so zu bauen, dass konkrete Dinge durchgehen. Dabei lernt man, dass nicht nur "die Politik" allgemein blockiert, sondern oft einzelne Parteien, Ausschüsse und rote Linien entscheiden, ob etwas klappt oder scheitert.  
**Ziel:** Nicht ganz. Ich wollte etwas für Klimaschutz und günstigeren Nahverkehr ändern und sehen, ob das durchgeht. Ich hab zwar das Thema Nahverkehr und Wärmewende reingebracht, aber am Ende ist der Entwurf im Koalitionsausschuss gescheitert und ich konnte ihn nicht mehr retten.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Begeistert (1) | Ich wollte sofort das Ergebnis sehen und hab direkt auf "Abstimmen lassen" gedrückt. | [ansehen](lena/01-s.jpg) |
| 2 | Verwirrt (1) | Nochmal auf "Abstimmen lassen" tippen, obwohl erst mal nichts passiert ist, wirkte kurz komisch. | [ansehen](lena/02-s.jpg) |
| 3 | Wunsch (1) | Ich hab gezielt nach etwas gesucht, das mich betrifft, also kostenloser Nahverkehr für Schüler und Azubis. | [ansehen](lena/03-s.jpg) |
| 6 | Wunsch (2) | Die Vermögensteuer ist direkt an der CDU/CSU hängen geblieben; da hab ich gemerkt, da gibt's echte rote Linien. | [ansehen](lena/06-s.jpg) |
| 8 | Begeistert (1) | Das Deutschlandticket auf null zu setzen fand ich gut, weil das genau in meine Richtung ging. | [ansehen](lena/08-s.jpg) |
| 10 | Begeistert (1) | Ich dachte kurz, jetzt ist es fertig und will endlich sehen, ob es durchgeht. | [ansehen](lena/10-s.jpg) |
| 12 | Festgefahren (3) | Als der Koalitionsausschuss wegen der Vermögensteuer gekippt ist, wollte ich noch alles auf Nahverkehr und Wärmewende umstellen. | [ansehen](lena/12-s.jpg) |
| 13 | Festgefahren (3) | Am Ende waren die Buttons grau und ich kam nicht mehr weiter; das war ziemlich frustrierend. | [ansehen](lena/13-s.jpg) |

Wünsche:
- Früher klarer zeigen, warum ein Vorschlag scheitert, statt dass man erst spät merkt, woran es hängt.
- Einen sichtbaren "Rückgängig"- oder "Neu ansetzen"-Knopf einbauen, wenn man sich festgefahren hat.
- Mehr direkte Rückmeldung bei Buttons: Nicht nur tippen, sondern sofort sagen, was sich geändert hat.
- Einfacher erklären, welche Zugeständnisse wirklich helfen und welche nur Punkte kosten.
- Nach einem Scheitern eine kurze Zusammenfassung geben: Wer war dagegen, warum, und was wäre der nächste sinnvolle Schritt?

### Dr. Katrin Weiß, 46, Haushaltsexpertin

> „Politisch war das nicht albern, sondern überwiegend sauber modelliert. Mich hat überzeugt, dass das Spiel nicht nur ein Ja/Nein ausspuckt, sondern den Koalitionsausschuss als eigentlichen Flaschenhals ernst nimmt.“

Ich habe vor allem geprüft, ob das Spiel die politischen Hürden bei Vermögensteuer und Schuldenbremse ernst nimmt. Das tat es überraschend oft plausibel: Die Koalitionslogik wurde sauber als Engpass gezeigt, und bei der Vermögensteuer war die rote Linie der CDU/CSU nachvollziehbar. Gelegentlich hakte es technisch etwas beim Weiterkommen und Scrollen, aber inhaltlich wirkte das Modell für mich meist stimmig.

**Verstanden:** Das Spiel ist eine politische Entscheidungs- und Verhandlungssimulation, in der man Reformen wie Vermögensteuer oder Änderungen an der Schuldenbremse durch Koalition, Parlament und weitere Hürden bringt. Entscheidend ist nicht nur die Mehrheitsfrage, sondern ob die Reform an Koalitionslinien, Verfassungsgrenzen, Bundesrat und politischen Gegenleistungen plausibel scheitert oder durchkommt.  
**Ziel:** Ja, mein Ziel war im Kern erreicht: Ich konnte prüfen, ob das Spiel politische Ursachen nachvollziehbar abbildet. Besonders bei der Vermögensteuer war das Modell glaubwürdig, weil es die Blockade im Koalitionsausschuss klar und begründet gezeigt hat; auch die Schuldenbremse wurde als echte politische Verhandlungsfrage sichtbar.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Verwirrt (2) | Der erste Klick auf „Abstimmen lassen“ wirkte, als passiere nichts. Da wusste ich kurz nicht, ob das Spiel sauber reagiert oder ob ich noch einmal tippen muss. | [ansehen](katrin/01-s.jpg) |
| 5 | Begeistert (1) | Die Vermögensteuer scheiterte zunächst klar an der CDU/CSU im Koalitionsausschuss. Das war politisch sofort nachvollziehbar und genau die Art von Reaktion, die ich testen wollte. | [ansehen](katrin/05-s.jpg) |
| 6 | Begeistert (1) | Das Spiel zeigte klar, dass Bundestag und Bundesrat Mehrheiten haben können, der Koalitionsausschuss aber trotzdem blockiert. Das ist ein wichtiger Unterschied, den viele Spiele unterschlagen. | [ansehen](katrin/06-s.jpg) |
| 13 | Wunsch (2) | Ich wollte die Herleitung der Festigkeit sehen, weil ich wissen wollte, ob das Spiel die Ursache für das Scheitern transparent macht. Diese Zahlenansicht war für mich zentral, weil sie die Logik hinter dem Scheitern erklären sollte. | [ansehen](katrin/13-s.jpg) |
| 15 | Festgefahren (2) | Ein Weiter-Button war zeitweise nicht sichtbar und ein Tipp führte zu keinem klaren Fortschritt. Das war eher ein Bedienproblem als ein inhaltliches, aber es bremst den Ablauf. | [ansehen](katrin/15-s.jpg) |
| 19 | Begeistert (1) | Die Anzeige der Festigkeit 1,15 und der Gegenentwurf mit 0,75 Prozent Steuersatz machten den Konflikt greifbar. Da war für mich erkennbar, warum das Modell die Reform nicht einfach durchwinkt. | [ansehen](katrin/19-s.jpg) |
| 21 | Fehler (2) | Das Playtest-Notizfenster lag über dem Spiel und war im Weg. Das ist kein inhaltlicher Fehler, aber für das Testen störend. | [ansehen](katrin/21-s.jpg) |
| 24 | Begeistert (1) | Am Ende war die Auswertung zur Vermögensteuer sauber und die Folgen für SPD, CDU/CSU und Koalitionsstabilität wurden nachvollziehbar angezeigt. Genau so wollte ich das prüfen. | [ansehen](katrin/24-s.jpg) |

Wünsche:
- Die Begründungstexte noch etwas deutlicher zwischen Koalitionsblockade, Parlamentsmehrheit und Verfassungsfragen trennen.
- Den Weiter-Button und die Entscheidungsbuttons besser sichtbar machen, damit man nicht an der Bedienung hängenbleibt.
- Mehr direkte Hinweise einbauen, warum ein Vorhaben trotz Mehrheit im Bundestag scheitert, zum Beispiel am Koalitionsausschuss oder Bundesrat.
- Die Zahlenansicht zur 'Festigkeit' etwas erklärender machen, damit klarer wird, woraus der Wert entsteht.
- Das Notizfenster weniger invasiv gestalten, damit es beim Testen nicht über den eigentlichen Ablauf rutscht.

### Murat, 29, ungeduldiger Handy-Spieler

> „Ich will nicht erst zehnmal auf denselben Button hauen, nur damit überhaupt was passiert. Wenn meine Entscheidung direkt sichtbar was ändert, bleib ich dran – sonst ist das für mich nur Politik-Geklicke.“

Ich hab direkt rumgeklickt, weil ich schnell sehen wollte, ob da was passiert. Die ersten zwei Minuten haben noch gezogen, weil ich sofort Entscheidungen gesehen hab und die Folge davon direkt sichtbar war, aber danach hing ich viel im Koalitionskram und bei Sachen, die sofort scheitern. Tragen tut das Spiel, wenn man direkt merkt: meine Wahl verändert den Weg; haken tut es, wenn es zu früh nur Nein und Scheitern zeigt und ich erstmal rumprobieren muss, bis überhaupt ein Deal möglich ist.

**Verstanden:** Man baut als Spieler politische Mehrheiten und versucht, mit Parteien und Zugeständnissen einen Entwurf durchzubringen. Jede Forderung hat einen Preis, und wenn die Partner nicht zustimmen, scheitert es im Koalitionsausschuss oder bei der Abstimmung.  
**Ziel:** Nicht wirklich. Ich wollte in ein paar Minuten sehen, ob das Spiel Spaß macht und ob man sichtbar etwas gewinnen oder durchbringen kann. Ich hab zwar verstanden, wie es läuft, aber am Ende bin ich bei 'Abgebrochen' gelandet und hatte mehr blockierte Versuche als ein klares Erfolgserlebnis.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Wunsch (2) | Ich wollte sofort wissen, ob das Spiel überhaupt was ausspuckt, und hab auf 'Abstimmen lassen' getippt. | [ansehen](murat/01-s.jpg) |
| 2 | Begeistert (1) | Nach dem zweiten Tipp kam endlich ein neuer Bildschirm mit einer konkreten politischen Frage – da war ich kurz dran. | [ansehen](murat/02-s.jpg) |
| 3 | Begeistert (1) | Die Auswahl 'Mindestlohn auf 15 Euro' hat mich direkt gepackt, weil das greifbar war und nach echter Wirkung aussah. | [ansehen](murat/03-s.jpg) |
| 5 | Festgefahren (3) | Die Vermögensteuer war sofort im Koalitionsausschuss tot; das fühlte sich an, als wäre das Spiel direkt auf Blockade gestellt. | [ansehen](murat/05-s.jpg) |
| 8 | Festgefahren (2) | Ich musste erst Zugeständnisse dazunehmen, damit überhaupt irgendwas möglich wird – das wirkte erstmal zäh. | [ansehen](murat/08-s.jpg) |
| 10 | Begeistert (1) | Als 'Einbringen' endlich da war, hatte ich das Gefühl, jetzt passiert wenigstens ein echter Schritt. | [ansehen](murat/10-s.jpg) |
| 12 | Verwirrt (2) | Beim Gespräch mit der CDU/CSU kam wieder kein Kompromiss raus; da hab ich gemerkt, dass ich viel Zeit in Ablehnungen stecke. | [ansehen](murat/12-s.jpg) |
| 16 | Festgefahren (2) | Die Auswertung war am Ende okay, aber ich war schon eher im 'jetzt erklär’s mir wenigstens' als im Spielmodus. | [ansehen](murat/16-s.jpg) |

Wünsche:
- Schneller zeigen, dass eine Entscheidung wirklich etwas verändert, am besten schon bei der ersten Wahl.
- Weniger sofortige Totalsperren am Anfang, damit man nicht direkt in 'scheitert' reinläuft.
- Die Preise/Zugeständnisse klarer und schneller verständlich machen, damit ich nicht so viel rumprobieren muss.
- Mehr sichtbare Zwischen-Erfolge einbauen, bevor der Koalitionsausschuss alles blockiert.
- Buttons und nächste Schritte eindeutiger machen, damit ich nicht erst suchen muss, wie ich weiterkomme.

### Gisela, 68, Rentnerin und Gelegenheitswählerin

> „Ich will ja nicht nur drücken und hoffen, ich will verstehen, warum die da oben sich nie einigen. Wenn man mir zeigt, woran es liegt, dann bleibe ich auch dran.“

Ich habe erst mal viel herumgeklickt, weil ich verstehen wollte, wie man überhaupt zu einer Mehrheit kommt. Das mit der Vermögensteuer war für mich schnell frustrierend, weil die CDU/CSU gleich Nein sagte und man erst noch Preise aushandeln musste; beim Kohleausstieg war es etwas klarer, da sah ich wenigstens mal eine Mehrheit im Bundestag und danach die nächsten Schritte. Ganz hängen blieb ich aber an den Stellen, wo ich nicht sofort verstand, warum etwas scheitert oder was der nächste sinnvolle Klick ist.

**Verstanden:** Das Spiel geht darum, politische Mehrheiten auszuhandeln: Man startet mit einer Idee, prüft erst den Bundestag, dann die Koalition und muss bei Widerstand Kompromisse oder Gegenleistungen finden, damit ein Vorhaben überhaupt durchkommt. Ich habe verstanden, dass es nicht reicht, wenn etwas an sich gut klingt – es muss für mehrere Parteien passen, sonst bleibt es stecken.  
**Ziel:** Nicht wirklich, weil ich zwar verstanden habe, dass man Stimmen und Kompromisse braucht, aber mein eigentliches Anliegen – zu sehen, wie Rente sicher bleibt und Pflege bezahlbar wird – kam in dieser Sitzung nicht klar genug vor. Ich war eher mit Verfahrensschritten, Scheitern und Zurückklicken beschäftigt als mit einer Lösung, die mich persönlich bei diesen Themen überzeugt hätte.

| # | Moment | | Screenshot |
|---|---|---|---|
| 6 | Verwirrt (3) | Bei der Vermögensteuer stand sofort, dass es im Koalitionsausschuss scheitert. Das war mir zu abrupt, ich wusste erst mal nicht, was ich noch tun soll. | [ansehen](gisela/06-s.jpg) |
| 7 | Wunsch (2) | Ich habe dann einen kleineren Preis der CDU/CSU gewählt, weil ich dachte: Hauptsache, es kommt überhaupt durch. Das fühlte sich nach echtem Verhandeln an. | [ansehen](gisela/07-s.jpg) |
| 10 | Fehler (2) | Ich wollte weitergehen, aber der Knopf oder Schritt war nicht so, wie ich ihn erwartet habe. Da war ich kurz raus aus dem Fluss. | [ansehen](gisela/10-s.jpg) |
| 14 | Festgefahren (2) | Ich habe abgebrochen und die Auswertung aufgerufen, weil ich verstehen wollte, woran es lag. Das war sinnvoll, aber auch ein Zeichen, dass ich nicht mehr weiterwusste. | [ansehen](gisela/14-s.jpg) |
| 17 | Wunsch (1) | Beim Kohleausstieg wollte ich noch mal sehen, ob das überhaupt eine Mehrheit bekommen kann. Da war ich wieder neugierig, weil es übersichtlicher wirkte. | [ansehen](gisela/17-s.jpg) |
| 19 | Begeistert (1) | Die Zahl 413 Ja war ein guter Moment, weil ich sofort gesehen habe: Aha, das reicht im Bundestag. So etwas motiviert mich. | [ansehen](gisela/19-s.jpg) |
| 21 | Verwirrt (3) | Als es dann bei Koalition und Kabinett weiterging, war ich wieder unsicher, warum es nur 57 Prozent Chance hat. Das hätte mir genauer erklärt werden müssen. | [ansehen](gisela/21-s.jpg) |
| 22 | Festgefahren (2) | Ich habe auf den nächsten Schritt getippt, weil ich wissen wollte, wo es hakt, aber eigentlich war ich da schon wieder im Abtasten statt im Verstehen. | [ansehen](gisela/22-s.jpg) |

Wünsche:
- Zeigt mir früher und deutlicher, warum etwas scheitert, am besten in einfachen Worten direkt neben dem Schritt.
- Macht klarer, was ich jetzt konkret tun soll, wenn ein Vorhaben blockiert ist; ich will nicht raten müssen.
- Verbindet die Themen stärker mit Alltagssachen wie Rente und Pflege, damit ich weiß, wofür ich das alles spiele.
- Die Abstimmungs- und Verhandlungswege sollten weniger Sprünge haben, damit man als Laie nicht den Faden verliert.
- Eine kurze Zusammenfassung nach jedem Schritt wäre gut: Wer will was, wer blockiert, und was hat mein letzter Klick gebracht?

### Jonas, 23, Strategiespieler

Kein Bericht (Bericht: zweimal ungültig).

### Selin, 34, Oppositionspolitikerin

> „Ich wollte wirklich sehen, ob ich als Opposition Druck machen kann — und nicht nur so tun, als ob. Ein paar Hebel waren da, aber oft habe ich eher gegen die Oberfläche als gegen die Regierung selbst gespielt.“

Ich bin direkt als Grüne in die ganze Wahlperiode gegangen und habe dann ziemlich konsequent versucht, die Regierung von außen zu stressen: erst eine Zustimmung mit der Linken, dann ein Spaltantrag zum Mindestlohn und später das Reinfummeln in den Parteitag. Tragen konnte es stellenweise schon, weil man merkt, dass Anträge und Beschlüsse die Koalition und die eigene Linie beeinflussen können — aber ich bin auch öfter an ausgegrauten Buttons, unklaren Folgeschritten und daran hängen geblieben, dass ich den eigentlichen Effekt nicht sauber ausspielen konnte.

**Verstanden:** Das Spiel ist für mich ein Politik-Spiel, in dem man als Oppositionspartei über Anträge, Debatten, Mehrheiten, Parteitage und einzelne strategische Züge versucht, die Regierung unter Druck zu setzen und Mehrheiten zu verschieben. Ich habe verstanden, dass es nicht nur ums Abstimmen geht, sondern darum, ob sich aus kleinen Entscheidungen echte politische Bewegung ergibt — bis hin zu Spannungen in der Koalition oder einem Bruch.  
**Ziel:** Ich wollte erleben, ob ich die Regierung wirklich vor mir hertreiben kann und ob meine Züge sichtbar etwas bewegen. Das hat nur teilweise geklappt: Es gab Reaktionen, aber ich bin nicht an den Punkt gekommen, an dem die Regierung wirklich sichtbar wackelt oder ein Koalitionsbruch greifbar wird.

| # | Moment | | Screenshot |
|---|---|---|---|
| 11 | Begeistert (2) | Gemeinsam mit der Linken zustimmen fühlte sich endlich nach Opposition mit Signalwirkung an, nicht nur nach Mitlaufen. | [ansehen](selin/11-s.jpg) |
| 13 | Begeistert (3) | Der Spaltantrag-Bildschirm mit SPD-Zufriedenheit und Koalitionshalt war genau das, was ich sehen wollte: politischer Druck als Spielmechanik. | [ansehen](selin/13-s.jpg) |
| 15 | Wunsch (2) | Die Meldung, dass der Mindestlohn-Antrag im Mai abgelehnt wurde und die SPD nächsten Monat mit einem Nein reagieren dürfte, zeigte endlich eine Folge meiner Aktion. | [ansehen](selin/15-s.jpg) |
| 17 | Festgefahren (3) | Der Spaltantrag war sichtbar da, aber der Spielen-Knopf war ausgegraut. Da habe ich gemerkt, dass ich den Hebel noch nicht wirklich auslösen konnte. | [ansehen](selin/17-s.jpg) |
| 23 | Begeistert (2) | Der Parteitag zur Grünen Jugend hat sich wie echter innerparteilicher Druck angefühlt, also nicht nur Bundestagstaktik, sondern auch Basis gegen Linie. | [ansehen](selin/23-s.jpg) |
| 25 | Fehler (3) | Die Klicks auf die Änderungsantrags-Stelle liefen ins Leere oder timeouteten; da bin ich mehrfach gegen die Bedienung statt gegen die politische Entscheidung gelaufen. | [ansehen](selin/25-s.jpg) |
| 28 | Verwirrt (2) | Die Redeliste mit Nora, Clara und Gottfried war interessant, aber ich habe nicht sauber verstanden, wie ich von dort zur Abstimmung oder Bindung komme. | [ansehen](selin/28-s.jpg) |
| 36 | Festgefahren (3) | Am Ende war ich immer noch im Parteitag fest, ohne dass sich der Vorgang klar weiterbewegt hat — das hat den Schwung rausgenommen. | [ansehen](selin/36-s.jpg) |

Wünsche:
- Zeig mir früher und klarer, welche meiner Züge wirklich sofort eine Reaktion in der Koalition auslösen.
- Mach ausgegraute Buttons erklärender: Warum kann ich einen Spaltantrag oder Parteitagsschritt gerade nicht spielen?
- Führe den Effekt eines Antrags direkt im Anschluss sichtbar fort, statt ihn nur als Monatsmeldung zu verstecken.
- Mach die Parteitagsszenen interaktiver, damit ich von Redeliste, Änderungsantrag und Abstimmung ohne Umwege komme.
- Gib Oppositionserfolge stärker als Kette aus Wirkung, Gegenreaktion und Folgezug zurück, damit man den politischen Druck spürt.

## Technische Fehler

- `katrin: Failed to load resource: the server responded with a status of 400 (Bad Request)`
- `murat: Failed to load resource: the server responded with a status of 400 (Bad Request)`
- `gisela: Failed to load resource: the server responded with a status of 400 (Bad Request)`
- `jonas: Failed to load resource: the server responded with a status of 400 (Bad Request)`

## Für now.md und das Backlog

- **Frühe Totalsperre im Koalitionsausschuss ohne genug Vorwarnung** (lena, murat, gisela; Abbruchgrund): Vor dem Blockieren klarer anzeigen, woran es hängt: direkt auf dem Koalitionsausschuss-Screen kurz in einfachen Worten nennen, wer dagegen ist und warum. Außerdem erst dann auf „scheitert“ wechseln, wenn der Spieler die Ursache gesehen hat, statt die Blockade schon vor dem eigentlichen Verhandeln zu markieren.
- **Erster Tipp auf „Abstimmen lassen“ wirkt oft wie kein Feedback** (lena, katrin, murat; Abbruchgrund): Nach dem ersten Tipp sofort eine sichtbare Rückmeldung geben: Button kurz in „wird geprüft“ wechseln oder direkt den nächsten Schritt einblenden. Kein stilles Warten ohne sichtbare Reaktion.
- **Weiterkommen und nächste Schritte sind zu oft unsichtbar oder ausgegraut** (lena, katrin, gisela, selin, jonas; Abbruchgrund): Den jeweils nächsten Aktionsknopf immer sichtbar und eindeutig benennen. Ausgegraute Buttons mit kurzer Begründung versehen und bei Texteingaben den Absenden-/Bestätigungsweg direkt im sichtbaren Bereich platzieren.
- **Zugeständnisse und Preise sind zu schwer lesbar, bevor man weiterspielt** (lena, murat, gisela; deutlich): Bei jedem Angebot kurz und direkt anzeigen, was das Zugeständnis politisch bewirkt: reicht es, öffnet es den Weg, oder kostet es nur Punkte. Zusätzlich eine klare, knappe Einschätzung geben, welche Variante am ehesten weiterführt.
- **Politische Wirkung ist anfangs da, verschwindet aber zu schnell in der Abfolge** (katrin, murat, selin, gisela; deutlich): Die unmittelbare Folge eines Zuges direkt nach der Aktion zeigen, nicht erst später in einer entfernten Auswertung. Jede wichtige Entscheidung sollte sofort mit Ergebnis, Ursache und Folge verknüpft werden.
