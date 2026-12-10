/**
 * PATCH /api/admin/pd-campaign
 *
 * Updates a single ProgramDirectorLead's outreach_status from the admin
 * dashboard at /admin/pd-campaign. Auth: requireApiAdmin, which answers a
 * JSON 401, 403 or 429 and applies the admin rate limits.
 *
 * Body:
 *   {
 *     id: string,                    // lead UUID
 *     status: 'replied' | 'booked' | 'installed' | 'declined' | 'bounced' | 'not_contacted',
 *     widgetInstalledUrl?: string    // required when status='installed'
 *   }
 */
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireApiAdmin } from '@/lib/auth/require-api-admin'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'

// Statuses an admin can SET via this endpoint. Notably we do NOT include
// 'wave1_sent' / 'wave2_sent': they record a send, and the campaign's send
// script was removed on 2026-12-10, so nothing sets them any more.
const ADMIN_SETTABLE_STATUSES = [
  'not_contacted',
  'replied',
  'booked',
  'installed',
  'declined',
  'bounced',
  'no_response',
] as const

/** Prisma "record to update does not exist" (P2025). */
function isRecordNotFound(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 'P2025'
}

const BODY_SCHEMA = z
  .object({
    id: z.string().uuid(),
    status: z.enum(ADMIN_SETTABLE_STATUSES),
    widgetInstalledUrl: z.string().url().max(500).optional(),
  })
  .refine(
    (b) => b.status !== 'installed' || (b.widgetInstalledUrl && b.widgetInstalledUrl.length > 0),
    { message: 'widgetInstalledUrl is required when status="installed"', path: ['widgetInstalledUrl'] },
  )

export async function PATCH(req: Request): Promise<NextResponse> {
  // The API guard, not the page-style requireAdmin(): this endpoint is called
  // by fetch() from the dashboard, so a refusal must be JSON the caller can
  // read rather than a thrown redirect, and the console's rate limits apply.
  const authError = await requireApiAdmin(req)
  if (authError) return authError

  let parsed: z.infer<typeof BODY_SCHEMA>
  try {
    const body = await req.json()
    parsed = BODY_SCHEMA.parse(body)
  } catch (err) {
    const msg = err instanceof z.ZodError ? err.issues.map((i) => i.message).join('; ') : 'Invalid JSON body'
    return NextResponse.json({ error: msg }, { status: 400 })
  }

  try {
    const updated = await prisma.programDirectorLead.update({
      where: { id: parsed.id },
      data: {
        outreachStatus: parsed.status,
        // Stamp lastContactedAt on a reply so the funnel timeline shows
        // when we actually heard back. Other statuses don't update it.
        ...(parsed.status === 'replied' || parsed.status === 'booked'
          ? { lastContactedAt: new Date() }
          : {}),
        ...(parsed.status === 'installed'
          ? {
              widgetInstalled: true,
              widgetInstalledUrl: parsed.widgetInstalledUrl ?? null,
            }
          : {}),
        // Reset to not_contacted clears the widget flags too — useful
        // for fixing accidental clicks.
        ...(parsed.status === 'not_contacted'
          ? { widgetInstalled: false, widgetInstalledUrl: null, lastContactedAt: null }
          : {}),
      },
      select: { id: true, outreachStatus: true },
    })

    return NextResponse.json({ success: true, lead: updated })
  } catch (err: unknown) {
    // Details stay server-side; the client never sees Prisma internals.
    if (isRecordNotFound(err)) {
      logger.warn('[pd-campaign] lead not found', { id: parsed.id, status: parsed.status })
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
    }
    logger.error('[pd-campaign] failed to update lead', err, { id: parsed.id, status: parsed.status })
    return NextResponse.json({ error: 'Failed to update lead' }, { status: 500 })
  }
}
