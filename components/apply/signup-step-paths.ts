export const SIGNUP_RETURN = 'profile';
export const RESUME_SECTION_HREF = '/settings#section-resume';
export const PROFILE_SETUP_HREF = '/onboarding/professional';

export function signupReturnPath(jobPath: string): string {
  return `${jobPath}?apply=${SIGNUP_RETURN}`;
}

export function emailSignUpHref(returnPath: string): string {
  return `/signup?redirectTo=${encodeURIComponent(returnPath)}`;
}

export function signInHref(returnPath: string): string {
  return `/login?redirectTo=${encodeURIComponent(returnPath)}`;
}

export function googleSignUpRedirect(origin: string, returnPath: string): string {
  return `${origin}/auth/callback?next=${encodeURIComponent(returnPath)}`;
}
