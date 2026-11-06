#!/usr/bin/env bun
/**
 * Mint a Tujia session into `cookies.txt`, by hand.
 *
 *   bun run session -- --login         # your own Chrome, waits for you to log in
 *   bun run session                    # anonymous, headless
 *   bun run session -- --out /tmp/x    # somewhere else
 *
 * Since 2026-11 Tujia refuses search on an anonymous session, so `--login` is the one
 * that keeps the site working: sign in with the SMS code (Chinese numbers only) and the
 * session is saved as soon as Tujia hands over its token. The server never overwrites
 * a logged-in session. A login also buys member pricing — real figures instead of the
 * masked "1??" ranges.
 */
import { mintSession } from '../src/services/sessionMinter';
import { loginWithChrome } from '../src/services/chromeLogin';
import { TujiaClient } from '../src/services/tujiaClient';
import { CONFIG } from '../src/config';

const args = process.argv.slice(2);
const arg = (flag: string, fallback: string): string => {
  const i = args.indexOf(flag);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};

const out = arg('--out', CONFIG.COOKIES_FILE);
const cityId = arg('--city', '45');

if (args.includes('--login')) {
  console.log('[*] opening Chrome on Tujia — log in with your phone number and the SMS code.');
  console.log('    The session is saved by itself once you are in; Chrome then closes.');
  const r = await loginWithChrome({ out, cityId });
  console.log(`[✓] wrote ${r.cookieCount} cookies to ${r.file} (logged in)`);

  if (out === CONFIG.COOKIES_FILE) {
    const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
    try {
      const res = await new TujiaClient().search({ cityId, checkIn: day(7), checkOut: day(8) });
      console.log(`    test search: ${res.data?.items?.length ?? 0} listings — the site works again.`);
    } catch (err: any) {
      console.log(`    test search FAILED: ${err.message}`);
      process.exitCode = 1;
    }
  }
} else {
  console.log(`[*] loading m.tujia.com/hotel_city${cityId}/ …`);
  const r = await mintSession({ out, cityId });
  console.log(`[✓] wrote ${r.cookieCount} cookies to ${r.file}`);
  console.log(`    logged in: ${r.loggedIn ? 'yes' : 'no'}`);
  console.log(
    `    page's own search succeeded: ${r.searchOk ? 'yes' : 'no — Tujia refused it; try "bun run session -- --login"'}`
  );
}
