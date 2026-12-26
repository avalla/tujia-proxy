# Tujia Proxy EN

English-language proxy and web UI for [Tujia](https://m.tujia.com) (途家) apartment rentals,
covering **14 Chinese cities**, built around trade-fair accommodation — Guangzhou for the
Canton Fair, Shenzhen for the Shenzhen World shows, Yiwu's wholesale market, the furniture
fairs of Dongguan and Foshan, Xiamen's CIFIT and Stone Fair, and the major metro cities besides.

Tujia has no public API and no English interface. This reverse-engineers its mobile web
endpoints, translates the results, and serves a searchable English front end.

![The search UI: Guangzhou, Line 8 within 1.5 km, foreign guests accepted](docs/screenshots/ui-light.png)

Also in [dark](docs/screenshots/ui-dark.png) (it follows the OS) and on a
[phone](docs/screenshots/ui-mobile.png).

## Quick start

```bash
bun install
npx playwright install chromium   # one-time, for the server's session refresh
bun run session -- --login        # sign in to Tujia, writes cookies.txt
bun run dev
```

Then open **http://localhost:3000** (`PORT=3001 bun run dev` if 3000 is taken).

## Getting a session (`cookies.txt`)

Every request the proxy makes rides on a Tujia browser session, read from `cookies.txt`
(gitignored). Since November 2026 that session has to be **logged in**: Tujia refuses search
on anonymous sessions, on its own site too. You need a Chinese mobile number (+86) that can
receive an SMS.

### With the login script (recommended)

```bash
bun run session -- --login
```

1. A narrow Google Chrome window opens on Tujia's login page. It is your real Chrome with its
   own profile (`storage/chrome-login`), so it runs alongside your usual windows, and its
   cookies are cleared on every run.
2. Enter the phone number, complete the captcha, then type the SMS code.
3. That is all. As soon as Tujia issues the session the script writes `cookies.txt`, closes
   Chrome and runs a test search:

   ```
   [✓] wrote 15 cookies to …/cookies.txt (logged in)
       test search: 10 listings — the site works again.
   ```

A running server picks the new file up by itself (it re-reads `cookies.txt` when it changes):
**no restart needed**.

If something goes wrong:

- **The captcha never appears, or the SMS is refused.** Tujia throttles the captcha after
  several attempts in a few minutes. Wait ~15 minutes and try again.
- **It must be real Chrome.** Tujia's captcha rejects Playwright browsers every time. Set
  `CHROME_PATH` if Chrome is not in `/Applications`.
- **Nothing happens for 20 minutes.** The script gives up and leaves the old `cookies.txt` as
  it was.

### By hand

1. In desktop Chrome, open DevTools and switch the device toolbar to an iPhone. It has to be
   mobile: a desktop User-Agent against m.tujia.com gets `55999`.
2. Open https://m.tujia.com, log in, and search any city.
3. In the Network tab, filter on `searchhouse`, select the `searchhouse/bnb` request and copy
   its `cookie:` request header.
4. Save it into `cookies.txt` as a single line starting with `Cookie: `.

`cookies.txt` takes either that single `Cookie: a=1; b=2` line or one `name=value` per line
(`#` for comments). `TUJIA_COOKIES_FILE` points the proxy at another file.

### Checking it

```bash
curl -s localhost:3000/api   # "session": "logged in" | "anonymous" | "MISSING"
```

When the session expires, search answers `401 Tujia session rejected` and the UI says the
login has expired. Run `bun run session -- --login` again.

### For a server

**A session only works from the IP that logged in.** The same cookies gave 10 listings locally
and `55999` on the server. To mint one for a headless machine, route the login Chrome through
it over an SSH tunnel:

```bash
ssh -D 1080 -N <server> &
bun run session -- --login --proxy socks5://127.0.0.1:1080 --out cookies.server.txt
scp cookies.server.txt <server>:<project>/cookies.txt
```

The script skips its test search in this mode, since from your machine the session would fail.

**Logged-in sessions die early and cannot be renewed unattended.** The cookie says 30 days; in
December 2026 a server-only session lasted 14–47 hours. So the server can check for itself and
tell you:

```bash
TUJIA_SESSION_CHECK_HOURS=3                      # one minimal search every 3 h (0 = off, the default)
TUJIA_ALERT_URL=https://ntfy.sh/<secret-topic>   # plain-text POST the first time the session is refused
```

`GET /api` then reports `sessionCheck` (`ok`, `expired`, `error`, …) with the time of the last
check. One alert per expiry; network errors do not alert. The check also keeps the session from
idling, which is the other suspected cause of the early deaths.

### What a login buys

Member pricing (up to ~15% off) and real figures. On an anonymous session prices come back
**masked**: Tujia sends `"1??"` rather than a number. The UI then shows the range the mask
implies (¥100–199) and says so, instead of inventing a figure. The server's periodic refresh
never overwrites a logged-in session with an anonymous one.

## The search form

Built for a foreign visitor who knows where they need to be and not much else about the city.

- **The main row holds what every search needs**: city and best location, dates, guests and
  bedrooms, the price range, and Search. Under the dates, **1 night · 1 week · 2 weeks ·
  Custom** sets the length; with a preset picked, moving the check-in moves the check-out
  with it. The default is today for one week, and dates in the past are refused.
- **Price is entered in yuan**, because that is what Tujia filters on, with the euro range
  shown live underneath at the same rate the cards use. A min above the max is caught
  before the search goes out.
- **A guide for first-time visitors**: a bare visit asks what the trip is for (trade fairs,
  sourcing, history, nature, beaches, food), suggests matching cities, then the neighbourhoods
  worth staying in and the dates. Each answer fills the form; **Start over** clears it all
- **Best location** opens with **Where to stay**: 3–6 hand-written neighbourhoods per city,
  each with why in a few words ("Kecun — near the fair, better value"). Picking one searches
  around its metro station and shows the full reason under the main row ("Why Kecun: Two
  stops from the fair on Line 8… usually better value than Pazhou during fair weeks"), with
  its distance to the nearest landmark. The tips live in `areas` in
  `src/catalog/cities.ts`; one whose station disappears from a regenerated catalog is
  dropped rather than offered.
- Below them, **Best location** lists, for each of the city's landmarks (the Canton Fair,
  Shenzhen World, an airport…), the metro lines with a stop within 2 km, with the walk from
  that stop. Picking one measures distances from that landmark and filters to the whole line,
  capped at 1.5 km, since Tujia's own "near the line" reaches 4 km out. A station or line
  set by hand in Filters shows here as "Custom".
- **Everything else waits behind Filters.** A sentence beside the button says what is applied
  ("Within 1.5 km of Line 8 · Kitchen available · Accepts foreign guests"), so the panel never has to
  be opened just to check. The button counts what differs from the defaults; **Clear** puts
  them back.
- **Accepts foreign guests is on by default.** Many hosts may not register foreign passports,
  so for this audience it is the safe starting point. Untick it to see everything.
- **One field for a station**, with autocomplete in English or Chinese, instead of a
  400-option list. Amenities have their own search box ("parking", "washer").
- **The address bar holds the search.** Every search rewrites the URL with the choices made
  (`?city=guangzhou&in=2027-01-10&out=2027-01-17&guests=3&station=Kecun&amen=237,218`),
  leaving defaults out, so it can be bookmarked or sent and reopens with the form filled and
  the search run. A link whose dates have passed moves to start today with the same number of
  nights. Stations go by name unless the romanization is shared (Guangzhou's Xiaogang is two
  different stations), in which case the link carries the station's id.
- **Sort sits above the results** and re-runs the search when changed. Results load as you
  scroll. On a phone the form folds to one line ("Guangzhou · 20 Oct – 27 Oct · 2 guests ·
  Edit search") once you search, so the listings are on the first screen.

## What you get

- **23 cities, switchable in the form**: the trade-fair ones (Guangzhou, Shenzhen, Shanghai,
  Beijing, Chongqing, Chengdu, Hangzhou, Xi'an, Nanjing, Suzhou, Xiamen, Dongguan, Foshan,
  Yiwu) and the places worth the trip (Harbin, Sanya and Haikou on Hainan, Guilin with
  Yangshuo, Kunming, Dali, Lijiang, Qingdao, Zhangjiajie). Metro network, districts,
  attractions and the whole filter vocabulary swap with the city. Six of them have no metro;
  their "Where to stay" areas are searched around a neighbourhood instead of a station
- **4,482 metro stations across 205 lines**, searchable in English (Pazhou, Futian, Chaoyang,
  Jing'an…) — with no Chinese left in any English-facing field. One of them is added by hand:
  Tujia's taxonomy leaves Beijing's Daxing Airport terminus off its own airport line
- **~100 filters per city** translated — accepts foreign guests, near metro, free parking,
  kitchen, instant confirmation, rating floors, and the rest of Tujia's taxonomy
- **Every photo, and the videos** — result cards swipe through all of a listing's photos
  (arrows on a desktop, a counter on each), and a tap opens them full screen. The detail page
  adds the listing's walkthrough videos and the host's own "real shot" clip, played in the
  same viewer, plus Tujia's 360° tour when there is one
- **Translated detail pages** — photos, amenities grouped by room (and an honest list of
  what the place *lacks*), house rules, the cancellation timeline with dates converted,
  deposit terms, host stats and review sub-scores
- **Filter by a whole metro line** ("everything along Line 8"), not just a single station —
  using Tujia's own line filter, so it paginates properly, **with a distance cap** on top
  because Tujia's "near" stretches to nearly 4 km. Branches are listed separately
  (`Line 3 · Tiyu Xilu ↔ Airport North`) because they really are different corridors
- **Nearest metro station and line** on every listing, with walking distance and time —
  computed from the unit's own coordinates against that city's whole network, so it's the
  station you'd actually walk to, not the one you searched for
- **Real distance to a landmark** for every listing, computed from the unit's own coordinates
  rather than guessed from its address. Each city offers its own anchors — the Canton Fair
  complex, Shenzhen World, Shanghai's NECC, Chengdu's Western Expo City, and the main airports
- Prices in EUR alongside the original CNY, with pre-discount rates where Tujia reports them

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET`  | `/` | the English web UI |
| `GET`  | `/api` | service info |
| `GET`  | `/api/v1/cities` | supported cities, with their landmarks |
| `GET`  | `/api/v1/filters` | the English filter catalog that drives the UI (`?city=49`) |
| `POST` | `/api/v1/search` | search listings |
| `GET`  | `/api/v1/hotel/:id` | full listing detail, translated (`?checkIn=&checkOut=&guests=`) |
| `GET`  | `/listing.html?id=` | the translated detail page |

### Search example

```bash
curl -X POST http://localhost:3000/api/v1/search \
  -H 'content-type: application/json' \
  -d '{
    "cityId": "49",
    "checkIn": "2026-10-10",
    "checkOut": "2026-11-05",
    "guestCount": 2,
    "priceMax": 600,
    "sort": "2",
    "amenities": ["237", "2301"],
    "landmarkKey": "futian-cec",
    "maxDistanceToLandmarkKm": 6
  }'
```

`cityId` defaults to `45` (Guangzhou). `GET /api/v1/cities` lists all ten with their ids and
landmarks. An unsupported id is rejected with the list of supported ones rather than silently
searched.

`amenities` takes filter ids from `/api/v1/filters` (`237` = accepts foreign guests,
`2301` = near metro) — **fetch them for the city you are searching**, the vocabularies differ.
`sort` takes a sort id (`1` most popular, `2` price ascending). `landmarkKey` picks which
anchor `maxDistanceToLandmarkKm` and each listing's `distanceToLandmarkKm` measure from; omit
it for the city's default.

To search a whole metro line, send `metroLineId` with a `filterValue` from
`/api/v1/filters` → `metroLines[]` (e.g. `"7_268250"` for Line 8). Send at most one, and
note that `metroStationId` takes precedence — Tujia honours a single geo condition.

Tujia's idea of "near a line" is loose — on Shenzhen's Line 11 it returns places 3.4–3.8 km
away. Add `maxDistanceToMetroLineKm` to tighten it; at `1.5` the same query comes back with
listings 0.2–1.5 km out. Every result carries `location.nearestOnLine` (station, line,
distance, walking time) whenever a line filter is active.

### Pagination

Send `pageIndex` and `pageSize`; the response carries a cursor:

```jsonc
{
  "total": 10,
  "totalAvailable": 2314,
  "nextPageIndex": 4,   // echo this back for the next page — NOT pageIndex + 1
  "hasMore": true
}
```

Echo `nextPageIndex` rather than incrementing yourself: with `maxDistanceToLandmarkKm` the
server walks several upstream pages per response, so the cursor can jump (`0 → 4 → 9`).
`hasMore` is false only once Tujia runs out of listings. Tujia's ranking drifts between
requests, so dedupe by `id` when appending — the web UI does.

## Keeping it working

If search returns `401 Tujia session rejected`, the login has expired (or the session was never
logged in): see [Getting a session](#getting-a-session-cookiestxt).

If the page says "The server is not responding", the proxy itself is down (or a CDN in front
of it is answering with an error page). Start it with `bun run start`.

Session minting needs Playwright's Chromium. If it fails with `Executable doesn't exist`, run
`npx playwright install chromium`. The running server's automatic refresh reinstalls it by
itself when it finds it missing (typically after a Playwright upgrade).

### Deploying behind a CDN

The HTML pages are served `no-cache`, and every `.css`/`.js` they reference gets `?v=<mtime>`
appended at request time. Cloudflare gives static assets a 4-hour browser TTL regardless of
what the origin says, and without the version a deploy paired new HTML with the old `app.js`,
which failed on an element that no longer existed and left the page blank. Nothing to do
by hand: any change to a file changes its URL.

Reference requests for both live endpoints are kept in `requests.http`.

> ⚠️ `requests.http` and the `test-*.sh` scripts still contain a captured session inline.
> They aren't used by the app, but scrub them before sharing the repo.

`Tujia API error 55999` ("system busy, try again later") is **never** a rate limit, despite
how it reads. It means either a dead session or a desktop User-Agent hitting the mobile site.
Run `bun run session -- --login` and try again; see CLAUDE.md for how that was pinned down.

To refresh the filter catalogs after Tujia changes its taxonomy:

```bash
bun run catalog                      # every city
bun run catalog -- --city shenzhen   # just one
```

> ⚠️ Check `git diff --stat src/catalog` after every run. On an anonymous session Tujia can
> return the metro network with **no districts and no filters**, and the generator writes that
> out, wiping the city's filter vocabulary. Revert and retry with a logged-in session.

A station Tujia leaves out of its taxonomy goes in `extraStations` in `src/catalog/cities.ts`,
never in a generated file. It is spliced in at load time, so regenerating cannot drop it. It
has no Tujia id, so it cannot be searched on; it only counts for nearest-station and the line
advice.

### Adding a city

1. Find its Tujia cityId in Tujia's own city list: `POST
   https://m.tujia.com/bnbapp-node-h5/h5/city/bnb/` with body `{}` answers without any
   session and lists all ~1,200 cities with `cityId`, `cityName` and `pinYin`. **Ids are not
   guessable** — this repo shipped `30` as Shenzhen for a while; `30` is Weihai. Some places
   are not cities to Tujia: Yiwu is listed under Jinhua (`113`), Yangshuo under Guilin (`32`),
   and Hainan is two entries, Sanya (`1`) and Haikou (`255`). Not registered yet: Wuxi `14`,
   Ningbo `16`, Dalian `18`, Jinan `19`, Wuhan `55`, Tianjin `66`, Zhongshan `74`,
   Huangshan `6`, Lhasa `389`, Xishuangbanna `58`.
2. Add it to `CITIES` in `src/catalog/cities.ts`, with at least one landmark whose coordinates
   come from that city's own taxonomy.
   Give it a few `areas` too, each anchored on a metro station named as the catalog spells
   it without `地铁站` (check after step 3: the server logs any it cannot find).
3. `bun run catalog -- --city <slug>`, then add anything it reports as untranslated to
   `DISTRICT_MAP` / `AMENITY_MAP` in `src/utils/translator.ts`.

## Other commands

```bash
bun run mock             # run the mapper over a captured listing — catches field drift
bun run scraper          # Playwright fallback that scrapes via a real browser
bun run scraper:headed   # visible browser, needed for the one-time login
npx tsc --noEmit         # typecheck
```

See `SCRAPER.md` for the browser-based scraper, and `CLAUDE.md` for the architecture
and the reverse-engineering notes.

## Caveats

- **Tujia exposes no English title anywhere**, on either endpoint. The UI synthesises a
  headline from the structured facts (`"Entire apartment · 67 m² in Liwan"`) and shows the
  Chinese original underneath.
- **Review text stays Chinese.** Tujia ships `commentDetailTranslation` fields but never
  fills them, and there is no translation endpoint. Ratings, sub-scores and review tags
  are translated; the comment bodies are shown as written, and labelled as such.
- CNY→EUR uses a **fixed rate** (`CONFIG.CNY_TO_EUR`), so prices are indicative.
- Booking still happens on Tujia, in Chinese. **Details ↗** on a result opens the translated
  page, and **Book on Tujia ↗** there opens the listing on Tujia.
- **Filter ids are per city.** They overlap heavily but are not identical — Shenzhen carries a
  sea-view filter Guangzhou does not, Beijing a 四合院 courtyard-house type. Always read them
  from `/api/v1/filters?city=…` for the city you are about to search.
- The defaults are a week from today and no price cap. The form takes prices in euros and
  sends yuan; the API takes yuan (`priceMin` / `priceMax`, a night), and without `priceMax`
  it sends Tujia no price condition at all. In Guangzhou, the only city with published fair
  dates so far, the guide's last step also offers the Canton Fair phases as optional dates.
- The Playwright scraper accepts `--city` but its output has no nearest-station or landmark
  distance — the HTTP proxy is the multi-city path.
