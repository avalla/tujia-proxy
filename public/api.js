'use strict';

/**
 * fetch + JSON for both pages. Anything that is not JSON (a CDN error page, a proxy
 * answering while the server is down) becomes a readable error, instead of
 * `Unexpected token '<', "<!DOCTYPE "... is not valid JSON`.
 */
async function fetchJson(url, init) {
  const res = await fetch(url, init);
  let body;
  try {
    body = await res.json();
  } catch {
    throw new Error(`The server is not responding (HTTP ${res.status}). Is it running?`);
  }
  if (!res.ok) throw new Error(body.hint || body.message || `HTTP ${res.status}`);
  return body;
}

/**
 * "Open on a map" links for a Tujia point, which is Baidu bd09. Baidu Maps takes it as
 * is; AMap wants GCJ-02, so it is converted (the standard inverse of the bd09 offset,
 * a few metres out at worst). Null without coordinates.
 *
 * AMap is offered on touch devices only: on a phone its page shows the marker and
 * offers the app (the one most travellers in China use, and it has an English mode),
 * but its desktop site, checked 2026-12-26, opens a login dialog over Beijing and
 * never shows the marker. Baidu's desktop page works; on a phone it nags about its app
 * first. So `amap` is null on a desktop, and `best` is AMap on a phone, Baidu elsewhere.
 */
function mapLinks(lng, lat, name) {
  if (typeof lng !== 'number' || typeof lat !== 'number') return null;
  const k = (Math.PI * 3000) / 180;
  const x = lng - 0.0065, y = lat - 0.006;
  const z = Math.sqrt(x * x + y * y) - 0.00002 * Math.sin(y * k);
  const t = Math.atan2(y, x) - 0.000003 * Math.cos(x * k);
  const g = (n) => n.toFixed(6);
  const label = encodeURIComponent((name || 'Apartment').replace(/\s+/g, ' '));
  const touch = matchMedia('(pointer: coarse)').matches;
  const amap = touch
    ? { name: 'AMap', href: `https://uri.amap.com/marker?position=${g(z * Math.cos(t))},${g(z * Math.sin(t))}&name=${label}&src=tujia-en&coordinate=gaode&callnative=0` }
    : null;
  const baidu = { name: 'Baidu Maps', href: `https://api.map.baidu.com/marker?location=${g(lat)},${g(lng)}&title=${label}&content=${label}&coord_type=bd09ll&output=html&src=webapp.tujia-en` };
  return { amap, baidu, best: amap || baidu };
}
