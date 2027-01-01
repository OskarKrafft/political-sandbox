# Mehrheiten

[English](README.md) · **Deutsch**

**Finde eine Mehrheit für jede politische Idee – und sieh, was es wirklich braucht.** Mehrheiten ist eine politische Sandbox im Deutschland nach der Bundestagswahl 2025. Du schreibst eine Idee in eigenen Worten, etwa *„Wahlalter auf 16 senken“*, und das Spiel macht daraus einen Gesetzentwurf, schickt ihn durch Koalitionsausschuss, Kabinett, Bundestag und Bundesrat und zeigt, wer dafür ist, wer dagegen und was sie dafür verlangen. Oder du führst eine ganze Partei durch vier Jahre Regierung oder Opposition.

> **Stand: frühe Alpha.** Das Spiel ist spielbar und ändert sich schnell. Die Oberfläche ist zuerst deutsch; Englisch ist in Arbeit.

<p align="center">
  <img src="docs/images/daily-card.jpg" width="300" alt="Startseite mit der Mehrheit des Tages „Mindestlohn auf 15 Euro“">
  &nbsp;&nbsp;
  <img src="docs/images/builder-odds.jpg" width="300" alt="Der Mehrheitsbaukasten: jede Station des Verfahrens wird grün, gelb oder rot">
</p>

## Auf dem Handy

