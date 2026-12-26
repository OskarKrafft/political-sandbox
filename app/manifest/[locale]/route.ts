import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ locale: 'de' }, { locale: 'en' }];
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const name = locale === 'en' ? 'Majorities' : 'Mehrheiten';
  const manifest: MetadataRoute.Manifest = {
    id: '/',
    lang: locale,
    name,
    short_name: name,
    start_url: '/' + locale,
    scope: '/',
    display: 'standalone',
    background_color: '#F4B51E',
    theme_color: '#F4B51E',
    icons: [
      { src: '/icons/chamber-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/chamber-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/chamber-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  return Response.json(manifest, { headers: { 'Content-Type': 'application/manifest+json' } });
}
