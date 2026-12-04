# KI-Playtest mit Personas – 2026-12-04

Build `2bf5d4e` · Persona-Modell `gpt-5.4-mini (low)` · Seed 42 · Game Master live · 390×844 (Handy)

> Simulierte Spieler, kein beobachteter Playtest (Vision 11.5, Lücke G47): Die Personas finden Reibung – Wortlaut, Sackgassen, Wartezeiten, Fachsprache. Ob Menschen das Spiel verstehen und mögen, zeigen nur Menschen.

## Auf einen Blick

| Persona | Aktionen | Spielzeit | Ende | Wiederkommen | Ziel erreicht | Modell-Tokens |
|---|---|---|---|---|---|---|
| Lena, 17, Schülerin | 25 | 7,7 min | aufgehört | 6/10 | ja | 90.923 |
| Dr. Katrin Weiß, 46, Haushaltsexpertin | 34 | 17,7 min | Limit | 4/10 | nein | 133.634 |
| Murat, 29, ungeduldiger Handy-Spieler | 11 | 1,7 min | aufgehört | 5/10 | ja | 41.361 |
| Gisela, 68, Rentnerin und Gelegenheitswählerin | 22 | 17,4 min | aufgehört | 4/10 | nein | 82.873 |
| Jonas, 23, Strategiespieler | 32 | 8,5 min | Limit | 6/10 | nein | 113.945 |

## Die wichtigsten Befunde

### 1. Zu lange Lade- und Entscheidungsphasen am Anfang
*Festgefahren · Abbruchgrund · katrin, murat, gisela, jonas, lena*

Nach dem ersten Klick bleibt das Spiel zu lange in Ladezuständen oder bei 'Der Game Master entscheidet, was die anderen tun ...' hängen, teils über mehrere Aktionen hinweg. Auf dem Handy wirkt das wie Stillstand und bremst die ersten Minuten stark aus.

**Vorschlag:** Ladephasen am Anfang deutlich verkürzen oder mit klaren, kurzen Zwischenmeldungen und sichtbaren Zwischenschritten überbrücken, damit sofort erkennbar ist, dass etwas passiert.

- Dr. Katrin Weiß #17: „Das ist noch kein belastbares Ergebnis, aber jetzt zieht es sich schon spürbar. Ich warte noch einen kurzen Moment auf die Reaktion, weil ich sehen will, ob das Verfahren wirklich weitergerechnet wird.“ [Screenshot](katrin/17-s.jpg)
- Dr. Katrin Weiß #24: „Das ist jetzt ziemlich zäh; wenn die Übersetzung sauber wäre, dürfte sie nicht so lange ohne jede Rückmeldung laufen. Ich warte noch kurz, aber viel Geduld habe ich dafür nicht mehr.“ [Screenshot](katrin/24-s.jpg)
- Murat #2: „Na gut, wenn das jetzt gleich durchgeht, klick ich direkt weiter. Aber bitte nicht ewig rumdümpeln.“ [Screenshot](murat/02-s.jpg)
- Murat #5: „Okay, das ist gerade am Arbeiten. Ich warte noch kurz, wenn jetzt gleich was sichtbar passiert, bleib ich dran.“ [Screenshot](murat/05-s.jpg)
- Gisela #22: „Jetzt zieht sich das schon zu lange, und ich will nicht noch mehr warten. Ich lege das lieber weg.“ [Screenshot](gisela/22-s.jpg)
- Jonas #10: „Ich warte noch einen Moment — wenn das jetzt durchläuft, will ich sehen, ob die Idee wirklich in die eigentliche Prüfung kommt oder ob das wieder nur so ein halb fertiger Ladezustand ist.“ [Screenshot](jonas/10-s.jpg)
- Jonas #18: „Okay, jetzt will ich sehen, wie die anderen reagieren. Wenn da wirklich Interessen greifen, müsste jetzt was Spannendes kommen.“ [Screenshot](jonas/18-s.jpg)
- Lena #2: „Okay, ich lass das kurz laden. Hoffentlich kommt gleich was Konkretes, sonst ist das nur Warterei.“ [Screenshot](lena/02-s.jpg)

