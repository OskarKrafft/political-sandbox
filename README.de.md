# Mehrheiten

[English](README.md) · **Deutsch**

**Finde eine Mehrheit für jede politische Idee – und sieh, was es wirklich braucht.** Mehrheiten ist eine politische Sandbox im Deutschland nach der Bundestagswahl 2025. Du schreibst eine Idee in eigenen Worten, etwa *„Wahlalter auf 16 senken“*, und das Spiel macht daraus einen Gesetzentwurf, schickt ihn durch Koalitionsausschuss, Kabinett, Bundestag und Bundesrat und zeigt, wer dafür ist, wer dagegen und was sie dafür verlangen. Oder du führst eine ganze Partei durch vier Jahre Regierung oder Opposition.

> **Stand: frühe Alpha.** Das Spiel ist spielbar und ändert sich schnell. Die Oberfläche ist zuerst deutsch; Englisch ist in Arbeit.

<p align="center">
  <img src="docs/images/daily-card.jpg" width="300" alt="Startseite mit der Mehrheit des Tages „Mindestlohn auf 15 Euro“">
  &nbsp;&nbsp;
  <img src="docs/images/builder-odds.jpg" width="300" alt="Der Mehrheitsbaukasten: jede Station des Verfahrens wird grün, gelb oder rot">
</p>

## Was das Spiel kann

- **Jede Idee, in eigenen Worten.** Ein KI-Game-Master liest die Idee und entwirft den Gesetzentwurf. Kennt die Welt noch keine Regel dafür, entwirft er eine neue, die danach wie jede andere gespielt wird.
- **Der Mehrheitsbaukasten.** Du wählst, wie viel von der Idee bleibt, welche Zugeständnisse du machst und mit wem du sprichst. Jede Station des Verfahrens wird beim Tippen grün, gelb („knapp“) oder rot – und eine knappe Abstimmung kann am Tag wirklich kippen.
- **Mehrheit des Tages.** Jeden Tag eine Idee, in derselben Welt für alle, mit Punkten, einem teilbaren Ergebnis und ohne KI-Aufrufe.
- **Ein Spielende mit Gewicht.** Tritt ab, wann du willst, oder hör nach einer Wahl auf: Deine Ära wird in Szenen erzählt (was sich verändert hat, für wen, zu welchem Preis, was die Zeitungen schreiben), mit einem Urteil und einem Text zum Teilen. 32 Meilensteine geben einem langen Spiel Richtung und werden über alle Spiele gesammelt.
- **Keil des Tages.** Du führst Grüne oder Linke gegen Schwarz-Rot: ein Antrag, zwei Gespräche mit der SPD-Fraktion, und die Abstimmung zeigt, ob die SPD mit dir stimmt, gegen den eigenen Wunsch oder gar nicht. Gezählt wird die echte Abstimmung; danach spielst du in dieser Welt weiter.
- **Ganze Kampagnen.** Spiele SPD, CDU/CSU, Grüne, Die Linke oder AfD ab dem Wahlabend: Koalitionsverhandlungen, dein Team, Haushalte, Krisen, Länder und Landtagswahlen, das Bundesverfassungsgericht und die nächste Wahl 2029.
- **Die Welt da draußen.** USA, Russland, China und die Ukraine handeln nach der Lage der Welt: Offensiven, Sabotage, Zölle, ein Hilfestopp, Exportkontrollen, Gespräche über eine Waffenruhe. Du antwortest mit Taurus oder Geld, Verteidigungsausgaben und dem NATO-Gipfel, EU-Gegenzöllen oder De-Risking – und jede Antwort hat zu Hause ihren Preis.
- **Ein Weltmodell, kein Drehbuch.** Wirkungen laufen über Gesetze, Akteure, Wählergruppen und die Wirtschaft. Jede Veränderung lässt sich auf ihre Ursache zurückführen („Warum?“), und umstrittene Annahmen sind Einstellungen, die du ändern kannst.
- **Auch die Spielregeln sind Regeln.** Wahlrecht, das Veto des Bundesrates oder die Zweidrittelmehrheit für Grundgesetzänderungen lassen sich im Spiel ändern – ob es gelingt, entscheiden die Akteure.

Reale Parteien, Institutionen und Politikerinnen und Politiker erscheinen, wie sie zum Start des Szenarios (Februar 2025) waren. Was sie im Spiel tun, ist Fiktion.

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
# optional: Modell für alle KI-Rollen (Standard gpt-5.4-mini)
GM_MODEL=gpt-5.4-mini
# optional: Denkaufwand (minimal, low, medium, high; Standard low)
GM_REASONING=low
```

Danach den Entwicklungsserver neu starten. Im Spiel prüft „KI-Verbindung testen“ die Verbindung, und in den KI-Einstellungen lässt sich für jede Rolle ein Modell wählen. Ohne Schlüssel sucht der Game Master nur nach Stichworten und sagt das.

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

- [Produktvision](docs/ai_context/product_vision.md): was das Spiel werden soll, und der Maßstab für alle Arbeit
- [Roadmap](docs/ai_context/roadmap.md), [Architektur](docs/ai_context/architecture.md) und [Datenmodell](docs/ai_context/data_model.md)
- [Aktueller Stand und nächste Schritte](docs/sessions/now.md)

## Mitmachen

Feedback und Ideen gern als [Issue](https://github.com/OskarKrafft/political-sandbox/issues). Ein großer Teil des Codes entsteht mit KI-Coding-Agents; ihre Arbeitsregeln, die auch für Menschen gelten, stehen in [AGENTS.md](AGENTS.md). Bitte vor dem Vorschlag einer Mechanik die Produktvision lesen.

## Lizenz

Noch ist keine Lizenz gewählt; alle Rechte bleiben vorbehalten. Die Wahlprogramme 2025 in `docs/assets/` gehören den jeweiligen Parteien.
