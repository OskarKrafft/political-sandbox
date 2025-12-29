import React, { ReactElement } from 'react';
import { render as rtlRender, RenderOptions } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../messages/en.json';

function renderWithI18n(ui: ReactElement, { locale = 'en', ...options }: RenderOptions & { locale?: string } = {}) {
    return rtlRender(
        <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
            {ui}
        </NextIntlClientProvider>,
        options
    );
}

export * from '@testing-library/react';
export { renderWithI18n };
