/**
 * Renderer for the definition and answer guides (what-is-a-nurse-practitioner,
 * np-vs-pa, np-vs-doctor, np-vs-rn, dnp-vs-np, np-license-by-state and
 * np-certification-renewal). Not a route file.
 *
 * It prints only what a guide's content.ts holds, with Article, FAQPage and
 * BreadcrumbList JSON-LD built from the same data the page shows. The first
 * element under the H1 is the quick answer, by design: it is the passage
 * answer engines lift.
 *
 * Berry Editorial (2026-12-08), a long read in bands (app/resources/
 * read-kit-css.ts): a cream hero with the page's own picture or drawing on a
 * wall of palette shapes; a white band with the ruled "On this page" index;
 * each section on its own ground (blush, white, leaf tint, white, apricot,
 * white, in turn) with its number and drawing in a side rail; the questions
 * on cream, opening onto a white card; the sources on white; related guides
 * on leaf tint; and the berry band at the foot.
 */
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import EditorialByline from '@/components/EditorialByline';
import PhoneRowLimit from '@/components/PhoneRowLimit';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import { BerryCta, Crumbs, FaqMark, Go, HeroWall, LastWord, RelatedBand, Tick, type WallArt, type WallTone } from '@/app/resources/read-kit';
import { READ_CSS } from '@/app/resources/read-kit-css';
import {
    articleJsonLd,
    breadcrumbItems,
    faqPageJsonLd,
    formatGuideDate,
    serializeJsonLd,
    type Block,
    type GuideContent,
    type GuideSection,
    type Inline,
    type Rich,
    type SectionIcon,
} from './guide-model';

/** Each section's drawing, from the site's own icon family. */
const SECTION_ICONS: Record<SectionIcon, BerryIconName> = {
    award: 'award',
    book: 'book',
    compass: 'target',
    graduation: 'graduation',
    layers: 'map',
    listChecks: 'checklist',
    mapPin: 'pin',
    scale: 'scale',
    shield: 'shield',
    stethoscope: 'stethoscope',
    trending: 'trend-up',
    wallet: 'wallet',
};

/**
 * Each page's hero picture, by path, so no two guides share one. Two lifted
 * scenes, the state islands for the license table, and the page's own
 * drawing for the rest. A guide not listed shows its hero icon's drawing.
 */
const HERO_ART: Readonly<Record<string, { art: WallArt; tone: WallTone }>> = {
    '/resources/what-is-a-nurse-practitioner': {
        art: {
            kind: 'scene',
            src: '/images/berry/scenes/pain-management.webp',
            alt: 'Watercolour of a nurse practitioner in scrubs with a stethoscope talking with a patient across a clinic table',
            round: 'practitioner',
        },
        tone: 'apricot',
    },
    '/resources/np-vs-rn': {
        art: {
            kind: 'scene',
            src: '/images/berry/scenes/anesthesia.webp',
            alt: 'Watercolour of a nurse in teal scrubs and a surgical cap smiling beside a monitor cart',
            round: 'np-vs-rn',
        },
        tone: 'blush',
    },
    '/resources/np-vs-pa': { art: { kind: 'icon', icon: 'np-vs-pa', round: 'stethoscope' }, tone: 'blush' },
    '/resources/np-vs-doctor': { art: { kind: 'icon', icon: 'np-vs-doctor', round: 'hospital' }, tone: 'leaf' },
    '/resources/dnp-vs-np': { art: { kind: 'icon', icon: 'dnp-vs-np', round: 'graduation' }, tone: 'apricot' },
    '/resources/np-certification-renewal': { art: { kind: 'icon', icon: 'cert-renewal', round: 'calendar' }, tone: 'leaf' },
    '/resources/np-license-by-state': {
        art: {
            kind: 'islands',
            islands: ['/images/berry/islands/new-york.webp', '/images/berry/islands/new-mexico.webp', '/images/berry/islands/north-carolina.webp'],
        },
        tone: 'apricot',
    },
};

