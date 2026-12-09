// ═══════════════════════════════════════════════════════════════════════════════
// EMAIL TEMPLATES V2 — "Warm Diorama" Design System
// ═══════════════════════════════════════════════════════════════════════════════
//
// Light-mode, warm-tone email design system for the board (brand.baseUrl)
// Typography: Lora (headings + body) + Inter (UI/buttons/labels)
// Palette: warm off-white → soft cream → peach accents
//
// Matches the hand-crafted V2 templates from the original design iterations.
// Key structural decisions:
//   - 600px container, 8px border-radius
//   - Peach header bar with 100×100 logo SIDE-BY-SIDE with brand text
//   - Explicit <tr> spacer rows (not padding hacks) for email-client compatibility
//   - Lora serif for headings (36px) and body (19px)
//   - Inter sans-serif for buttons, labels, and muted text
//   - Security/info cards: #F3F2EF bg with #EDF2F7 border, 12px radius
//   - CTA button: #DB2777, 14px/40px padding, 8px radius, 16px font

import { brand } from '@/config/brand';
import { EMAIL_DEFAULT_PREHEADER, EMAIL_HEADER_TAGLINE } from '@/config/niche/copy';
import { logger } from '@/lib/logger';

const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl).replace(/\/$/, '');

/**
 * Email art base — ALWAYS this app's own `public/images/email/`, prefixed with
 * the absolute BASE_URL because mail clients cannot resolve root-relative
 * paths (P2 #24).
 *
 * Deliberately does NOT read EMAIL_ASSETS_URL. That var points at a Supabase
 * `email-assets` bucket that was never created — every object 400s — so every
 * image in every retention email rendered as a broken box wherever the var was
 * set, and 404'd wherever it wasn't (there was no local asset folder either).
 * The assets now ship with the deploy, which is also the only form that
 * survives a fork: `public/images/email/` is versioned, the bucket is not.
 *
 * Every file referenced here (and by the step/hero blocks in
 * lib/email-service.ts) exists on disk — pinned by
 * tests/regressions/p2-seo-ops-email-assets.test.ts.
 */
const IMG = `${BASE_URL}/images/email`;

// ── Font stacks ──────────────────────────────────────────────────────────────
export const SERIF = "'Lora', Georgia, 'Times New Roman', serif";
export const SANS = "'Inter', system-ui, sans-serif";

// ── V2 Color tokens ─────────────────────────────────────────────────────────
export const V2 = {
  // Backgrounds
  bgBody: '#F3F2EF',         // warm off-white body
  bgCard: '#FFF8EE',         // soft cream card
  bgCardAlt: '#F3F2EF',      // muted card / info box
  bgElevated: '#FFFFFF',     // pure white for elevated elements
  bgPeach: '#F0C4A4',        // peach header bar
  bgPeachLight: '#FBE8D8',   // light peach tint
  bgAmberWarn: '#FFFBEB',    // amber warning card bg
  bgGreenSuccess: '#ECFDF5', // green success card bg

  // Text (Tailwind Gray scale, warm-shifted)
  textHeading: '#2D3748',    // gray-800 — headings
  textPrimary: '#1F2937',    // gray-800 — brand text in header
  textBody: '#4A5568',       // gray-600 — body paragraphs
  textSecondary: '#4A5568',  // gray-600 — alias
  textMuted: '#718096',      // gray-500 — fallback links, security notes
  textLabel: '#5A4A3A',      // warm brown — header tagline
  textDimmed: '#718096',     // gray-500 — footer
  textFaded: '#A0AEC0',      // gray-400 — very light accents

  // Brand
  teal: '#BE185D',           // pink-700 — link color
  tealButton: '#DB2777',     // pink-600 — button bg
  emerald: '#059669',        // emerald-600 — success accent
  amber: '#D97706',          // amber-600 — warning accent
  amberDark: '#92400E',      // amber-900 — warning text
  red: '#DC2626',            // red-600 — error
  blue: '#2563EB',           // blue-600 — info

  // Borders
  borderLight: '#EDF2F7',    // gray-100 — card/info box borders
  borderMed: '#E2E8F0',      // gray-200
  borderAmber: '#FDE68A',    // amber-200 — warning borders
  borderGreen: '#A7F3D0',    // green-200 — success borders
  borderPeach: '#F0C4A4',    // peach
};

