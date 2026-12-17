import { ArrowUpRight } from 'lucide-react';

const SISTER_BOARDS = [
  { name: 'PMHNP Hiring', role: 'Psychiatric Mental Health NPs', url: 'https://pmhnphiring.com', host: 'pmhnphiring.com' },
  { name: 'NP Hiring', role: 'Nurse Practitioners (All Specialties)', url: 'https://nphiring.com', host: 'nphiring.com' },
  { name: 'PA Jobs Hub', role: 'Physician Assistants', url: 'https://pajobshub.com', host: 'pajobshub.com' },
  { name: 'CRNA Jobs Hub', role: 'Certified Registered Nurse Anesthetists', url: 'https://crnajobshub.com', host: 'crnajobshub.com' },
  { name: 'ABA Hiring', role: 'BCBAs, BCaBAs & RBTs', url: 'https://abahiring.com', host: 'abahiring.com' },
  { name: 'SLP Jobs Hub', role: 'Speech-Language Pathologists', url: 'https://slpjobshub.com', host: 'slpjobshub.com' },
  { name: 'Therapist Jobs Hub', role: 'LCSWs, LPCs, LMFTs & Psychologists', url: 'https://therapistjobshub.com', host: 'therapistjobshub.com' },
] as const;

export default function CompanyShelf() {
  const sisters = SISTER_BOARDS.filter((board) => board.host !== 'nphiring.com');
  return (
    <section
      aria-labelledby="akari-shelf-heading"
      style={{ padding: '44px 20px', background: '#FFF8F2' }}
    >
      <div style={{ maxWidth: 1140, margin: '0 auto' }}>
        <p style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 800, letterSpacing: '0.09em', textTransform: 'uppercase', color: '#B8185F' }}>
          Akari Labs Network
        </p>
        <h2
          id="akari-shelf-heading"
          style={{ margin: '0 0 8px', fontFamily: 'var(--font-lora), Georgia, serif', fontSize: 'clamp(24px, 3vw, 34px)', color: '#3A1626' }}
        >
          Built alongside six sister clinical job boards
        </h2>
        <p style={{ margin: '0 0 24px', maxWidth: '64ch', fontSize: 15, color: '#6B4254', lineHeight: 1.6 }}>
          Each board is built for one clinical discipline with its own salary benchmarks, scope-of-practice data, and employer desk.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
          {sisters.map((board) => (
            <a
              key={board.host}
              href={board.url}
              target="_blank"
              rel="noopener noreferrer"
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
              <span style={{ fontSize: 13.5, color: '#6B4254', lineHeight: 1.45 }}>{board.role}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