Öffne [Mehrheiten](https://political-sandbox-virid.vercel.app/de) und tippe auf das Handy-Symbol für die Installation. Starte die installierte Web-App zuerst online und warte auf „Offline bereit“. Wahlperiode und Atlas funktionieren danach offline. KI, Feedback und neue Fotos brauchen Internet. Spielstände bleiben lokal. Falls Browser und App getrennte Speicher haben, exportiere deine Partie im Browser und wähle in der App „Spielstand laden“.

## Was das Spiel kann

- **Von der Stadt zum Gesetz.** Öffne in einer neuen Partie Analyse → Atlas → Duisburg oder Leipzig. Verteile Fördermittel auf zwei fiktive Bauprojekte, bestimme den Eigenanteil der Betreiber und vergleiche beide Orte mit und ohne Entwurf. Bring den Vorschlag in die Gesetzeswerkstatt und komm nach ein paar Monaten wieder. Unter „Heute“ siehst du, was tatsächlich gebaut wurde. Ältere Partien behalten den bisherigen Bundesvergleich.
- **Dreh die Spielwelt in 3D.** Wähle an einem der beiden Standorte 3D. Zieh zum Drehen, tippe aufs Gelände und probiere die Mindestförderung des Betreibers aus. Für den Offline-Vergleich mit Unity nutze `npm run compare:yard` und die [Anleitung](scripts/yard/README.md).

- **Jede Idee, in eigenen Worten.** Ein KI-Game-Master liest die Idee und entwirft den Gesetzentwurf. Kennt die Welt noch keine Regel dafür, entwirft er eine neue, die danach wie jede andere gespielt wird.
- **Der Mehrheitsbaukasten.** Du wählst, wie viel von der Idee bleibt, welche Zugeständnisse du machst und mit wem du sprichst. Jede Station des Verfahrens wird beim Tippen grün, gelb („knapp“) oder rot – und eine knappe Abstimmung kann am Tag wirklich kippen.
- **Mehrheit des Tages.** Jeden Tag eine Idee, in derselben Welt für alle, mit Punkten, einem teilbaren Ergebnis und ohne KI-Aufrufe.
- **Ein Spielende mit Gewicht.** Tritt ab, wann du willst, oder hör nach einer Wahl auf: Deine Ära wird in Szenen erzählt (was sich verändert hat, für wen, zu welchem Preis, was die Zeitungen schreiben), mit einem Urteil und einem Text zum Teilen. 32 Meilensteine geben einem langen Spiel Richtung und werden über alle Spiele gesammelt.
- **Antrag des Tages.** Du führst Grüne oder Linke in der Opposition: ein Antrag, zwei Gespräche mit der SPD-Fraktion, und die Abstimmung zeigt, ob die SPD mit dir stimmt, gegen den eigenen Wunsch oder gar nicht. Gezählt wird die echte Abstimmung; danach spielst du in dieser Welt weiter.
- **Nach einer Niederlage.** Öffne unter „Vorhaben“ deinen gescheiterten Entwurf. Vergleiche die Gründe, prüfe ein mögliches Bündnis mit einem Verband oder versuche es noch einmal. Wer durch Mitsprache Mitglieder gewinnen könnte, spielt in neuen Partien bei der Abstimmung mit. Spielstände lassen sich auch unten auf der Startseite laden.
- **Ganze Kampagnen.** Spiele SPD, CDU/CSU, Grüne, Die Linke oder AfD ab dem Wahlabend: Koalitionsverhandlungen, dein Team, Haushalte, Krisen, Länder und Landtagswahlen, das Bundesverfassungsgericht und die nächste Wahl 2029.
- **Wer entscheidet morgen?** In neuen Spielen wählen die anderen 26 EU-Staaten im Modell neue Regierungen. Im Atlas unter Welt kannst du den Globus drehen und über „Konflikte & UNO“ die Lage in Gaza, der Ukraine und im Baltikum untersuchen. Unter „KI & Konzerne“ konkurrieren drei fiktive Labore. Der Bund kann eigene Rechenzentren aufbauen und über den Zugang entscheiden. Die Werkstatt zeigt die Entwürfe. Im Haushalt vergleichst du Zinsannahmen. Alle Wahltermine im Ausland, Stimmen, Konfliktverläufe und Marktanteile sind Spielannahmen.
- **Die Welt da draußen.** USA, Russland, China und die Ukraine handeln nach der Lage der Welt: Offensiven, Sabotage, Zölle, ein Hilfestopp, Exportkontrollen, Billigwaren aus China, Gespräche über eine Waffenruhe, vielleicht ein Angriff im Baltikum. Kyjiw und Moskau entscheiden selbst, ob sie unterschreiben. Du antwortest mit Taurus, Geld oder ziviler Hilfe, Verteidigungsausgaben, Zivilschutz und dem NATO-Gipfel, EU-Zöllen oder De-Risking – und jede Antwort hat zu Hause ihren Preis.
- **Ein Weltmodell, kein Drehbuch.** Wirkungen laufen über Gesetze, Akteure, Wählergruppen und die Wirtschaft. Jede Veränderung lässt sich auf ihre Ursache zurückführen („Warum?“), und umstrittene Annahmen sind Einstellungen, die du ändern kannst.
- **Auch die Spielregeln sind Regeln.** Wahlrecht, das Veto des Bundesrates oder die Zweidrittelmehrheit für Grundgesetzänderungen lassen sich im Spiel ändern – ob es gelingt, entscheiden die Akteure.

Reale Parteien und Institutionen erscheinen, wie sie zum Start des Szenarios (Februar 2025) waren. Alle Personen sind erfunden: Namen, Gesichter und Lebensläufe. Was im Spiel geschieht, ist Fiktion.

## So spielst du

Ohne Vorwissen, von der Startseite bis zum Ende:

1. **Startseite: 630 Abgeordnete stimmen über eine Idee ab.** Lass über ein Beispiel probeweise abstimmen oder tippe deine eigene Idee ein und wähle „Durchspielen“. Bei einer Rückfrage kannst du den Vorschlag prüfen oder deinen Text ändern. Wenn du das System verändern willst, nenne eine erste Regel, die sich ändern soll. Fehlen Stimmen, führt „Hol sie dir“ mit dieser Idee ins Spiel: Das ist eine Runde von wenigen Minuten. Darunter die *Mehrheit des Tages* und der *Antrag des Tages*, dann der Stimmzettel für die ganze Wahlperiode; „Weiterspielen“ steht ganz oben, sobald ein Spiel läuft. Für das ganze Spiel wählst du eine Partei („Ganze Wahlperiode spielen“ oben führt hin) und drückst „Als SPD beginnen“ oder den Knopf deiner Partei.
2. **Die Idee in einer Runde.** Im Mehrheitsbaukasten entscheidest du, wie viel von der Idee bleibt, welche Zugeständnisse du machst und mit wem du sprichst. Jede Station (Koalition, Kabinett, Bundestag, Bundesrat, Gericht) wird grün, gelb oder rot. „Einbringen“ spielt das echte Verfahren; am Ende stehen Punkte und ein Text zum Teilen.
3. **Das ganze Spiel beginnt am Wahlabend 2025.** Ein paar Szenen (Ergebnis, Sitze, Länder, ein Anruf), dann die Einladung der Union, auf demselben Bildschirm das Mandat deiner Delegation (welches Ministerium dir am wichtigsten ist, wie hart sie verhandelt): „Delegation schicken“ oder „Selbst verhandeln“. Der unterschriebene Vertrag zeigt das Team, das deine Parteiführung vorschlägt; „Regierung vereidigen“ übernimmt es, „Team ändern“ lässt dich umbesetzen. Dann wählst du mindestens ein Ziel bis zur Wahl 2029 (aus den Vorschlägen oder in eigenen Worten).
4. **Jeder Monat hat drei Schritte.** *Lage lesen*: Oben stehen deine Anzeigen (Umfrage, Zustimmung, Basis, Koalition); tipp eine an, und sie erklärt sich. *Entscheiden*: Unter „Jetzt entscheiden“ steht, was dich braucht; eine Entscheidung mit „hält den Monat an“ musst du treffen, alles andere hat einen Standard. *Ein Zug*: eine Karte (die Berater empfehlen drei), ein eigener Gesetzentwurf oder dein „Eigener Zug“ in eigenen Worten. Dann „Monat beenden“: Die Monatsbilanz zeigt, was sich bewegt hat und warum.
5. **Die Reiter unten** brauchst du nicht sofort: *Kalender* (was wann ansteht), *Vorhaben* (deine Gesetze und wo sie hängen), *Analyse* (Warum?, Akteure, Atlas), *Team* (Aufträge an deine Leute), *Presse*. Das Zahnrad oben stellt die Detailstufe um; ein neues Spiel beginnt mit „Einfach“.
6. **Das Ende.** Nach 50 Monaten kommt der Wahlabend im März 2029, wie das Grundgesetz es verlangt. Danach kannst du aufhören oder in die nächste Legislatur gehen. Abtreten kannst du jederzeit unter „Dein Vermächtnis“ › „Alle Meilensteine“. Das Spiel endet mit deiner Ära in sieben Szenen: was sich verändert hat, für wen, zu welchem Preis, welche deiner Gesetze noch stehen und was sie überdauert, was die Zeitungen schreiben und welche Meilensteine du erreicht hast. „Neue Kampagne starten“ beginnt von vorn.

Das Spiel speichert im Browser. `?seed=42` in der Adresse macht die Welt wiederholbar.

## Schnellstart

Voraussetzungen: Node.js 22 und npm.

```bash
npm install
npm run dev
```

Dann [http://localhost:3000/de](http://localhost:3000/de) öffnen. Mit `?seed=<Zahl>` in der Adresse wird eine Welt reproduzierbar.

Das Spiel läuft ohne API-Key. Die KI-Funktionen (der Game Master liest freien Text, entwirft neue Regeln, übersetzt eigene Ziele, die Pressestelle) nutzen die OpenAI API. Dafür eine Datei `.env.local` anlegen (wird nie eingecheckt):

```text
OPENAI_API_KEY=...
# optional: ein Modell für alle KI-Aufgaben (Standard: gpt-6-luna liest Ideen und entwirft Regeln, gpt-5.4-mini macht den Rest)
# GM_MODEL=gpt-5.4-mini
# optional: Denkaufwand (minimal, low, medium, high; Standard low)
GM_REASONING=low
```

Danach den Entwicklungsserver neu starten. Auf einer Bereitstellung (Vercel) gilt `OPENAI_API_KEY` nicht: `OPENAI_API_KEY_TESTING` und `AI_ACCESS_CODE` (mindestens 16 Zeichen) setzen und neu bereitstellen. Die KI antwortet dann nur auf Geräten, die unter Einstellungen → KI-Einstellungen mit diesem Code freigeschaltet sind; Besucher und Testbrowser können deinen Schlüssel nicht verbrauchen. Im Spiel prüft „KI-Verbindung testen“ die Verbindung, und in den KI-Einstellungen lässt sich für jede Rolle ein Modell wählen. Ohne Schlüssel sucht der Game Master nur nach Stichworten und sagt das.

## Entwicklung

```bash
npm run lint
npx tsc --noEmit
npm run test:run       # Unit- und Engine-Tests (Vitest)
npm run test:e2e       # Browser-Tests auf einem Produktions-Build (Playwright)
npm run bench          # Benchmark eines Monatszugs
```

## Technik

Next.js 16, React 19 und TypeScript; Tailwind CSS 4; Zustand für den Zustand im Browser; next-intl für Deutsch und Englisch; Vitest und Playwright für Tests. Den Spielzustand schreibt nur eine deterministische Engine mit Seed (`lib/game-engine/`); Modellantworten werden gegen einen Vertrag geprüft und gespeichert, damit sich ein Spiel exakt nachspielen lässt. Spielstände liegen im Browser (IndexedDB).

## Dokumentation (Englisch)

- [Produktvision](docs/product_vision.md): was das Spiel werden soll, und der Maßstab für alle Arbeit
- [Roadmap](docs/ai_context/roadmap.md), [Architektur](docs/ai_context/architecture.md) und [Datenmodell](docs/ai_context/data_model.md)
- [Aktueller Stand und nächste Schritte](docs/sessions/now.md)

## Mitmachen

Feedback und Ideen gern als [Issue](https://github.com/OskarKrafft/political-sandbox/issues). Ein großer Teil des Codes entsteht mit KI-Coding-Agents; ihre Arbeitsregeln, die auch für Menschen gelten, stehen in [AGENTS.md](AGENTS.md). Bitte vor dem Vorschlag einer Mechanik die Produktvision lesen.

## Lizenz

Noch ist keine Lizenz gewählt; alle Rechte bleiben vorbehalten. Die Wahlprogramme 2025 in `docs/assets/` gehören den jeweiligen Parteien.
