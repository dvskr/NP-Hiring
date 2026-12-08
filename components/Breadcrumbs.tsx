import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';
import { brand } from '@/config/brand';

interface BreadcrumbItem {
  label: string;
  href?: string; // Optional - last item has no link
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
}

export default function Breadcrumbs({ items }: BreadcrumbsProps) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl;

  // Generate JSON-LD schema for SEO
  const schemaData = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.label,
      item: item.href ? `${baseUrl}${item.href}` : undefined,
    })),
  };

  return (
    <>
      {/* Schema markup for SEO.
          B29: labels carry aggregator-sourced job titles on job pages —
          escape < and > so a literal "</script>" can never terminate this
          element early (same pattern as components/JobStructuredData.tsx). */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schemaData)
            .replace(/</g, '\\u003c')
            .replace(/>/g, '\\u003e'),
        }}
      />

      {/* Visual breadcrumbs, in the Berry palette (2026-12-08): plum muted
          links and chevrons (7.6:1 on cream, 6.2 on apricot), ink for the
          page you are on, berry on hover. The pink-400 hover they replace
          read 2.5:1 on cream. */}
      <nav aria-label="Breadcrumb" className="mb-4">
        <ol className="flex items-center flex-wrap gap-1 text-sm">
          {items.map((item, index) => (
            // The page you are on (the crumb without a link) keeps its whole
            // name when its line has room; min-w-0 lets its item shrink to
            // the line, so a name wider than the line still ends in an
            // ellipsis. A 140px cap on phones once cut "Job Description
            // Guide" short on a line of its own.
            <li key={index} className={item.href ? 'flex items-center' : 'flex items-center min-w-0'}>
              {index > 0 && (
                <ChevronRight
                  className="w-4 h-4 mx-1 flex-shrink-0"
                  style={{ color: 'var(--be-muted)' }}
                  aria-hidden="true"
                />
              )}
              {item.href ? (
                <Link
                  href={item.href}
                  className="bc-link flex items-center gap-1 transition-colors"
                  style={{ color: 'var(--be-muted)' }}
                >
                  {index === 0 && <Home className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{item.label}</span>
                </Link>
              ) : (
                <span
                  className="font-medium truncate"
                  style={{ color: 'var(--be-ink)' }}
                >
                  {item.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <style>{`
        .bc-link:hover {
          color: var(--be-berry) !important;
        }
      `}</style>
    </>
  );
}
