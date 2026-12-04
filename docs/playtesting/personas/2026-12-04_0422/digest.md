# KI-Playtest mit Personas – 2026-12-04

Build `ece679a` · Persona-Modell `gpt-5.4-mini (low)` · Seed 42 · Game Master live · 390×844 (Handy)

> Simulierte Spieler, kein beobachteter Playtest (Vision 11.5, Lücke G47): Die Personas finden Reibung – Wortlaut, Sackgassen, Wartezeiten, Fachsprache. Ob Menschen das Spiel verstehen und mögen, zeigen nur Menschen.

## Auf einen Blick

| Persona | Aktionen | Spielzeit | Ende | Wiederkommen | Ziel erreicht | Modell-Tokens |
|---|---|---|---|---|---|---|
| Lena, 17, Schülerin | 12 | 3,5 min | aufgehört | 6/10 | nein | 44.175 |
| Dr. Katrin Weiß, 46, Haushaltsexpertin | 32 | 13,8 min | aufgehört | 5/10 | nein | 122.783 |
| Murat, 29, ungeduldiger Handy-Spieler | 16 | 2,7 min | Limit | 6/10 | ja | 60.434 |
| Gisela, 68, Rentnerin und Gelegenheitswählerin | 21 | 16,6 min | aufgehört | 5/10 | ja | 79.068 |
| Jonas, 23, Strategiespieler | 32 | 7,9 min | aufgehört | 6/10 | nein | 119.234 |

## Die wichtigsten Befunde

### 1. Warte- und Leerlauf-Schleifen brechen
*Gelangweilt · Abbruchgrund · murat, jonas, gisela, lena*

Auf dem Handy wirken Übergänge, Ladezustände und Wartephasen zäh oder kaputt: „Idee lesen lassen“ führt mehrfach in Lade-/Wartezustände, „ruhiger Monat“ bringt keine neue Entscheidung, und ein Button ist teils nicht direkt anklickbar oder nicht sichtbar.

**Vorschlag:** Leerlaufphasen kürzen oder überspringbar machen, Ladezustände mit klaren Zwischenständen versehen und wichtige Buttons ohne Scrollen sichtbar halten. Ruhige Monate nur anzeigen, wenn sie wirklich neue Information oder eine Entscheidung bringen.

- Murat #2: „Okay, ich wart kurz. Wenn gleich was passiert, gut — sonst nervt mich das.“ [Screenshot](murat/02-s.jpg)
- Murat #9: „Jetzt will ich sehen, ob die anderen wirklich drauf anspringen. Kurz warten, aber wenn das ewig hängt, bin ich weg.“ [Screenshot](murat/09-s.jpg)
- Murat #14: „Okay, das ist schon durch. Jetzt will ich direkt zur nächsten echten Entscheidung, nicht noch mehr Monatsgeplänkel.“ [Screenshot](murat/14-s.jpg)
- Jonas #7: „Gut, jetzt will ich sehen, wie das Spiel die Kombination aus Wahlalter 14 und Bürgerversammlung auseinanderpflückt oder durchzieht.“ [Screenshot](jonas/07-s.jpg)
- Gisela #3: „Na gut, dann warte ich noch einen Moment. Ich will sehen, was aus meiner Idee wird.“ [Screenshot](gisela/03-s.jpg)
- Gisela #16: „Na gut, dann will ich sehen, wie es jetzt weitergeht. Vielleicht kommt ja noch eine Entscheidung, die für die Rentner und die Pflege zählt.“ [Screenshot](gisela/16-s.jpg)
- Lena #6: „Okay, es geht wirklich weiter und nicht nur Theorie. Ich will direkt sehen, wer jetzt bremst oder zustimmt.“ [Screenshot](lena/06-s.jpg)

### 2. Warum scheitert es gerade? Blocker und Verfahren früher erklären
*Verwirrt · Abbruchgrund · katrin, lena, gisela, jonas*

Mehrere Spielerinnen verstehen nicht schnell genug, woran ein Vorhaben hängt: Bei Grundgesetz- oder Schuldenbremsen-Themen fehlt die sichtbare Kette aus Koalition, Bundestag, Bundesrat und Verfassungsmehrheit; bei anderen Themen wird ein Vorschlag zu früh als gescheitert markiert, ohne klaren Grund und ohne klaren Gegner.

**Vorschlag:** Oben auf dem Bildschirm den aktuellen Blocker in einem Satz nennen und den relevanten Verfahrensweg sichtbar machen, z. B. 'blockiert durch CDU/CSU' oder 'scheitert an Bundesrat/Verfassungsmehrheit'. Bei Grundgesetzänderungen die Stationen Koalition, Bundestag, Bundesrat und Verfassungsmehrheit explizit anzeigen.

