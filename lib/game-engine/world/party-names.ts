/** Grammatical cases a party's name is used in (German in-game text). */
export type GermanCase = 'nominative' | 'accusative' | 'dative' | 'genitive';

/**
 * A party's display name with its article in a case: "die SPD", "den
 * Grünen", "des BSW", "der Linken". Parties founded during play are a
 * "Bündnis" (vision L5): "das Bündnis …", "des Bündnisses …".
 */
export function withArticle(name: string, grammaticalCase: GermanCase): string {
  const bund = name.startsWith('Bündnis ');
  const neuter = name === 'BSW' || name === 'SSW' || bund;
  if (name === 'Die Linke') return grammaticalCase === 'nominative' || grammaticalCase === 'accusative' ? 'die Linke' : 'der Linken';
  if (name === 'Grüne') return grammaticalCase === 'dative' ? 'den Grünen' : grammaticalCase === 'genitive' ? 'der Grünen' : 'die Grünen';
  if (neuter) {
    if (grammaticalCase === 'dative') return `dem ${name}`;
    if (grammaticalCase === 'genitive') return bund ? `des Bündnisses ${name.slice('Bündnis '.length)}` : `des ${name}`;
    return `das ${name}`;
  }
  return grammaticalCase === 'dative' || grammaticalCase === 'genitive' ? `der ${name}` : `die ${name}`;
}

/** Whether a party's name takes a plural verb ("Die Grünen gehen in die Opposition"). */
export const pluralName = (name: string): boolean => name === 'Grüne';

/** The verb for a party as the subject: `verbFor('Grüne', 'geht', 'gehen')` → "gehen". */
export const verbFor = (name: string, singular: string, plural: string): string => (pluralName(name) ? plural : singular);

/** The pronoun for a party: "sie" (die SPD, die Grünen), "es" (das BSW, das Bündnis …). */
export const partyPronoun = (name: string): string => (name === 'BSW' || name === 'SSW' || name.startsWith('Bündnis ') ? 'es' : 'sie');

/** "Die SPD", "Die Grünen", "Das BSW": the party at the start of a sentence. */
export const subjectName = (name: string): string => {
  const phrase = withArticle(name, 'nominative');
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
};

/**
 * A party as a Land names it: the Union runs as the CDU in fifteen Länder and
 * as the CSU in Bavaria ("Die CDU verliert die Regierung in Berlin", never
 * "die CDU/CSU"). `land` is the Land's id, with or without "land.".
 */
export const landPartyName = (name: string, land: string): string =>
  name === 'CDU/CSU' ? (land.replace(/^land\./, '') === 'by' ? 'CSU' : 'CDU') : name;

/** "die Gewerkschaften", "den Deutschen Mieterbund", "Haus & Grund" (accusative, after „an“). */
export function groupAccusative(name: string): string {
  if (name.startsWith('Deutscher ')) return `den Deutschen ${name.slice('Deutscher '.length)}`;
  return /^[^ &]+e(n)?\b/.test(name) && !name.includes('&') ? `die ${name}` : name;
}

/** "den Gewerkschaften", "dem Deutschen Mieterbund", "Haus & Grund" (dative, after „mit“). */
export function groupDative(name: string): string {
  if (name.startsWith('Deutscher ')) return `dem Deutschen ${name.slice('Deutscher '.length)}`;
  return groupAccusative(name) === name ? name : `den ${name.endsWith('n') ? name : `${name}n`}`;
}
