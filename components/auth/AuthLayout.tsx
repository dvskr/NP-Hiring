import Link from 'next/link';
import Image from 'next/image';
import { brand } from '@/config/brand';
import { WORDMARK } from '@/config/niche/copy';
import './auth-pages.css';

/**
 * The frame of the sign in, sign up, forgot password and reset password pages,
 * in Berry Editorial (owner's pick, 2026-12-07; of the sign in page: "Redesign
 * it too"). A calm split on the cream ground: along the top the logo and the
 * switch to the other form; below, the heading in Young Serif over the page's
 * picture in a 32px rounded frame on a pale mat on the left, and the form on a
 * white paper card on the right.
 *
 * On a phone or tablet (below 1024 pixels) the picture and the general line
 * under the heading are left out, and the switch moves into the card under
 * the form. The picture is never downloaded at full size there: its sizes hint
 * asks for a 1 pixel wide copy below 1024 pixels.
 *
 * The forms build this frame themselves (LoginContent, SignUpForm and the
 * forgot and reset password pages), because the line under the heading and
 * the switch follow the role a visitor picks in the form.
 */

/** The heading's accent words: berry on a soft blush highlight, as the home page's role word. */
export function Accent({ children }: { children: React.ReactNode }) {
    return <span className="nb-accent">{children}</span>;
}

/* The headings for sign in and sign up, shared by the forms and by their
   pages' waiting states. */
export const SIGN_IN_HEADING = <>Good to <Accent>see you</Accent> again.</>;
export const SIGN_UP_HEADING = <>Nice to <Accent>meet you</Accent></>;

export type AuthPicture = 'sign-in' | 'sign-up';

/* The pictures fill their frame edge to edge; the frame carries each
   picture's own ground colour for the moment before it paints, and sits on a
   pale mat (leaf tint under the mint sign in picture, blush under the peach
   sign up picture). */
const PICTURES: Record<AuthPicture, { src: string; width: number; height: number; ground: string; mat: string; position: string; alt: string }> = {
    'sign-in': {
        src: '/auth/sign-in.webp',
        width: 1500,
        height: 889,
        ground: '#ADE8D4',
        mat: 'var(--be-leaf-tint)',
        position: '20% 0%',
        alt: `A ${brand.niche.descriptor} in berry scrubs waving hello at a clinic front desk`,
    },
    'sign-up': {
        src: '/auth/sign-up.webp',
        width: 1400,
        height: 1045,
        ground: '#FCDEC1',
        mat: 'var(--be-blush)',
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
    /** The page's one h1. Put the accent words in <Accent>. */
    heading: React.ReactNode;
    /** The line under the heading. */
    line?: React.ReactNode;
    /** Keep the line on a phone too (the apply return: it says where the visitor goes next). */
    lineOnPhone?: boolean;
    picture: AuthPicture;
    /** "Don't have an account? Create one": top right on a wide screen, in the card on a phone. */
    switchTo?: AuthSwitch;
    /** Sign up: a wider card, two fields to a row. */
    wide?: boolean;
    children: React.ReactNode;
}

export default function AuthLayout({ heading, line, lineOnPhone, picture, switchTo, wide, children }: AuthLayoutProps) {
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
                        <Link href={switchTo.href} className="nb-chip">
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
                    <div className="nb-auth__mat" style={{ background: pic.mat }}>
                        <div className="nb-auth__picture" style={{ background: pic.ground }}>
                            <Image
                                src={pic.src}
                                alt={pic.alt}
                                width={pic.width}
                                height={pic.height}
                                sizes="(max-width: 1023px) 1px, 820px"
                                quality={85}
                                loading="eager"
                                fetchPriority="high"
                                style={{ objectPosition: pic.position }}
                            />
                        </div>
                    </div>
                </div>

                <div className="nb-auth__card">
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
                </div>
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