- Dr. Katrin Weiß #16: „Dass bei einer Grundgesetzänderung einfach per Gespräch die CDU/CSU mitgeht, ohne dass Bundesrat oder Verfassungsfrage irgendwo auftauchen, ist mir zu grob. Ich gehe zurück und prüfe, ob das Spiel an anderer Stelle sauberer modelliert ist.“ [Screenshot](katrin/16-s.jpg)
- Dr. Katrin Weiß #19: „Das Modell wirkt hier immer noch zu grob bei Bundesrat und Tauschgeschäften, aber ich will sehen, ob ich die Auswertung per eigener Formulierung doch noch freischalten kann. Ich probiere jetzt meine Variante zur Schuldenbremse einzugeben.“ [Screenshot](katrin/19-s.jpg)
- Dr. Katrin Weiß #22: „Die Zweidrittelzahl passt zumindest formal, aber ich will jetzt die Notiz oder Erklärung sehen, ob das Modell die Länderstimmen sauber herleitet und nicht nur hübsch zusammenzählt.“ [Screenshot](katrin/22-s.jpg)
- Dr. Katrin Weiß #31: „Die formale Einordnung als Grundgesetzänderung passt, aber ich will sehen, ob das Spiel die Hürde wirklich sauber zwischen Koalition und Bundesrat trennt. Erst mal die Wirkung durchspielen, vielleicht steckt die Plausibilität in den Details.“ [Screenshot](katrin/31-s.jpg)
- Lena #4: „Okay, also nicht einfach ein eigener Schülerticket-Haken. Ich will jetzt sehen, was genau sie stattdessen macht und ob das am Ende wirklich billiger werden kann.“ [Screenshot](lena/04-s.jpg)
- Lena #5: „Okay, direkt komplett kostenlos geht gerade nicht — dann will ich jetzt sehen, ob die halbe Lösung eher durchkommt.“ [Screenshot](lena/05-s.jpg)
- Lena #12: „Ah okay, es scheitert nicht komplett, aber die Union bremst wegen des Preises. Das erklärt wenigstens, warum es nicht einfach durchgeht.“ [Screenshot](lena/12-s.jpg)
- Jonas #28: „Klar, dann will ich jetzt die genaue Ausgestaltung sehen. Wenn das wirklich nur eine Verfassungsänderung ist, ist das schon ein ziemlich harter Hebel.“ [Screenshot](jonas/28-s.jpg)

### 3. Klicks und Buttons robuster machen
*Fehler · Abbruchgrund · gisela, lena, murat*

Wichtige Aktionen sind auf dem Handy schwer zu treffen: Ein Tipp landet außerhalb des Bildschirms, ein Button funktioniert nicht, und ein erwarteter Klickpunkt wirkt wie vorhanden, ist es aber nicht.

**Vorschlag:** Wichtige Buttons immer im sichtbaren Bereich halten, Fehlklicks vermeiden und klar sichtbare, tatsächlich anklickbare Zielbereiche verwenden. Keine UI-Elemente anzeigen, die wie Buttons wirken, aber nicht funktionieren.

- Gisela #15: „Das verstehe ich schon besser. Ich möchte jetzt noch sehen, wie die das im Spiel auseinandernehmen, damit ich begreife, warum es scheitert.“ [Screenshot](gisela/15-s.jpg)
- Gisela #16: „Na gut, dann will ich sehen, wie es jetzt weitergeht. Vielleicht kommt ja noch eine Entscheidung, die für die Rentner und die Pflege zählt.“ [Screenshot](gisela/16-s.jpg)
- Lena #6: „Okay, es geht wirklich weiter und nicht nur Theorie. Ich will direkt sehen, wer jetzt bremst oder zustimmt.“ [Screenshot](lena/06-s.jpg)
- Murat #2: „Okay, ich wart kurz. Wenn gleich was passiert, gut — sonst nervt mich das.“ [Screenshot](murat/02-s.jpg)

### 4. Zu viele Zahlen und Fachbegriffe auf einmal
*Festgefahren · deutlich · gisela, katrin, lena*

Einige Spielerinnen verstehen die Darstellung erst nach mehr Kontext: Zahlen, Fachbegriffe und Prognosen zu Rente, Pflege, Bundesrat oder Tauschpreisen kommen zu dicht auf einmal und sind nicht sofort einordbar.

**Vorschlag:** Erst die politische Kernaussage in einfachen Worten zeigen, dann die Detailzahlen nachreichen. Fachbegriffe und Prognosen schrittweise erklären statt gebündelt auf einmal.

