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
