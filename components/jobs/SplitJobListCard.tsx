'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { BadgeCheck, Bookmark, Zap } from 'lucide-react';
import { Job } from '@/lib/types';
import { slugify, getJobFreshness } from '@/lib/utils';
import { displayJobTitle } from '@/lib/display-job-title';
import { displayText } from '@/lib/display-text';
import { normalizeDisplaySalary } from '@/lib/salary-display';
import { effectiveExperienceLabel, effectiveNewGradFriendly } from '@/lib/experience-label';
import useSavedJobs from '@/lib/hooks/useSavedJobs';
import useAppliedJobs from '@/lib/hooks/useAppliedJobs';
import { useViewedJobs } from '@/lib/hooks/useViewedJobs';
import { trackJobClick } from '@/lib/analytics';
import { buildTrackedJobItem } from '@/components/analytics/ViewTrackers';

interface SplitJobListCardProps {
  readonly job: Job;
  readonly selected: boolean;
  readonly onSelect: (job: Job) => void;
  readonly listName?: string;
  readonly listIndex?: number;
}

function buildRowSalary(job: Job): string | null {
  if (job.displaySalary) return normalizeDisplaySalary(job.displaySalary);
  const min = job.normalizedMinSalary;
  const max = job.normalizedMaxSalary;
  if (!min && !max) return job.salaryRange || null;
  const fmt = (n: number) => (n >= 1000 ? `$${(n / 1000).toFixed(0)}K` : `$${n.toLocaleString()}`);
  const period = job.salaryPeriod === 'hourly' ? '/hr' : '/yr';
  if (min && max && min !== max) return `${fmt(min)} to ${fmt(max)}${period}`;
  if (min) return `${fmt(min)}${period}`;
  if (max) return `${fmt(max)}${period}`;
  return null;
}

export default function SplitJobListCard({
  job,
  selected,
  onSelect,
  listName,
  listIndex,
}: SplitJobListCardProps) {
  const { isSaved, saveJob, removeJob } = useSavedJobs();
  const { isApplied } = useAppliedJobs();
  const { isViewed, markAsViewed, isHydrated } = useViewedJobs();

  const jobSlug = job.slug || slugify(job.title, job.id);
  const jobUrl = `/jobs/${jobSlug}`;
  const saved = isSaved(job.id);
  const applied = isHydrated && isApplied(job.id);
  const viewed = isHydrated && isViewed(jobSlug);

  const freshness = isHydrated
    ? getJobFreshness(job.originalPostedAt ?? job.createdAt)
    : '';

  const titleText = displayJobTitle(job.title);
  const employerText = displayText(job.employer);
  const placeText = displayText(
    job.isRemote
      ? 'Remote'
      : job.city && job.state
        ? `${job.city}, ${job.state}`
        : job.state || job.location || '',
  );
  const salaryDisplay = buildRowSalary(job);
  const expLabel = effectiveExperienceLabel(job);
  const isNewGrad = effectiveNewGradFriendly(job);
  const showFeatured = job.sourceType === 'employer' || job.isFeatured === true;
  const easyApply = job.applyOnPlatform === true;

  const avatarInitial = (job.employer || '?')[0].toUpperCase();
  const avatarHue = (avatarInitial.charCodeAt(0) * 7) % 360;

  const fireListClick = () => {
    if (listName && typeof listIndex === 'number') {
      trackJobClick(
        buildTrackedJobItem({
          id: job.id,
          title: job.title,
          employer: job.employer,
          jobType: job.jobType,
          stateCode: job.stateCode,
          normalizedMinSalary: job.normalizedMinSalary,
        }),
        listName,
        listIndex,
      );
    }
  };

  const handleSelectClick = (e: React.MouseEvent) => {
    fireListClick();
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      markAsViewed(jobSlug);
      return;
    }
    e.preventDefault();
    markAsViewed(jobSlug);
    onSelect(job);
  };

  const handleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (saved) removeJob(job.id);
    else saveJob(job.id);
  };

  return (
    <div
      className="js-row-card"
      data-selected={selected ? 'true' : undefined}
      data-viewed={viewed ? 'true' : undefined}
      onClick={handleSelectClick}
    >
      <div className="js-row-logo">
        {job.companyLogoUrl ? (
          <Image
            src={job.companyLogoUrl}
            alt={`${employerText} logo`}
            width={42}
            height={42}
            sizes="42px"
          />
        ) : (
          <div
            aria-hidden
            className="js-row-avatar"
            style={{ background: `hsl(${avatarHue}, 40%, 48%)` }}
          >
            {avatarInitial}
          </div>
        )}
      </div>

      <div className="js-row-body">
        <h3 style={{ margin: 0 }}>
          <Link
            href={jobUrl}
            className="js-row-title"
            aria-current={selected ? 'true' : undefined}
            onClick={handleSelectClick}
          >
            {titleText}
          </Link>
        </h3>

        <p className="js-row-employer">
          {employerText}
          {job.isVerifiedEmployer && (
            <BadgeCheck
              size={14}
              fill="#1d9bf0"
              color="#ffffff"
              aria-hidden="true"
              style={{ display: 'inline', marginLeft: 4, verticalAlign: '-2px' }}
            />
          )}
        </p>

        {placeText && <p className="js-row-place">{placeText}</p>}

        <div className="js-row-chips">
          {showFeatured && (
            <span className="js-mini-badge" data-tone="featured">
              Featured
            </span>
          )}
          {salaryDisplay && (
            <span className="js-mini-badge" data-tone="pay">
              {salaryDisplay}
            </span>
          )}
          {easyApply && (
            <span className="js-mini-badge" data-tone="easy">
              <Zap size={10} aria-hidden="true" />
              Easy Apply
            </span>
          )}
          {job.jobType && <span className="js-mini-badge">{job.jobType}</span>}
          {isNewGrad && expLabel && (
            <span className="js-mini-badge" data-tone="good">
              New grad
            </span>
          )}
        </div>

        {(freshness || viewed || applied) && (
          <div className="js-row-foot">
            {freshness && <span>{freshness}</span>}
            {applied && <span style={{ color: '#be185d', fontWeight: 700 }}>· Applied</span>}
            {!applied && viewed && <span>· Viewed</span>}
          </div>
        )}
      </div>

      <button
        type="button"
        className="js-row-save"
        aria-label={saved ? 'Remove saved job' : 'Save job'}
        aria-pressed={saved}
        onClick={handleSave}
      >
        <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </div>
  );
}