- Gisela #4: „Na gut, ich will sehen, was das in der Praxis heißt. Hoffentlich kann ich da einfach weiterklicken.“ [Screenshot](gisela/04-s.jpg)
- Dr. Katrin Weiß #19: „Das Modell wirkt hier immer noch zu grob bei Bundesrat und Tauschgeschäften, aber ich will sehen, ob ich die Auswertung per eigener Formulierung doch noch freischalten kann. Ich probiere jetzt meine Variante zur Schuldenbremse einzugeben.“ [Screenshot](katrin/19-s.jpg)
- Dr. Katrin Weiß #22: „Die Zweidrittelzahl passt zumindest formal, aber ich will jetzt die Notiz oder Erklärung sehen, ob das Modell die Länderstimmen sauber herleitet und nicht nur hübsch zusammenzählt.“ [Screenshot](katrin/22-s.jpg)
- Lena #4: „Okay, also nicht einfach ein eigener Schülerticket-Haken. Ich will jetzt sehen, was genau sie stattdessen macht und ob das am Ende wirklich billiger werden kann.“ [Screenshot](lena/04-s.jpg)

### 5. Ergebnis und Wirkung konkreter zusammenfassen
*Wunsch · deutlich · lena, katrin, murat, jonas*

Wenn ein Kompromiss oder Ergebnis erreicht ist, helfen konkrete Werte und sichtbare Folgen stark; reine Prozentwerte oder abstrakte Auswertungen sind dagegen zu wenig. Mehrere Personen wollen sehen, was sich genau geändert hat und wer welchen Teil beeinflusst hat.

**Vorschlag:** Auf dem Ergebnisbildschirm eine kurze Kausalkette anzeigen: was wurde geändert, wer hat geblockt oder mitgezogen, und was ist der konkrete Effekt. Wo möglich, direkt vergleichbare Werte zeigen, statt nur abstrakte Prozent- oder Statusangaben.

- Lena #8: „Okay, jetzt wird’s endlich konkret: nicht komplett gratis, aber immerhin billiger. Ich will direkt zur nächsten Entscheidung sehen, ob das wirklich weiterkommt.“ [Screenshot](lena/08-s.jpg)
- Lena #12: „Ah okay, es scheitert nicht komplett, aber die Union bremst wegen des Preises. Das erklärt wenigstens, warum es nicht einfach durchgeht.“ [Screenshot](lena/12-s.jpg)
- Dr. Katrin Weiß #16: „Dass bei einer Grundgesetzänderung einfach per Gespräch die CDU/CSU mitgeht, ohne dass Bundesrat oder Verfassungsfrage irgendwo auftauchen, ist mir zu grob. Ich gehe zurück und prüfe, ob das Spiel an anderer Stelle sauberer modelliert ist.“ [Screenshot](katrin/16-s.jpg)
- Murat #16: „Das war immerhin ein klarer Treffer. Ich scroll noch kurz weiter, vielleicht kommt direkt der nächste Deal oder die nächste Abstimmung.“ [Screenshot](murat/16-s.jpg)
- Jonas #29: „Okay, jetzt will ich wissen, was da konkret im Entwurf steht. Wenn das nur ein schwammiger Ersatz ist, merke ich sofort, wie viel Spielraum es wirklich gibt.“ [Screenshot](jonas/29-s.jpg)
- Jonas #32: „Okay, das war der Hebel. Jetzt ist es raus und ich sehe wenigstens, dass das Spiel die Idee sauber in Zahlen übersetzt hat. Mehr will ich heute erstmal nicht ausquetschen.“ [Screenshot](jonas/32-s.jpg)

### 6. Sichtbare Verhandlungserfolge statt nur Abbruch
*Begeistert · deutlich · lena, jonas, murat, katrin*

Spielerinnen reagieren positiv, wenn Verhandlungen tatsächlich noch etwas verändern können und nicht nur starr scheitern. Besonders gut kommt an, wenn ein Gespräch sichtbar einen Hebel hat und aus einer Idee ein veränderter Entwurf wird.

**Vorschlag:** Diese Hebel sichtbar halten und früher zeigen, dass Verhandlungen wirklich etwas bewegen. Nach Gesprächen direkt anzeigen, was sich am Entwurf, an Zustimmungen oder an den politischen Werten geändert hat.