### 2. Fachwörter und technische Fehltexte wirken kaputt
*Verwirrt · deutlich · gisela, lena, katrin*

Auf dem Handy stehen viele Fachbegriffe dicht beieinander, und bei Lena tauchen sogar technisch klingende Fehltexte wie 'keine vorhandene Regel/Variable für Autobahn-Tempolimits' und eine leere Regel auf. Das macht den Inhalt schwer verständlich und wirkt stellenweise kaputt statt spielsprachlich.

**Vorschlag:** Fachbegriffe direkt in Alltagssprache erklären und technische Fehltexte aus dem sichtbaren Spieltext entfernen; wenn eine Übersetzung noch läuft, nur normale, verständliche Statussprache zeigen.

- Gisela #8: „Das ist mir schon wieder etwas viel mit Einspruchsgesetz und Koalitionsausschuss. Ich möchte erst sehen, wie es weitergeht, ohne gleich etwas Falsches anzutippen.“ [Screenshot](gisela/08-s.jpg)
- Gisela #9: „Das ist mir noch etwas zu viel Politik-Sprache, aber ich will sehen, was dann passiert. Den großen Knopf kann ich wohl nehmen.“ [Screenshot](gisela/09-s.jpg)
- Lena #14: „Okay, es rechnet immer noch. Der komische Satz mit „keine vorhandene Regel/Variable“ sieht zwar seltsam aus, aber ich will noch wissen, ob gleich ein richtiger Vorschlag kommt.“ [Screenshot](lena/14-s.jpg)
- Dr. Katrin Weiß #25: „Das ist zumindest sauber formuliert und als prüfbare Bedingung brauchbar, auch wenn ich den Zusammenhang von Nettoinvestitionen und strukturellem Kreditlimit im Hinterkopf behalte. Ich übernehme das jetzt und schaue, ob das Spiel die Verfassungs- und Finanzlogik dann auch konsequent abbildet.“ [Screenshot](katrin/25-s.jpg)

### 3. Buttons und Klickpfade sind zu unzuverlässig
*Festgefahren · deutlich · katrin, jonas, lena*

Wichtige Aktionen lassen sich nicht immer zuverlässig starten oder finden: ein Spielstart-Button timeoutet, 'Bis zur nächsten Entscheidung' ist nicht sauber auswählbar bzw. außerhalb des Bildschirms, und die Playtest-Notiz reißt kurz aus dem Spiel heraus.

**Vorschlag:** Die wichtigsten Aktionsbuttons robuster und auf dem Handy immer sichtbar machen; störende Zwischen-Overlays wie die Notiz weniger prominent einbauen, damit der Ablauf nicht unterbrochen wird.

- Dr. Katrin Weiß #33: „Genau das will ich jetzt prüfen: Ob das Spiel die Verfassungs- und Finanzlogik bei der Schuldenbremse sauber abbildet. Dann spiele ich die Reform direkt an dieser Stelle.“ [Screenshot](katrin/33-s.jpg)
- Dr. Katrin Weiß #34: „Das ist sauber formuliert, aber ich will jetzt endlich sehen, ob der Knackpunkt wirklich im Koalitionsausschuss liegt und nicht erst später irgendwo unsauber aufgeweicht wird.“ [Screenshot](katrin/34-s.jpg)
- Jonas #15: „Gut, jetzt will ich sehen, ob das System die Sache wirklich weiterverarbeitet oder ob das nur ein hübscher Abschlussbildschirm war. Weiter zur nächsten Entscheidung.“ [Screenshot](jonas/15-s.jpg)
- Lena #20: „Ich schreibe kurz, was mich gerade überrascht hat, damit ich danach wieder zurückkomme.“ [Screenshot](lena/20-s.jpg)

### 4. Der Nutzen der eigenen Entscheidung kommt teils zu spät
*Wunsch · deutlich · lena, murat, jonas, katrin*

