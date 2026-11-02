# Begleiteter Private-Alpha-Playtest

**Dauer:** 20–30 Minuten · **Stand:** 28. Oktober 2026 (Spielstände und Playtest-Notizen; der erste Monat für Neue, die Delegation an die Berater, mehrere Legislaturen)

## Notes during play, and the report afterwards (October 28)

Every playtest — the owner's own runs and observed sessions — records its observations **inside the game**, at the moment they arise (vision 11.5). The owner asked for a channel during play; this is it, and it replaces loose notes and separate voice memos because each note keeps the world it was taken in.

- **Taking a note:** the slim **Notiz** tab at the left edge (on every screen) or **Alt+N**. Write a sentence, or record a voice note (the browser asks for the microphone once); tag the moment — *Verwirrend, Fehler, Zäh, Unrealistisch, Stark, Idee* — and keep "Speicherpunkt dieses Moments anhängen" ticked. The note stores the game, the month, the role, the screen (e.g. "Cockpit: Gesetzgebung"), the detail level, the seed and the last entries of the chronicle. With `OPENAI_API_KEY` set, a voice note is transcribed in the background (German, `TRANSCRIBE_MODEL`, default `gpt-4o-mini-transcribe`); the recording is kept either way. "Knopf ausblenden" hides the button for screenshots; Alt+N still works.
- **What to note:** what you expected and what happened, a number you did not believe, a moment you wanted to stop or to go on, a choice you looked for and did not find. One thought per note; a voice note of 20–60 seconds is plenty. Observers note the player's words and their own interpretation as separate notes (tag the interpretation *Idee*).
- **After the session:** in the note dialog, **Alle Notizen → Alle exportieren** (with recordings and save points) writes `mehrheiten-notizen-<date>.json` (the dialog then keeps a "Datei speichern" link and says if the export failed); **Als Text kopieren** puts the notes on the clipboard to paste into a chat (without recordings and save points). Then `npm run feedback:report -- <file> [folder]` writes `bericht.md` (the notes in order of play, with their moments and transcripts) and beside it the recordings (`notiz-NN.webm`) and the moments' save files (`spielstand-NN.json`). The folder defaults to `docs/playtesting/notes/<date>/`: keep the report there for the agents (it is read in the next session); the recordings stay local (`.gitignore`), the transcripts in the report are what agents read.
- **Reproducing a moment:** open **Spielstände → Spielstand aus Datei laden** with a `spielstand-NN.json`; the game opens as an imported copy at that very month, with "Wo Sie stehen" first. Agents load the same file in tests through `readSaveFile` and `loadState`.
- **Saves during a playtest:** every game saves itself; "Zur Startseite" keeps it, and the landing page offers **Weiterspielen**. Set a save point (Spielstände → "Speicherpunkt setzen") before a decision you want to try both ways. To test the return after a break (criterion 5), load a game from the landing page: the recap "Wo Sie stehen" opens as it would after three hours away.

## Newcomer playtest of the opening and the first months (October 25)

