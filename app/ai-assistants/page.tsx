import type { Metadata } from 'next';
import Link from 'next/link';
import { Briefcase, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import { brand } from '@/config/brand';
import './ai-assistants.css';

export const metadata: Metadata = {
  title: `Use ${brand.name} in ChatGPT and Claude`,
  description: `Connect ${brand.name} to ChatGPT or Claude via MCP to search NP jobs, compare advertised pay, apply with your profile, or manage employer postings.`,
  alternates: { canonical: `${brand.baseUrl}/ai-assistants` },
};

const CANDIDATE_MCP_URL = `${brand.baseUrl}/mcp`;
const EMPLOYER_MCP_URL = `${brand.baseUrl}/mcp/employer`;

export default function AiAssistantsPage() {
  return (
    <div className="aia-page">
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: brand.baseUrl },
          { name: 'ChatGPT and Claude', url: `${brand.baseUrl}/ai-assistants` },
        ]}
      />
      <section className="aia-hero" aria-labelledby="aia-heading">
        <div className="aia-hero-inner">
          <span className="aia-kicker">
            <Sparkles size={13} aria-hidden /> Official MCP Connectors
          </span>
          <h1 id="aia-heading" className="aia-title">
            Use {brand.name} inside ChatGPT &amp; Claude
          </h1>
          <p className="aia-lede">
            Search live NP roles, check advertised pay, apply with your saved profile, or manage your employer postings and applicants directly from your AI assistant.
          </p>
        </div>
      </section>

      <div className="aia-body">
        <div className="aia-grid">
          <section className="aia-card" aria-labelledby="aia-seeker-heading">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#B8185F', fontWeight: 700, fontSize: 13 }}>
              <UserCheck size={16} aria-hidden /> For Job Seekers
            </div>
            <h2 id="aia-seeker-heading" className="aia-card-title">
              Job Seeker Connector
            </h2>
            <ul className="aia-list">
              <li>Search live NP roles by state, work mode, and advertised pay.</li>
              <li>Check advertised salary medians, convert pay, and compare W-2 vs 1099 offers.</li>
              <li>Review and submit Easy Apply applications using your saved {brand.name} profile and resume.</li>
              <li>Track applications, manage saved jobs, and configure job alerts.</li>
            </ul>
            <div>
              <p style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 700, color: '#6B4655' }}>Connector URL</p>
              <code className="aia-code">{CANDIDATE_MCP_URL}</code>
            </div>
            <ul className="aia-prompts">
              <li>&ldquo;Find remote NP roles with disclosed salary&rdquo;</li>
              <li>&ldquo;Compare my top two saved jobs side by side&rdquo;</li>
              <li>&ldquo;Where do my current applications stand?&rdquo;</li>
            </ul>
          </section>

          <section className="aia-card" aria-labelledby="aia-employer-heading">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#B8185F', fontWeight: 700, fontSize: 13 }}>
              <Briefcase size={16} aria-hidden /> For Employers
            </div>
            <h2 id="aia-employer-heading" className="aia-card-title">
              Employer Connector
            </h2>
            <ul className="aia-list">
              <li>List your active postings with real views, apply clicks, and applicant counts.</li>
              <li>Review applicants in order, update pipeline stages on your explicit instruction, and save private notes.</li>
              <li>Pause or resume live postings and inspect visible Talent Pool previews.</li>
              <li>Check current posting pricing and jump straight to Stripe checkout on the website.</li>
            </ul>
            <div>
              <p style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 700, color: '#6B4655' }}>Employer Connector URL</p>
              <code className="aia-code">{EMPLOYER_MCP_URL}</code>
            </div>
            <ul className="aia-prompts">
              <li>&ldquo;How are my live NP postings performing this week?&rdquo;</li>
              <li>&ldquo;List the newest applicants for my full-time role&rdquo;</li>
              <li>&ldquo;Browse visible NP candidates licensed in Texas&rdquo;</li>
            </ul>
          </section>
        </div>

        <section className="aia-card" aria-labelledby="aia-privacy-heading">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#B8185F', fontWeight: 700, fontSize: 13 }}>
            <ShieldCheck size={16} aria-hidden /> Security &amp; OAuth 2.1 Controls
          </div>
          <h2 id="aia-privacy-heading" className="aia-card-title">
            Private, Scoped, and Revocable Anytime
          </h2>
          <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.6, color: '#6B4655' }}>
            Both connectors use OAuth 2.1 with PKCE and strict single-endpoint scoping. A job seeker token can never call employer tools, and an employer token can never submit applications as a candidate. Manage or revoke connected apps anytime in <Link href="/settings" style={{ color: '#B8185F', fontWeight: 700 }}>Account Settings</Link>.
          </p>
        </section>
      </div>
    </div>
  );
}
