import { spawn } from 'child_process';
import path from 'path';
import { setTimeout as sleep } from 'timers/promises';
import { CONFIG } from '../config';
import { MOBILE_UA } from './tujiaClient';
import { writeJar } from './sessionMinter';

/**
 * Log in to Tujia in the user's own Chrome and save the session.
 *
 * Why not Playwright: Tujia's login sits behind an Aliyun captcha (请完成安全验证) that
 * fails every attempt from a Playwright-driven browser — "验证失败，请刷新" no matter
 * what the human does. So Chrome is launched as a plain process, nothing attached to
 * the page, and the only automation is polling the browser-level DevTools endpoint for
 * cookies (`Storage.getCookies` on the browser target, which never touches the page).
 *
 * Two details that matter:
 *  - `--user-agent` is the client's mobile UA: a session minted under a desktop UA is
 *    refused with 55999 when the client uses it.
 *  - The profile lives in `storage/chrome-login` (gitignored), separate from the user's
 *    own Chrome so it can run alongside it. Its cookies are cleared on every run.
 */

const CHROME =
  process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9333;
const TOKEN = 'tujia.com_PortalContext_UserToken';

interface CdpCookie {
  name: string;
  value: string;
  domain: string;
}

/** Minimal CDP client over the browser-level WebSocket. */
async function connect(): Promise<{
  send: (method: string, params?: object, sessionId?: string) => Promise<any>;
  close: () => void;
}> {
  let wsUrl = '';
  for (let i = 0; i < 40 && !wsUrl; i++) {
    try {
      wsUrl = (await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl;
    } catch {
      await sleep(250);
    }
  }
  if (!wsUrl) throw new Error(`Chrome did not open its DevTools port ${PORT}. Is another instance using it?`);

  const ws = new WebSocket(wsUrl);
  await new Promise((ok, ko) => {
    ws.onopen = ok;
    ws.onerror = () => ko(new Error('Could not connect to Chrome DevTools'));
  });
  let id = 0;
  const pending = new Map<number, (msg: any) => void>();
  ws.onmessage = (e) => {
    const msg = JSON.parse(String(e.data));
    pending.get(msg.id)?.(msg);
    pending.delete(msg.id);
  };
  const send = (method: string, params = {}, sessionId?: string) =>
    new Promise<any>((ok, ko) => {
      const n = ++id;
      pending.set(n, (msg) => (msg.error ? ko(new Error(msg.error.message)) : ok(msg.result)));
      ws.send(JSON.stringify({ id: n, method, params, ...(sessionId && { sessionId }) }));
    });
  return { send, close: () => ws.close() };
}

export async function loginWithChrome(
  opts: { out?: string; cityId?: string; timeoutMs?: number; proxy?: string } = {}
): Promise<{ file: string; cookieCount: number }> {
  const out = path.resolve(opts.out || CONFIG.COOKIES_FILE);
  const cityId = opts.cityId || '45';

  const chrome = spawn(
    CHROME,
    [
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${path.resolve('storage/chrome-login')}`,
      `--user-agent=${MOBILE_UA}`,
      // A Tujia session only works from the IP it logged in from (measured: the same
      // cookies give 10 listings here and 55999 on the server). To mint one for a
      // headless server, route this Chrome through it: `ssh -D 1080 -N <server>` and
      // `--proxy socks5://127.0.0.1:1080`.
      ...(opts.proxy ? [`--proxy-server=${opts.proxy}`] : []),
      '--window-size=430,932',
      '--no-first-run',
      '--no-default-browser-check',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );
  const exited = new Promise<void>((ok) => chrome.on('exit', () => ok()));
  chrome.on('error', (err) => console.error(`[login] could not start Chrome at ${CHROME}: ${err.message}`));

  const cdp = await connect();

  // `--user-agent` alone is not enough: Chrome still sends client hints saying
  // sec-ch-ua-mobile ?0 / sec-ch-ua-platform "macOS" beside the iPhone UA, and Tujia's
  // passport API answers that contradiction with 55999 (measured: the SMS step failed
  // exactly so). The flag that used to disable hints is gone, so override the UA with
  // matching mobile/iOS metadata on the tab before it loads anything. Emulation and
  // Page only — no Runtime.enable, which is what captchas probe for.
  const blank = (await cdp.send('Target.getTargets')).targetInfos.find((t: any) => t.type === 'page');
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId: blank.targetId, flatten: true });
  await cdp.send(
    'Emulation.setUserAgentOverride',
    {
      userAgent: MOBILE_UA,
      platform: 'iPhone',
      userAgentMetadata: { brands: [], platform: 'iOS', platformVersion: '15.0', architecture: '', model: 'iPhone', mobile: true },
    },
    sessionId
  );
  // The profile persists, so it may hold an earlier login's token, possibly minted from
  // another IP or long expired. Start clean so the wait below sees only this login.
  await cdp.send('Storage.clearCookies');
  // `/login` only redirects here.
  await cdp.send(
    'Page.navigate',
    { url: 'https://m.tujia.com/passport/LoginPage?srcurl=https%3A%2F%2Fm.tujia.com%2F&srcLocalSite=goSite' },
    sessionId
  );

  const tujiaCookies = async (): Promise<CdpCookie[]> =>
    ((await cdp.send('Storage.getCookies')).cookies as CdpCookie[]).filter((c) => c.domain.endsWith('tujia.com'));

  try {
    const deadline = Date.now() + (opts.timeoutMs ?? 20 * 60_000);
    let closed = false;
    void exited.then(() => (closed = true));
    while (!(await tujiaCookies()).some((c) => c.name === TOKEN)) {
      if (closed) throw new Error('Chrome was closed before the login finished — cookies.txt left untouched.');
      if (Date.now() > deadline) throw new Error('No login in time — cookies.txt left untouched.');
      await sleep(2000);
    }

    // Open a results page in a new tab (created, never attached): the cookie set is
    // only complete once Tujia's own search has run on it.
    console.log('[login] logged in — loading a results page to complete the session…');
    await cdp.send('Target.createTarget', { url: `https://m.tujia.com/hotel_city${cityId}/` });
    await sleep(12_000);

    // One value per name: the same cookie can exist on .tujia.com and m.tujia.com.
    const byName = new Map((await tujiaCookies()).map((c) => [c.name, c]));
    const cookies = [...byName.values()];
    writeJar(out, cookies);
    return { file: out, cookieCount: cookies.length };
  } finally {
    await cdp.send('Browser.close').catch(() => {});
    cdp.close();
  }
}
