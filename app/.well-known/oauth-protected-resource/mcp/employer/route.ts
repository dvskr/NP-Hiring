import { NextResponse } from 'next/server';
import { DISCOVERY_HEADERS, protectedResourceMetadata } from '@/lib/mcp/oauth/metadata';

export const dynamic = 'force-dynamic';

export function GET() {
  return NextResponse.json(protectedResourceMetadata('employer'), { headers: DISCOVERY_HEADERS });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: DISCOVERY_HEADERS });
}
