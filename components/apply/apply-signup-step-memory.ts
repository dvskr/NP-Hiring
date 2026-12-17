const DECLINED_KEY = 'np_hiring:apply-signup-declined';

export function hasDeclinedSignupStep(): boolean {
  try {
    return typeof window !== 'undefined' && window.sessionStorage.getItem(DECLINED_KEY) === '1';
  } catch {
    return false;
  }
}

export function rememberSignupStepDeclined(): void {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(DECLINED_KEY, '1');
    }
  } catch {
    // Ignore private-mode storage errors
  }
}
