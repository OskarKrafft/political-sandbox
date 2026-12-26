# Mehrheiten · Majorities

**Deutsch.** Öffne `Majorities.html` in einem Browser mit WebGL 2. Öffne anschließend den Ordner `Unity` als lokales Projekt in Unity Hub mit einem Editor der Reihe Unity 6.3 LTS und drücke oben auf Play. Es wird keine Szene zum Öffnen benötigt. „Majorities → Check recording“ prüft den Import im Editor. Der erste Import kann etwas dauern.

Beide Ansichten zeigen dieselben zehn Aufnahmen aus einer simulierten Partie mit Startwert 42. Wähle Duisburg oder Leipzig. Die Tasten 1 bis 5 wechseln zwischen heute, Ablehnung, Mindestförderung, dem Vergleich ohne Entwurf und der Vorschau nach 24 Monaten. Ziehe mit der Maus, um die Kamera zu drehen. Für die Ausgangsposition drücke Reset. Eine komplette Kampagne spielst du in der [Web-App](https://political-sandbox-virid.vercel.app/de).

**English.** Open `Majorities.html` in a browser with WebGL 2. Add the local `Unity` folder in Unity Hub, open it in a Unity 6.3 LTS editor and press Play. No scene selection is needed. The Majorities → Check recording menu item verifies import. Select EN in either player. Use 1–5 for the five scenes and drag to rotate. Test both sites.

## What to compare

1. Start with one renderer, then reverse the order for the next person. Keep the viewport, camera and city the same.
2. Before reading the amounts, locate the construction site. What stopped work? Compare steps 2 and 3. What changed after six months? Switch to 4, then 5. Which view shows the saved present?
3. Record time to first useful view separately from the first Editor import. Check drag responsiveness, legibility, memory and load time on the same hardware. Compare a player build separately before making any performance decision. A Unity Editor session is not a mobile benchmark.

Both paths use model 16, a fictional €12bn annual increase, half of the 2% pilot allocation per site, an approved budget and fixed yield. Step 3 uses each operator’s own threshold. Step 4 is a conditional baseline at six months. Only step 1 represents the campaign today. The geometry is shared. Lighting, shadows, text and camera input use each renderer’s own implementation. Neither viewer writes to a save.

Regenerate both outputs with `npm run compare:yard` in the repository. Open a copy of the generated Unity project so that its Library and settings stay separate from the source templates.
