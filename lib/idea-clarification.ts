/** A question at the idea field is still editable. Only a proposal the player
 * actually chooses goes through the normal interpreter and into the world log.
 * This is a narrow language aid, with no knowledge of the game's policies. */
export type IdeaClarification =
  | { text: string; kind: 'proposal'; suggestion: string }
  | { text: string; kind: 'direction' | 'question' | 'system' };

const bareSystem = /^(?:(?:ich|wir) (?:will|wollen|möchte|möchten|brauchen) )?(?:(?:das|einen?|den) )?(?:(?:ganze|komplette|politische) )?(?:system(?:wandel|wechsel| change)(?: jetzt| ermöglichen)?|system (?:verändern|ändern|wechseln|umbauen|reformieren|umkrempeln|abschaffen))[.!?]*$/iu;
const negation = /\b(?:nicht|nichts|nie|niemals|keinesfalls|keinerlei|verhindern|ablehnen|kein(?:e|em|en|er|es)?|nein|weder|ohne|not|never|no)\b/iu;
const question = /[?？]|^(?:warum|wieso|weshalb|weswegen|wer|wie|was|wann|wozu|sollten?|könnten?|können|kann|würden?|why|should|could)\b/iu;

// Only unpack a single, complete “führen … ein” in this question frame.
// A second negation, alternative or clause makes even a suggestion unsafe.
const introduction = /^(?:warum|wieso|weshalb) f(?:ü|ue)hren (?:die(?: da oben)?|wir|sie) nicht einfach (.+) ein[?!.]*$/iu;

export function clarifyIdea(text: string): IdeaClarification | null {
  const words = text.trim().replace(/\s+/g, ' ');
  if (bareSystem.test(words)) return { text, kind: 'system' };
  const object = introduction.exec(words)?.[1];
  if (object && !negation.test(object) && !question.test(object) && !/[?!,;:.]|\b(?:und|oder|sondern|aber|statt|anstatt)\b/iu.test(object)) {
    const suggestion = object[0].toUpperCase() + object.slice(1) + ' einführen';
    return { text, kind: 'proposal', suggestion };
  }
  if (question.test(words)) return { text, kind: 'question' };
  if (negation.test(words) || /^(?:(?:ich bin|wir sind) )?gegen /iu.test(words)) return { text, kind: 'direction' };
  return null;
}
