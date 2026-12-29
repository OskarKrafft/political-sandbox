import { unlock } from '@/lib/server/ai-access';

/** Unlocks the AI on this device with the server's access code (`lib/server/ai-access.ts`). Never calls a model. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { code?: unknown } | null;
  return unlock(request, typeof body?.code === 'string' ? body.code.slice(0, 200) : '');
}
