# Game-Master-Performance: Messung und Empfehlung

**Datum:** 22. Oktober 2026
**Agent:** Claude Code (CTO / Chief Architect)
**Gemessener Stand:** `feature/m3-game-master` @ `c30e1b4`
**Art:** Live-Messung gegen OpenAI, verschränkter Versuchsaufbau
**Umfang:** 48 Latenzmessungen + 77 Token-Messungen an vier echten, aus dem Spiel abgefangenen Payloads

---

## 0. Kurzfassung

Der Game Master setzt `reasoning_effort` nicht. Dadurch sind **86 % der erzeugten
Tokens Reasoning** — bei JSON-Antworten von 119–650 Tokens. Jedes Monatsende
blockiert im Median **23 Sekunden**.

`reasoning_effort: 'low'` halbiert das auf **8,5 Sekunden** (2,3×) bei praktisch
unverändertem Verhalten. `'minimal'` wäre 6,3× schneller, **ändert aber das
Verhalten des Game Masters** und wird hier nicht empfohlen (Abschnitt 4).

Das ist kein reines Engineering-Thema. Gemessen an Säule 10 der Produktvision
trifft die Wartezeit zwei der fünf Akzeptanzkriterien aus Abschnitt 11.5 direkt:
Kriterium 2 („Konsequenzen und ein nächster Zug" — die Monatsbilanz liegt hinter
der Wartezeit) und Kriterium 4 („eine lohnende Spielstrecke" — 56 Monate × 23 s
sind rund 21 Minuten Blockade pro Kampagne).

---

## 1. Was vorher schon bekannt war

Das Gap-Register (`docs/sessions/technical_debt.md`) hält fest:

> **Game Master calls.** […] Calls take seconds; ending a month waits for due
> judgements (up to the 60 s timeout, shown on the button). Identical requests
> are not cached by their hash, there is no cost limit per session […]

Dass die Aufrufe dauern, ist also dokumentiert. Nicht dokumentiert waren: **wie
lange**, **wohin die Zeit geht** und **dass ein getesteter Hebel existiert**.
Dieses Dokument schließt diese drei Lücken.

---

## 2. Versuchsaufbau

**Erster Versuch, verworfen.** Ein blockweiser Sweep (alle Messungen einer Stufe
hintereinander, Server-Neustart je Stufe) ergab zunächst `minimal` ≈ 3–11 s gegen
`default` ≈ 17–24 s. Der Wiederholungslauf zeigte für dieselbe Konfiguration dann
19–58 s — und `default` war ebenfalls doppelt so langsam wie zuvor. Die Umgebung
schwankt über die Zeit stark genug, dass ein blockweiser Aufbau **Konfiguration
mit Tageszeit verwechselt**. Diese Zahlen sind nicht verwendet worden.

**Verwendeter Aufbau.** Vier echte Payloads, im laufenden Spiel an der Route
abgefangen und eingefroren (3× `persons` mit 38 Personen und 4 Parteien, 1×
`judge`). Die Stufe wird **pro Anfrage** über einen Header gesetzt, nicht über
einen Serverstart. Pro Wiederholung und Payload werden alle vier Stufen direkt
nacheinander gemessen, die Reihenfolge rotiert. Umgebungsdrift trifft damit alle
Stufen gleich. 3 Wiederholungen × 4 Payloads × 4 Stufen = 48 Messungen, 0 Fehler.

Zusätzlich wird die Token-Abrechnung jedes Aufrufs protokolliert. Reasoning-Token
sind im Gegensatz zur Wanduhr praktisch rauschfrei und tragen die Aussage.

---

## 3. Ergebnisse

### 3.1 Token (rauschfrei)

| Stufe | Reasoning Ø | Completion Ø | Anteil Nutzinhalt |
|---|---:|---:|---:|
| default | 2.267 | 2.630 | **14 %** |
| minimal | 0 | 393 | 100 % |
| low | 629 | 996 | 37 % |
| medium | 2.318 | 2.692 | 14 % |

`default` und `medium` sind messgleich: Die API-Voreinstellung für `gpt-5-mini`
entspricht faktisch `medium`. Es gibt also keine „sparsame Voreinstellung", die
man beibehalten würde — die Route fährt heute die teuerste sinnvolle Stufe.

### 3.2 Latenz, paarweise gegen `default` am selben Payload

| Stufe | Median | Ø | Spanne | Faktor zu default (Median) |
|---|---:|---:|---:|---:|
| default | 23.287 ms | 23.938 ms | 10,9–54,5 s | 1,00× |
| minimal | **3.548 ms** | 4.128 ms | 1,4–7,4 s | **0,16×** |
| low | **8.482 ms** | 8.894 ms | 5,5–14,1 s | **0,43×** |
| medium | 20.967 ms | 21.674 ms | 9,0–49,7 s | 0,87× |

Die Spannen überlappen stark — deshalb ist die paarweise Auswertung (gleicher
Payload, gleiche Wiederholung) maßgeblich, nicht der Mittelwert je Stufe.

### 3.3 Verhalten: Anzahl getroffener Entscheidungen je Payload

| Payload | default | minimal | low | medium |
|---|---|---|---|---|
| #0 persons | 3, 3, 3 | 3, 3, 2 | 3, 3, 3 | 3, 3, 3 |
| #1 persons | 3, 3, 4 | 3, 3, 2 | 4, 3, 4 | 3, 4, 3 |
| #2 judge | 0, 0, 0 | **2, 1, 0** | 0, 2, 0 | 0, 0, 1 |
| #3 persons | 2, 2, 2 | **8, 3, 5** | 2, 2, 2 | 2, 2, 2 |

---

