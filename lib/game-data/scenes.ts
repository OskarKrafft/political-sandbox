/**
 * Scene images for the screens (owner, December 15, 2026: "auch mit den
 * Szenen und den Bildern … so wie im Concept Art, sehr engaging"). Each key
 * names a photo under `public/scenes/` with a German alt text. All are
 * AI-generated with gpt-image-2 (`scripts/images/generate-scenes.py`, which
 * holds the prompts; keep both lists in step): documentary style, people only
 * from behind, at a distance or out of focus, no real person, no text.
 * A screen asks `sceneOf(key)` and shows the photo as a calm, dimmed
 * backdrop; the image never carries information the screen needs.
 */

export const SCENE_KEYS = [
  'bundestag-plenum',
  'bundesrat',
  'kabinett',
  'wahlabend',
  'koalitionsverhandlung',
  'pressekonferenz',
  'wohnungsbau',
  'klima',
  'wirtschaft',
  'sozialpolitik',
  'sicherheit',
  'europa',
  'landtag',
  'parteizentrale',
] as const;

export type SceneKey = (typeof SCENE_KEYS)[number];

export interface SceneImage {
  /** Path under `public/`, ready for `src`. */
  src: string;
  /** German alt text. */
  alt: string;
  width: number;
  height: number;
  credit: string;
}

const ALT: Record<SceneKey, string> = {
  'bundestag-plenum': 'Der Plenarsaal des Bundestages von der Besuchertribüne, Tageslicht fällt durch die Kuppel',
  bundesrat: 'Der Plenarsaal des Bundesrates, Ländervertreter heben bei einer Abstimmung die Hand',
  kabinett: 'Ein Kabinettssaal mit langem Holztisch, Ministerinnen und Minister von hinten, Blick auf das Regierungsviertel',
  wahlabend: 'Wahlabend in einer Parteizentrale: Anhänger von hinten vor einer großen Leinwand mit Balken',
  koalitionsverhandlung: 'Koalitionsverhandlung spät in der Nacht: Papiere, Kaffeetassen, zwei Delegationen am Tisch',
  pressekonferenz: 'Eine Pressekonferenz, Journalisten und Fotografen von hinten vor einem Pult mit Mikrofonen',
  wohnungsbau: 'Eine Baustelle für Sozialwohnungen mit Kränen und Gerüsten in einer deutschen Stadt',
  klima: 'Windräder und ein Solarpark auf Feldern in Norddeutschland, ein Dorf mit Kirchturm am Horizont',
  wirtschaft: 'Eine Fabrikhalle, in der Wärmepumpen montiert werden, von einer Galerie aus gesehen',
  sozialpolitik: 'Wartende in einem Bürgeramt, darunter eine Frau mit Kinderwagen, ein Mann im Rollstuhl und ein Rentner mit Stock',
  sicherheit: 'Bundespolizei auf Streife in einer großen Bahnhofshalle am Abend, Reisende ziehen vorbei',
  europa: 'Der Plenarsaal des Europäischen Parlaments von oben, blaue Sitzreihen im Halbrund',
  landtag: 'Der Plenarsaal eines Landtags mit Holzvertäfelung und hohen Fenstern',
  parteizentrale: 'Ein Großraumbüro in einer Parteizentrale bei Nacht, Lichter der Stadt vor den Fenstern',
};

const CREDIT = 'KI-generiert (gpt-image-2), Eigenes Werk';

export const SCENES: Record<SceneKey, SceneImage> = Object.fromEntries(
  SCENE_KEYS.map(key => [key, { src: `/scenes/${key}.jpg`, alt: ALT[key], width: 1536, height: 1024, credit: CREDIT }]),
) as Record<SceneKey, SceneImage>;

export const sceneOf = (key: SceneKey): SceneImage => SCENES[key];