- Lena #7: „Okay, dann versuche ich jetzt erst mal, ob das Gespräch mit der CDU/CSU noch was rettet. Ich will nicht direkt aufgeben, sondern sehen, ob es daran wirklich scheitert.“ [Screenshot](lena/07-s.jpg)
- Jonas #31: „Das eine ist schon klar, aber ich will die zweite Variante sehen — vielleicht ist die für meine Linie interessanter. Wenn das hier eine echte Verhandlungslogik hat, soll sie jetzt mal zeigen, wie hart die Grünen und die CDU ziehen.“ [Screenshot](jonas/31-s.jpg)
- Murat #7: „Dann probier ich den mit Klingbeil — wenn das was ändert, will ich’s jetzt sehen, nicht erst nach zehn Seiten Text.“ [Screenshot](murat/07-s.jpg)
- Dr. Katrin Weiß #13: „Das ist zumindest als politischer Hebel plausibel — erst Koalition, dann erst der Rest. Ich will sehen, ob die 61 Prozent nach Verhandlungen realistisch nachvollziehbar sind.“ [Screenshot](katrin/13-s.jpg)

## Was trägt

- Eigene Ideen direkt eingeben zu können trägt stark und motiviert zum Einstieg.
- Wenn der politische Mechanismus sichtbar wird, werden Verhandlungen und Kompromisse als spannend erlebt.
- Konkrete Werte und Vergleiche wie Preis oder sichtbare Änderungsfolgen helfen beim Verstehen.
- Die Auswertung am Ende kann sehr hilfreich sein, wenn sie die politische Ursache nachvollziehbar macht.
- Dass Ideen nicht einfach verschwinden, sondern in Verhandlungs- und Mitreden-Schritte übersetzt werden, wird als Stärke wahrgenommen.

## Die Personas

### Lena, 17, Schülerin

> „Ich wollte einfach sehen, ob das wirklich durchgeht oder woran es scheitert. Das hat man dann auch ziemlich klar gesehen: nicht komplett, aber billiger geht eher als gratis.“

Ich habe erst mal meine eigene Idee reingetippt und dann direkt ausprobiert, ob Bus und Bahn für Schüler kostenlos oder wenigstens billiger durchgehen. Richtig hängen blieb es dann bei Koalitionsausschuss und CDU/CSU: komplett gratis ging nicht, aber man konnte sehen, dass eine abgespeckte Version eher eine Chance hat und warum das an der Union bremst.

**Verstanden:** Das Spiel zeigt, wie politische Vorhaben von SPD, CDU/CSU und den Stationen im Gesetzgebungsweg abhängen und warum Dinge im Koalitionsausschuss oder bei Kompromissen hängenbleiben. Ich hab verstanden, dass Politik nicht nur aus 'ja oder nein' besteht, sondern oft aus Abschwächen, Verhandeln und Zustimmungswerten.  
**Ziel:** Nicht ganz. Ich wollte am Ende etwas für Klimaschutz und günstigeren Nahverkehr sehen, das wirklich durchkommt oder klar scheitert. Gelernt habe ich zwar, warum der Nulltarif blockiert wird und dass eine billigere Variante eher geht, aber mein eigentliches Ziel wurde nicht direkt umgesetzt.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Wunsch (1) | Die eigene Idee eingeben war gut, weil ich direkt etwas nehmen konnte, das mich wirklich interessiert: kostenloser Nahverkehr für Schüler. | [ansehen](lena/01-s.jpg) |
| 4 | Verwirrt (2) | Dass es keinen direkten Schülertarif gibt und stattdessen übers Deutschlandticket geregelt wird, war erstmal unklar. | [ansehen](lena/04-s.jpg) |
| 5 | Festgefahren (3) | Der Nulltarif wurde direkt als Scheitern markiert, da hatte ich kurz das Gefühl, dass mein Wunsch sofort abgeblockt wird. | [ansehen](lena/05-s.jpg) |
| 6 | Fehler (2) | Die Anzeige mit den Werten bei 'Bis zur nächsten Entscheidung' wirkte etwas kaputt, weil ich auf einen nicht existierenden Button gelaufen bin. | [ansehen](lena/06-s.jpg) |
| 7 | Begeistert (1) | Als ich gesehen habe, dass Gespräche mit CDU/CSU noch was ändern können, war es spannend, weil es nicht nur ein starres Scheitern war. | [ansehen](lena/07-s.jpg) |
| 8 | Begeistert (1) | Der konkrete Preis von 28,42 € hat das Ganze endlich verständlich gemacht, weil man direkt sieht, was ein Kompromiss bringt. | [ansehen](lena/08-s.jpg) |
| 9 | Festgefahren (2) | Dass man auf 51 % abschwächen muss, zeigt zwar den Mechanismus, aber es fühlt sich auch an, als würde man immer weiter runterhandeln müssen. | [ansehen](lena/09-s.jpg) |
| 12 | Begeistert (1) | Die Auswertung am Ende war hilfreich, weil klar wurde, dass die Union bremst und dass das nicht einfach zufällig scheitert. | [ansehen](lena/12-s.jpg) |