Wenn der Entwurf oder die Abstimmung endlich greift, ist das für mehrere Personen der stärkste Moment. Besonders gut funktionieren konkrete Folgen wie Ja/Nein/Enthaltungen, Beträge, Mehrheiten oder der sichtbare politische Trade-off. Das Problem: Diese Klarheit kommt oft erst nach mehreren Wartebildschirmen.

**Vorschlag:** Früher im Ablauf eine kurze, konkrete Vorschau auf die sichtbare Wirkung der eigenen Entscheidung zeigen, damit der Nutzen nicht erst nach langen Ladephasen sichtbar wird.

- Lena #10: „Okay, jetzt will ich sehen, was daraus wirklich wird. Wenn das direkt eine konkrete Regel macht, ist das cool.“ [Screenshot](lena/10-s.jpg)
- Lena #17: „Okay, das ist endlich konkret. Ich will jetzt direkt sehen, ob das wirklich was bringt oder ob die Politik es wieder zerredet.“ [Screenshot](lena/17-s.jpg)
- Lena #25: „Krass, das geht also wirklich durch und niemand stimmt dagegen. Das reicht mir erstmal, ich hab verstanden, wer am Ende zahlt.“ [Screenshot](lena/25-s.jpg)
- Murat #8: „Klingt endlich nach was Konkretem. Ich geh auf den fetteren Schritt und will sehen, was dann passiert.“ [Screenshot](murat/08-s.jpg)
- Murat #11: „Na gut, der Mindestlohn ist jetzt durch. Viel passiert nach dem Klick nicht mehr, aber wenigstens sieht man direkt, was das gebracht hat.“ [Screenshot](murat/11-s.jpg)
- Dr. Katrin Weiß #25: „Das ist zumindest sauber formuliert und als prüfbare Bedingung brauchbar, auch wenn ich den Zusammenhang von Nettoinvestitionen und strukturellem Kreditlimit im Hinterkopf behalte. Ich übernehme das jetzt und schaue, ob das Spiel die Verfassungs- und Finanzlogik dann auch konsequent abbildet.“ [Screenshot](katrin/25-s.jpg)
- Jonas #26: „Das ist immerhin endlich ein nachvollziehbarer Trade-off. Ich nehme den Asyl-Deal, der passt politisch eher und ich will sehen, ob das Spiel dann wirklich die Mehrheit kippen kann.“ [Screenshot](jonas/26-s.jpg)

## Was trägt

- Konkrete, greifbare erste Klicks motivieren sofort, wenn sie direkt ein politisches Thema öffnen.
- Sichtbare Konsequenzen wie Ja/Nein/Enthaltungen, Beträge oder Werte machen das Ergebnis verständlich und belohnend.
- Halbe Schritte und echte Zielkonflikte werden als politisch glaubwürdig wahrgenommen.
- Wenn der Entwurf oder die Abstimmung sichtbar etwas auslöst, entsteht das stärkste Spielgefühl.
- Alltagsnahe Beispiele wie Mindestlohn oder Tempolimit helfen, Politik schnell zu verstehen.

## Die Personas

### Lena, 17, Schülerin

> „Ich dachte erst, das wird nur so ein trockenes Politikding, aber dann war es schon cool zu sehen, dass mein Tempolimit wirklich durchgeht.
Das Laden war nervig, aber sobald das Ergebnis da war, hab ich's verstanden: Nicht alles wird blockiert, manche Sachen gehen einfach durch.“

Ich hab erst mit einem einfachen Vorschlag angefangen und dann ziemlich lange gewartet, bis das Spiel überhaupt sauber den Entwurf gebaut hat. Als es dann endlich lief, war es echt spannend, weil man sehen konnte, ob so ein Klimathema wie Tempolimit im politischen Prozess durchgeht und wer am Ende zahlen würde. Ein bisschen gehakt hat es bei den Ladezeiten und bei einer komischen technischen Meldung, aber der eigentliche Politikteil hat dann schon getragen.

