import { ArrowUpRight } from 'lucide-react';
import { brand } from '@/config/brand';
import { sisterBoards } from '@/lib/job-board-network';

/**
 * The company's other job boards, on /about.
 *
 * The boards are the network list the footer reads (lib/job-board-network.ts):
 * every live board but this one. No board's name or address is spelled here,
 * and a board that is not open to the public yet is never linked.
 *
 * Every link is rel="nofollow" (owner rule: a network list is never
 * followed). Sites with one owner linking each other vouch for nothing, so
 * the list is for readers, as the footer's "More Job Boards" is. The links
 * open a new tab, so they carry noopener and noreferrer too.
 */
export const NETWORK_LINK_REL = 'nofollow noopener noreferrer';

/** The operating company's name without its legal suffix ("Example Labs" from "Example Labs LLC"). */
const COMPANY = brand.legal.entityName.replace(/,? (LLC|L\.L\.C\.|Inc\.?|Ltd\.?|Corp\.?)$/i, '');

const COUNT_WORDS: readonly string[] = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** "six sister clinical job boards", counted from the list, so the heading never claims a board it does not show. */
function sisterCount(count: number): string {
  const word = COUNT_WORDS[count] ?? String(count);
  return `${word} sister clinical job board${count === 1 ? '' : 's'}`;
}

export default function CompanyShelf() {
  const sisters = sisterBoards();
  if (sisters.length === 0) return null;
  return (
    <section
      aria-labelledby="company-shelf-heading"
      style={{ padding: '44px 20px', background: '#FFF8F2' }}
    >
      <div style={{ maxWidth: 1140, margin: '0 auto' }}>
        <p style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 800, letterSpacing: '0.09em', textTransform: 'uppercase', color: '#B8185F' }}>
          {COMPANY} Network
        </p>
        <h2
          id="company-shelf-heading"
          style={{ margin: '0 0 8px', fontFamily: 'var(--font-lora), Georgia, serif', fontSize: 'clamp(24px, 3vw, 34px)', color: '#3A1626' }}
        >
          Built alongside {sisterCount(sisters.length)}
        </h2>
        <p style={{ margin: '0 0 24px', maxWidth: '64ch', fontSize: 15, color: '#6B4254', lineHeight: 1.6 }}>
          Each board is built for one clinical discipline with its own salary benchmarks, scope-of-practice data, and employer desk.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
          {sisters.map((board) => (
            <a
              key={board.url}
              href={board.url}
              target="_blank"
              rel={NETWORK_LINK_REL}
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 6,
                padding: '18px 20px',
                borderRadius: 18,
                background: '#FFFFFF',
                border: '1px solid #F7C6DB',
                textDecoration: 'none',
                color: '#3A1626',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 16, fontWeight: 800, color: '#3A1626' }}>{board.name}</span>
                <ArrowUpRight size={15} style={{ color: '#B8185F', flexShrink: 0 }} aria-hidden="true" />
              </div>
              <span style={{ fontSize: 13.5, color: '#6B4254', lineHeight: 1.45 }}>{new URL(board.url).host}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
