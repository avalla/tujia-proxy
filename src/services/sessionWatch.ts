import { CONFIG } from '../config';
import { DEFAULT_CITY_ID } from '../catalog';
import { hasCookies } from './cookieJar';
import { TujiaClient } from './tujiaClient';

/**
 * Notice a dead Tujia session before a visitor does.
 *
 * A logged-in session cannot be renewed unattended (SMS + captcha), and in December
 * 2026 one died 14–47 h after login, nowhere near its cookie's 30 days. So the server
 * makes one minimal search every `TUJIA_SESSION_CHECK_HOURS` and, the first time Tujia
 * refuses the session, POSTs a plain-text alert to `TUJIA_ALERT_URL` (an ntfy.sh topic
 * URL works as is). One alert per death: the next comes only after a check succeeds.
 *
 * The check doubles as a keepalive, which tests the other hypothesis — that the
 * session dies from idling. If sessions now live for days, that was it.
 */

type State = 'unchecked' | 'ok' | 'expired' | 'missing' | 'error';

const status: { state: State; checkedAt: string | null; since: string | null; detail?: string } = {
  state: 'unchecked',
  checkedAt: null,
  since: null,
};

/** Set when an alert has gone out; cleared only by a successful check. */
let alerted = false;

export const sessionStatus = () => ({ ...status });

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

async function alert(message: string): Promise<void> {
  const url = CONFIG.ALERT_URL;
  if (!url) return;
  try {
    const res = await fetch(url, {
      method: 'POST',
      body: message,
      headers: { Title: 'Tujia proxy: session expired', Tags: 'warning' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.warn(`[session-check] alert answered HTTP ${res.status}`);
  } catch (err: any) {
    console.warn(`[session-check] alert failed: ${err.message}`);
  }
}

function setState(state: State, detail?: string) {
  const now = new Date().toISOString();
  if (state !== status.state) status.since = now;
  status.state = state;
  status.checkedAt = now;
  status.detail = detail;
}

export async function checkSession(client = new TujiaClient()): Promise<State> {
  if (!hasCookies()) {
    setState('missing');
    return status.state;
  }
  try {
    await client.search({ cityId: DEFAULT_CITY_ID, checkIn: day(7), checkOut: day(8), pageSize: 1 });
    if (alerted) console.log('[session-check] session works again');
    alerted = false;
    setState('ok');
  } catch (err: any) {
    if (err.status === 401) {
      setState('expired', err.message);
      if (!alerted) {
        alerted = true;
        console.warn(`[session-check] session refused: ${err.message}`);
        await alert(
          `Tujia refused the session (${err.message}). Log in again: ` +
            'bun run session -- --login through the server tunnel (see README).'
        );
      }
    } else {
      // Network trouble or a Tujia outage says nothing about the session: no alert.
      setState('error', err.message);
      console.warn(`[session-check] check failed: ${err.message}`);
    }
  }
  return status.state;
}

export function startSessionWatch(intervalMs: number): { stop: () => void } {
  void checkSession();
  const timer = setInterval(() => void checkSession(), intervalMs);
  if (typeof timer.unref === 'function') timer.unref();
  return { stop: () => clearInterval(timer) };
}