**Verstanden:** Dass man im Spiel selbst eine politische Idee auswählt, sie in einen richtigen Vorschlag übersetzt und dann durchspielt, was dafür passieren muss und wer zustimmen oder zahlen würde. Ich hab verstanden, dass es nicht nur um "geht/geht nicht" geht, sondern auch darum, warum etwas durchkommt, wo es politisch hängenbleibt und welche Folgen es hat.  
**Ziel:** Ja, ich wollte sehen, ob die Politik so eine Klimaschutz-Idee wirklich blockiert oder ob sie geht – und bei meinem Tempolimit ging sie tatsächlich durch. Ich hab auch verstanden, dass das Spiel zeigt, wer zustimmen müsste und wer am Ende die Kosten trägt.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Wunsch (1) | Ich hab direkt einen konkreten Vorschlag angeklickt, weil ich schnell was mit Klimaschutz sehen wollte. | [ansehen](lena/01-s.jpg) |
| 2 | Festgefahren (2) | Am Anfang musste ich ziemlich lange warten, bis überhaupt was passiert ist. | [ansehen](lena/02-s.jpg) |
| 10 | Begeistert (1) | Als ich den Regel-Entwurf starten konnte, wirkte das endlich konkret und nicht nur wie ein Textkasten. | [ansehen](lena/10-s.jpg) |
| 14 | Fehler (3) | Da stand plötzlich technisch komisch was von einer fehlenden Regel/Variable und einer leeren Regel, das wirkte kaputt. | [ansehen](lena/14-s.jpg) |
| 17 | Begeistert (1) | Mit 'Aufnehmen und durchspielen' hat es sich endlich so angefühlt, als würde ich wirklich Politik testen. | [ansehen](lena/17-s.jpg) |
| 18 | Begeistert (1) | Die Bundesrat-Karte hat direkt gezeigt, dass das Tempolimit ohne Einspruch durchkommt – das war der wichtigste Aha-Moment. | [ansehen](lena/18-s.jpg) |
| 20 | Verwirrt (2) | Die Playtest-Notiz hat mich kurz rausgerissen, weil ich dachte, ich bin schon wieder aus dem Spiel draußen. | [ansehen](lena/20-s.jpg) |
| 25 | Begeistert (1) | Die Endauswertung mit Ja/Nein/Enthaltungen und den Beträgen hat mir das Ergebnis richtig klar gemacht. | [ansehen](lena/25-s.jpg) |

Wünsche:
- Die Ladezeiten am Anfang deutlich kürzer machen oder währenddessen klarer zeigen, was gerade passiert.
- Technische Fehltexte wie 'keine vorhandene Regel/Variable' unbedingt rausnehmen und in normale Spielsprache übersetzen.
- Früher im Ablauf sichtbarer machen, was der eigene Vorschlag konkret verändert, damit man nicht so lange auf das Ergebnis wartet.
- Die Notiz-Funktion weniger störend einbauen, damit sie das Durchspielen nicht unterbricht.
- Mehr solche Beispiele wie Tempolimit, bei denen man sofort sieht, wer zustimmt, wer dagegen ist und wer zahlt.

### Dr. Katrin Weiß, 46, Haushaltsexpertin

> „Das Modell denkt an den richtigen Stellen mit: Koalition, Verfassungsänderung und Finanzlogik tauchen auf. Aber wenn der zentrale Klick auf die Reform dann nicht mehr greift, verliere ich Vertrauen in die ganze Kette.“

Ich habe mich gezielt durch eine Schuldenbremsen-Reform geklickt, erst als vorgegebene Idee und dann als eigenes Ziel mit 1,5 Prozent des BIP. Inhaltlich war das an mehreren Stellen erfreulich plausibel: Art. 79 Abs. 2 GG wurde genannt, und das Scheitern im Koalitionsausschuss wegen CDU/CSU-Blockade wirkte politisch nachvollziehbar. Gebremst hat mich vor allem die Technik: Mehrere Ladephasen zogen sich sehr lange, und am Ende ließ sich der eigentliche Reformpfad trotz sichtbarer Schaltfläche nicht mehr zuverlässig starten.

