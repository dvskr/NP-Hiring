/**
 * Brand-tokenized transactional HTML email for emailed sign-in OTP codes.
 */
import { brand } from '@/config/brand';
import {
  emailShellV2,
  headerBlockV2,
  bodyRowV2,
  mutedTextV2,
  spacerV2,
  closeContentV2,
  noteCardV2,
  infoCardV2,
  V2,
  SANS,
} from '@/lib/email-templates-v2';
import { isCodeShaped } from '@/lib/auth/email-code';

export const SIGN_IN_CODE_SUBJECT = `Your ${brand.name} sign-in code`;

const IGNORE_LINE = 'If you did not ask for this code, you can ignore this email. Never share it with anyone.';

function checkedCode(code: string): string {
  if (!isCodeShaped(code)) throw new Error('Not an emailed code');
  return code;
}

function codeWell(code: string): string {
  const size = code.length > 8 ? 28 : code.length > 6 ? 32 : 34;
  const spacing = code.length > 8 ? 4 : code.length > 6 ? 6 : 10;
  return infoCardV2(
    `<p class="h2" style="margin:0;text-align:center;font-family:${SANS};font-size:${size}px;font-weight:800;letter-spacing:${spacing}px;line-height:1.2;color:${V2.textHeading};font-variant-numeric:tabular-nums;">${code}</p>`,
  );
}

export function signInCodeMail(code: string): string {
  const shown = checkedCode(code);
  return emailShellV2(
    `
      ${headerBlockV2('Your sign-in code', `Type this code on the ${brand.name} sign-in page to finish signing in.`)}
      ${spacerV2(8)}
      ${codeWell(shown)}
      ${spacerV2(20)}
      ${bodyRowV2('If you asked for more than one code, use the newest one.')}
      ${spacerV2(24)}
      ${noteCardV2(mutedTextV2(IGNORE_LINE))}
      ${spacerV2(40)}
      ${closeContentV2()}`,
    '',
    'Type this code on the sign-in page to finish signing in.',
  );
}
