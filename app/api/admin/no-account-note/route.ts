import { NextRequest, NextResponse } from 'next/server';
import { requireApiAdmin } from '@/lib/auth/require-api-admin';
import { verifyCsrf } from '@/lib/csrf';
import { logger } from '@/lib/logger';
import { isNoAccountNoteOn, setNoAccountNoteOn } from '@/lib/auth/no-account-note-switch';

export async function GET(request: NextRequest) {
  const authError = await requireApiAdmin(request);
  if (authError) return authError;
  return NextResponse.json({ on: await isNoAccountNoteOn() });
}

export async function POST(request: NextRequest) {
  const authError = await requireApiAdmin(request);
  if (authError) return authError;
  const crossSite = verifyCsrf(request);
  if (crossSite) return crossSite;

  const body: unknown = await request.json().catch(() => null);
  const on = typeof body === 'object' && body !== null ? (body as { on?: unknown }).on : undefined;
  if (typeof on !== 'boolean') {
    return NextResponse.json({ error: 'Say on: true or on: false.' }, { status: 400 });
  }

  try {
    await setNoAccountNoteOn(on);
  } catch (error) {
    logger.error('no-account note switch save failed', error, { on });
    return NextResponse.json({ error: 'The switch could not be saved. Try again in a minute.' }, { status: 503 });
  }
  return NextResponse.json({ on });
}
