'use client';

import { use, useEffect, useState } from 'react';
import { EmpZone } from '@/components/employer/ui';
import { ChecklistLoading } from '@/components/employer/checklist/ChecklistLoading';
import { NotLiveView } from '@/components/employer/checklist/NotLiveView';
import { PostChecklistView } from '@/components/employer/checklist/PostChecklistView';
import {
  buildChecklist,
  type PostChecklist,
  type PostChecklistData,
  type PostFacts,
} from '@/lib/employer/post-checklist';
import { config } from '@/lib/config';

function toPmChecklist(data: PostChecklistData): PostChecklist {
  const now = new Date();
  const expiresAt = data.expiresAt ? new Date(data.expiresAt) : new Date(now.getTime() + config.durationDays * 86_400_000);
  const postedAt = new Date(expiresAt.getTime() - config.durationDays * 86_400_000);
  const byId = new Map(data.rows.map((r) => [r.id, r]));

  const facts: PostFacts = {
    employerJobId: data.employerJobId,
    jobId: data.jobId,
    jobTitle: data.title,
    paymentStatus: 'paid',
    postedAt,
    cycleStartedAt: postedAt,
    jobCreatedAt: postedAt,
    isPublished: data.phase === 'live' || data.phase === 'closing',
    isManuallyUnpublished: data.phase === 'paused' || data.phase === 'archived',
    expiresAt,
    applyOnPlatform: byId.get('easy_apply')?.done ?? true,
    minSalary: byId.get('pay')?.done ? 130000 : null,
    maxSalary: byId.get('pay')?.done ? 165000 : null,
    isFeatured: true,
    humanViewCount: 0,
    applyClickCount: 0,
    isRemote: data.location.toLowerCase().includes('remote'),
    licenseStates: [],
    contactEmail: null,
    notifyOnApplication: true,
    companyLogoUrl: byId.get('profile')?.done ? 'set' : null,
    companyDescription: byId.get('profile')?.done ? 'set' : null,
    screeningQuestions: byId.get('screening')?.done ? 1 : 0,
    screeningKnockouts: 0,
    applications: data.applicantsCount,
    newApplications: data.applicantsCount,
    countedApplications: data.applicantsCount,
    savedCandidates: 0,
    unlocksInCycle: data.unlocksUsed,
    inmailsInCycle: data.inmailsUsed,
    allowanceApplies: true,
    outreachConversations: data.inmailsUsed,
    invites: null,
    shareVisits: 0,
    unreadMessages: 0,
    editToken: data.editToken,
    jobSlug: data.slug,
  };

  return buildChecklist(facts, { aiTalentSearch: false, talentInvites: false }, now);
}

export default function EmployerPostChecklistPage({
  params,
}: {
  params: Promise<{ employerJobId: string }>;
}) {
  const { employerJobId } = use(params);
  const [checklist, setChecklist] = useState<PostChecklist | null>(null);
  const [raw, setRaw] = useState<PostChecklistData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/employer/post-checklist?employerJobId=${encodeURIComponent(employerJobId)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error || 'Could not load this posting checklist.');
        if (!cancelled && data?.checklist) {
          setRaw(data.checklist);
          setChecklist(toPmChecklist(data.checklist));
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load checklist.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [employerJobId]);

  if (loading) {
    return (
      <EmpZone>
        <ChecklistLoading />
      </EmpZone>
    );
  }

  if (error || !checklist || !raw) {
    return (
      <EmpZone>
        <NotLiveView
          title="Posting not found"
          state={{
            status: 'hidden',
            text: error ?? 'We could not find this job posting in your account.',
            action: { label: 'Go to dashboard', href: '/employer/dashboard' },
          }}
        />
      </EmpZone>
    );
  }

  if (raw.phase === 'paused' || raw.phase === 'archived') {
    return (
      <EmpZone>
        <NotLiveView
          title={raw.title}
          state={{
            status: raw.phase === 'archived' ? 'archived' : 'paused',
            text:
              raw.phase === 'archived'
                ? 'This posting is archived and off the job board. Restore it from your dashboard to put it back up.'
                : 'This posting is paused and off the job board. Unpause it from your dashboard when you are ready.',
            action: { label: 'Go to dashboard', href: '/employer/dashboard' },
          }}
        />
      </EmpZone>
    );
  }

  return (
    <EmpZone>
      <PostChecklistView checklist={checklist} variant="page" />
    </EmpZone>
  );
}
