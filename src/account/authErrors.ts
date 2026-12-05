import { isAuthRetryableFetchError } from '@supabase/supabase-js';

/** Turns Supabase auth errors into short, actionable messages. */
export function authErrorMessage(error: unknown): string {
  if (isAuthRetryableFetchError(error) || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return "Can't reach the server. Check your connection and try again.";
  }
  const e = error as { message?: string; code?: string; status?: number };
  const code = e.code ?? '';
  const msg = e.message ?? String(error);
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg)) return 'Wrong email or password.';
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(msg)) {
    return 'Confirm your email first: open the link we sent you.';
  }
  if (code === 'user_already_exists' || /already registered/i.test(msg)) {
    return 'There is already an account with this email. Sign in instead.';
  }
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || e.status === 429) {
    return 'Too many attempts. Wait a few minutes and try again.';
  }
  if (code === 'weak_password') return msg || 'Choose a stronger password.';
  if (code === 'same_password') return 'That is your current password. Choose a new one.';
  return msg;
}

export const MIN_PASSWORD = 8;

export function isEmailNotConfirmed(error: unknown): boolean {
  const e = error as { message?: string; code?: string };
  return e?.code === 'email_not_confirmed' || /email not confirmed/i.test(e?.message ?? '');
}