Wünsche:
- Oben früher klarer zeigen, warum ein Vorschlag gerade blockiert wird und wer genau dagegen ist.
- Weniger 'Bis zur nächsten Entscheidung' ohne sichtbaren Button; das wirkt auf dem Handy schnell kaputt.
- Mehr direkte Vergleichswerte einbauen, also 'gratis', 'billiger', 'Kompromiss', damit man schneller checkt, was sich lohnt.
- Am Ende eine kurze Erklärung, welche Partei welchen Teil verändert hat, nicht nur Prozentwerte.
- Mehr kleine Erfolgsmomente einbauen, damit man nicht nur auf Scheitern oder Abschwächung schaut.

### Dr. Katrin Weiß, 46, Haushaltsexpertin

> „Politisch ist das schon in der richtigen Richtung gedacht, aber ich will nicht nur ein Ergebnis sehen, sondern verstehen, warum es an Koalition, Bundesrat oder Verfassung hängt. Gerade bei so einem Thema muss das Spiel die Hürden erklären und nicht bloß mit Prozenten zuschmieren.“

Ich habe gezielt die Schuldenbremse als Testfall gespielt, erst als Grundgesetzänderung, dann mit Blick auf Koalition, Bundesrat und Verfassungsweg. Die Koalitionshürde wurde anfangs noch plausibel markiert, aber später fühlte es sich zu grob an: Der Text sprang zwischen Verhandlung, Ergebnis und Bundesrat, ohne die Verfassungsmehrheit sauber herleitbar zu machen.

**Verstanden:** Das Spiel ist ein politisches Entscheidungs- und Verhandlungsspiel, in dem man Reformideen für Deutschland formuliert und dann sieht, wie sie an realen politischen Hürden hängen bleiben: Koalition, Bundestag, Bundesrat, Verfassung, Zustimmungslogik und politische Tauschgeschäfte. Es will offenbar zeigen, wie aus einer Idee ein belastbarer Entwurf wird oder eben scheitert.  
**Ziel:** Nur teilweise. Ich wollte prüfen, ob eine Reform der Schuldenbremse oder eine Vermögensteuer an den richtigen Stellen scheitert und ob das Spiel die Ursachen erklärt. Die Schuldenbremse wurde zwar als Grundgesetzthema erkannt und einmal an der Koalition festgemacht, aber die spätere Darstellung blieb zu pauschal: Bundesrat und Verfassungslogik wurden nicht sauber genug erklärt, und die Begründung wirkte teils wie ein Ergebnis-Label statt wie ein nachvollziehbarer Mechanismus.

| # | Moment | | Screenshot |
|---|---|---|---|
| 4 | Begeistert (2) | Die Schuldenbremse wurde als Verfassungsfrage mit einem gescheiterten Koalitionsweg sichtbar gemacht. | [ansehen](katrin/04-s.jpg) |
| 7 | Gelangweilt (1) | Die Hürde im Koalitionsausschuss war plausibel, aber die Begründung blieb noch verborgen. | [ansehen](katrin/07-s.jpg) |
| 13 | Begeistert (1) | Der Verhandlungsschritt mit CDU/CSU als Hebel war politisch nachvollziehbar. | [ansehen](katrin/13-s.jpg) |
| 16 | Fehler (3) | Die Reform sprang per Gespräch fast auf Vollerfolg, ohne dass Bundesrat oder Verfassungsmehrheit sichtbar sauber eingebunden waren. | [ansehen](katrin/16-s.jpg) |
| 18 | Wunsch (2) | Es gab zwar Tauschlogik und Bundesrat-Prognose, aber die Auswertung wirkte zu pauschal. | [ansehen](katrin/18-s.jpg) |
| 19 | Festgefahren (3) | Ich suchte eine konkrete Auswertung zur Schuldenbremse mit Verfassungs- und Bundesratsbezug, fand aber nur allgemeine Tauschpreise. | [ansehen](katrin/19-s.jpg) |
| 22 | Verwirrt (2) | Die Bundesratszahl wurde angezeigt, aber die Herleitung aus Ländermehrheiten blieb nicht nachvollziehbar. | [ansehen](katrin/22-s.jpg) |
| 31 | Wunsch (2) | Die Detailfassung des Entwurfs war interessant, aber ich wollte klarer sehen, wie Koalition und Bundesrat getrennt wirken. | [ansehen](katrin/31-s.jpg) |

