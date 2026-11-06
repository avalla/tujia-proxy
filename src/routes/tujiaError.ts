import { Response } from 'express';
import { isAnonymous } from '../services/cookieJar';

/**
 * Answer a failed Tujia call. Shared by search and detail so both routes give the
 * same advice about the session.
 *
 * Since 2026-11 Tujia refuses search on an anonymous session (55004, even on its own
 * page in a real browser), so a 401 on an anonymous jar does not mean "expired". It
 * means "log in", and re-minting another anonymous session will not help.
 */
export function sendTujiaError(res: Response, err: any, label: string): void {
  const status = err.status || 502;
  const missingSession = err.name === 'MissingCookiesError';
  console.error(`${label} error:`, err.response?.data || err.message);

  let hint: string | undefined;
  if (status === 401 && !missingSession) {
    hint = isAnonymous()
      ? 'Tujia now requires a logged-in session. Run "bun run session -- --login" and sign in with the SMS code.'
      : 'The logged-in Tujia session has expired. Run "bun run session -- --login" to sign in again.';
  }

  res.status(status).json({
    error: missingSession ? 'No Tujia session' : status === 401 ? 'Tujia session rejected' : 'Tujia API error',
    message: err.message,
    ...(hint && { hint }),
  });
}
