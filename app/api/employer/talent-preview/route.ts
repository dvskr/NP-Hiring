import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { talentPoolWhere } from '@/lib/candidate-pool';
import { brand } from '@/config/brand';

/**
 * GET /api/employer/talent-preview
 * Returns up to 6 anonymized real clinicians from the opted-in talent pool
 * for the Employer Dashboard's Talent Pool preview strip.
 */
export async function GET(req: NextRequest) {
    const rateLimitRes = await rateLimit(req, 'employer:talent-preview', RATE_LIMITS.employer);
    if (rateLimitRes) return rateLimitRes;

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const profile = await prisma.userProfile.findUnique({
        where: { supabaseId: user.id },
        select: { role: true },
    });
    if (!profile || !['employer', 'admin'].includes(profile.role)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const where = talentPoolWhere();
    const [total, rows] = await Promise.all([
        prisma.userProfile.count({ where }),
        prisma.userProfile.findMany({
            where,
            orderBy: { updatedAt: 'desc' },
            take: 6,
            select: {
                supabaseId: true,
                firstName: true,
                lastName: true,
                headline: true,
                yearsExperience: true,
                preferredWorkMode: true,
                licenseStates: true,
                specialties: true,
            },
        }),
    ]);

    const candidates = rows.map((c) => {
        const displayName = c.firstName
            ? `${c.firstName} ${c.lastName ? `${c.lastName.charAt(0)}.` : ''}`.trim()
            : `${brand.niche.short} Clinician`;
        const states = c.licenseStates
            ? c.licenseStates.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 3)
            : [];
        const specialties = c.specialties
            ? c.specialties.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 2)
            : [];
        return {
            id: c.supabaseId,
            displayName,
            headline: c.headline || `${brand.niche.short} Clinician`,
            yearsExperience: c.yearsExperience,
            preferredWorkMode: c.preferredWorkMode,
            states,
            specialties,
        };
    });

    return NextResponse.json({ total, candidates });
}