## 4. Warum `minimal` trotz 6,3× nicht empfohlen wird

Payload #3 erlaubt laut `limits` **höchstens 2 Stellungnahmen**. `default`, `low`
und `medium` liefern in allen neun Läufen exakt 2. `minimal` liefert 8, 3 und 5.

Das ist **kein Regelbruch**: `monthlyCaps().admit()` in
`lib/game-engine/world/persons.ts` ist ein sequenzielles Tor, das in Listenreihen-
folge zulässt, bis die Grenze erreicht ist, und den Rest verwirft. Die Engine
fängt den Überschuss ab.

Es ist aber ein **Qualitätsverlust an genau der Stelle, für die es den Game Master
gibt**. Der System-Prompt verlangt ausdrücklich eine Auswahl:

> „Die meisten Personen tun in einem Monat nichts. Wähle nur, was zu der Person
> und der Lage passt."

Die 8 Antworten von `minimal` sind keine Auswahl, sondern die Aufzählung aller
Personen mit Motiv — darunter Reichinnek, Weidel und Wüst nebeneinander. Welche
zwei davon tatsächlich handeln, entscheidet dann die Listenposition, nicht das
Urteil des Game Masters. Die Kuratierung, die das Design verlangt, fällt
ersatzlos weg.

Zweites Signal: Beim `judge`-Payload enthält sich `default` in allen drei Läufen
(0, 0, 0), `minimal` fällt zweimal ein Urteil (2, 1, 0). Bei roten Linien ist
Erfinden schlechter als Enthalten.

`low` zeigt keines der beiden Muster: identisch zu `default` bei #0 und #3,
innerhalb der Eigenstreuung von `default` bei #1, eine Abweichung bei #2 — die
auch `medium` zeigt (0, 0, 1). Der `judge`-Payload streut generell.

**Einschränkung:** 3 Wiederholungen je Zelle sind wenig. Die Token-Aussage ist
belastbar, die Verhaltensaussage ist ein starkes Signal, kein Beweis. Vor der
Umstellung sollte ein Bot-Lauf über mehrere Seeds zeigen, dass sich die
Kennzahlen gegenüber `default` nicht verschieben.

---

## 5. Empfehlung

### 5.1 Jetzt: `reasoning_effort: 'low'` auf der Game-Master-Route

```diff
--- a/app/api/game-master/route.ts
+++ b/app/api/game-master/route.ts
@@
+const VALID_EFFORTS = ['minimal', 'low', 'medium', 'high'] as const;
+type Effort = (typeof VALID_EFFORTS)[number];
+
+/**
+ * Wie viel das Modell vor der Antwort nachdenkt. Ohne Angabe denkt gpt-5-mini
+ * auf `medium`: gemessen 2.267 Reasoning-Token für eine Antwort von 119-650
+ * Token und ein Monatsende von 23 s im Median. `low` halbiert das bei
+ * unveraendertem Verhalten; `minimal` waere schneller, hoert aber auf
+ * auszuwaehlen (docs/reviews/gm_performance_measurement_20261022.md).
+ */
+const effort = (): Effort =>
+  VALID_EFFORTS.includes(process.env.GM_EFFORT as Effort) ? (process.env.GM_EFFORT as Effort) : 'low';
+
@@
     const completion = await new OpenAI({ apiKey, timeout: 60_000 }).chat.completions.create({
       model,
       messages: [{ role: 'system', content: job.system }, { role: 'user', content: job.user }],
       response_format: { type: 'json_object' },
+      reasoning_effort: effort(),
     });
```

Über `GM_EFFORT` bleibt die Stufe umstellbar, wie schon `GM_MODEL`. Die Provenance
sollte die Stufe mitführen, damit ein Replay nachvollziehbar bleibt — sie gehört
neben `model` und `hash`.

Dieselbe Prüfung steht für `/api/goals` und `/api/simulate` aus; dort habe ich
nicht gemessen.

### 5.2 Der größere Hebel bleibt strukturell

Auch mit `low` bleiben 8,5 s × 56 Monate ≈ **8 Minuten Blockade pro Kampagne**.
Der Weg unter die Wahrnehmungsschwelle führt nicht über die Modellkonfiguration,
sondern über den Zeitpunkt des Aufrufs. Drei Optionen, alle Owner-Entscheidungen:

1. **Früher anfragen.** Die Personen-Entscheidung hängt an der Lage, nicht am Zug
   des Spielers. Der Aufruf könnte starten, sobald „Ihr Zug" geöffnet wird, und
   beim Monatsende meist schon vorliegen.
2. **Monatsbilanz nicht blockieren.** Den Bericht sofort zeigen und die vom Game
   Master entschiedenen Akte nachtragen, sobald sie da sind.
3. **Caching nach Hash.** Im Gap-Register bereits als fehlend vermerkt. Hilft im
   normalen Spiel wenig (jeder Monat ist anders), im Replay und bei Bot-Läufen viel.

Option 1 und 2 zusammen würden die Wartezeit für den Spieler praktisch auf null
bringen, ohne an der Urteilsqualität zu drehen.

---

## 6. Reproduktion

Rohdaten im Scratchpad der Session (nicht eingecheckt): `gm-interleaved.ndjson`
(48 Latenzmessungen), `gm-usage.ndjson` (77 Token-Messungen),
`fixed-payloads.ndjson` (die vier eingefrorenen Payloads).

Am Repository wurde für diese Messung **nichts geändert**. Die Instrumentierung
(Payload-Mitschnitt, Header-gesteuerte Stufe, Usage-Log) lief in einem separaten
Worktree und wurde danach zurückgenommen; der Worktree ist sauber. Der Patch in
5.1 ist ein Vorschlag und wartet auf Freigabe.
