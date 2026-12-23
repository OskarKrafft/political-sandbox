import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { AppShell } from './AppShell';

const shell = (inert?: boolean) => renderWithI18n(
  <AppShell view="lage" onView={() => {}} party={{ name: 'SPD', color: '#E3000F' }} month="März 2025" inert={inert}>
    <button type="button">Monat ohne Karte beenden</button>
  </AppShell>,
);

describe('the app shell', () => {
  it('lets nothing behind the turning month be tapped or focused', () => {
    shell(true);
    expect(screen.getByRole('button', { name: 'Monat ohne Karte beenden', hidden: true }).closest('[inert]')).not.toBeNull();
  });

  it('is live otherwise', () => {
    shell();
    expect(screen.getByRole('button', { name: 'Monat ohne Karte beenden' }).closest('[inert]')).toBeNull();
  });
});