**Verstanden:** Das Spiel simuliert politische Mehrheiten und prüft, ob Vorhaben wie eine Reform der Schuldenbremse oder andere finanzpolitische Maßnahmen an den realen Hürden scheitern: Koalition, Bundestag, Bundesrat, Verfassung, Haushaltslogik und politische Reaktionen. Mir schien wichtig, dass es nicht nur ein Urteil ausgibt, sondern die Ursache des Scheiterns erklärt; das hat es beim ersten Schuldenbremsen-Test teilweise gut gemacht.  
**Ziel:** Ich wollte prüfen, ob das Spiel eine Reform der Schuldenbremse an den richtigen politischen und verfassungsrechtlichen Stellen hängen lässt und die Ursache plausibel erklärt. Das hat es inhaltlich teilweise geschafft, aber ich kam nicht stabil genug durch den zweiten Durchlauf; die Ladehänger und die nicht reagierenden Buttons haben verhindert, dass ich die Logik bis zum Ende sauber testen konnte.

| # | Moment | | Screenshot |
|---|---|---|---|
| 12 | Begeistert (2) | Der Entwurf scheitert im Koalitionsausschuss, weil die CDU/CSU gegen eine Lockerung der Schuldenbremse blockiert. | [ansehen](katrin/12-s.jpg) |
| 17 | Festgefahren (2) | Mehrere Aktionen lang bleibt die Anzeige nur bei „Der Game Master entscheidet, was die anderen tun …“ stehen. | [ansehen](katrin/17-s.jpg) |
| 22 | Festgefahren (2) | Die Übersetzung des eigenen Ziels läuft ohne sichtbares Ergebnis weiter. | [ansehen](katrin/22-s.jpg) |
| 24 | Gelangweilt (2) | Der Button „In prüfbare Bedingungen übersetzen“ hängt seit mehreren Aktionen mit Ladesymbol fest. | [ansehen](katrin/24-s.jpg) |
| 25 | Begeistert (1) | Das Ziel wird in eine Messlatte für die strukturelle Kreditgrenze mit 1,5 % des BIP übersetzt. | [ansehen](katrin/25-s.jpg) |
| 33 | Fehler (3) | „Schuldenbremse reformieren spielen“ lässt sich nicht anklicken, Timeout beim Klick. | [ansehen](katrin/33-s.jpg) |
| 34 | Festgefahren (3) | Die Reform ist zwar sichtbar, aber der Klick auf den Spielstart bleibt erneut ohne Erfolg. | [ansehen](katrin/34-s.jpg) |

Wünsche:
- Die Ladephasen bei der Auswertung und beim Übersetzen deutlich verkürzen oder mit klaren Zwischenschritten versehen.
- Die wichtigsten Aktionsbuttons robuster machen: Wenn eine Karte sichtbar ist, muss sie auch zuverlässig klickbar sein.
- Bei Scheitern im Koalitionsausschuss zusätzlich anzeigen, welche Mehrheit oder welcher Akteur genau fehlt und warum.
- Die Verfassungslogik noch klarer an die konkrete Maßnahme binden, etwa mit einem kurzen Hinweis, ob Art. 79 Abs. 2 GG wegen GG-Änderung relevant ist.
- Für Finanzthemen wie Schuldenbremse und Investitionen eine kurze Ursache-Wirkung-Kette einblenden: Ziel, Hürde, zuständige Institution, wahrscheinlicher Konfliktpunkt.

### Murat, 29, ungeduldiger Handy-Spieler

> „Ey, wenn ich schon was anklicke, will ich direkt sehen, was das bringt. Als dann diese Wege und die Wirkung kamen, war’s schon interessanter.“

Der Spieler hat direkt was Konkretes angeklickt, nämlich den Mindestlohn auf 15 Euro, und dann erstmal mehrfach auf Ladezustände gewartet. Richtig getragen hat es, als die Wege und Folgen sichtbar wurden und er selbst entscheiden konnte; hängengeblieben ist vor allem das Warten am Anfang und dass nach den Klicks nicht immer sofort klar war, was genau gerade passiert.

