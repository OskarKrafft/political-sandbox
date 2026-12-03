import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { ruleCatalog } from '@/lib/game-engine/world/extensions';
import { parseRuleDraft } from '@/lib/modules/rule-smith';
import { COUNCIL, COUNCIL_BODY, TRANSFER_ACCOUNTS } from '@/lib/game-engine/world/grown-issues.fixture';
import { RuleDraftCard } from './RuleSmith';

describe('a drafted rule that opens a policy dimension (M4, third slice)', () => {
  it('shows the new issue: its poles, its relations and the parties\' estimated positions with their reasons', () => {
    const world = governmentState(3).world!;
    const result = parseRuleDraft(COUNCIL, { catalog: ruleCatalog(world) });
    const draft = result && 'draft' in result ? result.draft : null;
    renderWithI18n(<RuleDraftCard world={world} draft={draft!} model="gpt-test" onAdopt={() => {}} />);
    const card = screen.getByRole('region', { name: 'Neue Regel: Ausgeloster Bürgerrat mit aufschiebendem Veto' });
    expect(card).toHaveTextContent('Politikfeld' + 'Bürgerbeteiligung (neu)');
    expect(card).toHaveTextContent('Ein neues Thema für diese Welt');
    expect(card).toHaveTextContent('Bürgerbeteiligung: rein repräsentative Demokratie ↔ starke direkte Beteiligung (Bürgerräte, Abstimmungen)');
    expect(card).toHaveTextContent('Hängt zusammen mit Demokratie & Zusammenhalt (gleichläufig, 60 %), Migration & Integration (gleichläufig, 40 %).');
    expect(card).toHaveTextContent('AfD: eher „starke direkte Beteiligung (Bürgerräte, Abstimmungen)“ – Fordert Volksabstimmungen nach Schweizer Vorbild.');
    expect(card).toHaveTextContent('CDU/CSU: eher „rein repräsentative Demokratie“ – Hält am repräsentativen Prinzip fest.');
    expect(card).toHaveTextContent('Wählerinnen und Wähler beachten das Thema erst, wenn es auf die Agenda kommt');
  });
});

describe('a drafted rule that creates a body (M4, owner October 26)', () => {
  it('shows who sits in it, where it has a say and what its say is', () => {
    const world = governmentState(3).world!;
    const result = parseRuleDraft(COUNCIL_BODY, { catalog: ruleCatalog(world) });
    const draft = result && 'draft' in result ? result.draft : null;
    renderWithI18n(<RuleDraftCard world={world} draft={draft!} model="gpt-test" onAdopt={() => {}} />);
    const card = screen.getByRole('region', { name: 'Neue Regel: Ausgeloster Bürgerrat mit aufschiebendem Veto' });
    expect(card).toHaveTextContent('Eine neue Körperschaft');
    expect(card).toHaveTextContent('Bürgerrat: 160 Mitglieder, per Los aus der Bevölkerung – ein Querschnitt nach Bevölkerungsgruppen');
    expect(card).toHaveTextContent('Sobald die Regel gilt, berät sie nach dem Bundestag jedes Gesetz dieser Verfahren: Einspruchsgesetz, Zustimmungsgesetz.');
    expect(card).toHaveTextContent('Dein Einspruch stoppt kein Gesetz, schiebt es aber auf – um so viele Monate, wie „Aufschub bei Einspruch“ festlegt.');
    expect(card).toHaveTextContent('Verfassungsänderung');
  });
});

describe('a drafted rule that brings a mechanic (architecture B.7)', () => {
  it('shows the formulas, what they feed into the world and the world\'s self-test', () => {
    const world = governmentState(3).world!;
    const result = parseRuleDraft(TRANSFER_ACCOUNTS, { catalog: ruleCatalog(world) });
    const draft = result && 'draft' in result ? result.draft : null;
    const { unmount } = renderWithI18n(<RuleDraftCard world={world} draft={draft!} model="gpt-test" onAdopt={() => {}} />);
    const card = screen.getByRole('region', { name: 'Neue Regel: Digitale Transferkonten' });
    expect(card).toHaveTextContent('Eine Mechanik in Formeln');
    expect(card).toHaveTextContent('Nutzung ← self.uptake + 0.08 * (p.coverage - self.uptake)');
    expect(card).toHaveTextContent('Problemdruck Rente & soziale Sicherheit += -0.003 * self.uptake');
    expect(card).toHaveTextContent(/Selbsttest der Welt bestanden: zehn Jahre durchgerechnet, alle Werte endlich, die erwartete Richtung stimmt – Problemdruck Rente & soziale Sicherheit: −0,\d+ mit der Idee\./);
    unmount();
    const wrong = parseRuleDraft({ ...TRANSFER_ACCOUNTS, mechanic: { ...TRANSFER_ACCOUNTS.mechanic, checks: [{ port: 'problem', issue: 'issue:pensions_social', direction: 'up' }] } }, { catalog: ruleCatalog(world) });
    renderWithI18n(<RuleDraftCard world={world} draft={wrong && 'draft' in wrong ? wrong.draft : draft!} model="gpt-test" onAdopt={() => {}} />);
    expect(screen.getByRole('region', { name: 'Neue Regel: Digitale Transferkonten' })).toHaveTextContent('Selbsttest nicht bestanden: Erwartet war, dass die Idee den Problemdruck bei „Rente & soziale Sicherheit“ erhöht; in zehn Jahren senkt sie ihn. Die Mechanik wird nicht übernommen; die Regel gilt ohne sie.');
  });
});