Wünsche:
- Zeigt bei einer Grundgesetzänderung explizit die Stationen Koalition, Bundestag, Bundesrat und Verfassungsmehrheit, statt nur ein Verhandlungsergebnis auszuspielen.
- Erklärt bei jedem Scheitern in einem Satz die konkrete Ursache: z. B. fehlende Koalitionsmehrheit, fehlende Bundesratsstimmen, verfassungsrechtliche Hürde.
- Macht die Bundesratsprognose nachvollziehbar, indem sichtbar wird, aus welchen Ländern und Mehrheiten die 61 Stimmen entstehen.
- Trennt politische Tauschgeschäfte klar von Verfassungsfragen, damit nicht der Eindruck entsteht, ein Gespräch allein löse ein Grundgesetzproblem.
- Gebt auf dem Ergebnisbildschirm nicht nur Prozentwerte aus, sondern eine kurze Kausalkette: was wurde geändert, wer blockiert, und warum.

### Murat, 29, ungeduldiger Handy-Spieler

> „Ja, das hat schon was gemacht, weil ich direkt gesehen hab: Klick, und es passiert was. Aber wenn da nur „ruhiger Monat“ steht und ich wieder warten soll, bin ich auf der S-Bahn schnell genervt.“

Er hat direkt mit einem fertigen Vorschlag losgelegt und konnte schon in den ersten Minuten sichtbar was auslösen: Mindestlohn auswählen, durchspielen, Entscheidung anklicken, Koalition dazu bringen, zuzustimmen. Das hat grundsätzlich gezogen, weil schnelle Reaktionen sichtbar waren, aber zwischendurch hing es an Ladebildschirm, Timeline und ruhigen Zwischenphasen etwas zu sehr fest.

**Verstanden:** Es ist ein Politikspiel, in dem ich mit Ideen und Entscheidungen versuche, Mehrheiten zu bauen und Gesetze durchzubringen. Ich steuere Verhandlungen, Tauschgeschäfte und Abstimmungen und sehe dann direkt, ob mein Vorschlag politisch durchkommt oder blockiert wird.  
**Ziel:** Ja, das hat mein Ziel erfüllt: In wenigen Minuten konnte ich sehen, dass man etwas gewinnen kann, weil der Mindestlohn sichtbar durchging und die Entscheidungen sofort Folgen hatten. Es dauert aber stellenweise zu lang zwischen den echten Klick-Momenten.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Begeistert (1) | Der Vorschlag „Mindestlohn auf 15 Euro“ war sofort da und wirkte wie ein schneller Einstieg. | [ansehen](murat/01-s.jpg) |
| 2 | Festgefahren (2) | Er musste kurz warten, weil der nächste Schritt noch nicht richtig anklickbar war. | [ansehen](murat/02-s.jpg) |
| 4 | Begeistert (1) | Der Button „Durchspielen“ war direkt sichtbar und hat den Eindruck gemacht, dass jetzt wirklich was losgeht. | [ansehen](murat/04-s.jpg) |
| 7 | Begeistert (1) | Die Entscheidung mit Klingbeil und CDU/CSU hat sofort sichtbar etwas verändert: Zustimmung kam zustande. | [ansehen](murat/07-s.jpg) |
| 9 | Festgefahren (2) | Beim Warten auf den Game Master kam wieder Lade-Leerlauf. | [ansehen](murat/09-s.jpg) |
| 10 | Wunsch (1) | Er wollte das Tauschgeschäft mit der CDU/CSU testen, weil es am sinnvollsten wirkte. | [ansehen](murat/10-s.jpg) |
| 14 | Gelangweilt (3) | „Ruhiger Monat“ und Verhandlungs-Text ohne neue Entscheidung fühlten sich ziehend an. | [ansehen](murat/14-s.jpg) |
| 16 | Begeistert (1) | Am Ende war klar sichtbar, dass der Mindestlohn durch ist und der nächste Abschnitt beginnt. | [ansehen](murat/16-s.jpg) |

Wünsche:
- Zwischen den Entscheidungen weniger Leerlauf und kürzere Ladepausen.
- Wichtige Folgen noch früher und klarer sichtbar machen, direkt nach dem Klick.
- Ruhige Monate kürzer oder überspringbarer machen.
- Die wichtigsten Buttons immer ohne Scrollen im Blick lassen.
- Mehr direkte Rückmeldung einbauen, damit man sofort merkt, was die eigene Entscheidung verändert hat.

### Gisela, 68, Rentnerin und Gelegenheitswählerin

> „Ich wollte einfach verstehen, warum die sich nicht einigen können. Als ich dann gesehen habe, worum es bei Rente und Pflege genau geht und dass es im Ausschuss scheitert, war das schon nachvollziehbar.“

