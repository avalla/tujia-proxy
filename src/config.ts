import dotenv from 'dotenv';
dotenv.config();

export const CONFIG = {
  PORT: parseInt(process.env.PORT || '3000', 10),
  /**
   * Interface to bind. Defaults to loopback: behind a reverse proxy the app must not
   * be reachable directly, or nginx's rules (TLS, rate limits) are trivially bypassed.
   * Set `HOST=0.0.0.0` when nothing fronts it — a container, or local network access.
   */
  HOST: process.env.HOST || '127.0.0.1',
  TUJIA_API_URL: process.env.TUJIA_API_URL || 'https://m.tujia.com',
  CACHE_TTL: parseInt(process.env.CACHE_TTL_SECONDS || '300', 10),
  /** Path to the gitignored Tujia session file. See src/services/cookieJar.ts. */
  COOKIES_FILE: process.env.TUJIA_COOKIES_FILE || './cookies.txt',
  /**
   * How often the server re-mints an anonymous Tujia session, in minutes.
   * `0` disables it — useful when you keep a logged-in session by hand, or in an
   * environment with no browser. A logged-in session is never overwritten either way.
   */
  SESSION_REFRESH_MINUTES: parseInt(process.env.TUJIA_SESSION_REFRESH_MINUTES || '30', 10),
  /**
   * Hours between session checks (one minimal search each); `0` disables them.
   * Off by default so `bun run dev` does not search on every restart. See
   * services/sessionWatch.ts.
   */
  SESSION_CHECK_HOURS: parseFloat(process.env.TUJIA_SESSION_CHECK_HOURS || '0'),
  /** Where a dead-session alert is POSTed as plain text, e.g. an ntfy.sh topic URL. */
  ALERT_URL: process.env.TUJIA_ALERT_URL || '',
  CNY_TO_EUR: 0.13,
};