**Verstanden:** Es geht darum, politische Forderungen in einem Spiel durchzuspielen und zu sehen, wie sie sich auf Zustimmung, Stabilität und den Erfolg der Partei auswirken. Ich hab’s so verstanden: Man trifft Entscheidungen, wartet auf den politischen Weg und sieht dann direkt, ob der Plan durchkommt oder blockiert wird.  
**Ziel:** Ja, ich wollte in kurzer Zeit sehen, ob das Spiel Spaß macht und ob man sichtbar was bewirken kann. Das hat geklappt, weil der Mindestlohn-Klick und die Abstimmung direkt Folgen gezeigt haben, auch wenn die ersten Minuten zu viel Laden waren.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Begeistert (1) | Der erste Klick auf „Mindestlohn auf 15 Euro“ war direkt greifbar und hat mich neugierig gemacht. | [ansehen](murat/01-s.jpg) |
| 2 | Festgefahren (2) | Nach dem Klick passierte erstmal nur Laden, der Button war noch grau und ich musste warten. | [ansehen](murat/02-s.jpg) |
| 5 | Gelangweilt (2) | Es lief weiter ein Ladebalken, ohne dass sichtbar etwas voranging. | [ansehen](murat/05-s.jpg) |
| 6 | Wunsch (2) | Ich wollte einfach, dass es jetzt endlich weitergeht und nicht wieder an derselben Stelle hängt. | [ansehen](murat/06-s.jpg) |
| 8 | Begeistert (1) | Bei den Wegen stand dann konkret dabei, was bei Geringverdienenden ankommt, das hat das Spiel verständlich gemacht. | [ansehen](murat/08-s.jpg) |
| 10 | Begeistert (1) | Die Abstimmung und das Scheitern im Koalitionsausschuss haben sichtbar was ausgelöst, das war der stärkste Moment. | [ansehen](murat/10-s.jpg) |
| 11 | Begeistert (1) | Am Ende war direkt zu sehen, was die Entscheidung gebracht hat: SPD-Wert, Zufriedenheit, Stabilität. | [ansehen](murat/11-s.jpg) |

Wünsche:
- Die Ladephasen am Anfang deutlich kürzer machen oder mit einer klaren, kurzen Zwischeninfo überbrücken.
- Früher zeigen, was die Entscheidung konkret verändert, nicht erst nach mehreren Wartebildschirmen.
- Buttons wie „Idee lesen lassen“ schneller aktivieren oder den Grund für das Warten klarer erklären.
- Zwischen den Schritten mehr unmittelbares Feedback geben, damit man nicht das Gefühl hat, festzuhängen.
- Die sichtbaren Folgen der Entscheidung noch größer und direkter darstellen, weil das motiviert.

### Gisela, 68, Rentnerin und Gelegenheitswählerin

> „Also wenn ich ehrlich bin: Ich wollte nur verstehen, warum die sich da oben nie einig werden. Das mit dem Mindestlohn habe ich noch mitbekommen, aber dieses ewige Laden und der ganze Fachkram haben mich irgendwann nervös gemacht.“

Ich habe mich erst ganz vorsichtig an einen Mindestlohn herangetastet, weil ich wissen wollte, wie so ein Gesetz überhaupt durch den Bundestag kommt. Am Anfang war es verständlich, aber dann kamen sehr viele Fachwörter und lange Wartepausen, und genau da bin ich ins Stocken geraten. Sobald es um Gespräche, Zustimmung und die nächste Entscheidung ging, war es eigentlich spannend – nur das Warten am Ende hat mich dann rausgeworfen.

