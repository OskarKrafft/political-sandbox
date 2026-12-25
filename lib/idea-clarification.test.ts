import { describe, expect, it } from 'vitest';
import { clarifyIdea } from './idea-clarification';

describe('the player chooses the direction before an idea is read', () => {
  it.each([
    ['Warum führen die nicht einfach eine Vermögensteuer ein?', 'Eine Vermögensteuer einführen'],
    ['Wieso führen die da oben nicht einfach Mieterräte in öffentlichen Wohnungen ein?', 'Mieterräte in öffentlichen Wohnungen einführen'],
    ['Warum  führen wir nicht einfach eine Vermögensteuer von 2 Prozent ein', 'Eine Vermögensteuer von 2 Prozent einführen'],
  ])('offers a reading of %s without choosing a rule or dropping qualifications', (text, suggestion) => {
    expect(clarifyIdea(text)).toEqual({ text, kind: 'proposal', suggestion });
    expect(clarifyIdea(suggestion)).toBeNull();
  });

  it.each([
    'Warum führen die keine Vermögensteuer ein?', 'Warum führen die nicht einfach keine Vermögensteuer ein?',
    'Warum führen die nicht einfach eine Vermögensteuer ein und senken die Mehrwertsteuer?',
    'Warum führen die nicht einfach eine Steuer oder eine Abgabe ein?', 'Warum die Vermögensteuer einführen?',
    'Sollten wir die Vermögensteuer auf 2 Prozent erhöhen?', 'Warum führen die eine Vermögensteuer ein',
    'Keine Vermögensteuer einführen', 'Ich will die Vermögensteuer nicht einführen', 'Auf keinen Fall den Mindestlohn auf 16 erhöhen',
    'Ich bin gegen eine Vermögensteuer von 2 Prozent', 'Eine Vermögensteuer von 2 Prozent verhindern',
    'Nein zur Vermögensteuer von 2 Prozent', 'Vermögensteuer niemals einführen', 'Die Vermögensteuer nicht abschaffen!',
  ])('asks without suggesting a direction for %s', text => {
    const prompt = clarifyIdea(text);
    expect(prompt?.kind).toMatch(/^(question|direction)$/);
    expect(prompt).not.toHaveProperty('suggestion');
  });

  it.each(['Systemwandel', 'Systemwandel jetzt!', 'Das ganze System verändern', 'Ich will das System ändern', 'Ich möchte einen Systemwechsel!', 'System change?'])('asks what should change for %s', text => {
    expect(clarifyIdea(text)).toEqual({ text, kind: 'system' });
  });

  it.each(['Eine Vermögensteuer einführen', 'Die Vermögensteuer abschaffen', 'Mieterräte in öffentlichen Wohnungen einführen',
    'Das System verändern, indem Mieterräte mitentscheiden', 'Den Mindestlohn auf 16 Euro erhöhen'])('leaves a concrete idea alone: %s', text => {
    expect(clarifyIdea(text)).toBeNull();
  });
});