Ich habe mir erst mal die eigene Idee eingetippt, weil ich sehen wollte, was mit Rente und Pflege passiert. Das Spiel hat mir die Richtung ganz gut erklärt, aber ich bin bei den vielen Aufklapp-Sachen und den wiederholten Klicks öfter hängen geblieben; richtig getragen hat mich, dass man am Ende sehen konnte, woran es politisch scheitert.

**Verstanden:** Es geht darum, aus einem eigenen Wunsch ein politisches Vorhaben zu machen und dann zu sehen, ob und warum es in der Koalition oder im Ausschuss durchkommt oder scheitert. Ich habe verstanden, dass bei Rente und Pflege nicht nur der Inhalt zählt, sondern auch, ob die anderen Parteien mitziehen und an welchen Stellen sie blockieren.  
**Ziel:** Ja, ich habe verstanden, was passiert und warum es hakt. Vor allem bei Rente und Pflege wurde mir klarer, woran es politisch scheitern kann, auch wenn mir die vielen Zwischenklicks manchmal zu viel waren.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Wunsch (1) | Sie tippt ihre eigene Idee zu Rente und Pflege ein, weil sie direkt ihr Thema sehen will. | [ansehen](gisela/01-s.jpg) |
| 2 | Begeistert (1) | Sie startet das Durchspielen, weil sie neugierig ist, was aus ihrem Anliegen wird. | [ansehen](gisela/02-s.jpg) |
| 3 | Verwirrt (2) | Die Lade-/Übergangsseite wirkt auf sie unklar, sie wartet erst mal ab. | [ansehen](gisela/03-s.jpg) |
| 4 | Festgefahren (2) | Die Zahlen und Fachbegriffe zu Rente und Pflege sind ihr erst einmal zu viel auf einmal. | [ansehen](gisela/04-s.jpg) |
| 5 | Verwirrt (2) | Sie sieht, dass der Vorschlag im Koalitionsausschuss scheitern würde, will aber erst den Entwurf verstehen. | [ansehen](gisela/05-s.jpg) |
| 15 | Fehler (2) | Der Versuch, auf 'Durchspielen' zu tippen, landet außerhalb des Bildschirms und wirkt umständlich. | [ansehen](gisela/15-s.jpg) |
| 16 | Fehler (3) | Der Button 'Bis zur nächsten Entscheidung' funktioniert nicht, das unterbricht den Fluss. | [ansehen](gisela/16-s.jpg) |
| 21 | Begeistert (1) | Am Ende fühlt sie sich angekommen, weil sie verstanden hat, woran es scheitert, und das Handy weglegt. | [ansehen](gisela/21-s.jpg) |

Wünsche:
- Weniger versteckte Klicks und Aufklapp-Elemente, damit ich nicht dauernd suchen muss.
- Die Zahlen zu Rente und Pflege erst später oder in einfachen Worten erklären, nicht alles auf einmal.
- Einen klaren roten Faden einbauen: Was will ich, wer ist dagegen, warum scheitert es genau?
- Fehlklicks vermeiden, wenn ein wichtiger Button außerhalb des Bildschirms liegt.
- Mehr direkte Zusammenfassungen nach jedem Schritt, damit ich nicht den Überblick verliere.

### Jonas, 23, Strategiespieler

> „Ich will nicht nur einen Button klicken und dann Zahlen lesen, ich will sehen, wie sich so eine Idee politisch wirklich durchbeißt. Das mit der Verfassung und den Tauschgeschäften fühlt sich schon nach Spiel an – aber bis dahin ist es ziemlich viel Warten.“

Ich habe direkt meine eigene politische Idee reingeworfen und dann ziemlich lange zugeschaut, wie das Spiel sie auseinander nimmt: erst sauberer Einstieg, dann viel Wartezeit und immer wieder dieselbe "Idee lesen lassen"-Schleife. Tragen tut vor allem, dass es echte Folgepfade gibt und Verhandlungen aufmacht; haken tut es bei der zähen Inszenierung und der Wiederholung, bevor überhaupt Bewegung reinkommt.

**Verstanden:** Es geht um ein Politikspiel, in dem man eigene Vorhaben formuliert, ihre Umsetzbarkeit prüfen lässt und dann über konkrete Kompromisse, Mehrheiten und Verhandlungen versucht, sie durchzubringen. Der Reiz liegt darin, dass politische Ziele nicht einfach ja/nein sind, sondern an Recht, Mehrheiten und anderen Themenpaketen hängen.  
**Ziel:** Nur teilweise. Ich wollte testen, ob man als Opposition mit einer Grünen- oder Linken-Linie wirklich etwas bewirken kann; das Spiel zeigt zwar nachvollziehbare Hürden, Verfassung und Tauschlogik, aber in der Sitzung kam ich nicht bis zu einer echten Oppositionsstrategie mit sichtbaren politischen Folgen, sondern vor allem bis zum Entwurfs- und Verhandlungsrahmen.