**Verstanden:** Es geht darum, wie politische Ideen, zum Beispiel ein höherer Mindestlohn, durch die Regierung und den Koalitionsstreit kommen oder eben scheitern. Ich habe verstanden, dass man Entscheidungen nicht einfach anklicken kann, sondern dass andere mitreden, zustimmen oder blockieren – und genau daran hängt dann alles fest.  
**Ziel:** Nicht ganz. Ich wollte verstehen, was passiert und mich ernst genommen fühlen, und das ging anfangs auch. Aber bei den langen Ladezeiten und den schweren Begriffen wie Einspruchsgesetz oder Koalitionsausschuss bin ich nicht richtig mitgekommen, und am Schluss war ich eher genervt als klüger.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Begeistert (1) | Der Einstieg mit dem Mindestlohn war gut, weil ich gleich etwas genommen habe, das ich verstehe. | [ansehen](gisela/01-s.jpg) |
| 8 | Verwirrt (3) | Da kamen zu viele Fachwörter auf einmal: Einspruchsgesetz, Koalitionsausschuss, vorläufige Haushaltsführung. Das war auf dem Handy schwer zu lesen. | [ansehen](gisela/08-s.jpg) |
| 9 | Festgefahren (2) | Ich wollte weitermachen, musste aber erst überhaupt verstehen, was ich anklicken soll. | [ansehen](gisela/09-s.jpg) |
| 12 | Wunsch (1) | Dass Lars Klingbeil mit der CDU/CSU spricht, war für mich ein guter Moment, weil es nach echter Einigung klang. | [ansehen](gisela/12-s.jpg) |
| 17 | Wunsch (1) | Der halbe Schritt beim Mindestlohn war verständlicher als die großen Sprünge. | [ansehen](gisela/17-s.jpg) |
| 21 | Gelangweilt (2) | Es hing wieder bei 'Der Game Master entscheidet', und ich habe nur noch auf den Lade-Kreis geschaut. | [ansehen](gisela/21-s.jpg) |
| 22 | Festgefahren (3) | Am Ende hat sich nichts mehr getan, und ich habe das Handy weggelegt. | [ansehen](gisela/22-s.jpg) |

Wünsche:
- Bitte weniger Fachwörter oder sofort daneben erklären, was sie heißen.
- Die Wartezeiten kürzer machen oder besser zeigen, warum gerade gewartet wird.
- Den nächsten wichtigen Knopf deutlicher markieren, damit man auf dem Handy nicht suchen muss.
- Mehr Beispiele aus dem Alltag einbauen, damit man Politik schneller versteht.
- Am Ende früher zeigen, dass man wirklich weiterkommt, statt lange nur einen Lade-Kreis zu sehen.

### Jonas, 23, Strategiespieler

> „Ich will sehen, ob das Spiel die Idee wirklich durch alle Vetospieler jagt und nicht nur sofort abnickt.“
„Das ist immerhin endlich ein nachvollziehbarer Trade-off.“

Ich habe sehr schnell eine eigene harte Reform eingetippt und dann ziemlich geduldig durch den Ablauf geklickt, um zu sehen, ob das Spiel echte politische Folgen daraus macht. Das hat anfangs getragen, weil Vetospieler, Koalitionsausschuss und Tauschgeschäfte sichtbar wurden, aber es hing auch oft in Ladezuständen und beim Weiterlauf nach dem Einbringen der Vorlage. Am Ende war da schon mehr Tiefe als bei einem reinen Klickspiel, nur kam der Spielfluss für meine Geduld etwas zu oft ins Stocken.

