'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  Briefcase,
  Clock,
  ExternalLink,
  MapPin,
  Monitor,
  Scale,
} from 'lucide-react';
import { looksLikeHtml } from '@/lib/jd-blocks';
import { sanitizeHtmlContent } from '@/lib/sanitize';
import { expandInlineBullets, splitAtSectionMarkers } from '@/lib/utils';
import ApplyButton, { ApplyButtonPlaceholder } from '@/components/ApplyButton';
import SaveJobButton from '@/components/SaveJobButton';
import ReportJobButton from '@/components/ReportJobButton';
import MessageEmployerButton from '@/components/jobs/MessageEmployerButton';
import ShareButtons from '@/components/ShareButtons';
import Breadcrumbs from '@/components/Breadcrumbs';
import SalaryComparisonWidget from '@/components/SalaryComparisonWidget';
import AboutEmployer from '@/components/AboutEmployer';
import type { JobDetailPayload } from '@/lib/jobs/job-detail-types';
import './job-detail.css';

interface JobDetailViewProps {
  readonly detail: JobDetailPayload;
  readonly mode: 'page' | 'pane';
  readonly breadcrumbs?: { label: string; href?: string }[];
  readonly onOpenAlertModal?: () => void;
}

function formatUsdShort(n: number): string {
  return `$${Math.round(n).toLocaleString()}`;
}

function renderPlainDescription(description: string) {
  const lines = splitAtSectionMarkers(expandInlineBullets(description))
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .filter((line) => !/^•\s*$/.test(line.trim()));

  const cleaned: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const prev = cleaned[cleaned.length - 1];
    const next = lines[i + 1];
    if (!line.trim() && next && next.trim().startsWith('•')) continue;
    if (!line.trim() && prev !== undefined && !prev.trim()) continue;
    cleaned.push(line);
  }

  type Block =
    | { kind: 'bullets'; items: string[] }
    | { kind: 'header'; text: string }
    | { kind: 'para'; text: string };

  const blocks: Block[] = [];
  let pendingBullets: string[] = [];
  const flushBullets = (): void => {
    if (pendingBullets.length === 0) return;
    blocks.push({ kind: 'bullets', items: pendingBullets });
    pendingBullets = [];
  };

  for (let i = 0; i < cleaned.length; i += 1) {
    const trimmed = cleaned[i].trim();
    if (!trimmed) {
      flushBullets();
      continue;
    }
    if (trimmed.startsWith('•')) {
      const content = trimmed.slice(1).trim();
      if (content) pendingBullets.push(content);
      continue;
    }
    flushBullets();
    const isHeader = trimmed === trimmed.toUpperCase() && trimmed.length < 50 && trimmed.length > 2;
    const endsWithColon = trimmed.endsWith(':') && trimmed.length < 60;
    if (isHeader || endsWithColon) blocks.push({ kind: 'header', text: trimmed });
    else blocks.push({ kind: 'para', text: trimmed });
  }
  flushBullets();

  return blocks.map((block, index) => {
    if (block.kind === 'bullets') {
      return (
        <ul key={index} className="list-disc pl-6 my-2 space-y-1">
          {block.items.map((item, i) => (
            <li key={i} className="leading-relaxed pl-1">
              <span>{item}</span>
            </li>
          ))}
        </ul>
      );
    }
    if (block.kind === 'header') {
      return <h3 key={index}>{block.text}</h3>;
    }
    return <p key={index}>{block.text}</p>;
  });
}

