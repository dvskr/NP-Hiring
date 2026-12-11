'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import BerryIconSvg from '@/components/berry/BerryIconSvg';
import { scale } from '@/components/berry/icons/core';
import { consent } from '@/components/berry/icons/general';
import { LegalEnd, LegalHero } from '@/components/legal/LegalKit';
import { denyAllConsent, updateConsentByCategories } from '@/lib/analytics';
import {
    ALL_DENIED,
    getPrivacySignal,
    setConsentCategories,
} from '@/lib/consent';
import { brand } from '@/config/brand';

/**
 * CCPA / CPRA "Do Not Sell or Share" page.
 *
 * Clicking opt-out:
 *   1. Calls denyAllConsent() (resets GA Consent Mode v2 signals)
 *   2. Persists ALL_DENIED categories in the consent cookie so the consent
 *      banner respects the choice, Speed Insights stays off and the Google
 *      tag, which still loads, sends only cookieless pings.
 *   3. Surfaces a confirmation + reminder that GPC is the most durable
 *      signal because it travels with the browser, not the device.
 */
export default function DoNotSellPage() {
    const [optedOut, setOptedOut] = useState(false);
    const [gpcActive, setGpcActive] = useState(false);

    useEffect(() => {
        // Deferred a tick: the GPC signal is stable for the life of the page
        // load, so resolving one macrotask after mount avoids a cascading
        // synchronous re-render while keeping the SSR/first-render markup
        // (GPC not detected yet) hydration-safe.
        const arm = setTimeout(() => setGpcActive(getPrivacySignal() !== null), 0);
        return () => clearTimeout(arm);
    }, []);

    const handleOptOut = async () => {
        denyAllConsent();
        updateConsentByCategories(ALL_DENIED);
        await setConsentCategories(ALL_DENIED);
        setOptedOut(true);
    };

    return (
        <>
            <LegalHero icon={<BerryIconSvg size={72}>{consent}</BerryIconSvg>} mat="rose" shape="arch">
                <h1 className="lg-h1 lg-h1--long">
                    Do Not Sell or Share My Personal <em>Information</em>
                </h1>
                <p className="lg-summary">
                    Under the California Consumer Privacy Act (CCPA) and the California Privacy Rights Act (CPRA),
                    you can opt out of the sale or &quot;sharing&quot; of your personal information for cross-context
                    behavioral advertising.
                </p>
            </LegalHero>

            <div className="lg-read">
                <div className="lg-read-inner lg-read-inner--single">
                    <article className="lg-prose">
                        <p>
                            {brand.name} (operated by <strong>{brand.legal.entityName}</strong>) does not sell personal
                            information for money. Loading third-party analytics (Google Analytics, Vercel Speed Insights)
                            may meet the broader CPRA definition of &quot;sharing&quot;. The button below opts your device
                            out of all analytics and marketing cookies. The Google Analytics tag still loads after you opt
                            out, but it sets no cookies and sends only cookieless pings, with advertising signals off.
                            Essential cookies (login, security, fraud prevention) remain active because the site will not
                            function without them.
                        </p>

                        <h2>How to opt out</h2>
                        {optedOut ? (
                            <div className="lg-done">
                                <CheckCircle2 size={22} />
                                <div>
                                    <p className="lg-lead">
                                        You are opted out on this device.
                                    </p>
                                    <p>
                                        Analytics and marketing cookies are off. Clearing your browser data or switching
                                        devices will reset this preference. Revisit this page or use Global Privacy
                                        Control for a more durable opt-out.
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <button
                                onClick={handleOptOut}
                                className="lg-btn"
                            >
                                Opt Out on This Device
                            </button>
                        )}

                        {/* "opt-out:" never breaks at its hyphen (.lg-keep) */}
                        <h2>The most durable <span className="lg-keep">opt-out:</span> Global Privacy Control</h2>
                        <p>
                            Global Privacy Control (GPC) is a browser-level signal that travels with you across every
                            site you visit. We honor it automatically: when GPC is on, the consent banner does not
                            appear and analytics and marketing cookies are switched off. The Google Analytics tag still
                            loads, but it sets no cookies and sends only cookieless pings.
                        </p>
                        {gpcActive ? (
                            <p className="lg-ok">
                                ✓ Your browser is sending Global Privacy Control. We detect it and respect it on every page.
                            </p>
                        ) : (
                            <p>
                                Your browser is not currently sending Global Privacy Control. Most major browsers (Firefox,
                                Brave, DuckDuckGo) have it built in. For Chrome and Safari, you can install the
                                <a href="https://privacybadger.org" target="_blank" rel="noopener noreferrer" style={{ marginLeft: '4px' }}>
                                    Privacy Badger
                                </a>{' '}
                                extension, which sends GPC automatically.
                            </p>
                        )}
                    </article>
                </div>
            </div>

            {/* The other rights and where to use them, on their own ground */}
            <LegalEnd ground="apricot" icon={<BerryIconSvg size={56}>{scale}</BerryIconSvg>} titleId="other-rights" title={<>Other <em>rights</em></>}>
                <p>
                    For requests to access, delete, correct, or limit the use of your sensitive personal
                    information, use our <Link href="/data-request">Data Request form</Link> or
                    email <a href={`mailto:${brand.email.privacy}`}>{brand.email.privacy}</a>.
                </p>
                <p>
                    Read the full <Link href="/privacy">Privacy Policy</Link>.
                </p>
            </LegalEnd>
        </>
    );
}