// ═══════════════════════════════════════════════════════════════════════════════
// SHELL V2 — Light-theme email wrapper
// ═══════════════════════════════════════════════════════════════════════════════
//
// Structure matches the hand-crafted Supabase auth templates:
// - 600px card, 8px radius, #FFF8EE bg
// - Padding: 24px top, 48px bottom
// - Footer: simple ©, brand domain, hello@

export function emailShellV2(content: string, footerContent: string = '', preheaderText: string = ''): string {
  const preheader = preheaderText || EMAIL_DEFAULT_PREHEADER;
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Lora:ital,wght@0,400;0,600;0,700;1,400&display=swap');
    * { box-sizing: border-box; }
    body { margin: 0; padding: 0; }
    table { border-collapse: collapse; border-spacing: 0; }
    td { padding: 0; }
    img { border: 0; display: block; max-width: 100%; }
    h1, h2, h3, p { margin: 0; }
    @media only screen and (max-width: 620px) {
      .container { width: 100% !important; }
      .content-pad { padding-left: 24px !important; padding-right: 24px !important; }
      .header-pad { padding: 16px 24px !important; }
      .btn-full { display: block !important; width: 100% !important; text-align: center !important; }
      .stack td { display: block !important; width: 100% !important; padding-right: 0 !important; padding-bottom: 10px !important; }
      .stat-cell { display: block !important; width: 100% !important; margin-bottom: 8px !important; }
    }
    /* Force light mode — prevent dark mode inversion */
    :root { color-scheme: light only; }
    @media (prefers-color-scheme: dark) {
      body, .body-bg { background-color: ${V2.bgPeach} !important; }
      .header-bg { background-color: ${V2.bgPeach} !important; }
      .content-bg { background-color: ${V2.bgCard} !important; }
      .footer-bg { background-color: #1c1917 !important; }
      h1, .heading-text { color: ${V2.textHeading} !important; }
      p, .body-text { color: ${V2.textBody} !important; }
      .brand-text { color: ${V2.textPrimary} !important; }
      .tagline-text { color: ${V2.teal} !important; }
      .footer-text, .footer-text a { color: #A0AEC0 !important; }
      .btn-primary { background-color: ${V2.tealButton} !important; color: #FFFFFF !important; }
    }
    /* Outlook dark mode — explicit overrides */
    [data-ogsc] .brand-text { color: ${V2.textPrimary} !important; }
    [data-ogsc] .tagline-text { color: ${V2.teal} !important; }
    [data-ogsc] h1 { color: ${V2.textHeading} !important; }
    [data-ogsc] .body-text, [data-ogsc] p { color: ${V2.textBody} !important; }
    [data-ogsc] .footer-text, [data-ogsc] .footer-text a { color: #A0AEC0 !important; }
    [data-ogsb] .header-bg { background-color: ${V2.bgPeach} !important; }
    [data-ogsb] .content-bg { background-color: ${V2.bgCard} !important; }
    [data-ogsb] .footer-bg { background-color: #1c1917 !important; }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${V2.bgBody};" bgcolor="${V2.bgBody}">
  <div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:${V2.bgBody};">${preheader} &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${V2.bgBody}" style="background-color:${V2.bgBody};border-collapse:collapse;border-spacing:0;">
    <tr>
      <td align="center" style="padding:0;">
        <!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" align="center"><tr><td><![endif]-->
        <table role="presentation" class="container" width="600" cellspacing="0" cellpadding="0" border="0" align="center" style="max-width:600px;width:100%;border-collapse:collapse;border-spacing:0;">
          ${content}
          <tr>
            <td class="footer-bg" bgcolor="#1c1917" style="background-color:#1c1917;padding:24px 24px 48px;text-align:center;">
              ${footerContent}
              <p class="footer-text" style="margin:8px 0 0;font-family:${SANS};font-size:13px;color:#A0AEC0;">
                &copy; ${new Date().getFullYear()} ${brand.name} &nbsp;&middot;&nbsp;
                <a href="${BASE_URL}" style="color:#A0AEC0;text-decoration:underline;">${brand.domain}</a> &nbsp;&middot;&nbsp;
                <a href="mailto:${brand.email.support}" style="color:#A0AEC0;text-decoration:underline;">${brand.email.support}</a>
              </p>
              <p class="footer-text" style="margin:6px 0 0;font-family:${SANS};font-size:11px;color:#718096;line-height:1.5;">
                ${brand.name} is a service operated by ${brand.legal.entityName}.<br/>
                ${brand.legal.address}
              </p>
            </td>
          </tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// HEADER V2 — Peach banner bar with logo on top, text centered below
// ═══════════════════════════════════════════════════════════════════════════════
//
// Layout: [100×100 logo centered]
//         [PMHNP Hiring — centered]
//         [MENTAL HEALTH CAREERS — centered]

export function headerBlockV2(title: string, subtitle: string = ''): string {
  const logoUrl = `${IMG}/logo-cropped.png`;
  return `<tr><td class="header-bg" align="center" bgcolor="${V2.bgPeach}" style="background-color:${V2.bgPeach};padding:24px 0 16px;text-align:center;">
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto;">
      <tr>
        <td valign="middle" style="padding-right:6px;"><img src="${logoUrl}" alt="${brand.name} logo" width="48" height="55" style="display:block;width:48px;height:55px;border:0;background-color:${V2.bgPeach};color:${V2.textPrimary};font-family:${SERIF};font-size:13px;font-weight:700;text-align:center;line-height:55px;" /></td>
        <td valign="middle">
          <p class="brand-text" style="margin:0;font-family:${SERIF};font-size:26px;font-weight:700;color:#1F2937;-webkit-text-fill-color:#1F2937;mso-line-height-rule:exactly;letter-spacing:-0.02em;line-height:1;text-align:center;">${brand.name}</p>
          <p class="tagline-text" style="margin:4px 0 0;font-family:${SANS};font-size:10px;font-weight:700;color:#BE185D;-webkit-text-fill-color:#BE185D;mso-line-height-rule:exactly;letter-spacing:0.08em;text-transform:uppercase;line-height:1;text-align:center;">${EMAIL_HEADER_TAGLINE}</p>
        </td>
      </tr>
    </table>
  </td></tr><tr><td class="content-bg" bgcolor="${V2.bgCard}" style="background-color:${V2.bgCard};"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;border-spacing:0;">

                <!-- Heading -->
                <tr>
                  <td class="content-pad" style="padding:24px 40px 0;text-align:center;">
                    <h1 style="margin:0;font-family:${SERIF};font-size:36px;font-weight:normal;color:${V2.textHeading};line-height:1.2;letter-spacing:-0.5px;">
                      ${title}
                    </h1>
                    ${subtitle ? `<p style="margin:16px 0 0;font-family:${SERIF};font-size:19px;color:${V2.textBody};line-height:1.6;">${subtitle}</p>` : ''}
                  </td>
                </tr>

                <!-- Spacer -->
                <tr><td style="padding:0;height:20px;line-height:20px;font-size:1px;">&nbsp;</td></tr>`;
}

// Amber variant for warnings (expiry, etc.)
export function amberHeaderV2(title: string, subtitle: string = ''): string {
  return `
          <!-- Amber Warning Header Bar -->
          <tr>
            <td align="center" style="background-color:${V2.bgAmberWarn};padding:14px 0 12px;">
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto;">
                <tr>
                  <td valign="middle">
                    <img src="${IMG}/logo.png" alt="${brand.name}" width="100" height="100" style="display:block;width:100px;height:100px;object-fit:contain;border:0;background-color:${V2.bgAmberWarn};color:${V2.amber};font-family:${SERIF};font-size:14px;font-weight:700;text-align:center;line-height:100px;" />
                  </td>
                  <td valign="bottom" style="padding-bottom:24px;">
                    <span style="font-family:${SERIF};font-size:28px;font-weight:700;color:${V2.textPrimary};letter-spacing:-0.02em;display:block;line-height:1;margin-left:-24px;">${brand.name}</span>
                    <span style="font-family:${SANS};font-size:10px;font-weight:500;color:${V2.textLabel};letter-spacing:0.08em;text-transform:uppercase;display:block;line-height:1;margin-left:-24px;margin-top:4px;">${EMAIL_HEADER_TAGLINE}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content Area -->
          <tr>
            <td style="background-color:${V2.bgCard};">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">

                <!-- Heading -->
                <tr>
                  <td class="content-pad" style="padding:48px 40px 0;text-align:center;">
                    <h1 style="margin:0;font-family:${SERIF};font-size:36px;font-weight:normal;color:${V2.textHeading};line-height:1.2;letter-spacing:-0.5px;">
                      ${title}
                    </h1>
                    ${subtitle ? `<p style="margin:16px 0 0;font-family:${SANS};font-size:15px;color:${V2.amber};font-weight:600;">${subtitle}</p>` : ''}
                  </td>
                </tr>

                <!-- Spacer -->
                <tr><td style="padding:0;height:40px;line-height:40px;font-size:1px;">&nbsp;</td></tr>`;
}

// ── Spacer: explicit <tr> row for email-client-safe spacing ─────────────────

export function spacerV2(height: number = 32): string {
  return `<tr><td style="padding:0;height:${height}px;line-height:${height}px;font-size:1px;">&nbsp;</td></tr>`;
}

// ── Close the content table opened by headerBlockV2 ─────────────────────────

export function closeContentV2(): string {
  return `
              </table>
            </td>
          </tr>`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// BUTTONS V2
// ═══════════════════════════════════════════════════════════════════════════════
// Matches: 14px/40px padding, 8px radius, 16px font, Inter semi-bold

// Bulletproof button pattern — VML for Outlook (which strips background, padding,
// and border-radius on <a> tags), standard anchor for everyone else.
// Fallback solid color is honored when gradients are stripped.
export function primaryButtonV2(text: string, url: string): string {
  return `<!--[if mso]>
  <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${url}" style="height:48px;v-text-anchor:middle;width:240px;" arcsize="17%" stroke="f" fillcolor="${V2.tealButton}">
    <w:anchorlock/>
    <center style="color:#FFFFFF;font-family:Arial,sans-serif;font-size:16px;font-weight:bold;">${text}</center>
  </v:roundrect>
  <![endif]-->
  <!--[if !mso]><!-- --><a href="${url}" class="btn-full" style="display:inline-block;box-sizing:border-box;background-color:${V2.tealButton};background-image:linear-gradient(135deg,#F472B6,#BE185D);color:#FFFFFF;-webkit-text-fill-color:#FFFFFF;text-decoration:none;padding:14px 32px;border-radius:8px;font-family:${SANS};font-weight:600;font-size:16px;text-align:center;mso-hide:all;">${text}</a><!--<![endif]-->`;
}

export function secondaryButtonV2(text: string, url: string): string {
  return `<!--[if mso]>
  <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${url}" style="height:44px;v-text-anchor:middle;width:200px;" arcsize="18%" strokecolor="${V2.borderMed}" strokeweight="2px" fillcolor="#FFFFFF">
    <w:anchorlock/>
    <center style="color:${V2.teal};font-family:Arial,sans-serif;font-size:15px;font-weight:bold;">${text}</center>
  </v:roundrect>
  <![endif]-->
  <!--[if !mso]><!-- --><a href="${url}" class="btn-full" style="display:inline-block;box-sizing:border-box;background:transparent;color:${V2.teal};-webkit-text-fill-color:${V2.teal};text-decoration:none;padding:12px 28px;border-radius:8px;font-family:${SANS};font-weight:600;font-size:15px;border:2px solid ${V2.borderMed};text-align:center;mso-hide:all;">${text}</a><!--<![endif]-->`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CARDS & INFO BOXES V2
// ═══════════════════════════════════════════════════════════════════════════════
// Matches: #F3F2EF bg, #EDF2F7 border, 12px radius, 16px/20px padding

export function infoCardV2(content: string): string {
  return `
                <tr>
                  <td class="content-pad" style="padding:0 40px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${V2.bgCardAlt};border-radius:12px;border:1px solid ${V2.borderLight};">
                      <tr>
                        <td style="padding:16px 20px;">
                          ${content}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>`;
}

// Security/note card (no accent border)
export function noteCardV2(content: string): string {
  return `
                <tr>
                  <td class="content-pad" style="padding:0 40px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${V2.bgCardAlt};border-radius:12px;border:1px solid ${V2.borderLight};">
                      <tr>
                        <td style="padding:16px 20px;">
                          ${content}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>`;
}

// Warning card (amber bg)
export function warningCardV2(content: string): string {
  return `
                <tr>
                  <td class="content-pad" style="padding:0 40px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${V2.bgAmberWarn};border-radius:12px;border:1px solid ${V2.borderAmber};">
                      <tr>
                        <td style="padding:16px 20px;">
                          ${content}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// TYPOGRAPHY HELPERS V2
// ═══════════════════════════════════════════════════════════════════════════════

export function sectionLabelV2(text: string, color: string = V2.textMuted): string {
  return `<p style="margin:0 0 6px;font-family:${SANS};font-size:12px;font-weight:700;color:${color};text-transform:uppercase;letter-spacing:1px;">${text}</p>`;
}

/** A bare body paragraph, for use inside a cell. Between rows use bodyRowV2. */
export function bodyTextV2(text: string): string {
  return `<p style="margin:0;font-family:${SERIF};font-size:19px;color:${V2.textBody};line-height:1.6;text-align:center;">${text}</p>`;
}

/**
 * A body paragraph in a row of its own, for placing between rows (after
 * headerBlockV2, spacerV2 or a card). The content area is a table, and the
 * HTML parser lifts a bare <p> written between its rows out of the table, so
 * it shows above the heading. tests/lib/email-sender-invariants.test.ts
 */
export function bodyRowV2(text: string): string {
  return `<tr><td class="content-pad" style="padding:0 40px;">${bodyTextV2(text)}</td></tr>`;
}

export function mutedTextV2(text: string): string {
  return `<p style="margin:0;font-family:${SANS};font-size:13px;color:${V2.textMuted};line-height:1.6;">${text}</p>`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// BADGES V2
// ═══════════════════════════════════════════════════════════════════════════════

export function salaryBadgeV2(text: string): string {
  return `<span style="display:inline-block;background-color:${V2.bgGreenSuccess};color:${V2.emerald};padding:3px 10px;border-radius:6px;font-family:${SANS};font-size:11px;font-weight:600;border:1px solid ${V2.borderGreen};line-height:1.4;">${text}</span>`;
}

export function badgeV2(text: string, bgColor: string, textColor: string, borderColor: string): string {
  return `<span style="display:inline-block;background-color:${bgColor};color:${textColor};padding:3px 10px;border-radius:6px;font-family:${SANS};font-size:11px;font-weight:600;border:1px solid ${borderColor};line-height:1.4;">${text}</span>`;
}

export function featuredBadgeV2(): string {
  return `<span style="display:inline-block;background-color:${V2.bgPeachLight};color:${V2.amberDark};padding:2px 8px;border-radius:4px;font-family:${SANS};font-size:10px;font-weight:600;letter-spacing:0.5px;">&#11088; FEATURED</span>`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// FEATURE ROWS V2
// ═══════════════════════════════════════════════════════════════════════════════
// Icon + title + description in a table row

export function featureRowV2(icon: string, title: string, desc: string): string {
  return `<tr>
    <td style="padding:10px 0;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr>
          <td width="44" valign="top" style="padding-right:12px;">
            <div style="width:40px;height:40px;background-color:${V2.bgPeachLight};border-radius:10px;text-align:center;line-height:40px;font-size:18px;border:1px solid ${V2.borderPeach};">${icon}</div>
          </td>
          <td valign="top">
            <p style="margin:0;font-family:${SANS};font-size:15px;font-weight:600;color:${V2.textHeading};">${title}</p>
            <p style="margin:2px 0 0;font-family:${SANS};font-size:13px;color:${V2.textMuted};line-height:1.5;">${desc}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STAT CARDS V2
// ═══════════════════════════════════════════════════════════════════════════════

export function statCardV2(value: string, label: string): string {
  return `<td class="stat-cell" width="50%" style="padding:20px;background-color:${V2.bgElevated};text-align:center;border:1px solid ${V2.borderLight};border-radius:12px;">
    <div style="font-family:${SERIF};font-size:28px;font-weight:700;color:${V2.teal};">${value}</div>
    <div style="font-family:${SANS};font-size:11px;font-weight:600;color:${V2.textMuted};text-transform:uppercase;letter-spacing:1px;margin-top:4px;">${label}</div>
  </td>`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// DIVIDER V2
// ═══════════════════════════════════════════════════════════════════════════════

export function dividerV2(): string {
  return `
                <tr>
                  <td class="content-pad" style="padding:0 40px;">
                    <div style="border-top:1px solid ${V2.borderLight};margin:0;"></div>
                  </td>
                </tr>`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// FOOTER HELPERS V2
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * F17 (CAN-SPAM): marketing emails must carry a clear, working in-body
 * unsubscribe link. This helper previously DISCARDED its token parameter and
 * rendered only a generic "Manage preferences" link — the only working
 * opt-out was the hidden List-Unsubscribe header.
 *
 * With a real per-recipient token it renders:
 *   Unsubscribe        → BASE_URL/unsubscribe?token=<token>   (one-click)
 *   Manage preferences → BASE_URL/email-preferences?token=<token>
 *
 * Without a real token ('sample' is the email-preview placeholder, and some
 * legacy callers pass it) we fail loudly in dev via logger.error and fall
 * back to the generic manage page in prod — never a dead tokenless
 * /unsubscribe link.
 */
export function unsubscribeFooterV2(unsubscribeToken: string): string {
  const hasRealToken = !!unsubscribeToken && unsubscribeToken !== 'sample';

  if (!hasRealToken && process.env.NODE_ENV !== 'production') {
    logger.error(
      '[EmailTemplates] unsubscribeFooterV2 called without a real unsubscribe token — ' +
      'the recipient gets no one-click opt-out link. Thread getOrCreateUnsubToken(email) through the caller.',
      null,
      { unsubscribeToken },
    );
  }

  if (!hasRealToken) {
    return `<p style="margin:0 0 4px;font-family:${SANS};font-size:12px;color:#A0AEC0;">
                <a href="${BASE_URL}/job-alerts/manage" style="color:#A0AEC0;text-decoration:underline;">Manage preferences</a>
              </p>`;
  }

  const token = encodeURIComponent(unsubscribeToken);
  return `<p style="margin:0 0 4px;font-family:${SANS};font-size:12px;color:#A0AEC0;">
                <a href="${BASE_URL}/unsubscribe?token=${token}" style="color:#A0AEC0;text-decoration:underline;">Unsubscribe</a> &nbsp;&middot;&nbsp;
                <a href="${BASE_URL}/email-preferences?token=${token}" style="color:#A0AEC0;text-decoration:underline;">Manage preferences</a>
              </p>`;
}


export function contactFooterV2(): string {
  return `<p style="margin:0 0 4px;font-family:${SANS};font-size:12px;color:#A0AEC0;">
        Questions? Reply to this email or contact <a href="mailto:${brand.email.support}" style="color:#A0AEC0;text-decoration:underline;">${brand.email.support}</a>
      </p>`;
}