Build: `main` after October 25, `/de?seed=42`, a fresh browser (or clear the site's storage, so the lessons start from the beginning), detail level **Einfach** in the welcome, without a key first. The person should not know the game. The question of this round (vision 11.5, criteria 1, 2 and 4; [review](../reviews/20261025_review_new_player_path.md)): can a newcomer get from the start to a first deliberate choice of their own, and through three months, without help — and do they want to go on?

1. From "Regierung bilden" to the mandate, do not explain anything. At **Ihr Mandat für die Delegation**: which ministry do they insist on, and why? Do they understand that the delegation negotiates the rest? Do they open "Mandat im Detail anpassen" — and if so, what did they look for?
2. In the first month: what do they look at first? Do they read the hint "Ein Monat, ein Zug"? Can they say, before clicking, what they will do this month and why? Do they open "Alle … Aktionen ansehen" or "Aufträge vergeben", and was something missing before they did?
3. After the first Monatsbilanz: can they name one thing their move did, and one thing that happened without them?
4. Over three months: does each new hint arrive when it is useful, or too early or too late? Does anyone press "Keine Hinweise mehr", and when?
5. From the fourth month (or when they seem tired of ending months): do they find **Den Beratern übergeben**? Before they press "Übergeben": what do they expect the advisers to do, and when to be called back? Afterwards, from the digest alone: can they say why the advisers handed back, what the advisers did, and one thing that went better or worse? Do they hand over again — and for how long?
6. Record time to the first month, words the person says they skipped, moments of confusion and of curiosity, and whether they want to play on — and, separately, what you as observer think should change.

## Focused playtest of several terms (October 25)

Build: `claude/funny-brahmagupta-5qoqyh` (or `main` once merged), `/de?seed=42`. The question (vision Section 8, "Elections are milestones, not the end"; 4.2, opposition as a full role): does the election feel like a turning point with consequences, and is the game worth playing on — in government or in opposition?

1. Get to the election quickly: hand the advisers twelve months at a time (they hand back six months before the election; play those by hand). Note where you stopped delegating, and why.
2. On the election night and the balance: can you say, before "Wer regiert jetzt?", what you expect to happen and why? Was stopping here ("Das Spiel hier beenden") a real option for you?
3. At the formation: does the screen make clear who explores, which coalitions the seats and firewalls allow, and why a party would or would not join? If the SPD is invited: do you accept, or go into opposition — and what decided it?
4. Play six months in the second term. In government: does the new partner feel different from the Union of 2025? In opposition: is there enough to do (bills from the group, the SPD's line on the government's bills), and does it feel like a role rather than a waiting room?
5. Optional: lower the threshold in the electoral law ("Wahlrecht") by a bill and play to the next election. Who gets seats now, and who in the game would have wanted that?
6. Record what was missing at each step: a coalition you expected but did not see, a power of the opposition you looked for, a moment where the game should have asked you.

## Focused playtest of the rules of competition (L7, October 25)

Build: `claude/funny-brahmagupta-5qoqyh`, `/de?seed=42`, detail level **Experte**. The question (vision L7, pillar 2): do checks and balances hold or fail through their actors — and can the player see why?

1. Under "Lage & Akteure" → "Verhalten nach Lage", read "Zurückhaltung in Machtfragen". Is the estimate for each party clear, and is it fair that it is adjustable?
2. Under "Modellwerte", lower the Union's firewall towards the AfD (`Stimmt Anträgen der AfD zu`) and the Union's forbearance; play (or delegate) to the 2029 election. Who forms a government now?
3. If the AfD governs: watch "Gesetzgebung" for bills on "Wahl der Verfassungsrichter" or the "Bundeswahlgesetz". Who tabled them, who blocked them, and do the vote reasons ("Machtfrage: …") explain it?
4. In the workshop, draft the same bill yourself as the SPD: lower the judges' majority. What does the preview say about your partner and the opposition?
5. Record whether the court line ("Bundesverfassungsgericht · …") made the slow change of the court understandable, and what check you expected that the game did not have (broadcasting, the Federal President, the street).

## Focused owner playtest of parties as actors (October 14, evening)

Build: `feature/m3-game-master`, `/de?seed=42`, detail level Fortgeschritten, with and without `OPENAI_API_KEY` (with a key the GM also chooses what the parties do). The question of this round: does the parliament feel like a place where others have agendas too — and do the SPD's votes feel like the player's decisions with consequences?

1. Play two or three months. Read **Parteien** in the Monatsbilanz: which motions and campaigns came, and do they fit each party (the Greens, the Left, the AfD, the Union)? Is one absurd (a free Deutschlandticket from the Greens, a motion no party would table)? Does the note say who decided?
2. When **Anträge der Opposition** appears in **Ihr Zug**, ask the player what the SPD should do with each motion before they look at the tiles. Then read the three lines: is "Heute: abgelehnt (…)" and who would remember it enough to decide? Try **Abstimmung freigeben** once and follow the vote under **Gesetzgebung** (rows "Abstimmung freigegeben – dafür: …").
3. On an AfD motion only "Mit der Koalition ablehnen" is offered: is the reason clear, and would the player ever want to change it under Modellwerte?
4. When the Union brings an **Initiative** (a situation "Die CDU/CSU bringt eine Initiative ein: …"), does the player understand that it came from the Union's own interests, and what agreeing, softening or blocking will cost?
5. Record: one party act that made the world feel alive, one that felt mechanical, whether one to two party acts a month is too much, and whether the player ever wanted to vote with the opposition — and what stopped them.

## Focused owner playtest of persons as actors (October 14)

Build: `feature/m3-game-master`. If possible **with** `OPENAI_API_KEY` (the GM then decides each month who acts; the month end waits a few seconds), then once **without** (the rules decide). Fresh browser profile, `/de?seed=42`, detail level Fortgeschritten. The question of this round: do the people in this world feel like politicians with their own agendas — and does the player see it coming and know what to do about it?

1. After forming the government, open the **Team** tab. Ask the player who in their own party they expect to cause trouble, and why. Then read the cards' **Überzeugungen** and the **Köpfe der anderen Parteien**: do the estimates fit their picture of these people? Which one is wrong? (They can change it under Modellwerte → Personen / Köpfe der anderen Parteien.)
2. Introduce a contested bill (by the Game Master or the workshop: a wealth tax, a higher top tax rate, a cut in defence spending). End the month and read **Personen** in the Monatsbilanz: who spoke, for or against, and with which reason? Does the note say whether the Game Master or the rules decided? Is a reason ever out of character, or does it say something about a real person that should not be said?
3. Open the bill under **Gesetzgebung**: are the public voices there, and does the player understand that a voice weighs in that party's decision?
4. Play on to a Bundestag vote on a bill the left or right of the SPD dislikes. Did anyone announce to break ranks (a warning in the team, then "… stimmen mit Nein" on the bill)? Did the player try to prevent it (a talk, an amendment, an office)?
5. Watch the **Unruhe im Team**: if a challenge for the chair is announced, the card in **Ihr Zug** shows the forecast and three choices. Ask what the player will do and why (back the chair, back the challenger, stay neutral, or offer the challenger an office) — and whether the role "you manage the party, the chair is one of your people" is clear.
6. Record: one act that made the world feel alive, one that felt random, one person who should have acted and did not, and whether one statement a month per side is too much, too little or right.

## Focused owner playtest of the Game Master (October 13, night)

Build: `feature/m3-game-master`. Two runs if possible: one **with** `OPENAI_API_KEY` in `.env.local` (the GM's readings and judgements come from the model; each call takes a few seconds and costs a little) and one **without** (the keyword search). Fresh browser profile, `/de?seed=42`. The question of this round: can a player get from an idea in their own words to a move they understand — and do they trust what the GM proposes?

1. After forming the government, before touching the menu, ask the player what they would like to do first politically. Have them type exactly that after **Ich möchte …** (not a prepared example). Record the wording.
2. Read **So verstehe ich Sie**. Ask: did the GM understand you? If it asks back, let them answer.
3. Look at the routes. For a bill: can they say which route they prefer and why — and why it would pass or fail today? If a red line is listed, have them press **Game Master einschätzen lassen** and read the reason. Do they understand that the GM only estimates how firm the line is and the world still decides? If it says a judgement "würde die Abstimmung nicht kippen", is that clear?
4. Take one route (**Einbringen**), or adjust it in the workshop first. Then try an intent that is not a bill: "… Pistorius in eine Talkshow schicken", "… die Basis beruhigen", "… die Union bei der Rente gewinnen".
5. Try an idea the world does not know (a citizens' chamber chosen by lot, a sovereign wealth fund). Read **Was diese Welt noch nicht kennt**. Is the approximation acceptable, or does it feel like a refusal?
6. End the month (the Game Master is asked in the background while they play; below the move a quiet line may say **Der Game Master wägt im Hintergrund ab.**, and the button **Game Master wägt ab …** for a moment at most — note whether they notice either, and whether a wait feels like the game thinking or like a hang) and read the Monatsbilanz: is a judgement listed under Gesetzgebung? After a blocked bill, would they ask the GM for another route?
7. Record: one intent the GM read well, one it misread, one move they wanted that it could not offer, and whether they would rather type or pick from the menu next time.

Without a key, note how far the keyword search gets with the player's own words (it knows no synonyms: "Reichensteuer" finds nothing).

## Focused owner playtest of the team and the landing page (October 13, evening)

Build: `feature/m2-people`. Fresh browser profile, `/de?seed=42`, no API key. Start unguided on the landing page: ask what the game is about and what they would click first.

1. On the landing page, build a majority in the hemicycle (try CDU/CSU + SPD, then without the SPD). Is it clear what 316 means? Then **Regierung bilden**.
2. After the coalition talks (**Simulation (Schnell)**), form the team. Fill one office by hand, then **Team vorschlagen**. Ask: whom would you put where, and why? Does the Teamcheck (Fachkenntnis → Gestaltungskraft, wings) change their mind?
3. In the first month, before playing a card, look at **Aufträge an Ihr Team**. Give one assignment: an appearance (one TV slot a month — whom do they send?) or base work. Read the preview, then the answer.
4. Introduce a bill the Union would reject today (e.g. a large rail investment in the workshop). Then send the negotiator with the best skill to talk to the CDU/CSU. Read the price. Pay it (**Entwurf so ändern**) or not, and follow the bill through the next decisions. Do they understand why it passed or failed?
5. Open the **Team** tab. Who develops, who is restless without an office? Try **Umbesetzen …** and read the consequences before confirming. Would they do it?
6. Play two or three more months. Record: did the team feel like their own? Which assignment felt worth it, which like busywork? One moment they wanted to do something with a person that the game did not offer.

The abilities of real people are game estimates (adjustable under Modellwerte, expert level); the talents are fictional. Note any reaction to seeing real names.

## Focused owner playtest of the Lagezentrum (October 13)

Build: `feature/m2-player-experience`. Use a fresh browser profile or origin and `/de?seed=42`; start locally with `npm run dev -- --port 3001` if the normal port is occupied. No API key is needed. The point of this round is the new monthly loop (orient → choose → act → consequences), so begin unguided: after "Regierungsarbeit beginnen" let the player choose a detail level and say what they would do first, before any task below.

1. Keep the default mandate, choose **Simulation (Schnell)**, form the team (**Team vorschlagen** fills it) and select two suggested goals. In the welcome, choose a detail level. Record which one and why.
2. Read the **Lagevortrag**. Ask: what is the most important thing this month, and how do you know? Then compare with "Auf dem Tisch".
3. Under **Ihr Zug**, read the advisers' suggestions. Pick a move — a suggestion or anything from the action menu, e.g. **Mindestlohn-Paket einbringen**. Before playing, predict whether it passes; use **Prognose** if wanted. Play it and read the confirmation.
4. Open the **Gesetzeswerkstatt**, draft a modest change to **Schieneninvestitionen** (try the exact value field), read the timetable and capacity, introduce it. Optionally combine it with the party statute: the procedure now needs the party conference too.
5. Press **Monat beenden** and read the **Monatsbilanz**. Can the player say what their moves did and why the numbers moved? After a failed bill, does "Was jetzt?" suggest a response they would take?
6. Play three or four more months at their own pace, including the first decision. Note when they open a dossier tab and what they look for. Switch once to **Einfach** and once to **Experte** (look at **Modellwerte**; change one value only if they want to).
7. Stop after 20–30 minutes. Record one rewarding moment, one confusing screen, one number they could not explain and one political action they wanted but could not take.

A supplementary budget can now be drafted until October of a year (expedited procedure, effective at once). Full evidence of the earlier review and its status: [October 12 review](../reviews/20261012_review_m2_alpha.md).

## Player-experience observation (owner decision, October 12)

Use vision pillar 10 and Section 11.5 as the experience benchmark. The prescribed route above helps test features; add this observation to learn whether players can find their own way and enjoy doing so.

- Record the player's political knowledge, strategy-game experience, preferred way of playing, available time and relevant access needs. Across sessions include newcomers and experienced players, and both narrative and analytical motivations. State which perspectives remain untested.
- **Before showing the route:** ask what they want to achieve and let them choose a next action using only the game's guidance. Observe what they notice, where they search and when they need help. Then use the focused tasks to explore specific systems. Record every hint so prompted success is not counted as unaided discovery.
- Across several rounds, ask what they expect, what changed and what they want to do next. Observe whether announcement, passage and implementation are distinguishable. After a setback, let them look for a response before suggesting one.
- Ask which moment felt rewarding, tense, surprising, boring or exhausting, and why. What decision mattered to them? What would make them continue or stop? Record their account even when the campaign is technically functioning.
- Include a return after a break and access checks appropriate to the participant (keyboard, zoom, reduced motion or assistive technology). A successful mouse-driven desktop session does not validate those paths.
- Add findings to the existing review, separating player reports, observed behaviour and proposed explanations. Record build/seed, assistance, the affected journey and untested scope. Revisit the same journey after changes; G27 remains open while its experience gaps lack evidence of improvement.

## Vorbereitung

- Lokal gemäß README starten; `/de` auf einem Desktop oder Laptop öffnen.
- Ein neues Spiel beginnen. „Zur Startseite“ (oben im Spiel) löscht nichts: Frühere Spiele bleiben unter „Spielstände“ und lassen sich auf der Startseite fortsetzen. Für einen ganz frischen Browser die Website-Daten löschen.
- Die schnelle Simulation verwenden. Für die Aufgaben unten ist kein API-Key nötig. Mit API-Key (`.env.local`) lässt sich zusätzlich die freie Übersetzung eigener Ziele testen; ohne Key werden Vorschläge angeboten.
- Die Testperson laut denken lassen; erst helfen, wenn sie feststeckt. Eingriffe und unklare Stellen notieren.

## Aufgaben für die Testperson

1. Probieren Sie auf der Startseite Mehrheiten im Bundestag aus und wählen Sie „Regierung bilden“. Erklären Sie anhand des Wahlergebnisses, welche Koalition für die SPD möglich ist.
2. Nehmen Sie die Einladung der Union an. Legen Sie Ihre Ministerien, politischen Schwerpunkte und die Verhandlungslinie fest. Was erwarten Sie vom Ergebnis?
3. Wählen Sie „Simulation (Schnell)“. Vergleichen Sie den Vertrag mit Ihren Erwartungen: Wer hat welche Ressorts und Schwerpunkte bekommen? Was sagen Mitgliedervotum, Startbedingungen und Verhandlungsverlauf? Bilden Sie Ihr Team: Wer führt die SPD-Ministerien, die Fraktion und das Generalsekretariat? Nutzen Sie den Teamcheck und, wenn Sie möchten, „Team vorschlagen“.
   *Optional:* Spielen Sie dieselbe Vorbereitung mit „Selbst verhandeln“. Können Sie die Union mit Gegenangeboten zu einem besseren Vertrag bewegen? Verstehen Sie ihre Begründungen?
4. Vereidigen Sie die Regierung. Formulieren Sie eigene Ziele für die Legislatur: frei (mit API-Key) oder über Vorschläge. Passt die Übersetzung in prüfbare Bedingungen zu dem, was Sie gemeint haben? Beschreiben Sie dann, was Zustimmung, Mitglieder und Stabilität für Ihre nächsten Entscheidungen bedeuten.
5. Lesen Sie den Lagevortrag und die Empfehlungen der Berater. Wählen Sie im Aktionsmenü unter „Regierungsgeschäfte“ eine Aktion. Lesen Sie, was sie tut, welches Gesetzgebungsverfahren sie auslöst und die Beraterprognose. Sagen Sie voraus, ob der Entwurf durchkommt und welche Gruppen darauf reagieren werden. Passt die Angabe, wer pro Haushalt und Monat am meisten gewinnt und verliert, zu Ihrer Erwartung?
6. Spielen Sie die Aktion und beenden Sie den Monat. Lesen Sie die Monatsbilanz und finden Sie den Entwurf im Reiter „Gesetzgebung“: In welcher Stufe steckt er, wie stehen seine Chancen, und welche Verbände werben dafür oder machen dagegen mobil? Erklären Sie mithilfe von „Warum hat sich das verändert?“, woher die Veränderung der SPD-Umfrage kommt. Öffnen Sie in der Seitenleiste „Details“.
7. Spielen Sie im neuen Monat eine weitere Aktion, laden Sie die Seite neu und prüfen Sie, ob Monat, Ereignis und Spielstand erhalten bleiben.
8. Öffnen Sie die „Gesetzeswerkstatt“ und schreiben Sie einen eigenen Entwurf, etwa eine Vermögensteuer mit selbst gewähltem Satz und Freibetrag. Verstehen Sie die Vorschau? Ändern Sie einen Regler und sagen Sie voraus, was sich an Verfahren, Kosten und Gewinnern ändert. Bringen Sie den Entwurf ein oder verwerfen Sie ihn. Schreiben Sie einen zweiten Entwurf im selben Monat: Wie viel Gestaltungskraft ist noch frei, und verstehen Sie, woher sie kommt?
   *Optional:* Öffnen Sie im Reiter „Lage & Akteure“ den Bereich „Verhalten nach Lage“. Können Sie erklären, warum die Union heute so viel Steuer mitträgt, wie dort steht? Was erwarten Sie kurz vor der Wahl?
9. Spielen Sie bis zur ersten politischen Entscheidung in Runde 4. Vergleichen Sie, was die Optionen tun und was die Beraterprognose erwartet. Wählen Sie einen Kurs und prüfen Sie, ob ein Reload die Entscheidung erhält. Ändern Sie im „Lagebild“ eine Annahme und beobachten Sie, wie sich die Prognosen ändern.
10. Im Juni 2025 legt das Finanzministerium die Haushalte 2025 und 2026 vor. Lesen Sie im Reiter „Haushalt & Wirtschaft“, wie groß die Lücke unter der Schuldenbremse ist, und entscheiden Sie sich für einen Weg. Was erwarten Sie von der Union, was vom Bundesrat? Verfolgen Sie danach unter „Wer gewinnt, wer verliert“, welche Haushalte Ihre Entscheidung spüren.
11. Suchen Sie im Aktionsmenü die Reformen aus dem Koalitionsvertrag. Erklären Sie, welche Ihr Vertrag freischaltet und warum andere gesperrt sind, und bringen Sie eine verfügbare Reform ein. Verfolgen Sie sie über einige Monate: Wer hat zugestimmt, wer blockiert, und warum? Falls sie scheitert: Was müsste sich ändern?
12. Für einen längeren Kampagnentest: Regieren Sie bis zur Wahl im September 2029 (oder einer vorgezogenen Neuwahl, wenn die Koalition zerbricht). Prüfen Sie die Bilanz Ihrer Ziele, wer in Ihrer Regierungszeit gewonnen und verloren hat und ob Karlsruhe ein Gesetz gekippt hat. Entscheiden Sie dann, ob Sie aufhören oder weiterspielen: Wer kann jetzt regieren, und gehen Sie in die Regierung oder in die Opposition?
    *Optional:* Bringen Sie eine Vermögensteuer ein oder senken Sie das Bürgergeld deutlich. Was sagt die Vorschau über das Verfassungsrisiko, und was passiert Monate nach dem Beschluss?
    *Optional:* Spielen Sie unter „Wirtschaftspolitik“ einen Vorstoß zur EZB. Welches Verfahren zeigt die Karte? Was passiert mit Glaubwürdigkeit der EZB und Anleiherenditen im Bereich „Geldpolitik der EZB“, auch wenn der Entwurf scheitert? Stellen Sie im Lagebild die Annahme zur Glaubwürdigkeit der Zentralbank um und vergleichen Sie. Für eine kurze Session den Spielstand zur Fortsetzung behalten.

## Beobachtungsbogen

| Aufgabe | Ohne Hilfe geschafft? | Erwartung und tatsächliches Ergebnis | Unklare Stelle / Zitat |
|---|---|---|---|
| Koalitionswahl | | | |
| Mandat und Vertrag | | | |
| Eigene Ziele und ihre Übersetzung | | | |
| Kabinettsbesetzung | | | |
| Karte und sichtbare Wirkung | | | |
| Gesetzeswerkstatt: eigener Entwurf und Vorschau | | | |
| Gestaltungskraft und „Verhalten nach Lage“ verstehen | | | |
| Umfragen und Rundenwechsel | | | |
| Reload und Reset | | | |
| Entscheidung, Prognose und Annahmen | | | |
| Initiative der Union | | | |
| Haushalt und Schuldenbremse | | | |
| Freigeschaltete Reform und ihr Gesetzgebungsverfahren | | | |
| Gewinner und Verlierer, Verbände, Karlsruhe | | | |
| EZB, Märkte und Mitgliedstaaten | | | |
| Wahl oder vorzeitige Niederlage | | | |
| Regierungsbildung, Opposition, zweite Legislatur | | | |

Bei Fehlern Schrittfolge, gewählte Karte beziehungsweise Ministerien, Browser und sichtbare Fehlermeldung festhalten. Nach Möglichkeit vor dem Reset einen Screenshot machen.

## Abschlussfragen

- Welche Entscheidung hatte für Sie die deutlichsten Konsequenzen?
- Wo wich das Ergebnis von Ihrer Erwartung ab?
- Konnten Sie mit der Warum-Ansicht erklären, warum sich die Umfrage oder Koalitionsstabilität verändert hat?
- Wirkten die Reaktionen von Wählergruppen, Flügeln und Union plausibel? Wo nicht?
- War der Koalitionsvertrag aus Ihrer Sicht fair? Haben die Begründungen der Union und das Mitgliedervotum Ihre Entscheidungen verändert?
- Haben Ihre eigenen Ziele Ihr Spiel gelenkt? Fehlte eine Messgröße, um ein Ziel so zu formulieren, wie Sie es meinten?
- Hat die Gesetzeswerkstatt Ihnen erlaubt, Ihre Idee so umzusetzen, wie Sie sie meinten? Welche Regel oder welcher Regler fehlte?
- Fühlte sich das Verhalten der Union plausibel an – auch, dass es sich mit der Lage ändert? Welche Begründung war überraschend, welche fehlte?
- Welche Anzeige oder Formulierung war unklar?
- Wirkten die Verfahren plausibel (Koalitionsausschuss, Bundestag, Bundesrat)? Haben Sie verstanden, warum ein Entwurf gescheitert ist?
- War die Haushaltsentscheidung verständlich? Wirkten Lücke, Kürzungen, Steuern und Notlage plausibel, und hat die Schuldenbremse Ihr Spiel verändert?
- Wirkten Gewinner und Verlierer plausibel? Hat es Ihre Entscheidungen verändert, dass Wählergruppen auch nach dem eigenen Geldbeutel urteilen und Verbände Druck machen?
- Wirkten die Reaktionen von EZB, Märkten und anderen Mitgliedstaaten auf einen Angriff auf die Unabhängigkeit der Notenbank plausibel?
- Welche interessante Entscheidung hat Ihnen für die nächste Runde gefehlt?

## Bekannte Grenzen für die Moderation

- Die lokale Kampagnen-Alpha enthält zwölf wiederkehrende Karten, fünf Reformen, 13 politische Situationen und sechs Initiativen der Union. Alle Wirkungen berechnet ein Weltmodell mit überwiegend geschätzten Annahmen. Ein kompletter Durchlauf dauert länger als die 20–30 Minuten des kurzen Tests; dafür eine eigene Session planen.
- Gesetze durchlaufen Koalitionsausschuss, Kabinett, Bundestag und Bundesrat (Dauer der Stufen geschätzt). Es gibt noch keinen Vermittlungsausschuss und keine Verhandlungen um Stimmen der Opposition; Länder stimmen nach ihren Regierungsparteien und ihren Steuereinnahmen ab. Das Bundesverfassungsgericht prüft nur drei Grenzen, die es tatsächlich gezogen hat (Bewertung bei der Vermögensteuer 1995, Existenzminimum 2010/2019, Notlagenkredite 2023), und nur, wenn jemand klagt oder ein Gericht vorlegt.
- Beide Verhandlungsmodi rechnen mit denselben Präferenzen, die Union und SPD-Flügel später im Regierungsalltag haben. Ressort-Prioritäten und Schwerpunkte wirken; Leitlinien, Strategie und Verhandlungsteam werden noch nicht ausgewertet. Die Union bricht Verhandlungen nie ab, und eine Opposition ist noch nicht spielbar.
- Das Team: Reale Personen erscheinen mit dem Amt, das sie Anfang 2025 hatten; ihre Fähigkeiten sind Schätzungen des Spiels, keine Urteile, und es gibt keine erfundenen Skandale. Talente aus der zweiten Reihe sind fiktiv. Personen handeln auf eigene Faust – Stellungnahmen, abweichende Stimmen mit Gefolgsleuten, Kritik an der Führung, Rücktritt, Kampfkandidatur, Parteiwechsel –, aber jede für sich: keine Lager, die sich um jemanden bilden, keine Absprachen zwischen Personen. Auch die Parteien handeln für sich: Ein Antrag ändert genau eine Regel, ohne Rücksicht auf die Kosten; die Opposition verabredet sich nicht, und die Union tauscht ihre Initiativen nicht gegen Ihre Entwürfe. Was sie tun könnten und wie stark, schätzt das Spiel nach Regeln; wer handelt, entscheidet der Game Master (ohne API-Key die Regeln). Überzeugungen, Gefolgsleute und Ehrgeiz realer Personen sind Schätzungen des Spiels; was sie im Spiel tun, ist Fiktion. Gespräche über Entwürfe wirken nur auf diesen Entwurf, und ein Kompromiss kann einen Entwurf nur abschwächen.
- Der Spielstand wird nach der Regierungsbildung gespeichert. Ein Reload während der Koalitionsvorbereitung startet die Vorbereitung erneut.
- Die Pressemitteilung benötigt einen API-Key für echte Medienreaktionen und gehört nicht zum obligatorischen Playtest. Das Öffnen und Abbrechen ist ohne API-Aufruf möglich.
- Der Game Master übersetzt nur in das, was die Welt schon kennt (Regeln mit ihrem Spielraum, Aktionen, das Team); neue Institutionen oder Steuern vermerkt er als Lücke und nähert sie an. Die Rechtsgrundlagen, die er nennt, stammen aus dem Recht der Welt, soweit sie dort hinterlegt sind (das zeigt die Lesart an); sonst sind sie seine Angabe. Das Verfahren bestimmt die Welt. Er schätzt nur rote Linien ein, und nur dort, wo es eine Abstimmung entscheiden kann. Ohne API-Key gibt es nur die Stichwortsuche.
- Die Nachrichtenleiste zeigt jetzt Ereignisse des eigenen Spielstands. Sie ist kein Live-Nachrichtenfeed.
- Es gibt keinen festen Sieg: Am Ende steht eine Bilanz der eigenen Ziele. Ziele können nur messen, was das Weltmodell kennt (Umfragen, Zustimmung, Problemdruck, Regierungskurs, Gesetze und Programme, Wachstum, Arbeitslosigkeit, Inflation, Schulden, das Nettoeinkommen der Wählergruppen); Armutsquoten und Ungleichheitsmaße fehlen noch.
- Die Konjunktur ist ein kleines Modell mit geschätzten Kennzahlen; die EZB folgt einer festen Zinsregel, die anderen Mitgliedstaaten urteilen nach geschätzten Positionen von 2025, und Länderhaushalte fehlen. Die Verteilung beruht auf geschätzten Haushaltsprofilen der acht Wählergruppen, nicht auf einer Mikrosimulation; Verbände folgen einer festen Regel. Die Wahl nutzt normierte Umfragen des Weltmodells. Wählersegmente, Positionen und Effekte sind Schätzungen; eine Wirtschaftssimulation fehlt noch. Mit `?seed=<Zahl>` lassen sich Sessions wiederholen.
- Mehrere Legislaturen: Die anderen Parteien bilden ihre Koalitionen nach einem Plan (Kurs und Ämter gegen das, was sie ohne diese Koalition erwarten können), nicht in eigenen Verhandlungen; die Kanzlerwahl wird nicht abgestimmt; Dreierbündnisse verhandelt die SPD nur mit dem stärksten Partner. Landtagswahlen gibt es nach dem echten Kalender, aber als bundesweiter Trend auf dem Länderergebnis von 2025 – ohne eigene Landespolitik. In der Opposition gibt es Entwürfe aus der Fraktion und die Linie der SPD bei jeder Abstimmung im Bundestag, aber noch keine Klagen in Karlsruhe aus eigener Hand, keine Untersuchungsausschüsse und nur zwei Situationen (die Basis stellt die Führung infrage, die letzte Fernsehdebatte).
- Version-1-Spielstände werden in die Kampagne übernommen. Beliebig beschädigte Spielstände, mobile Bedienung und Barrierefreiheit sind noch nicht umfassend geprüft.

Nach der Session Blockaden und Verständnisprobleme beheben. Unplausible Reaktionen nicht durch feste Werte korrigieren, sondern im Modell (Akteursparameter, Annahmen) nachvollziehen und im Lückenregister festhalten.
