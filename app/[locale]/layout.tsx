import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
// Archivo with its width and weight axes, self-hosted: no request to a font service, and it works offline (a desktop app).
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/archivo/wdth-italic.css';
// Newsreader for titles (palette v5, December 15, 2026), self-hosted like Archivo.
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import "../globals.css";
import { OfflineGame } from '@/components/common/OfflineGame';
import { THEME_SCRIPT } from '@/lib/theme-script';

export const viewport: Viewport = { themeColor: '#F4B51E' };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const title = locale === 'en' ? 'Majorities' : 'Mehrheiten';
  return {
    title,
    description: locale === 'en'
      ? 'A political sandbox set in Germany after the 2025 election. Try an idea and build a majority.'
      : 'Ein Politik-Sandkasten: Deutschland nach der Bundestagswahl 2025, durchgerechnet von einem Weltmodell mit offenen Annahmen.',
    manifest: '/manifest/' + locale,
    icons: { apple: '/icons/chamber-180.png' },
    appleWebApp: { capable: true, title, statusBarStyle: 'default' },
  };
}

export default async function LocaleLayout({
  children,
  params
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  // Ensure that the incoming locale is valid
  const { locale } = await params;

  // Providing all messages to the client
  // side is the easiest way to get started
  const messages = await getMessages();

  return (
    <html lang={locale} data-theme="dark" suppressHydrationWarning>
      <head>
        {/* Sets the light or dark theme before the first paint, from the player's choice or the system (lib/theme.ts). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="antialiased">
        <NextIntlClientProvider messages={messages}>
          <OfflineGame>{children}</OfflineGame>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
