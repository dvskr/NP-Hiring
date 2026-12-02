import Link from 'next/link';
import Image from 'next/image';
import { brand } from '@/config/brand';
import { WORDMARK } from '@/config/niche/copy';
import NameBadge from '@/components/name-badge/NameBadge';
import './auth-pages.css';

/**
 * The frame of the sign in, sign up, forgot password and reset password pages:
 * design A, "Hello, my name is" (owner's choice, 2026-12-01). Graph paper
 * ground; along the top the logo and the switch to the other form; below,
 * the heading over a framed picture on the left and the form on a name badge
 * sticker on the right (components/name-badge).
 *
 * On a phone or tablet (below 1024 pixels) the picture and the general line
 * under the heading are left out, and the switch moves into the badge under
 * the form. The picture is never downloaded at full size there: its sizes hint
 * asks for a 1 pixel wide copy below 1024 pixels.
 *
 * The forms build this frame themselves (LoginContent, SignUpForm and the
 * forgot and reset password pages), because the line under the heading and
 * the switch follow the role a visitor picks in the form.
 */

/** The heading's stamped words: berry, a little tilted, as on the home page. */
export function Stamp({ children }: { children: React.ReactNode }) {
    return <span className="nb-stamp">{children}</span>;
}

/* The design's headings for sign in and sign up, shared by the forms and by
   their pages' waiting states. */
export const SIGN_IN_HEADING = <>Good to <Stamp>see you</Stamp> again.</>;
export const SIGN_UP_HEADING = <>Nice to <Stamp>meet you</Stamp></>;

export type AuthPicture = 'sign-in' | 'sign-up';

/* The pictures fill their frame edge to edge; the frame carries each
   picture's own ground colour for the moment before it paints. */
const PICTURES: Record<AuthPicture, { src: string; width: number; height: number; ground: string; position: string; alt: string }> = {
    'sign-in': {
        src: '/auth/sign-in.webp',
        width: 1500,
        height: 889,
        ground: '#ADE8D4',
        position: '20% 0%',
        alt: `A ${brand.niche.descriptor} in berry scrubs waving hello at a clinic front desk`,
    },
    'sign-up': {
        src: '/auth/sign-up.webp',
        width: 1400,
        height: 1045,
        ground: '#FCDEC1',
        position: '50% 0%',
        alt: `A ${brand.niche.descriptor} and a clinic director shaking hands at the clinic door`,
    },
};

export interface AuthSwitch {
    question: string;
    label: string;
    href: string;
}

interface AuthLayoutProps {
    /** The page's one h1. Put the stamped words in <Stamp>. */
    heading: React.ReactNode;
    /** The line under the heading. */
    line?: React.ReactNode;
    /** Keep the line on a phone too (the apply return: it says where the visitor goes next). */
    lineOnPhone?: boolean;
    picture: AuthPicture;
    /** The small words under HELLO on the badge. */
    kicker: string;
    /** "Don't have an account? Create one": top right on a wide screen, in the badge on a phone. */
    switchTo?: AuthSwitch;
    /** Sign up: a wider badge, two fields to a row. */
    wide?: boolean;
    children: React.ReactNode;
}

export default function AuthLayout({ heading, line, lineOnPhone, picture, kicker, switchTo, wide, children }: AuthLayoutProps) {
    const pic = PICTURES[picture];
    return (
        <div className={wide ? 'nb-ground nb-auth nb-auth--wide' : 'nb-ground nb-auth'}>
            <header className="nb-auth__top">
                <Link href="/" className="nb-logo" aria-label={`${brand.name}, home`}>
                    <Image
                        src="/logo.png"
                        alt=""
                        width={68}
                        height={68}
                        sizes="68px"
                        quality={90}
                        loading="eager"
                        className="nb-logo__mark"
                    />
                    <span className="nb-logo__word">
                        {WORDMARK.primary} <em>{WORDMARK.accent}</em>
                    </span>
                </Link>
                {switchTo && (
                    <div className="nb-auth__switch">
                        <span>{switchTo.question}</span>
                        <Link href={switchTo.href} className="nb-chip nb-btn">
                            {switchTo.label}
                        </Link>
                    </div>
                )}
            </header>

            <div className="nb-auth__main">
                <div className="nb-auth__intro">
                    <h1 className="nb-auth__h1">{heading}</h1>
                    {line && (
                        <p className={lineOnPhone ? 'nb-auth__line' : 'nb-auth__line nb-auth__line--wide-only'}>{line}</p>
                    )}
                    <div className="nb-auth__picture" style={{ background: pic.ground }}>
                        <Image
                            src={pic.src}
                            alt={pic.alt}
                            width={pic.width}
                            height={pic.height}
                            sizes="(max-width: 1023px) 1px, 880px"
                            quality={85}
                            loading="eager"
                            fetchPriority="high"
                            style={{ objectPosition: pic.position }}
                        />
                    </div>
                </div>

                <NameBadge kicker={kicker} className="nb-auth__badge">
                    {children}
                    {switchTo && (
                        <p className="nb-auth__switch-in">
                            {switchTo.question}{' '}
                            <Link href={switchTo.href} className="nb-link nb-link--strong">
                                {switchTo.label}
                            </Link>
                        </p>
                    )}
                    <p className="nb-legal">
                        By continuing, you agree to our{' '}
                        <Link href="/terms" className="nb-link">Terms</Link>
                        {' '}and{' '}
                        <Link href="/privacy" className="nb-link">Privacy Policy</Link>.
                    </p>
                </NameBadge>
            </div>
        </div>
    );
}

/** The fields' place while the form waits to load. */
export function AuthFormWaiting() {
    return (
        <div className="nb-wait" aria-busy="true">
            <div className="nb-wait__bar" />
            <div className="nb-wait__bar" />
            <div className="nb-wait__bar" />
        </div>
    );
}