export default function JobDetailView({
  detail,
  mode,
  breadcrumbs,
  onOpenAlertModal,
}: JobDetailViewProps) {
  const { job, stateMedianSalaryK, locationContext, companyInfo, employerFacts, otherJobsCount, companyPath } = detail;

  const avatarInitial = (job.employer || '?')[0].toUpperCase();
  const avatarHue = (avatarInitial.charCodeAt(0) * 7) % 360;
  const showFeatured = job.sourceType === 'employer' || job.isFeatured;
  const TitleTag = mode === 'page' ? 'h1' : 'h2';

  const hasSalaryCard = stateMedianSalaryK > 0 && Boolean(job.state);
  const hasLocationCard = Boolean(locationContext);
  const hasEmployerCard = Boolean(
    companyInfo?.description ||
      companyInfo?.website ||
      job.companyWebsite ||
      (employerFacts && employerFacts.openRoles >= 2) ||
      companyPath,
  );
  const contextCount = (hasSalaryCard ? 1 : 0) + (hasLocationCard ? 1 : 0) + (hasEmployerCard ? 1 : 0);

  return (
    <article className="jd-detail" data-mode={mode}>
      {/* ── Centered Header Card ──────────────────────────────────────── */}
      <div className="jd-card jd-head-card">
        <div className="jd-topbar">
          {mode === 'page' && breadcrumbs && breadcrumbs.length > 0 && (
            <Breadcrumbs items={breadcrumbs} />
          )}
          <div className="jd-topbar-actions">
            {mode === 'pane' && (
              <Link href={job.canonicalJobPath} className="jd-open-full-link">
                Open full page
                <ExternalLink size={12} aria-hidden="true" />
              </Link>
            )}
            <ReportJobButton jobId={job.id} jobTitle={job.displayTitle} />
          </div>
        </div>

        {/* Centered Employer Identity Puck */}
        <div className="jd-employer-row">
          <div className="jd-logo-wrap">
            {job.companyLogoUrl ? (
              <Image
                src={job.companyLogoUrl}
                alt={`${job.displayEmployer} logo`}
                width={50}
                height={50}
                sizes="50px"
                className="jd-logo-img"
              />
            ) : (
              <div
                aria-hidden
                className="jd-logo-letter"
                style={{ background: `hsl(${avatarHue}, 40%, 48%)` }}
              >
                {avatarInitial}
              </div>
            )}
            {job.isVerifiedEmployer && (
              <div role="img" aria-label="Verified employer" className="jd-verified-seal">
                <BadgeCheck size={17} fill="#1d9bf0" color="#ffffff" aria-hidden="true" />
              </div>
            )}
          </div>
          <div className="jd-employer-meta">
            {companyPath ? (
              <Link href={companyPath} className="jd-employer-name">
                {job.displayEmployer}
              </Link>
            ) : (
              <span className="jd-employer-name">{job.displayEmployer}</span>
            )}
            <div className="jd-submeta">
              {job.heroLocation && (
                <span className="jd-submeta-item">
                  <MapPin size={13} style={{ color: '#BE185D', flexShrink: 0 }} aria-hidden="true" />
                  {job.heroLocation}
                </span>
              )}
              {job.heroLocation && job.freshness && (
                <span className="jd-dot" aria-hidden="true">·</span>
              )}
              {job.freshness && (
                <span className="jd-submeta-item">{job.freshness}</span>
              )}
            </div>
          </div>
        </div>

        {/* Centered Job Title */}
        <TitleTag className={`jd-title ${mode === 'pane' ? 'jd-title-pane' : ''}`}>
          {job.displayTitle}
        </TitleTag>

        {/* Signature Centered Clay Badges */}
        <div className="jd-clay-badges">
          {showFeatured && (
            <span className="jd-clay-badge" data-tone="featured">
              Featured
            </span>
          )}
          {job.salary && (
            <span className="jd-clay-badge" data-tone="pay">
              {job.salary}
            </span>
          )}
          {job.jobTypeLabel && (
            <span className="jd-clay-badge">
              <Briefcase aria-hidden="true" />
              {job.jobTypeLabel}
            </span>
          )}
          {job.workModeLabel && (
            <span className="jd-clay-badge">
              <Monitor aria-hidden="true" />
              {job.workModeLabel}
            </span>
          )}
          {job.experienceLabel && (
            <span
              className="jd-clay-badge"
              data-tone={job.newGradFriendly ? 'good' : undefined}
            >
              {job.experienceLabel}
            </span>
          )}
        </div>

        {/* Urgent expiry notice (only when closing soon) */}
        {!job.expiryStatus.isExpired && job.expiryStatus.text && (
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <span className="jd-expiry-note">
              <Clock size={13} aria-hidden="true" />
              {job.expiryStatus.text}
              {job.expiryStatus.isUrgent ? '. Apply soon.' : ''}
            </span>
          </div>
        )}

        {/* Centered Primary Actions + Signature Clay Share Pebbles */}
        <div className="jd-actions-bar">
          <div className="jd-actions-primary">
            <div className="jd-apply-slot">
              <Suspense
                fallback={
                  <ApplyButtonPlaceholder
                    jobPath={job.canonicalJobPath}
                    applyLink={job.applyLink}
                    applyOnPlatform={job.applyOnPlatform}
                    sourceType={job.sourceType}
                  />
                }
              >
                <ApplyButton
                  jobId={job.id}
                  applyLink={job.applyLink}
                  jobTitle={job.title}
                  applyOnPlatform={job.applyOnPlatform}
                  sourceType={job.sourceType}
                />
              </Suspense>
            </div>
            <div className="jd-secondary-pair">
              <SaveJobButton
                jobId={job.id}
                jobTitle={job.title}
                employer={job.employer}
                jobType={job.jobType}
                stateCode={job.stateCode}
                sourceProvider={job.sourceProvider}
              />
              {job.sourceType === 'employer' && (
                <MessageEmployerButton
                  jobId={job.id}
                  jobTitle={job.displayTitle}
                  employerName={job.displayEmployer}
                  employerUserId={job.employerUserId}
                />
              )}
            </div>
          </div>

          <div className="jd-share-cluster">
            <p className="jd-share-label">Share</p>
            <ShareButtons
              url={job.canonicalJobUrl}
              title={job.displayTitle}
              company={job.displayEmployer}
            />
          </div>
        </div>
      </div>

      {/* ── About This Role (Clean Structured Description) ────────────── */}
      <div className="jd-card jd-body-card">
        <div className="jd-sec-head">
          <h2 className="jd-sec-title">About this role</h2>
        </div>

        <div className="jd-desc-body prose prose-gray max-w-none">
          {looksLikeHtml(job.description) ? (
            <div
              className="job-description-html"
              dangerouslySetInnerHTML={{ __html: sanitizeHtmlContent(job.description) }}
            />
          ) : (
            renderPlainDescription(job.description)
          )}
        </div>

        {/* High-Intent Similar Job Alert Strip */}
        <div className="jd-alert-strip">
          <h3 className="jd-alert-strip-title">
            Want alerts for similar {job.state ? `${job.state} ` : ''}NP roles?
          </h3>
          <p className="jd-alert-strip-sub">
            Get new matching Nurse Practitioner &amp; APRN openings sent straight to your inbox.
          </p>
          {onOpenAlertModal ? (
            <button type="button" onClick={onOpenAlertModal} className="jd-alert-strip-btn">
              <Bell size={14} aria-hidden="true" />
              Create free job alert
            </button>
          ) : (
            <Link
              href={job.state ? `/job-alerts?location=${encodeURIComponent(job.state)}` : '/job-alerts'}
              className="jd-alert-strip-btn"
            >
              <Bell size={14} aria-hidden="true" />
              Create free job alert
            </Link>
          )}
        </div>
      </div>

      {/* ── Structured Secondary Context (Salary, Location/COL, Employer) ── */}
      {contextCount > 0 && (
        <div className="jd-context-stack">
          {hasSalaryCard && (
            <div className={`jd-context-wrap ${contextCount === 1 ? 'jd-context-wide' : ''}`}>
              <SalaryComparisonWidget
                stateName={job.state}
                stateMedianSalaryK={stateMedianSalaryK}
                jobMinSalary={job.normalizedMinSalary}
                jobMaxSalary={job.normalizedMaxSalary}
              />
            </div>
          )}

          {hasLocationCard && locationContext && (
            <div className={`jd-card jd-context-card ${contextCount === 1 ? 'jd-context-wide' : ''}`}>
              <div className="jd-sec-head">
                <h2 className="jd-sec-title">
                  {locationContext.cityName}, {locationContext.stateCode} Context
                </h2>
              </div>
              <div className="jd-stat-row">
                <div className="jd-stat-box">
                  <div className="jd-stat-label">Cost of living</div>
                  <div className="jd-stat-val" data-accent="berry">
                    {locationContext.colIndex.toFixed(0)}
                  </div>
                  <div style={{ fontSize: '12px', color: '#7a6a62', marginTop: 2 }}>
                    {locationContext.colDeltaPct === 0
                      ? 'At US average'
                      : locationContext.colDeltaPct > 0
                        ? `+${locationContext.colDeltaPct}% vs US avg`
                        : `${locationContext.colDeltaPct}% vs US avg`}
                  </div>
                </div>
                {locationContext.adjustedSalary && (
                  <div className="jd-stat-box">
                    <div className="jd-stat-label">COL-Adjusted Pay</div>
                    <div className="jd-stat-val">
                      {formatUsdShort(locationContext.adjustedSalary.adjustedMin)}–{formatUsdShort(locationContext.adjustedSalary.adjustedMax)}
                    </div>
                    <div style={{ fontSize: '12px', color: '#7a6a62', marginTop: 2 }}>
                      National purchasing power
                    </div>
                  </div>
                )}
              </div>
              {locationContext.authority && (
                <div style={{ fontSize: '13.5px', lineHeight: 1.6, color: '#4a3f3a', textAlign: 'center' }}>
                  <p style={{ margin: '0 0 6px', fontWeight: 700, color: '#1a2e35', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Scale size={14} style={{ color: '#BE185D' }} aria-hidden="true" />
                    {locationContext.stateName}: {locationContext.authority.authority === 'full' ? 'Full Practice Authority' : locationContext.authority.authority === 'reduced' ? 'Reduced Practice' : 'Restricted Practice'}
                  </p>
                  {locationContext.professionNote && (
                    <p style={{ margin: '0 0 6px', fontSize: '12.5px', color: '#7a6a62' }}>
                      {locationContext.professionNote}
                    </p>
                  )}
                  <p style={{ margin: 0 }}>{locationContext.authority.details}</p>
                </div>
              )}
              <div className="jd-inline-links">
                {locationContext.cityJobsHref && (
                  <Link href={locationContext.cityJobsHref} className="jd-inline-link">
                    More jobs in {locationContext.cityName}
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                )}
                <Link href={locationContext.salaryGuideHref} className="jd-inline-link">
                  {locationContext.stateName} NP Salary Guide
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}

          {hasEmployerCard && (
            <div className={`jd-context-wrap ${contextCount === 1 || contextCount === 3 ? 'jd-context-wide' : ''}`}>
              <AboutEmployer
                employerName={job.employer}
                company={companyInfo}
                otherJobsCount={otherJobsCount}
                companyWebsite={job.companyWebsite ?? undefined}
                facts={employerFacts}
              />
            </div>
          )}
        </div>
      )}

      {/* ── Clean Attribution Footer ─────────────────────────────────── */}
      {(job.contentChangedAt || (job.sourceType === 'external' && job.sourceProvider)) && (
        <div className="jd-footnote">
          {job.contentChangedAt && (
            <span>
              Last updated:{' '}
              {new Date(job.contentChangedAt).toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
                timeZone: 'UTC',
              })}
            </span>
          )}
          {job.contentChangedAt && job.sourceType === 'external' && job.sourceProvider && ' · '}
          {job.sourceType === 'external' && job.sourceProvider && (
            job.sourceProvider === 'adzuna' ? (
              <span>
                Posted via{' '}
                <a href="https://www.adzuna.com" target="_blank" rel="nofollow noopener noreferrer">
                  Adzuna
                </a>
              </span>
            ) : (
              <span>Posted via {job.sourceProvider}</span>
            )
          )}
        </div>
      )}
    </article>
  );
}