function heroArtOf(guide: GuideContent): { art: WallArt; tone: WallTone } {
    const icon = SECTION_ICONS[guide.heroIcon];
    return HERO_ART[guide.path] ?? { art: { kind: 'icon', icon, round: 'book' }, tone: guide.heroTone === 'pink' ? 'blush' : 'apricot' };
}

/** The sections' grounds, in turn: a tint, then white, so no two neighbours match. */
const SECTION_GROUNDS = ['rl-g-blush', 'rl-g-white', 'rl-g-leaf', 'rl-g-white', 'rl-g-apricot', 'rl-g-white'] as const;

// ─── Copy runs ───────────────────────────────────────────────────────────────

function InlineRun({ run }: { run: Inline }) {
    if (typeof run === 'string') return <>{run}</>;
    if (run.href.startsWith('/')) {
        return <Link href={run.href} className="rl-a">{run.text}</Link>;
    }
    if (run.href.startsWith('#')) {
        return <a href={run.href} className="rl-a">{run.text}</a>;
    }
    return (
        <a href={run.href} target="_blank" rel="noopener noreferrer" className="rl-a">
            {run.text}
        </a>
    );
}

function RichText({ content }: { content: Rich }) {
    return <>{content.map((run, index) => <InlineRun key={index} run={run} />)}</>;
}

// ─── Blocks ──────────────────────────────────────────────────────────────────

type BlockOf<K extends Block['kind']> = Extract<Block, { kind: K }>;

function ChecklistBlock({ block }: { block: BlockOf<'checklist'> }) {
    return (
        <ul className="rl-checks">
            {block.items.map((item, index) => (
                <li key={index}>
                    <Tick />
                    <span><RichText content={item} /></span>
                </li>
            ))}
        </ul>
    );
}

function StepsBlock({ block }: { block: BlockOf<'steps'> }) {
    // A CSS counter numbers the stones, so no digit sits in the page text.
    return (
        <ol className="rl-steps">
            {block.items.map((step) => (
                <li key={step.title}>
                    <h3 className="rl-step-t">{step.title}</h3>
                    <p className="rl-step-d"><RichText content={step.detail} /></p>
                </li>
            ))}
        </ol>
    );
}

function TermsBlock({ block }: { block: BlockOf<'terms'> }) {
    return (
        <dl className="rl-terms">
            {block.items.map((item) => (
                <div key={item.term}>
                    <dt>{item.term}</dt>
                    <dd><RichText content={item.detail} /></dd>
                </div>
            ))}
        </dl>
    );
}

function StatsBlock({ block }: { block: BlockOf<'stats'> }) {
    return (
        <div className="rl-stats">
            <ul>
                {block.items.map((stat) => (
                    <li key={stat.label}>
                        <span className="rl-stat-v">{stat.value}</span>
                        <span className="rl-stat-l">{stat.label}</span>
                    </li>
                ))}
            </ul>
            <p className="rl-caption"><RichText content={block.caption} /></p>
        </div>
    );
}

/** Rows above which a table is a list of states: on a phone it keeps its columns, ten rows at a time. */
const LONG_TABLE_ROWS = 20;

