import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { employerJobOwnershipBranches, type EmployerJobOwner } from '@/lib/employer-ownership';

export interface OwnApplication {
    readonly id: string;
    readonly jobId: string;
    readonly jobTitle: string;
    readonly appliedAt: string;
}

function openApplicationsWhere(viewer: EmployerJobOwner, jobId?: string | null): Prisma.JobApplicationWhereInput {
    return {
        consentGiven: true,
        withdrawnAt: null,
        status: { not: 'withdrawn' },
        ...(jobId ? { jobId } : {}),
        job: {
            is: {
                employerJobs: {
                    is: {
                        OR: employerJobOwnershipBranches(viewer),
                    },
                },
            },
        },
    };
}

/**
 * Finds an active, non-withdrawn platform application from `candidateId` to one of
 * this employer's postings. Applicants are free to open and message (never spend an
 * unlock or InMail credit, and remain reachable even after a posting ends).
 */
export async function findOwnApplication(
    viewer: EmployerJobOwner,
    candidateId: string,
    jobId?: string | null,
): Promise<OwnApplication | null> {
    if (!candidateId || !prisma.jobApplication?.findFirst) return null;
    try {
        const row = await prisma.jobApplication.findFirst({
            where: {
                userId: candidateId,
                ...openApplicationsWhere(viewer, jobId),
            },
            orderBy: { appliedAt: 'desc' },
            select: {
                id: true,
                jobId: true,
                appliedAt: true,
                job: { select: { title: true } },
            },
        });
        if (!row) return null;
        return {
            id: row.id,
            jobId: row.jobId,
            jobTitle: row.job.title,
            appliedAt: row.appliedAt.toISOString(),
        };
    } catch {
        return null;
    }
}

export async function findOwnApplicationRefs(
    viewer: EmployerJobOwner,
    candidateIds: readonly string[],
): Promise<Map<string, OwnApplication>> {
    const map = new Map<string, OwnApplication>();
    if (!candidateIds.length || !prisma.jobApplication?.findMany) return map;
    try {
        const rows = await prisma.jobApplication.findMany({
            where: {
                userId: { in: [...candidateIds] },
                ...openApplicationsWhere(viewer),
            },
            orderBy: { appliedAt: 'desc' },
            select: {
                id: true,
                userId: true,
                jobId: true,
                appliedAt: true,
                job: { select: { title: true } },
            },
        });
        for (const row of rows) {
            if (!map.has(row.userId)) {
                map.set(row.userId, {
                    id: row.id,
                    jobId: row.jobId,
                    jobTitle: row.job.title,
                    appliedAt: row.appliedAt.toISOString(),
                });
            }
        }
    } catch {
        // Non-blocking fallback when partial mock DBs omit jobApplication
    }
    return map;
}