**Verstanden:** Es geht darum, als Partei oder aus der Opposition heraus politische Vorhaben durch ein System aus Koalition, Vetospielern, Ausschüssen, Ressortlogik und öffentlichem Gegenwind zu bringen. Nicht nur das Ergebnis zählt, sondern auch, wer zustimmt, wer blockiert, welche Zugeständnisse nötig sind und ob die Idee am Ende Wirkung auf Werte und Machtverhältnisse hat.  
**Ziel:** Nicht ganz. Ich wollte die ganze Partie spielen und testen, ob man aus der Opposition mit den Grünen oder der Linken wirklich etwas bewegen kann. Ich habe zwar schon echte Reibung, Blockaden und Tauschgeschäfte gesehen, aber ich bin nicht weit genug in eine längere Partie gekommen, um zu prüfen, wie tief das langfristig trägt.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Begeistert (1) | Eigene Idee direkt eingeben und nicht nur ein Preset nehmen – das gibt sofort das Gefühl, das System ausloten zu können. | [ansehen](jonas/01-s.jpg) |
| 10 | Festgefahren (2) | Sehr langes Warten auf den geschriebenen Entwurf; der Ablauf wirkt zäh und hängt gefühlt zu oft im Ladezustand. | [ansehen](jonas/10-s.jpg) |
| 13 | Begeistert (1) | Die vier Varianten und der Hinweis, dass schon halbe Schritte im Koalitionsausschuss scheitern, zeigen echte Zielkonflikte. | [ansehen](jonas/13-s.jpg) |
| 15 | Fehler (2) | „Bis zur nächsten Entscheidung“ war einmal offenbar nicht sauber auswählbar bzw. außerhalb des Bildschirms. | [ansehen](jonas/15-s.jpg) |
| 16 | Wunsch (1) | Ich wollte die Abstimmung laufen lassen, um den erwarteten Bruch sauber zu sehen. | [ansehen](jonas/16-s.jpg) |
| 18 | Festgefahren (3) | Nach dem Einbringen des Entwurfs kam lange nur „Der Game Master entscheidet ...“ ohne sichtbare Reaktion. | [ansehen](jonas/18-s.jpg) |
| 26 | Begeistert (1) | Das Tauschgeschäft mit Preis der CDU/CSU und Delegierten-Schätzung war der erste wirklich nachvollziehbare politische Trade-off. | [ansehen](jonas/26-s.jpg) |
| 28 | Gelangweilt (2) | Der Koalitionsausschuss stoppt den Entwurf, aber danach zieht sich die Rückmeldung wieder; politisch interessant, spielerisch etwas zäh. | [ansehen](jonas/28-s.jpg) |

Wünsche:
- Die Wartephasen zwischen Einbringen, Prüfung und Reaktion kürzer oder mit klaren Zwischenmeldungen machen.
- Mehr direkte, lesbare Konsequenzen zeigen: wer blockiert, warum genau, und was sich an Werten oder Mehrheiten dadurch verändert.
- Die Entscheidungspfade stärker im Blick halten, damit „Bis zur nächsten Entscheidung“ nicht aus dem sichtbaren Bereich rutscht.
- Mehr echte Optionen für Opposition einbauen, also nicht nur scheitern oder Deal, sondern auch Druck über Öffentlichkeit, Anhörungen oder Kampagnen.
- Am Ende jeder Runde eine kompakte politische Bilanz anzeigen: was hat mein Vorstoß konkret am Spielbrett verändert?

## Technische Fehler

Keine Seitenfehler, Konsolenfehler oder Serverfehler (5xx).

## Für now.md und das Backlog

- **Zu lange Lade- und Entscheidungsphasen am Anfang** (katrin, murat, gisela, jonas, lena; Abbruchgrund): Ladephasen am Anfang deutlich verkürzen oder mit klaren, kurzen Zwischenmeldungen und sichtbaren Zwischenschritten überbrücken, damit sofort erkennbar ist, dass etwas passiert.
- **Fachwörter und technische Fehltexte wirken kaputt** (gisela, lena, katrin; deutlich): Fachbegriffe direkt in Alltagssprache erklären und technische Fehltexte aus dem sichtbaren Spieltext entfernen; wenn eine Übersetzung noch läuft, nur normale, verständliche Statussprache zeigen.
- **Buttons und Klickpfade sind zu unzuverlässig** (katrin, jonas, lena; deutlich): Die wichtigsten Aktionsbuttons robuster und auf dem Handy immer sichtbar machen; störende Zwischen-Overlays wie die Notiz weniger prominent einbauen, damit der Ablauf nicht unterbrochen wird.
- **Der Nutzen der eigenen Entscheidung kommt teils zu spät** (lena, murat, jonas, katrin; deutlich): Früher im Ablauf eine kurze, konkrete Vorschau auf die sichtbare Wirkung der eigenen Entscheidung zeigen, damit der Nutzen nicht erst nach langen Ladephasen sichtbar wird.
