import type { Metadata } from 'next';
import { brand } from '@/config/brand';
import { StickerCard, StickerHead, StickerStage, StickerStyles } from '@/components/sticker';
import { TOOLS, TOOLS_HUB_PATH } from '@/app/tools/tools-registry';
import { getMdxPost } from '@/lib/blog-mdx-posts';
import { BONUS_ARTICLE_SLUGS, BONUS_COPY, BONUS_TOOL_PATHS } from './bonus-content';

/**
 * /bonus: the short address a guide prints for its readers. It gathers what
 * the site already has for them (the dated 2027 rule articles, job alerts by
 * email, a few tools, the guides store and the buyer's library) and promises
 * nothing else.
 *
 * Reached from a guide, not from search: noindex (links still followed), and
 * left out of the sitemap. It is not disallowed in robots.txt, because a
 * crawler can only obey a noindex it is allowed to fetch.
 */
export const metadata: Metadata = {
    title: 'Extras for Guide Readers',
    description: `Rule updates for 2027, job alerts, tools and guide downloads for readers of the ${brand.name} guides.`,
    robots: { index: false, follow: true },
};

const reviewDate = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** The listed articles that exist, each with the day of its last review. */
function listedArticles() {
    return BONUS_ARTICLE_SLUGS.flatMap((slug) => {
        const post = getMdxPost(slug);
        if (!post) return [];
        const reviewed = post.reviewed_at ?? post.publish_date;
        return [{
            href: `/blog/${post.slug}`,
            title: post.title,
            desc: post.meta_description ?? undefined,
            reviewed: reviewed ? reviewDate.format(new Date(reviewed)) : null,
        }];
    });
}

/** The listed tools, in the order of BONUS_TOOL_PATHS, as the registry words them. */
function listedTools() {
    return BONUS_TOOL_PATHS.flatMap((path) => {
        const tool = TOOLS.find((entry) => entry.path === path);
        return tool ? [tool] : [];
    });
}

export default function BonusPage() {
    const articles = listedArticles();
    const tools = listedTools();
    const { updates, alerts, tools: toolsCopy, guides } = BONUS_COPY;

    return (
        <>
            <StickerStyles />
            <StickerStage variant="grid" aria-labelledby="bonus-heading" maxWidth={760}>
                {/* No eyebrow above the page's H1 (owner rule, Berry Editorial). */}
                <StickerHead headingLevel={1} id="bonus-heading" title={BONUS_COPY.title} lede={BONUS_COPY.lede} />
            </StickerStage>

            {articles.length > 0 && (
                <StickerStage variant="cream" aria-labelledby="bonus-updates" maxWidth={900}>
                    <StickerHead eyebrow={updates.eyebrow} id="bonus-updates" title={updates.title} lede={updates.lede} />
                    <div className="stk-grid stk-cols-2">
                        {articles.map((article, index) => (
                            <StickerCard
                                key={article.href}
                                href={article.href}
                                index={index}
                                chip={article.reviewed ? `Reviewed ${article.reviewed}` : undefined}
                                title={article.title}
                                desc={article.desc}
                                action={updates.action}
                            />
                        ))}
                    </div>
                </StickerStage>
            )}

            <StickerStage variant="mint" aria-labelledby="bonus-alerts" maxWidth={760}>
                <StickerHead
                    eyebrow={alerts.eyebrow}
                    id="bonus-alerts"
                    title={alerts.title}
                    lede={alerts.lede}
                    action={{ href: '/job-alerts', label: alerts.action }}
                />
            </StickerStage>

            {tools.length > 0 && (
                <StickerStage variant="cream" aria-labelledby="bonus-tools" maxWidth={900}>
                    <StickerHead
                        eyebrow={toolsCopy.eyebrow}
                        id="bonus-tools"
                        title={toolsCopy.title}
                        lede={toolsCopy.lede}
                        action={{ href: TOOLS_HUB_PATH, label: `All ${TOOLS.length} free tools` }}
                    />
                    <div className="stk-grid stk-cols-2">
                        {tools.map((tool, index) => (
                            <StickerCard
                                key={tool.path}
                                href={tool.path}
                                index={index}
                                chip={tool.badge}
                                title={tool.title}
                                desc={tool.blurb}
                                action={toolsCopy.action}
                            />
                        ))}
                    </div>
                </StickerStage>
            )}

            <StickerStage variant="blush" aria-labelledby="bonus-guides" maxWidth={900}>
                <StickerHead eyebrow={guides.eyebrow} id="bonus-guides" title={guides.title} />
                <div className="stk-grid stk-cols-2">
                    <StickerCard
                        href="/guides/library"
                        title={guides.library.title}
                        desc={guides.library.desc}
                        action={guides.library.action}
                    />
                    <StickerCard
                        href="/guides"
                        title={guides.store.title}
                        desc={guides.store.desc}
                        action={guides.store.action}
                    />
                </div>
            </StickerStage>
        </>
    );
}