function TableBlock({ block }: { block: BlockOf<'table'> }) {
    const [rowHeader, ...columns] = block.columns;
    const isLong = block.rows.length > LONG_TABLE_ROWS;
    const table = (
        <div className="rl-table-box overflow-x-auto">
            <table className={`${isLong ? 'phone-fit phone-fit-flush' : 'phone-stack phone-stack-flush'} rl-table`} style={{ minWidth: '640px' }}>
                <caption className="sr-only">{block.caption}</caption>
                <thead>
                    <tr>
                        <th scope="col"><span className="sr-only">{rowHeader}</span></th>
                        {columns.map((column) => (
                            <th key={column} scope="col">{column}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {block.rows.map((row) => (
                        <tr key={row.label}>
                            <th scope="row">{row.label}</th>
                            {row.cells.map((cell, index) => (
                                <td key={index} data-label={isLong ? undefined : columns[index]}>
                                    <RichText content={cell} />
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
    // The button names no count: every number these pages print is a sourced figure.
    return isLong ? <PhoneRowLimit total={block.rows.length} noun="rows" label="Show every row">{table}</PhoneRowLimit> : table;
}

function CardsBlock({ block }: { block: BlockOf<'cards'> }) {
    return (
        <ul className="rl-cards">
            {block.items.map((card) => (
                <li key={card.abbreviation}>
                    <div className="rl-card">
                        <p className="rl-card-abbr">{card.abbreviation}</p>
                        <h3 className="rl-card-name">{card.name}</h3>
                        <p className="rl-card-focus">{card.focus}</p>
                        <Link href={card.link.href} className="rl-go-link">
                            {card.link.text} <Go />
                        </Link>
                    </div>
                </li>
            ))}
        </ul>
    );
}

function LinksBlock({ block }: { block: BlockOf<'links'> }) {
    return (
        <ul className="rl-links">
            {block.items.map((link) => (
                <li key={link.href}>
                    <Link href={link.href} className="rl-pill">
                        {link.text} <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                </li>
            ))}
        </ul>
    );
}

function ChoicesBlock({ block }: { block: BlockOf<'choices'> }) {
    return (
        <div className="rl-choices">
            {block.columns.map((column) => (
                <div key={column.heading} className="rl-choice">
                    <h3 className="rl-choice-h">{column.heading}</h3>
                    <ul className="rl-checks">
                        {column.items.map((item, index) => (
                            <li key={index}>
                                <Tick />
                                <span><RichText content={item} /></span>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </div>
    );
}

function BlockView({ block }: { block: Block }) {
    switch (block.kind) {
        case 'paragraph':
            return <p className="rl-p"><RichText content={block.content} /></p>;
        case 'checklist':
            return <ChecklistBlock block={block} />;
        case 'steps':
            return <StepsBlock block={block} />;
        case 'terms':
            return <TermsBlock block={block} />;
        case 'stats':
            return <StatsBlock block={block} />;
        case 'table':
            return <TableBlock block={block} />;
        case 'cards':
            return <CardsBlock block={block} />;
        case 'links':
            return <LinksBlock block={block} />;
        case 'choices':
            return <ChoicesBlock block={block} />;
    }
}

// ─── Page parts ──────────────────────────────────────────────────────────────

function StructuredData({ guide }: { guide: GuideContent }) {
    return (
        <>
            <BreadcrumbSchema items={breadcrumbItems(guide)} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(articleJsonLd(guide)) }} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqPageJsonLd(guide.faqs)) }} />
        </>
    );
}

function Hero({ guide }: { guide: GuideContent }) {
    const { art, tone } = heroArtOf(guide);
    return (
        <section className="rl-hero">
            <div className="rl-hero-in">
                <div className="rl-hero-words">
                    <Crumbs items={[{ label: 'Home', href: '/' }, { label: 'Resources', href: '/resources' }, { label: guide.crumb }]} />
                    <h1 className="rl-h1">{guide.h1}</h1>
                    <p className="rl-answer">{guide.quickAnswer}</p>
                    <p className="rl-updated">
                        Updated <time dateTime={guide.dateModified}>{formatGuideDate(guide.dateModified)}</time>
                    </p>
                    <div className="rl-byline">
                        <EditorialByline variant="hero" />
                    </div>
                </div>
                <HeroWall art={art} tone={tone} />
            </div>
        </section>
    );
}

function TableOfContents({ guide }: { guide: GuideContent }) {
    const entries = [
        ...guide.sections.map((section) => ({ id: section.id, label: section.heading })),
        { id: 'faq', label: guide.faqHeading },
        { id: 'sources', label: 'Sources' },
    ];
    return (
        <nav aria-labelledby="on-this-page" className="rl-band rl-g-white">
            <div className="rl-in rl-index-in">
                <p id="on-this-page" className="rl-index-label">On this page</p>
                <ol className="rl-toc">
                    {entries.map((entry) => (
                        <li key={entry.id}>
                            <a href={`#${entry.id}`}>{entry.label}</a>
                        </li>
                    ))}
                </ol>
            </div>
        </nav>
    );
}

function ContentSection({ section, ground }: { section: GuideSection; ground: string }) {
    return (
        <section id={section.id} aria-labelledby={`${section.id}-heading`} className={`rl-band rl-sec ${ground}`}>
            <div className="rl-in rl-sec-in">
                <div className="rl-rail" aria-hidden="true">
                    <span className="rl-num" />
                    <span className="rl-ico"><BerryIcon name={SECTION_ICONS[section.icon]} size={96} /></span>
                </div>
                <div className="rl-main">
                    <h2 id={`${section.id}-heading`} className="rl-h2"><LastWord text={section.heading} /></h2>
                    <div className="rl-read">
                        {section.blocks.map((block, index) => <BlockView key={index} block={block} />)}
                    </div>
                </div>
            </div>
        </section>
    );
}

function FaqSection({ guide }: { guide: GuideContent }) {
    return (
        <section id="faq" aria-labelledby="faq-heading" className="rl-band rl-g-cream">
            <div className="rl-in rl-faq-in">
                <div className="rl-faq-side">
                    <h2 id="faq-heading" className="rl-h2"><LastWord text={guide.faqHeading} /></h2>
                    <div className="rl-bubble" aria-hidden="true">
                        <BerryIcon name="question" size={120} />
                    </div>
                </div>
                {/* Native details, so every answer is in the page's HTML: the
                    visible questions and the FAQPage JSON-LD stay one list.
                    The first is open on a wide screen; data-phone-fold closes
                    it on a phone (components/PhoneFold.tsx), as on the home. */}
                <div className="rl-faq-list">
                    {guide.faqs.map((faq, index) => (
                        <details key={faq.question} className="rl-q" open={index === 0} data-phone-fold="">
                            <summary>
                                <h3 data-faq-question="" className="rl-q-t">{faq.question}</h3>
                                <FaqMark />
                            </summary>
                            <p data-faq-answer="" className="rl-q-a"><RichText content={faq.answer} /></p>
                        </details>
                    ))}
                </div>
            </div>
        </section>
    );
}

function SourcesSection({ guide }: { guide: GuideContent }) {
    return (
        <section id="sources" aria-labelledby="sources-heading" className="rl-band rl-g-white">
            <div className="rl-in">
                <div className="rl-head">
                    <h2 id="sources-heading" className="rl-h2"><LastWord text="Sources" /></h2>
                </div>
                <ol className="rl-sources">
                    {guide.sources.map((source) => (
                        <li key={source.url}>
                            <span>
                                <a href={source.url} target="_blank" rel="noopener noreferrer" className="rl-a">
                                    {source.label}
                                </a>
                                : {source.note}
                            </span>
                        </li>
                    ))}
                </ol>
                <p className="rl-sources-note">{guide.sourcesNote}</p>
            </div>
        </section>
    );
}

export default function GuideView({ guide }: { guide: GuideContent }) {
    return (
        <div className="rl-page">
            <style>{READ_CSS}</style>
            <StructuredData guide={guide} />
            <Hero guide={guide} />
            <TableOfContents guide={guide} />
            {guide.sections.map((section, index) => (
                <ContentSection key={section.id} section={section} ground={SECTION_GROUNDS[index % SECTION_GROUNDS.length]} />
            ))}
            <FaqSection guide={guide} />
            <SourcesSection guide={guide} />
            <RelatedBand heading={<LastWord text="Keep reading" />} items={guide.related} />
            <BerryCta heading={guide.cta.heading} primary={guide.cta.primary} secondary={guide.cta.secondary} />
        </div>
    );
}
