'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Briefcase, Target, Users, Menu, X, Home, BarChart3, Wrench, FileText, Settings, Mail, Activity, HeartPulse, Search, GitBranch, GraduationCap, ShieldCheck, Quote, BadgeCheck, Building2, Package, BookOpen, Building, Share2, UserCheck } from 'lucide-react';

const navItems = [
  { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
  { name: 'Pipeline Flow', href: '/admin/pipeline', icon: GitBranch },
  { name: 'Jobs', href: '/admin/jobs', icon: Briefcase },
  { name: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
  { name: 'Tools Usage', href: '/admin/tools', icon: Wrench },
  { name: 'SEO Health', href: '/admin/seo-health', icon: Search },
  { name: 'Users & Subscribers', href: '/admin/users', icon: Users },
  // Every employer organization (accounts and posts that share an account or
  // a business mail domain) with its payments, applicants and hiring progress.
  { name: 'Employers', href: '/admin/employers', icon: Building },
  // The only writer of UserProfile.verifiedEmployerOrgKeys: confirming an
  // account is the employer it named gives its posts the Verified employer
  // check and lets its paid post hide that employer's free copies. Not the
  // same as Profile Claims below, which verifies a company profile claim.
  { name: 'Verify Employers', href: '/admin/verify-employers', icon: UserCheck },
  { name: 'Employer Outreach', href: '/admin/outreach', icon: Target },
  // Ready-to-paste social posts for every live paid post, with tracked links
  // and the log of where each one went out.
  { name: 'Social Kit', href: '/admin/social-kit', icon: Share2 },
  { name: 'PD Campaign', href: '/admin/pd-campaign', icon: GraduationCap },
  { name: 'Email Broadcasts', href: '/admin/email', icon: Mail },
  { name: 'DMARC', href: '/admin/dmarc', icon: ShieldCheck },
  { name: 'Blog', href: '/admin/blog', icon: FileText },
  { name: 'Testimonials', href: '/admin/testimonials', icon: Quote },
  // The review queue at this href is the ONLY writer of Company.claimVerifiedAt.
  // Without an entry here the moderation loop never closes: every submitted
  // claim stays pending and the public "our team reviews claims by hand"
  // promise on /companies/[slug] goes unmet.
  { name: 'Profile Claims', href: '/admin/company-claims', icon: BadgeCheck },
  // The classification queue at this href is the ONLY writer of
  // Company.recruitmentType (direct hire vs staffing agency, teardown A6).
  // Without an entry here the human-classification loop never starts and the
  // candidate-side employer-type filter stays permanently empty.
  { name: 'Companies', href: '/admin/companies', icon: Building2 },
  // The 5-post pack back office, the only place a pack is changed by hand:
  // revoke unused posts (a partial refund issued in Stripe, which the
  // webhook only alerts on), move the use-by date, restore a post spent in
  // error. It replaced the Employer plan page, deleted with the plan code.
  { name: 'Post Packs', href: '/admin/post-packs', icon: Package },
  // The guides store back office: find a reader's purchases by email and
  // give one a new library link, which cuts off the old link (a library
  // token never expires, so a forwarded delivery email is lasting access).
  { name: 'Guides', href: '/admin/guides', icon: BookOpen },
  { name: 'Job Health', href: '/admin/health', icon: HeartPulse },
  { name: 'Cron & Triggers', href: '/admin/cron', icon: Activity },
  { name: 'Settings', href: '/admin/settings', icon: Settings },
];

export default function AdminSidebar({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin';
    return pathname.startsWith(href);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F5F6F8' }}>
      {/* Mobile Header */}
      <div
        className="lg:hidden fixed top-0 left-0 right-0 z-50"
        style={{
          background: '#FFFFFF',
          borderBottom: '1px solid #E8ECF0',
          padding: '12px 16px',
          boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
        }}
      >
        <div className="flex items-center justify-between">
          <h1 style={{ fontSize: '18px', fontWeight: 700, color: '#1A2E35', fontFamily: 'var(--font-lora), Georgia, serif' }}>
            Admin Panel
          </h1>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            style={{
              padding: '8px',
              borderRadius: '12px',
              color: '#6B7F8A',
              background: '#F0F3F2',
              border: '1px solid rgba(255,255,255,0.5)',
              cursor: 'pointer',
              boxShadow: '3px 3px 8px rgba(0,0,0,0.05), -2px -2px 6px rgba(255,255,255,0.8)',
            }}
            aria-label="Toggle sidebar"
          >
            {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.4)', backdropFilter: 'blur(4px)' }}
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar
          Layout contract (P10 admin-revalidate #1/#2): the aside is a flex
          column of header / scrolling nav / footer. The nav is the only
          scroll container, so every link stays reachable at short viewports
          (1280x720 cannot fit all links), and the footer sits in normal flow
          instead of being absolutely positioned over the lowest links. Below
          lg the drawer starts under the fixed 65px mobile bar (z-50) rather
          than behind it, and skips its own duplicate "Admin Panel" header. */}
      <aside
        className={`fixed top-[65px] lg:top-0 left-0 bottom-0 z-40 flex flex-col transition-transform duration-300 ease-in-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
        style={{
          width: '260px',
          background: 'linear-gradient(180deg, #FFFFFF 0%, #F8FAF9 100%)',
          borderRight: '1px solid #E8ECF0',
          boxShadow: '4px 0 20px rgba(0,0,0,0.03)',
        }}
      >
        {/* Sidebar Header */}
        <div
          className="hidden lg:flex items-center shrink-0"
          style={{
            height: '68px',
            padding: '0 24px',
            borderBottom: '1px solid #E8ECF0',
          }}
        >
          <Link href="/admin" className="flex items-center gap-3" style={{ textDecoration: 'none' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '12px',
                background: 'linear-gradient(145deg, #BE185D, #9D174D)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '3px 3px 8px rgba(190,24,93,0.2), inset 1px 1px 3px rgba(255,255,255,0.2)',
              }}
            >
              <span style={{ color: '#fff', fontWeight: 800, fontSize: '14px' }}>A</span>
            </div>
            <span style={{
              fontWeight: 700, fontSize: '16px', color: '#1A2E35',
              fontFamily: 'var(--font-lora), Georgia, serif',
            }}>
              Admin Panel
            </span>
          </Link>
        </div>

        {/* Navigation */}
        <nav
          aria-label="Admin navigation"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
          style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '2px' }}
        >
          {navItems.map((item: typeof navItems[number]) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '8px 14px',
                  flexShrink: 0,
                  borderRadius: '14px',
                  textDecoration: 'none',
                  fontSize: '14px',
                  lineHeight: '20px',
                  fontWeight: active ? 600 : 450,
                  transition: 'all 0.2s',
                  backgroundColor: active ? '#FDF2F8' : 'transparent',
                  color: active ? '#BE185D' : '#6B7F8A',
                  boxShadow: active
                    ? '4px 4px 10px rgba(190,24,93,0.08), -2px -2px 6px rgba(255,255,255,0.8), inset 2px 2px 4px rgba(255,255,255,0.6)'
                    : 'none',
                  border: active ? '1px solid rgba(190,24,93,0.12)' : '1px solid transparent',
                }}
              >
                <Icon size={19} style={{ color: active ? '#BE185D' : '#94A3B8', flexShrink: 0 }} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div
          className="shrink-0"
          style={{
            padding: '12px',
            borderTop: '1px solid #E8ECF0',
          }}
        >
          <Link
            href="/"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '9px 16px',
              fontSize: '14px',
              lineHeight: '20px',
              color: '#6B7F8A',
              textDecoration: 'none',
              borderRadius: '14px',
              transition: 'all 0.2s',
              backgroundColor: '#F0F3F2',
              border: '1px solid rgba(255,255,255,0.5)',
              boxShadow: '3px 3px 8px rgba(0,0,0,0.04), -2px -2px 6px rgba(255,255,255,0.8), inset 2px 2px 4px rgba(255,255,255,0.6)',
            }}
          >
            <Home size={18} style={{ color: '#BE185D' }} />
            Back to Site
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="lg:pl-64 pt-16 lg:pt-0">
        <div className="adm-main" style={{ minHeight: '100vh' }}>
          {children}
        </div>
      </main>
    </div>
  );
}