| # | Moment | | Screenshot |
|---|---|---|---|
| 1 | Begeistert (1) | Eigene, ziemlich konkrete Idee direkt eingeben und das Spiel nimmt sie ohne Umweg an. | [ansehen](jonas/01-s.jpg) |
| 7 | Festgefahren (3) | Mehrfach auf 'Idee lesen lassen' tippen und fast nur Lade-/Wartezustände sehen. | [ansehen](jonas/07-s.jpg) |
| 28 | Begeistert (1) | Die Büroleiterin erklärt nachvollziehbar, dass es am Grundgesetz bzw. an der Zweidrittelmehrheit hängt. | [ansehen](jonas/28-s.jpg) |
| 29 | Begeistert (1) | Der Entwurf wird konkretisiert statt nur abstrakt abgekanzelt; das fühlt sich systemisch an. | [ansehen](jonas/29-s.jpg) |
| 31 | Wunsch (1) | Die Tauschgeschäfte mit Deutschlandticket/Verteidigung und Schiene/Asylpolitik zeigen die eigentliche Stärke des Spiels. | [ansehen](jonas/31-s.jpg) |
| 32 | Begeistert (1) | Die Idee ist nicht einfach verschwunden, sondern in aktuelle Werte und Mitreden übersetzt worden. | [ansehen](jonas/32-s.jpg) |

Wünsche:
- Die 'Idee lesen lassen'-Schleife kürzen oder mit klareren Zwischenstufen versehen, damit sich das Warten nicht repetitiv anfühlt.
- Mehr direkte Rückmeldung in den Wartezuständen: Was genau passiert gerade, wer prüft was, wie weit ist der Prozess?
- Früher zeigen, welche echten Oppositionshebel es gibt, statt erst nach mehreren Klicks bei den Verhandlungspfaden anzukommen.
- Mehr sichtbare Konsequenzen für Entscheidungen einbauen, damit man den politischen Effekt schneller im laufenden Spiel spürt.
- Die Verhandlungsoptionen noch klarer nach ideologischer Linie sortieren, damit man als linke oder grüne Opposition gezielt testen kann.

## Technische Fehler

- `lena: Failed to load resource: the server responded with a status of 400 (Bad Request)`

## Für now.md und das Backlog

- **Warte- und Leerlauf-Schleifen brechen** (murat, jonas, gisela, lena; Abbruchgrund): Leerlaufphasen kürzen oder überspringbar machen, Ladezustände mit klaren Zwischenständen versehen und wichtige Buttons ohne Scrollen sichtbar halten. Ruhige Monate nur anzeigen, wenn sie wirklich neue Information oder eine Entscheidung bringen.
- **Warum scheitert es gerade? Blocker und Verfahren früher erklären** (katrin, lena, gisela, jonas; Abbruchgrund): Oben auf dem Bildschirm den aktuellen Blocker in einem Satz nennen und den relevanten Verfahrensweg sichtbar machen, z. B. 'blockiert durch CDU/CSU' oder 'scheitert an Bundesrat/Verfassungsmehrheit'. Bei Grundgesetzänderungen die Stationen Koalition, Bundestag, Bundesrat und Verfassungsmehrheit explizit anzeigen.
- **Klicks und Buttons robuster machen** (gisela, lena, murat; Abbruchgrund): Wichtige Buttons immer im sichtbaren Bereich halten, Fehlklicks vermeiden und klar sichtbare, tatsächlich anklickbare Zielbereiche verwenden. Keine UI-Elemente anzeigen, die wie Buttons wirken, aber nicht funktionieren.
- **Zu viele Zahlen und Fachbegriffe auf einmal** (gisela, katrin, lena; deutlich): Erst die politische Kernaussage in einfachen Worten zeigen, dann die Detailzahlen nachreichen. Fachbegriffe und Prognosen schrittweise erklären statt gebündelt auf einmal.
- **Ergebnis und Wirkung konkreter zusammenfassen** (lena, katrin, murat, jonas; deutlich): Auf dem Ergebnisbildschirm eine kurze Kausalkette anzeigen: was wurde geändert, wer hat geblockt oder mitgezogen, und was ist der konkrete Effekt. Wo möglich, direkt vergleichbare Werte zeigen, statt nur abstrakte Prozent- oder Statusangaben.
