'use strict';

const $ = (id) => document.getElementById(id);
const CNY_TO_EUR = 0.13; // mirrors CONFIG.CNY_TO_EUR

let catalog = null;
let allStations = []; // flattened, for the nearest-station suggestions
/** Datalist label ("Gaozeng · Line 3") → station. The label is what the input holds. */
let stationByLabel = new Map();

/**
 * The landmark distances are measured from, or null. Only one the visitor chose: the
 * Canton Fair is nothing to someone in Guangzhou for the food, so nothing is measured
 * from it unless they picked it in Filters, picked "Trade fairs" in the guide, or
 * picked a radius or a line to it.
 */
const currentLandmark = () => catalog?.city.landmarks.find((l) => l.key === $('landmark').value) || null;

/**
 * Pagination state. `body` is frozen at the moment of the search so "Load more"
 * keeps using the query that produced the current results, even if the user has
 * since fiddled with the form. `seen` guards against Tujia occasionally repeating
 * a listing across pages as its live ranking drifts.
 */
let paging = { body: null, nextPageIndex: null, seen: new Set(), loading: false };

/* ── boot ─────────────────────────────────────────────────────────── */

async function boot() {
  populateGuests();
  populateBedrooms();
  setDefaultDates();
  updatePriceHint();

  $('checkIn').addEventListener('change', onCheckInChange);
  $('checkOut').addEventListener('change', onCheckOutChange);
  $('stay-length').addEventListener('change', onStayLengthChange);
  $('priceMin').addEventListener('input', updatePriceHint);
  $('priceMax').addEventListener('input', updatePriceHint);
  $('station').addEventListener('input', () => {
    $('station').setCustomValidity('');
    if (selectedStation()) $('metroLine').value = ''; // station is the narrower ask
    syncLocationHint();
  });
  $('metroLine').addEventListener('change', () => {
    if ($('metroLine').value) $('station').value = '';
    syncLocationHint();
  });
  $('amenity-filter').addEventListener('input', filterAmenities);
  $('clear-btn').addEventListener('click', clearFilters);
  $('filters-toggle').addEventListener('click', () => setFiltersOpen($('filters').hidden));
  $('bestLocation').addEventListener('change', onBestLocationChange);
  $('search-form').addEventListener('submit', onSubmit);
  // Any edit can change how many filters are active, so recount on all of them.
  $('search-form').addEventListener('input', syncClearButton);
  $('search-form').addEventListener('change', syncClearButton);
  $('landmark').addEventListener('change', syncLandmark);
  // Sort lives above the results, so changing it re-runs the search that is showing
  // rather than waiting for a Search press the user would not think to make.
  $('sort').addEventListener('change', () => {
    if (paging.body) $('search-form').requestSubmit();
  });
  $('panel-summary').addEventListener('click', () => setPanelCollapsed(false));
  // Every city has its own metro network, districts and filter vocabulary, so
  // switching one reloads the whole catalog rather than filtering what is loaded.
  $('city').addEventListener('change', () => {
    cityChosen = true;
    guide.step = 'area';
    loadCatalog($('city').value);
  });
  $('city-intro').addEventListener('click', onGuideClick);
  $('reset-btn').addEventListener('click', startOver);

  // A saved link (see searchParams) reopens its search: same city, same choices, run.
  const shared = new URLSearchParams(location.search);
  const city = shared.get('city');
  cityChosen = Boolean(city);
  await loadCatalog(city || undefined);
  if (city && !catalog) {
    // A city we do not serve. Searching the default instead would answer a question
    // the link never asked, so open the guide and say why.
    cityChosen = false;
    await loadCatalog();
    return showStatus('That city isn’t covered', `The link asked for “${city}”. Pick a city above to search.`, true);
  }
  if (catalog && shared.has('in')) {
    applySearchParams(shared);
    $('search-form').requestSubmit();
  }
}

/**
 * Fetch and render one city's catalog. Called on boot with no argument (the server
 * picks the default city) and again on every city change.
 */
async function loadCatalog(cityId) {
  try {
    catalog = await fetchJson('/api/v1/filters' + (cityId ? `?city=${encodeURIComponent(cityId)}` : ''));
  } catch (err) {
    showStatus('Could not load this city', err.message, true);
    return;
  }

  allStations = catalog.metroLines.flatMap((line) =>
    line.stations.map((s) => ({ ...s, line: line.en }))
  );

  renderCities();
  renderLines();
  renderStations();
  renderSorts();
  renderAmenities();
  renderLandmarks();
  renderBestLocation();
  renderGuide();
  syncLocationHint();
  syncClearButton();
}

/* ── form population ──────────────────────────────────────────────── */

function populateGuests() {
  const sel = $('guestCount');
  for (let n = 1; n <= 15; n++) {
    const o = document.createElement('option');
    o.value = String(n);
    o.textContent = n === 1 ? '1 guest' : `${n} guests`;
    if (n === 2) o.selected = true;
    sel.appendChild(o);
  }
}

/* Dates are handled as YYYY-MM-DD strings in the visitor's own calendar. Arithmetic
   goes through a local-midnight Date, never `new Date('YYYY-MM-DD')`, which is UTC
   and lands on the previous day west of Greenwich. */
const isoDay = (d) => d.toLocaleDateString('sv'); // sv-SE formats as YYYY-MM-DD
const localDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (iso, n) => {
  const d = localDate(iso);
  d.setDate(d.getDate() + n);
  return isoDay(d);
};
const nightsBetween = (a, b) => Math.round((localDate(b) - localDate(a)) / 86400000);

/** The ticked stay-length preset in nights, or null for "Custom" (exact dates). */
const stayPreset = () => Number(document.querySelector('input[name="stay"]:checked')?.value) || null;

/** Default stay: today → today + the preset (1 week), in the visitor's own calendar day. */
function setDefaultDates() {
  $('checkIn').value = isoDay(new Date());
  applyStayLength();
}

/** With a preset ticked, check-out follows check-in, so moving the arrival keeps the length. */
function applyStayLength() {
  const n = stayPreset();
  if (n && $('checkIn').value) $('checkOut').value = addDays($('checkIn').value, n);
  syncDateLimits();
  updateNights();
}

/** Nothing before today, and check-out at least a night after check-in. */
function syncDateLimits() {
  const today = isoDay(new Date());
  $('checkIn').min = today;
  $('checkOut').min = addDays($('checkIn').value || today, 1);
}

function onCheckInChange() {
  if (stayPreset()) return applyStayLength();
  // Exact dates: keep check-out, unless the new arrival has overtaken it.
  if ($('checkIn').value && $('checkOut').value <= $('checkIn').value) {
    $('checkOut').value = addDays($('checkIn').value, 1);
  }
  syncDateLimits();
  updateNights();
}

/** A hand-picked check-out is exact dates, unless it happens to match a preset. */
function onCheckOutChange() {
  const n = nightsBetween($('checkIn').value, $('checkOut').value);
  const match = document.querySelector(`input[name="stay"][value="${n}"]`);
  (match || document.querySelector('input[name="stay"][value=""]')).checked = true;
  updateNights();
}

function onStayLengthChange() {
  if (stayPreset()) return applyStayLength();
  // "Custom": open the check-out picker, which is the date they now want to set.
  try { $('checkOut').showPicker(); } catch { $('checkOut').focus(); }
}

function populateBedrooms() {
  const sel = $('bedrooms');
  for (let n = 0; n <= 5; n++) {
    const o = document.createElement('option');
    o.value = String(n);
    o.textContent = n === 0 ? 'Any' : n === 1 ? '1 bedroom' : `${n} bedrooms`;
    sel.appendChild(o);
  }
}

/** The city picker. Only cities with a generated catalog are offered. */
function renderCities() {
  const sel = $('city');
  sel.textContent = '';
  if (!cityChosen) {
    const none = new Option('Choose a city…', '', true, true);
    none.disabled = true;
    sel.appendChild(none);
  }
  for (const c of catalog.cities) {
    const o = document.createElement('option');
    o.value = c.id;
    o.textContent = `${c.name} · ${c.nameCn}`;
    if (cityChosen && c.id === catalog.city.id) o.selected = true;
    sel.appendChild(o);
  }
}

/**
 * The distance anchors this city offers. Hidden when there is only one — a select
 * with a single option is noise — but the label and badge still name it.
 */
function renderLandmarks() {
  const sel = $('landmark');
  const marks = catalog.city.landmarks || [];
  sel.textContent = '';
  sel.append(new Option('Nothing in particular', ''));
  for (const l of marks) {
    const o = document.createElement('option');
    o.value = l.key;
    o.textContent = l.name;
    sel.appendChild(o);
  }
  $('landmark-field').hidden = marks.length === 0;
  // A fair visitor wants the fair; the guide knows when that is who is asking.
  if (guide.tag === 'fairs') sel.value = marks[0]?.key ?? '';
  syncLandmark();
}

/** Keep the anchor's name in the badge, the label and the radius select in step. */
function syncLandmark() {
  const mark = currentLandmark();
  $('landmark-badge').hidden = !mark || !cityChosen;
  if (!mark) {
    // No anchor for this city: the radius filter has nothing to measure against.
    $('maxFair').value = '';
    $('maxFair').disabled = true;
    $('maxFair-label').textContent = catalog?.city.landmarks.length
      ? 'Max distance (choose a place above)'
      : 'Max distance to landmark';
    syncBestLocation();
    return;
  }
  $('maxFair').disabled = false;
  $('maxFair-label').textContent = `Max distance to ${mark.name}`;
  $('landmark-badge-text').textContent = `Distances from ${mark.name}`;
  $('landmark-badge').title = `Every listing shows its distance to ${mark.name} (${mark.nameCn})`;
  syncBestLocation();
}

/** A line counts as serving a landmark if one of its stops is a walk away from it. */
const ADVICE_MAX_KM = 2;
/**
 * How far from a suggested line a stay may be. Tujia's own "near the line" reaches 4 km
 * out (53 minutes on foot), which is no advice at all, so a suggestion always comes with
 * this walkable radius, and says so.
 */
const LINE_KM = '1.5';
/** Minutes on foot at 4.5 km/h, as utils/geo.ts walkMinutes() counts them. */
const walkMinutes = (km) => Math.max(1, Math.ceil((km / 4.5) * 60));
/** Best location's line suggestions by option value: `{ mark, line, station, d }`. */
const lineSuggestions = new Map();
const lineSuggestion = (value) => lineSuggestions.get(value);
/** Option value for "a location was set in Filters that this menu does not list". */
const CUSTOM_LOCATION = 'custom';

/** Option value prefix for a "Where to stay" neighbourhood: `area:<index>`. */
const AREA_PREFIX = 'area:';

/**
 * "Best location", two kinds of advice in one menu:
 *  - Where to stay: hand-written neighbourhoods from the city registry, each searched
 *    around the station the server resolved for it. Why it suits shows under the row.
 *  - For each of the city's landmarks, the metro lines that stop near it, closest stop
 *    first. Staying anywhere along one means a direct ride there.
 * Distances are straight lines over the catalog's own coordinates, the same bd09
 * points the cards measure with, so the advice and the cards agree.
 */
function renderBestLocation() {
  const sel = $('bestLocation');
  sel.textContent = '';
  lineSuggestions.clear();
  const add = (parent, value, text, disabled = false) => {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = text;
    o.disabled = disabled;
    parent.appendChild(o);
    return o;
  };
  add(sel, '', `Anywhere in ${catalog.city.name}`);

  const areas = catalog.city.areas || [];
  if (areas.length) {
    const group = document.createElement('optgroup');
    group.label = 'Where to stay';
    areas.forEach((area, i) => {
      add(group, AREA_PREFIX + i, `${area.name} — ${area.tagline}`).title = area.why;
    });
    sel.appendChild(group);
  }

  // Without a metro there are no lines to recommend, only the areas above.
  for (const mark of catalog.metroLines.length ? catalog.city.landmarks || [] : []) {
    // Branches repeat a line name; keep the segment whose stop is closest.
    const byLine = new Map();
    for (const line of catalog.metroLines) {
      if (!line.filterValue) continue; // the option filters the whole line
      for (const s of line.stations) {
        const d = kmBetween(s, mark);
        const prev = byLine.get(line.en);
        if (!prev || d < prev.d) byLine.set(line.en, { line, station: s, d });
      }
    }
    // Two lines through the same stop read as one suggestion twice ("Line 12 ·
    // Guozhan North", "Line 20 · Guozhan North"). Keep the longer line: more of the
    // city is a direct ride from it.
    const byStop = new Map();
    for (const x of byLine.values()) {
      if (x.d > ADVICE_MAX_KM) continue;
      const prev = byStop.get(x.station.cn);
      if (!prev || x.line.stations.length > prev.line.stations.length) byStop.set(x.station.cn, x);
    }
    const near = [...byStop.values()].sort((a, b) => a.d - b.d).slice(0, 4);

    const group = document.createElement('optgroup');
    group.label = `Within ${LINE_KM} km of a line to ${mark.name}`;
    if (!near.length) {
      // Saying so beats recommending a line whose nearest stop is a taxi ride away.
      add(group, '', `No metro stop within ${ADVICE_MAX_KM} km`, true);
    }
    for (const { line, station, d } of near) {
      lineSuggestions.set(`${mark.key}|${line.filterValue}`, { mark, line, station, d });
      const o = add(group, `${mark.key}|${line.filterValue}`,
        `${line.en} · off at ${stationName(station.en)}, ${walkMinutes(d)} min walk`);
      o.title = `Stay within ${LINE_KM} km of ${line.label}: its ${stationName(station.en)} stop is ${d.toFixed(1)} km from ${mark.name}`;
    }
    sel.appendChild(group);
  }
  add(sel, CUSTOM_LOCATION, 'Custom, set in Filters').hidden = true;
  sel.disabled = !catalog.metroLines.length && !areas.length;
  syncBestLocation();
}

/** True while the location filters are exactly a Best location suggestion. */
const pickedBestLocation = () => !['', CUSTOM_LOCATION].includes($('bestLocation').value);

/** The neighbourhood an `area:<index>` option value names, or null. */
const areaOf = (value) =>
  value.startsWith(AREA_PREFIX) ? catalog.city.areas[Number(value.slice(AREA_PREFIX.length))] : null;

/**
 * The picked area when it is anchored on a place rather than a station (cities with no
 * metro). It has no station field to live in, so Best location itself holds it.
 */
function placeArea() {
  const area = areaOf($('bestLocation').value);
  return area?.station.place ? area : null;
}

/**
 * Pick a suggestion. A neighbourhood searches around its station. A line measures
 * from its landmark, filters to the line, and keeps it walkable.
 */
function onBestLocationChange() {
  const v = $('bestLocation').value;
  if (v === CUSTOM_LOCATION) return setFiltersOpen(true);
  $('station').value = '';
  $('metroLine').value = '';
  $('maxLineKm').value = '';
  const area = areaOf(v);
  if (area) {
    if (!area.station.place) $('station').value = `${area.station.en} · ${area.station.line}`;
    syncLocationHint();
    return syncClearButton();
  }
  if (v) {
    const [key, line] = v.split('|');
    $('landmark').value = key;
    syncLandmark();
    $('metroLine').value = line;
  }
  syncLocationHint();
  if (v) $('maxLineKm').value = LINE_KM;
  syncClearButton();
  syncLocationWhy();
}

/**
 * Reflect the location filters back into the menu, whichever control set them: the
 * matching suggestion, "Anywhere", or "Custom" for a station or line it does not list.
 */
function syncBestLocation() {
  const sel = $('bestLocation');
  if (!sel.options.length) return; // not rendered yet
  const line = $('metroLine').value;
  if (placeArea() && !line && !$('station').value.trim()) {
    // A place pick lives only in this menu, so nothing elsewhere can contradict it.
    sel.querySelector(`option[value="${CUSTOM_LOCATION}"]`).hidden = true;
    return syncLocationWhy();
  }
  const station = selectedStation();
  const areaIndex = station ? (catalog.city.areas || []).findIndex((a) => a.station.value === station.value) : -1;
  const match = areaIndex >= 0
    ? sel.querySelector(`option[value="${AREA_PREFIX}${areaIndex}"]`)
    : line && [...sel.options].find((o) => o.value === `${$('landmark').value}|${line}`);
  const custom = sel.querySelector(`option[value="${CUSTOM_LOCATION}"]`);
  const isCustom = !match && Boolean(line || $('station').value.trim());
  custom.hidden = !isCustom;
  sel.value = match ? match.value : isCustom ? CUSTOM_LOCATION : '';
  syncLocationWhy();
}

/**
 * Under the main row, why the picked neighbourhood suits, where its station is, and
 * how far that is from the nearest landmark, so a fair visitor sees whether it is a
 * walk or a ride. Hidden for anything that is not a neighbourhood.
 */
function syncLocationWhy() {
  syncIntroAreas();
  const el = $('location-why');
  const v = $('bestLocation').value;
  const area = areaOf(v);
  const pick = !area && v.includes('|') && lineSuggestion(v);
  el.hidden = !area && !pick;
  if (pick) {
    // A line pick quietly adds a radius; say what it does and where to change it.
    const km = $('maxLineKm').value;
    el.innerHTML =
      `<strong>Along ${esc(pick.line.en)}:</strong> stays ${km ? `within ${esc(km)} km of` : 'near'} the line, ` +
      `so ${esc(pick.mark.name)} is a direct ride. Get off at ${esc(stationName(pick.station.en))}, ` +
      `${walkMinutes(pick.d)} min walk. Change the distance in Filters.`;
    return;
  }
  if (!area) return;
  const s = area.station;
  const near = (catalog.city.landmarks || [])
    .map((mark) => ({ mark, d: kmBetween(s, mark) }))
    .sort((a, b) => a.d - b.d)[0];
  // The station's romanization is often a pinyin run-on ("Zhujiangxincheng"), so it
  // trails the area's own name rather than standing in for it.
  el.innerHTML =
    `<strong>Why ${esc(area.name)}:</strong> ${esc(area.why)} ` +
    `<span class="where"><span lang="zh-CN">${esc(area.nameCn)}</span>` +
    (s.place ? '' : ` · Metro: ${esc(stationName(s.en))}`) +
    (near ? (near.d < 0.1 ? `, by ${esc(near.mark.name)}` : `, ${near.d.toFixed(1)} km to ${esc(near.mark.name)}`) : '') + '.</span>';
}

/* ── the guide: what for → city → where to stay → dates ─────────── */

/** The chooser's first question. Work and leisure alike; keys match `City.tags`. */
const TRIP_TAGS = [
  { key: 'fairs', name: 'Trade fairs', hint: 'Expos and conferences' },
  { key: 'sourcing', name: 'Sourcing', hint: 'Markets and factories' },
  { key: 'history', name: 'History and culture', hint: 'Old towns and temples' },
  { key: 'nature', name: 'Nature', hint: 'Mountains, lakes, karst' },
  { key: 'beach', name: 'Sea and beaches', hint: 'Coast and islands' },
  { key: 'food', name: 'Food', hint: 'Where people go to eat' },
];
const GUIDE_STEPS = [['trip', 'What for'], ['city', 'City'], ['area', 'Where to stay'], ['when', 'Dates']];
const CHEVRON = '<svg class="icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="m8 5 5 5-5 5"/></svg>';

/**
 * Until a city is picked, the page is the guide alone: the form needs a city before any
 * of it means anything. A saved link or the city select skips straight past it.
 */
let cityChosen = false;
/** Where the guide stands. `trip` and `city` come before a city; `area` and `when` after. */
let guide = { step: 'trip', tag: null };

/**
 * The results area before the first search walks the visitor through the choices: what
 * the trip is for, which city, which neighbourhood, then the dates. Every answer lands
 * in the form above, so the form and the guide never disagree. A search takes the
 * space over.
 */
function renderGuide() {
  const el = $('city-intro');
  if (!cityChosen && !['trip', 'city'].includes(guide.step)) guide.step = 'trip';
  if (cityChosen && !['area', 'when'].includes(guide.step)) guide.step = 'area';
  document.body.dataset.stage = cityChosen ? 'search' : 'choose';
  $('landmark-badge').hidden = !cityChosen || !currentLandmark();
  const body = { trip: guideTrip, city: guideCity, area: guideArea, when: guideWhen }[guide.step]();
  el.innerHTML = guideSteps() + body;
  el.hidden = Boolean(paging.body) || !$('filters').hidden;
  syncIntroAreas();
}

/** The four steps; the ones already answered go back to their question. */
function guideSteps() {
  const at = GUIDE_STEPS.findIndex(([key]) => key === guide.step);
  const items = GUIDE_STEPS.map(([key, label], i) => {
    if (i < at) return `<li class="done"><button type="button" class="step-link" data-step="${key}">${label}</button></li>`;
    return `<li${i === at ? ' class="current" aria-current="step"' : ''}><span>${label}</span></li>`;
  });
  return `<ol class="steps" aria-label="Steps">${items.join('')}</ol>`;
}

const pickRow = (attrs, name, hint) =>
  `<li><button type="button" class="pick" ${attrs}><span class="pick-name">${name}</span>` +
  `<span class="pick-hint">${hint}</span>${CHEVRON}</button></li>`;

function guideTrip() {
  const cities = catalog.cities;
  const rows = TRIP_TAGS.map((t) => {
    const n = cities.filter((c) => c.tags?.includes(t.key)).length;
    return pickRow(`data-tag="${t.key}"`, t.name, `${t.hint} · ${n} cities`);
  });
  rows.push(pickRow('data-tag=""', 'Just show me every city', `${cities.length} cities, work and leisure`));
  return `<div class="guide-head"><h2 tabindex="-1">What brings you to China?</h2>
      <p>Tell us what the trip is for. We’ll suggest cities, then the neighbourhoods worth staying in.</p></div>
    <ul class="pick-list cols">${rows.join('')}</ul>`;
}

function guideCity() {
  const tag = TRIP_TAGS.find((t) => t.key === guide.tag);
  const list = catalog.cities.filter((c) => !tag || c.tags?.includes(tag.key));
  const rows = list.map((c) =>
    pickRow(`data-city="${esc(c.id)}"`, `${esc(c.name)} <span lang="zh-CN">${esc(c.nameCn)}</span>`, esc(c.tagline || '')));
  return `<div class="guide-head"><h2 tabindex="-1">Which city?</h2>
      <p>${tag ? `Good for ${esc(tag.name.toLowerCase())}: ${list.length} cities.` : `All ${list.length} cities.`}</p></div>
    <ul class="pick-list cols">${rows.join('')}</ul>`;
}

/** The city itself: what it is, and where to stay in it, one click each. */
function guideArea() {
  const c = catalog.city;
  const lineCount = new Set(catalog.metroLines.map((l) => l.en)).size;
  const metro = allStations.length
    ? `${lineCount} line${lineCount === 1 ? '' : 's'} · ${allStations.length} stations`
    : 'None. The areas below are searched by neighbourhood';
  const marks = (c.landmarks || [])
    .map((l) => `<li>${esc(l.name)} <span lang="zh-CN">${esc(l.nameCn)}</span></li>`)
    .join('');
  const areas = (c.areas || []).map((a, i) =>
    pickRow(`data-area="${i}" aria-pressed="false"`, `${esc(a.name)} <span lang="zh-CN">${esc(a.nameCn)}</span>`, esc(a.tagline)));
  areas.push(pickRow('data-area="" aria-pressed="false"', `Anywhere in ${esc(c.name)}`, 'No preference, search the whole city'));
  return `<div class="intro-grid">
    <div class="intro-about">
      <h2 id="city-intro-name" tabindex="-1">${esc(c.name)} <span lang="zh-CN">${esc(c.nameCn)}</span></h2>
      ${c.summary ? `<p class="intro-summary">${esc(c.summary)}</p>` : ''}
      <dl class="intro-facts">
        <div><dt>Metro</dt><dd>${metro}</dd></div>
        ${marks ? `<div><dt>Landmarks</dt><dd><ul>${marks}</ul></dd></div>` : ''}
      </dl>
    </div>
    <div class="intro-areas">
      <h3>Where do you want to stay?</h3>
      <ul class="pick-list">${areas.join('')}</ul>
      <p class="hint">You can change it later in Best location.</p>
    </div>
  </div>`;
}

/** A fair's stay: arrive the day before it opens, leave the day after it closes. */
const fairStay = (f) => [addDays(f.start, -1), addDays(f.end, 1)];
/** Fairs still to come, as long as arriving the day before is not already past. */
const upcomingFairs = () =>
  (catalog.city.fairDates || []).filter((f) => fairStay(f)[0] >= isoDay(new Date()));

/**
 * Last step: the dates are already in the form, so confirm them and search. A city with
 * published fair dates offers them too, as a choice and never the default.
 */
function guideWhen() {
  const area = areaOf($('bestLocation').value);
  const where = area ? `in ${esc(area.name)}, ${esc(catalog.city.name)}` : `anywhere in ${esc(catalog.city.name)}`;
  const day = (iso) => localDate(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const fairs = upcomingFairs().map((f) => {
    const [a, b] = fairStay(f);
    const on = $('checkIn').value === a && $('checkOut').value === b;
    return pickRow(`data-fair="${esc(f.start)}" aria-pressed="${on}"`, esc(f.name),
      `${day(f.start)} – ${day(f.end)} · ${esc(f.hint)}`);
  });
  return `<div class="guide-head"><h2 tabindex="-1">When are you going?</h2>
      <p>Staying ${where}. ${esc($('nights').textContent)}. Change the dates above if you need to, then search.</p></div>
    <div class="guide-actions">
      <button type="button" class="search-btn" data-action="search">Search</button>
      <button type="button" class="clear-btn" data-action="dates">Change dates</button>
    </div>
    ${fairs.length ? `<div class="guide-fairs">
      <h3>Going to a fair?</h3>
      <ul class="pick-list">${fairs.join('')}</ul>
      <p class="hint">Optional. Sets the dates from the day before it opens to the day after it closes, and measures distances from the venue.</p>
    </div>` : ''}`;
}

async function onGuideClick(e) {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.step) {
    if (['trip', 'city'].includes(t.dataset.step)) {
      cityChosen = false;
      renderCities();
    }
    guide.step = t.dataset.step;
    return showGuideStep();
  }
  if (t.dataset.tag != null) {
    guide = { step: 'city', tag: t.dataset.tag || null };
    return showGuideStep();
  }
  if (t.dataset.city) return chooseCity(t.dataset.city);
  if (t.dataset.area != null) {
    // Exactly what picking it in Best location does.
    const sel = $('bestLocation');
    sel.value = t.dataset.area === '' ? '' : AREA_PREFIX + t.dataset.area;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    guide.step = 'when';
    renderGuide();
    $('city-intro').querySelector('[data-action="search"]').focus();
    const area = areaOf(sel.value);
    announce(
      area
        ? `Best location set to ${area.name}.`
        : `Best location set to anywhere in ${catalog.city.name}.`
    );
    return;
  }
  if (t.dataset.fair) {
    const f = upcomingFairs().find((x) => x.start === t.dataset.fair);
    if (!f) return;
    [$('checkIn').value, $('checkOut').value] = fairStay(f);
    document.querySelector('input[name="stay"][value=""]').checked = true;
    syncDateLimits();
    updateNights();
    setSelect('landmark', f.landmark);
    syncLandmark();
    renderGuide();
    $('city-intro').querySelector('[data-action="search"]').focus();
    announce(`Dates set for ${f.name}: ${$('nights').textContent}.`);
    return;
  }
  if (t.dataset.action === 'search') return $('search-form').requestSubmit();
  if (t.dataset.action === 'dates') {
    $('checkIn').focus();
    try { $('checkIn').showPicker(); } catch { /* not every browser has one */ }
  }
}

/** Render the current step and bring its question into view. */
function showGuideStep() {
  renderGuide();
  const head = $('city-intro').querySelector('h2');
  head.focus({ preventScroll: true });
  // Only scroll when the question is out of sight (on a phone, below the form).
  const top = $('city-intro').getBoundingClientRect().top;
  if (top < 0 || top > innerHeight * 0.6) $('city-intro').scrollIntoView({ block: 'start' });
}

async function chooseCity(id) {
  cityChosen = true;
  guide.step = 'area';
  await loadCatalog(id);
  showGuideStep();
}

/** Mark the guide's neighbourhood that Best location currently holds. */
function syncIntroAreas() {
  const v = $('bestLocation').value;
  // "Anywhere" is also the untouched default, so it is never shown as a choice made.
  for (const b of document.querySelectorAll('#city-intro [data-area]')) {
    b.setAttribute('aria-pressed', String(b.dataset.area !== '' && v === AREA_PREFIX + b.dataset.area));
  }
}

/**
 * Back to a blank form and the guide's first question: every field to its default, the
 * results and the address bar cleared.
 */
function startOver() {
  paging = { body: null, nextPageIndex: null, seen: new Set(), loading: false };
  $('grid').textContent = '';
  removeLoadMore();
  $('summary').hidden = true;
  $('toolbar').hidden = true;
  $('status').hidden = true;
  setFiltersOpen(false);
  setPanelCollapsed(false);

  document.querySelector('input[name="stay"][value="7"]').checked = true;
  setDefaultDates();
  $('guestCount').value = '2';
  $('bedrooms').value = '0';
  $('priceMin').value = '';
  $('priceMax').value = '';
  updatePriceHint();
  setSelect('sort', '1');
  $('bestLocation').value = '';
  clearFilters(); // station, line, radii and amenities
  $('landmark').value = '';
  syncLandmark();

  history.replaceState(null, '', location.pathname);
  cityChosen = false;
  guide = { step: 'trip', tag: null };
  renderCities();
  renderGuide();
  window.scrollTo({ top: 0 });
  $('city-intro').querySelector('h2').focus({ preventScroll: true });
}

/** Whole-line options. Only lines Tujia gives a 全线 filter id for are selectable. */
function renderLines() {
  const sel = $('metroLine');
  sel.textContent = '';
  const any = document.createElement('option');
  any.value = '';
  any.textContent = 'Any line';
  sel.appendChild(any);
  for (const line of catalog.metroLines) {
    if (!line.filterValue) continue;
    const o = document.createElement('option');
    o.value = line.filterValue;
    o.textContent = `${line.label} · ${line.stations.length} stops`;
    sel.appendChild(o);
  }
}

/**
 * A station and a line are both type-5 geo conditions and Tujia honours only one, so
 * the two are mutually exclusive. Picking a station wins; picking a line clears the
 * station.
 */
function syncLocationHint() {
  const line = $('metroLine');
  const station = selectedStation();
  const hint = $('location-hint');

  // The line-distance filter only means anything with a line selected, so it appears
  // and disappears with one rather than sitting there inert.
  syncBestLocation();
  const lineActive = !station && Boolean(line.value);
  $('lineDistance-field').hidden = !lineActive;
  if (!lineActive) $('maxLineKm').value = '';

  if (station) {
    line.disabled = true;
    hint.textContent = `Searching around ${station.en}. Clear the station to filter by a whole line instead.`;
  } else if (line.value) {
    line.disabled = false;
    const label = line.selectedOptions[0]?.textContent || 'this line';
    hint.textContent =
      `Searching along ${label.split(' · ')[0]}. Tujia's own line filter is generous — ` +
      'tighten it above if you want to be genuinely walkable to it.';
  } else if (placeArea()) {
    line.disabled = false;
    hint.textContent = `Searching around ${placeArea().name}, picked in Best location.`;
  } else {
    line.disabled = false;
    hint.textContent = allStations.length
      ? `No metro filter: anywhere in ${catalog?.city.name || 'the city'}.`
      : `${catalog?.city.name || 'This city'} has no metro in the catalog.`;
  }
}

/**
 * One searchable field instead of a filter box over a 400-option select. The datalist
 * label carries the line, because interchanges and branches repeat a name with a
 * different filter id per line.
 */
function renderStations() {
  const list = $('station-list');
  list.textContent = '';
  stationByLabel = new Map();
  for (const line of catalog ? catalog.metroLines : []) {
    for (const s of line.stations) {
      if (!s.value) continue; // an extraStations entry: no Tujia id to search it by
      const label = `${s.en} · ${line.en}`;
      if (stationByLabel.has(label)) continue; // a branch segment repeating its trunk
      stationByLabel.set(label, s);
      const o = document.createElement('option');
      o.value = label;
      o.label = s.cn; // shown beside the name, and matched when typing Chinese
      list.appendChild(o);
    }
  }
  // A station from the previous city means nothing here.
  if ($('station').value && !selectedStation()) $('station').value = '';
  $('station').disabled = stationByLabel.size === 0;
  $('station').placeholder = stationByLabel.size ? 'Type a station name' : 'No metro in this city';
}

/** The station the input names, or null. A bare name (English or Chinese) works too. */
function selectedStation() {
  const text = $('station').value.trim();
  if (!text) return null;
  const exact = stationByLabel.get(text);
  if (exact) return exact;
  // Catalog names carry a "Station" suffix nobody types, so compare without it, and
  // without spaces: "zhujiangxincheng" (how names read before 2026-12) still finds
  // "Zhujiang Xincheng", so links saved then keep working.
  const bare = (s) => s.toLowerCase().replace(/\s+station$/, '').replace(/[\s']/g, '');
  const want = bare(text);
  const all = [...stationByLabel.values()];
  // Catalog names end in 地铁站 ("metro station"); people type the bare name or 站.
  const hit = all.find((s) => bare(s.en) === want || [text, `${text}站`, `${text}地铁站`].includes(s.cn));
  if (hit) return hit; // same name on several lines: any of them anchors the same spot
  // Otherwise a prefix, but only when it names exactly one place.
  const names = new Set(all.filter((s) => bare(s.en).startsWith(want)).map((s) => s.en));
  return names.size === 1 ? all.find((s) => names.has(s.en)) : null;
}

function renderSorts() {
  const sel = $('sort');
  sel.textContent = '';
  for (const s of catalog.sortOptions) {
    const o = document.createElement('option');
    o.value = s.value;
    o.textContent = s.en;
    if (s.value === '1') o.selected = true;
    sel.appendChild(o);
  }
}

/**
 * Ticked on first load. Accepting foreign guests is a licence many Chinese hosts lack
 * (they must register guests' passports), so for this site's visitors an untick is
 * the exception — and every city ships the filter under the same id.
 */
const DEFAULT_AMENITIES = new Set(['237']);

function renderAmenities() {
  const host = $('amenity-groups');
  // Filter ids are globally unique, so a city switch keeps whatever is ticked and
  // exists in the new city too. First load starts from the defaults.
  const ticked = host.childElementCount
    ? new Set([...host.querySelectorAll('input:checked')].map((c) => c.value))
    : DEFAULT_AMENITIES;
  host.textContent = ''; // the vocabulary is per city, so a reload replaces it wholesale
  // Most useful groups first for a foreign visitor.
  const priority = ['Special requirements', 'Facilities', 'Services', 'Neighbourhood'];
  const groups = [...catalog.amenityGroups].sort(
    (a, b) =>
      (priority.indexOf(a.en) + 1 || 99) - (priority.indexOf(b.en) + 1 || 99) ||
      a.en.localeCompare(b.en)
  );

  for (const g of groups) {
    const details = document.createElement('details');
    if (g.en === 'Special requirements') details.open = true;

    const summary = document.createElement('summary');
    const label = document.createElement('span');
    label.textContent = g.en;
    const count = document.createElement('span');
    count.className = 'count';
    count.hidden = true;
    summary.append(label, count);
    details.appendChild(summary);

    const items = document.createElement('div');
    items.className = 'items';
    for (const item of g.items) {
      const l = document.createElement('label');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = item.value;
      cb.checked = ticked.has(item.value);
      cb.dataset.group = g.en;
      cb.addEventListener('change', () => syncGroupCount(details));
      const text = document.createElement('span');
      text.textContent = item.en;
      text.title = item.cn;
      l.dataset.search = `${item.en} ${item.cn}`.toLowerCase();
      l.append(cb, text);
      items.appendChild(l);
    }
    details.appendChild(items);
    host.appendChild(details);
    syncGroupCount(details);
  }
  $('amenity-filter').value = '';
  $('amenity-empty').hidden = true;
}

/** The badge on a group's summary, so a ticked filter shows even with the group shut. */
function syncGroupCount(details) {
  const n = details.querySelectorAll('input:checked').length;
  const count = details.querySelector('.count');
  count.hidden = n === 0;
  count.textContent = String(n);
}

/**
 * Narrow ~95 filters across a dozen folded groups to the ones whose English or
 * Chinese name matches, opening the groups that still hold a match. Clearing the box
 * puts the groups back as the user left them.
 */
function filterAmenities() {
  const term = $('amenity-filter').value.trim().toLowerCase();
  let any = false;
  for (const details of $('amenity-groups').querySelectorAll('details')) {
    if (!term) {
      if (details.dataset.wasOpen != null) details.open = details.dataset.wasOpen === '1';
      delete details.dataset.wasOpen;
      details.hidden = false;
      details.querySelectorAll('label').forEach((l) => (l.hidden = false));
      continue;
    }
    if (details.dataset.wasOpen == null) details.dataset.wasOpen = details.open ? '1' : '0';
    let hits = 0;
    for (const l of details.querySelectorAll('label')) {
      l.hidden = !l.dataset.search.includes(term);
      if (!l.hidden) hits++;
    }
    details.hidden = hits === 0;
    details.open = hits > 0;
    any ||= hits > 0;
  }
  $('amenity-empty').hidden = !term || any;
}

/**
 * Every departure from the defaults that lives behind the Filters button. Price and
 * bedrooms sit in the main row, always in view, so like the dates they are not counted.
 */
function activeFilterCount() {
  // A default filter counts only once unticked: that is the change Clear would undo.
  let n = 0;
  for (const cb of document.querySelectorAll('#amenity-groups input')) {
    if (cb.checked !== DEFAULT_AMENITIES.has(cb.value)) n++;
  }
  // A suggestion picked from Best location is a main-row choice, in view like price.
  if (!pickedBestLocation()) {
    if ($('station').value.trim() || $('metroLine').value) n++;
    if ($('maxLineKm').value) n++;
  }
  if ($('maxFair').value) n++;
  return n;
}

/** Keep Clear, the count on the Filters button and the summary sentence in step. */
function syncClearButton() {
  const n = activeFilterCount();
  $('clear-btn').hidden = n === 0;
  $('filters-count').hidden = n === 0;
  $('filters-count').textContent = String(n);
  $('filters-toggle').setAttribute('aria-label', n ? `Filters, ${n} changed` : 'Filters');
  $('active-summary').textContent = describeActiveFilters();
}

/**
 * What is applied, in words, so the folded panel never has to be opened just to
 * check. Defaults count too: "Accepts foreign guests" is a filter the visitor should
 * know is on.
 */
function describeActiveFilters() {
  const bits = [];
  const station = selectedStation();
  const line = $('metroLine').value && $('metroLine').selectedOptions[0]?.textContent.split(' · ')[0];
  if (station) bits.push(`near ${stationName(station.en)}`);
  else if (!line && placeArea()) bits.push(`near ${placeArea().name}`);
  else if (line) bits.push($('maxLineKm').value ? `within ${$('maxLineKm').value} km of ${line}` : `along ${line}`);
  const mark = currentLandmark();
  if ($('maxFair').value && mark) bits.push(`within ${$('maxFair').value} km of ${mark.name}`);
  for (const cb of document.querySelectorAll('#amenity-groups input:checked')) {
    bits.push(cb.nextElementSibling.textContent);
  }
  if (!bits.length) return 'No filters: anywhere in the city.';
  const shown = bits.slice(0, 4);
  const more = bits.length - shown.length;
  const text = shown.join(' · ') + (more ? ` · +${more} more` : '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * The refinements panel folds inline under the trip row; no modal. While it is open the
 * guide steps aside, so the panel does not push it down and leave it showing a second
 * Search button underneath.
 */
function setFiltersOpen(open) {
  $('filters').hidden = !open;
  $('filters-toggle').setAttribute('aria-expanded', String(open));
  $('panel').classList.toggle('filters-open', open);
  $('city-intro').hidden = open || Boolean(paging.body);
}

/** Where the search is centred, in a few words, or null for the whole city. */
function locationSummary() {
  const station = selectedStation();
  if (station) return `near ${stationName(station.en)}`;
  const line = $('metroLine').value && $('metroLine').selectedOptions[0]?.textContent.split(' · ')[0];
  if (line) return `along ${line}`;
  return placeArea() ? placeArea().name : null;
}

/**
 * Back to the defaults for what is behind Filters. The main row (the trip, price,
 * bedrooms, a Best location pick) stays as the visitor set it, since it is all in view.
 */
function clearFilters() {
  if (!pickedBestLocation()) {
    $('station').value = '';
    $('metroLine').value = '';
    $('maxLineKm').value = '';
  }
  $('maxFair').value = '';
  $('amenity-filter').value = '';
  for (const cb of document.querySelectorAll('#amenity-groups input')) cb.checked = DEFAULT_AMENITIES.has(cb.value);
  $('amenity-groups').querySelectorAll('details').forEach(syncGroupCount);
  filterAmenities();
  syncLocationHint();
  syncClearButton();
}

/**
 * Phone only (the CSS ignores the class above 900px): fold the form to a one-line
 * summary so a finished search lands on its results, not on the form that made it.
 */
function setPanelCollapsed(collapsed) {
  $('panel').classList.toggle('collapsed', collapsed);
  $('panel-summary').setAttribute('aria-expanded', String(!collapsed));
  if (collapsed) {
    const fmt = (v) => localDate(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const n = activeFilterCount();
    // The header badge does not fit a phone, so the landmark is named here instead.
    const mark = currentLandmark();
    $('panel-summary-text').textContent = [
      [catalog?.city.name, locationSummary()].filter(Boolean).join(', '),
      `${fmt($('checkIn').value)} – ${fmt($('checkOut').value)}`,
      $('guestCount').selectedOptions[0]?.textContent,
      priceSummary(),
      mark ? `distances from ${mark.name}` : '',
      n ? `${n} filter${n === 1 ? '' : 's'}` : '',
    ].filter(Boolean).join(' · ');
  }
}

/* ── small helpers ────────────────────────────────────────────────── */

function updateNights() {
  $('checkIn').setCustomValidity('');
  $('checkOut').setCustomValidity('');
  const a = $('checkIn').value, b = $('checkOut').value;
  const nights = a && b ? nightsBetween(a, b) : NaN;
  if (!(nights > 0)) {
    $('nights').textContent = 'Check-out must be after check-in';
    return;
  }
  const fmt = (iso) =>
    localDate(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  $('nights').textContent = `${nights} night${nights === 1 ? '' : 's'} · ${fmt(a)} → ${fmt(b)}`;
}

/**
 * The price is entered in euros, like every price on the page, and sent in yuan, which
 * is what Tujia filters on, at the same fixed rate the cards use. An empty max is no cap.
 */
const eurPrice = (id) => Math.max(0, Math.round(Number($(id).value) || 0));
const toYuan = (eur) => Math.round(eur / CNY_TO_EUR);

function updatePriceHint() {
  const min = eurPrice('priceMin');
  const max = eurPrice('priceMax');
  const inverted = max > 0 && min > max;
  $('priceMax').setCustomValidity(inverted ? 'Max must be at least the min.' : '');
  $('price-hint').textContent = inverted
    ? 'Max must be at least the min.'
    : max ? `≈ ¥${toYuan(min)} – ¥${toYuan(max)} a night on Tujia`
    : min ? `From ≈ ¥${toYuan(min)} a night, no maximum`
    : 'Any price';
  $('price-hint').classList.toggle('error', inverted);
}

/** "€20–60", "up to €60", "from €20", or null for any price. */
function priceSummary() {
  const min = eurPrice('priceMin'), max = eurPrice('priceMax');
  if (min && max) return `€${min}–${max}`;
  if (max) return `up to €${max}`;
  return min ? `from €${min}` : null;
}

const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

/**
 * Tujia listing titles are Chinese keyword strings with no English equivalent
 * available from the API, so build a readable headline out of the structured
 * facts instead and keep the original underneath.
 */
function headline(h) {
  const bits = [];
  if (h.room.type) bits.push(h.room.type);
  if (h.room.areaSqm) bits.push(`${h.room.areaSqm} m²`);
  const where = h.location.districtEn || h.location.district;
  // A no-break space before each dot, so a wrapped title never starts a line with "·".
  return (bits.join('\u00a0· ') || 'Stay') + (where ? ` in ${where}` : '');
}

/* ── search ───────────────────────────────────────────────────────── */

/* ── the search in the address bar ───────────────────────────────── */

/**
 * The form's choices as a query string, so the address bar holds the search and a
 * saved link reopens it. It encodes the form controls rather than the API body, so it
 * reads (`city=guangzhou&station=Kecun`), and leaves defaults out so a plain search
 * stays a short URL.
 */
function searchParams() {
  const q = new URLSearchParams();
  q.set('city', catalog.city.slug);
  q.set('in', $('checkIn').value);
  q.set('out', $('checkOut').value);
  if ($('guestCount').value !== '2') q.set('guests', $('guestCount').value);
  if (Number($('bedrooms').value)) q.set('beds', $('bedrooms').value);
  const min = eurPrice('priceMin'), max = eurPrice('priceMax');
  if (min || max) q.set('eur', `${min || ''}-${max || ''}`);
  if ($('sort').value !== '1') q.set('sort', $('sort').value);

  const station = selectedStation();
  if (station) q.set('station', stationParam(station));
  else if (!$('metroLine').value && placeArea()) q.set('area', placeArea().name);
  else if ($('metroLine').value) {
    q.set('line', $('metroLine').value);
    if ($('maxLineKm').value) q.set('linekm', $('maxLineKm').value);
  }
  const mark = currentLandmark();
  if (mark) q.set('from', mark.key);
  if ($('maxFair').value) q.set('within', $('maxFair').value);

  const ticked = [...document.querySelectorAll('#amenity-groups input:checked')].map((c) => c.value);
  const isDefault = ticked.length === DEFAULT_AMENITIES.size && ticked.every((v) => DEFAULT_AMENITIES.has(v));
  if (!isDefault) q.set('amen', ticked.join(','));
  return q;
}

const bareStation = (en) => en.toLowerCase().replace(/\s+station$/, '').trim();
/** A station's name without the " Station" every catalog name ends in; "Railway Station" stays whole. */
const stationName = (en) => en.replace(/(?<!Railway) Station$/, '');

/**
 * A station's name when that name means one place in this city, else its filter id.
 * Romanization collides: Guangzhou's Xiaogang is both 萧岗 and 晓港, Beijing's
 * Guanzhuang both 管庄 and 关庄, so a name alone could reopen the wrong one.
 */
function stationParam(s) {
  const name = bareStation(s.en);
  const places = new Set([...stationByLabel.values()].filter((x) => bareStation(x.en) === name).map((x) => x.cn));
  return places.size === 1 ? stationName(s.en) : s.value;
}

/** Set a select only to a value it offers; anything else leaves it as it was. */
function setSelect(id, value) {
  const sel = $(id);
  if (value != null && [...sel.options].some((o) => o.value === value)) sel.value = value;
}

/**
 * Fill the form from a saved link. A stay that has already started is moved to begin
 * today with the same number of nights: the dates in an old bookmark are stale, the
 * length of the trip is not.
 */
function applySearchParams(q) {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  let checkIn = q.get('in');
  let checkOut = q.get('out');
  if (day.test(checkIn) && day.test(checkOut) && checkOut > checkIn) {
    const today = isoDay(new Date());
    const nights = nightsBetween(checkIn, checkOut);
    if (checkIn < today) [checkIn, checkOut] = [today, addDays(today, nights)];
    $('checkIn').value = checkIn;
    $('checkOut').value = checkOut;
    const preset = [1, 7, 14].includes(nights) ? String(nights) : '';
    document.querySelector(`input[name="stay"][value="${preset}"]`).checked = true;
    syncDateLimits();
    updateNights();
  }

  setSelect('guestCount', q.get('guests'));
  setSelect('bedrooms', q.get('beds'));
  setSelect('sort', q.get('sort'));
  // Euros since 2026-12-26 (`eur=20-60`, either end optional); older links carry yuan.
  const eur = /^(\d*)-(\d*)$/.exec(q.get('eur') || '');
  const yuan = /^(\d+)-(\d+)$/.exec(q.get('price') || '');
  if (eur) [$('priceMin').value, $('priceMax').value] = [eur[1], eur[2]];
  else if (yuan) {
    const e = (cny) => (Number(cny) ? String(Math.round(cny * CNY_TO_EUR)) : '');
    [$('priceMin').value, $('priceMax').value] = [e(yuan[1]), e(yuan[2])];
  }
  updatePriceHint();

  // Links from before 2026-12-25 left the first landmark implicit; a radius or a line
  // pick in one still means it.
  setSelect('landmark', q.get('from') || (q.get('within') || q.get('line') ? catalog.city.landmarks[0]?.key : ''));
  syncLandmark();
  setSelect('maxFair', q.get('within'));

  const station = q.get('station');
  if (station) {
    const byId = allStations.find((s) => s.value === station);
    $('station').value = byId ? `${byId.en} · ${byId.line}` : station;
    const s = selectedStation(); // a bare name resolves here; show it as the list does
    if (s) $('station').value = [...stationByLabel].find(([, x]) => x === s)?.[0] ?? $('station').value;
  } else if (q.get('area')) {
    const i = (catalog.city.areas || []).findIndex((a) => a.name === q.get('area'));
    if (i >= 0) $('bestLocation').value = AREA_PREFIX + i;
  } else {
    setSelect('metroLine', q.get('line'));
  }
  syncLocationHint(); // clears the line radius unless a line is set, so the radius goes after
  setSelect('maxLineKm', q.get('linekm'));

  if (q.has('amen')) {
    const want = new Set(q.get('amen').split(',').filter(Boolean));
    for (const cb of document.querySelectorAll('#amenity-groups input')) cb.checked = want.has(cb.value);
    $('amenity-groups').querySelectorAll('details').forEach(syncGroupCount);
  }
  syncLocationHint();
  syncClearButton();
}

async function onSubmit(event) {
  event.preventDefault();

  // Catch the typos the form would otherwise send upstream and get nothing back for.
  // A tab left open overnight still holds yesterday's "today", hence the re-check.
  if ($('checkIn').value < isoDay(new Date())) {
    $('checkIn').setCustomValidity('Check-in can’t be in the past.');
    $('checkIn').reportValidity();
    return;
  }
  if ($('checkOut').value <= $('checkIn').value) {
    $('checkOut').setCustomValidity('Check-out must be after check-in.');
    $('checkOut').reportValidity();
    return;
  }
  const station = selectedStation();
  if ($('station').value.trim() && !station) {
    setFiltersOpen(true); // a folded field cannot show its own error
    $('station').setCustomValidity('Pick a station from the list, or clear the field.');
    $('station').reportValidity();
    return;
  }

  // The address bar now holds this search: copy it, bookmark it, reopen it.
  // Commas are legal in a query; leaving them unescaped keeps `amen=237,218` readable.
  history.replaceState(null, '', `${location.pathname}?${String(searchParams()).replace(/%2C/g, ',')}`);

  const body = {
    cityId: $('city').value || catalog?.city.id,
    checkIn: $('checkIn').value,
    checkOut: $('checkOut').value,
    guestCount: Number($('guestCount').value),
    bedrooms: Number($('bedrooms').value) || undefined,
    priceMin: toYuan(eurPrice('priceMin')),
    priceMax: toYuan(eurPrice('priceMax')) || undefined, // none: any price
    sort: $('sort').value,
    amenities: [...document.querySelectorAll('#amenity-groups input:checked')].map((c) => c.value),
  };

  // A place anchor goes upstream exactly like a station: Tujia takes both as type 5.
  const anchor = station || (!$('metroLine').value && placeArea()?.station);
  if (anchor) {
    body.metroStationId = anchor.value;
    body.metroStationName = anchor.cn;
    body.metroLng = Number(anchor.lng);
    body.metroLat = Number(anchor.lat);
  } else if ($('metroLine').value) {
    body.metroLineId = $('metroLine').value;
    if ($('maxLineKm').value) body.maxDistanceToMetroLineKm = Number($('maxLineKm').value);
  }
  const mark = currentLandmark();
  if (mark) body.landmarkKey = mark.key;
  if ($('maxFair').value) body.maxDistanceToLandmarkKm = Number($('maxFair').value);

  paging = {
    body, nextPageIndex: null, seen: new Set(), loading: false,
    anchorEn: anchor ? stationName(anchor.en) : null,
  };

  // The results are what they came for now. Folding a tall filters panel would leave
  // the page scrolled past the top of the results, so bring the search back to the top.
  const filtersWereOpen = !$('filters').hidden;
  setFiltersOpen(false);
  if (matchMedia('(max-width: 900px)').matches) {
    setPanelCollapsed(true);
    $('panel').scrollIntoView({ block: 'start' });
  } else if (filtersWereOpen) {
    $('panel').scrollIntoView({ block: 'start' });
  }
  setLoading(true);
  try {
    const data = await postSearch(body);
    render(data);
  } catch (err) {
    showStatus('Search failed', err.message, true);
    $('grid').textContent = '';
    $('summary').hidden = true;
    removeLoadMore();
  } finally {
    setLoading(false);
  }
}

async function postSearch(body) {
  return fetchJson('/api/v1/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** Fetch the next page and append, rather than replacing what is on screen. */
async function loadMore() {
  if (paging.loading || paging.nextPageIndex === null || !paging.body) return;
  paging.loading = true;

  const btn = $('load-more');
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Loading…';

  try {
    const data = await postSearch({ ...paging.body, pageIndex: paging.nextPageIndex });
    appendResults(data);
  } catch (err) {
    btn.textContent = 'Retry';
    btn.disabled = false;
    $('load-more-note').textContent = err.message;
    return;
  } finally {
    paging.loading = false;
  }
  if ($('load-more')) {
    $('load-more').disabled = false;
    $('load-more').textContent = label;
  }
}

function setLoading(on) {
  $('search-btn').disabled = on;
  $('search-btn-label').textContent = on ? 'Searching…' : 'Search';
  if (on) {
    $('city-intro').hidden = true;
    $('toolbar').hidden = false;
    $('status').hidden = true;
    $('summary').hidden = true;
    removeLoadMore();
    $('grid').innerHTML = Array.from({ length: 6 })
      .map(
        () => `<article class="card skeleton">
            <div class="sk sk-media"></div>
            <div class="card-body">
              <div class="sk sk-line"></div>
              <div class="sk sk-line short"></div>
              <div class="sk sk-line"></div>
            </div>
          </article>`
      )
      .join('');
  }
}

function announce(message) {
  const el = $('announcer');
  if (!el) return;
  el.textContent = '';
  requestAnimationFrame(() => {
    el.textContent = message;
  });
}

function showStatus(title, text, isError) {
  const s = $('status');
  s.hidden = false;
  s.className = 'status' + (isError ? ' error' : '');
  s.innerHTML = `<div class="status-inner"><h2>${esc(title)}</h2><p>${esc(text)}</p></div>`;
  announce(`${title}. ${text}`);
}

/* ── render ───────────────────────────────────────────────────────── */

function render(data) {
  const grid = $('grid');
  grid.textContent = '';
  removeLoadMore();
  paging.seen = new Set();
  paging.nextPageIndex = data.nextPageIndex ?? null;

  const sum = $('summary');
  sum.hidden = false;
  const parts = [`<strong>${data.total}</strong> shown`];
  if (data.city) parts.push(esc(data.city.name));
  if (data.totalAvailable != null) parts.push(`${data.totalAvailable} match your filters`);
  if (data.bookableCount != null) parts.push(`${data.bookableCount} bookable for these dates`);
  // Both radius filters are applied locally, so say how much had to be searched to
  // fill the page — and name the filter that actually caused it, not just the landmark.
  if (data.scanned != null) {
    const why = [];
    if (paging.body?.maxDistanceToMetroLineKm) why.push('distance to the line');
    if (paging.body?.maxDistanceToLandmarkKm) why.push(`distance to ${data.landmark?.name || 'the landmark'}`);
    parts.push(esc(`searched ${data.scanned} for ${why.join(' and ') || 'your distance limits'}`));
  }
  if (data.cached) parts.push('cached');
  // Tujia masks prices for logged-out sessions. Say so once, at the top, rather than
  // leaving every card's range unexplained.
  if (data.results.some((h) => h.price.masked)) {
    parts.push('<span class="warn">prices approximate — session not logged in</span>');
  }
  sum.innerHTML = parts.join(' <span class="sep">·</span> ');

  if (!data.results.length) {
    // Whichever local radius is active is the one to name in the empty state; saying
    // "not within N km of the landmark" when the line filter emptied the page is just
    // misleading.
    const lineKm = paging.body?.maxDistanceToMetroLineKm;
    const landmarkKm = paging.body?.maxDistanceToLandmarkKm;
    const limit = lineKm
      ? `${lineKm} km of the line`
      : `${landmarkKm} km of ${data.landmark?.name || 'the landmark'}`;

    if (data.scanned != null && data.hasMore) {
      // The scan budget ran out in a sparse stretch — there is more to look through.
      showStatus(
        'Nothing in this batch',
        `Searched ${data.scanned} listings without a match within ${limit}. ` +
          'Keep looking, or widen the radius.',
        false
      );
      syncLoadMore(data);
      return;
    }
    if (data.scanned != null && landmarkKm && !lineKm && !paging.body?.metroStationId && allStations.length) {
      // Distance to the anchor is filtered locally over popularity-ranked results, so a
      // tight radius rarely lands. Anchoring the search on a nearby station works better.
      const name = data.landmark?.name || 'the landmark';
      showStatus(
        `No stays that close to ${name}`,
        `Searched ${data.scanned} listings and none were within ${landmarkKm} km. ` +
          'Anchoring on a nearby station works better — try one of these.',
        false
      );
      offerLandmarkStations();
    } else {
      showStatus(
        'No stays found',
        data.scanned != null
          ? `Searched ${data.scanned} listings but none were within your distance limit. Try a wider radius.`
          : 'Try widening the price range, or removing a filter.',
        false
      );
    }
    return;
  }
  $('status').hidden = true;

  for (const h of data.results) {
    if (paging.seen.has(h.id)) continue;
    paging.seen.add(h.id);
    grid.appendChild(card(h));
  }
  const strong = sum.querySelector('strong');
  if (strong) strong.textContent = String(paging.seen.size);
  announce(
    `${paging.seen.size} stays shown${data.city ? ` in ${data.city.name}` : ''}.`
  );
  syncLoadMore(data);
}

/** Append a further page, skipping anything already on screen. */
function appendResults(data) {
  const grid = $('grid');
  paging.nextPageIndex = data.nextPageIndex ?? null;

  let added = 0;
  for (const h of data.results) {
    if (paging.seen.has(h.id)) continue; // Tujia can repeat a listing as its ranking drifts
    paging.seen.add(h.id);
    grid.appendChild(card(h));
    added++;
  }

  const sum = $('summary').querySelector('strong');
  if (sum) sum.textContent = String(paging.seen.size);

  if (added) {
    announce(`${added} more stays shown, ${paging.seen.size} in total.`);
  }
  syncLoadMore(data, added);
}

let scrollObserver = null;

function removeLoadMore() {
  scrollObserver?.disconnect();
  $('load-more-wrap')?.remove();
}

/** Create, update, or retire the Load-more control based on the latest response. */
function syncLoadMore(data, added) {
  removeLoadMore();
  if (!data.hasMore || paging.nextPageIndex === null) {
    if (paging.seen.size) {
      // Only claim completeness once upstream is genuinely exhausted.
      const done = document.createElement('p');
      done.id = 'load-more-wrap';
      done.className = 'load-more-done';
      done.textContent = `That's all ${paging.seen.size} listings we could load.`;
      $('results-end').appendChild(done);
    }
    return;
  }

  const wrap = document.createElement('div');
  wrap.id = 'load-more-wrap';
  wrap.className = 'load-more-wrap';

  const btn = document.createElement('button');
  btn.id = 'load-more';
  btn.type = 'button';
  btn.className = 'load-more';
  btn.textContent = 'Load more';
  btn.addEventListener('click', loadMore);

  const note = document.createElement('p');
  note.id = 'load-more-note';
  note.className = 'load-more-note';
  if (added === 0) {
    // Every listing on that page was a duplicate — say so instead of looking broken.
    note.textContent = 'That page repeated listings already shown. Try again for more.';
  } else if (data.totalAvailable != null) {
    note.textContent = `${paging.seen.size} of ${data.totalAvailable} loaded`;
  }

  wrap.append(btn, note);
  $('results-end').appendChild(wrap);

  // Infinite scroll: fetch when the control nears the viewport. The button stays as the
  // fallback, and a page that added nothing does not auto-fire again, or an all-duplicate
  // page would loop forever.
  if (added !== 0 && 'IntersectionObserver' in window) {
    scrollObserver = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        scrollObserver.disconnect();
        loadMore();
      },
      { rootMargin: '600px 0px' }
    );
    scrollObserver.observe(wrap);
  }
}

/**
 * Offer one-click shortcuts to the metro stations closest to the active anchor,
 * ranked using the coordinates the catalog ships for both.
 */
function offerLandmarkStations() {
  const mark = currentLandmark();
  if (!mark || !allStations.length) return;

  // Interchange stations appear once per line with different filter ids; keep the nearest.
  const byName = new Map();
  // Only searchable stops: each chip runs a station search.
  for (const s of allStations.filter((s) => s.value).map((s) => ({ ...s, d: kmBetween(s, mark) }))) {
    const prev = byName.get(s.en);
    if (!prev || s.d < prev.d) byName.set(s.en, s);
  }
  const nearest = [...byName.values()].sort((a, b) => a.d - b.d).slice(0, 5);

  const box = document.createElement('div');
  box.className = 'suggest';
  box.innerHTML = `<span>Stations near ${esc(mark.name)}:</span>`;
  for (const s of nearest) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip suggest-chip';
    btn.textContent = `${s.en} · ${s.d.toFixed(1)} km`;
    btn.addEventListener('click', () => {
      $('station').value = `${s.en} · ${s.line}`;
      $('metroLine').value = '';
      $('maxFair').value = '';
      syncLocationHint();
      syncClearButton();
      $('search-form').requestSubmit();
    });
    box.appendChild(btn);
  }
  $('status').querySelector('.status-inner').appendChild(box);
}

/** Straight-line km between two lng/lat points, matching the server's haversine. */
function kmBetween(a, b) {
  const R = 6371, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Link to our translated detail page, carrying the stay so prices stay consistent. */
function detailHref(h) {
  const q = new URLSearchParams({ id: h.id });
  if (paging.body?.checkIn) q.set('checkIn', paging.body.checkIn);
  if (paging.body?.checkOut) q.set('checkOut', paging.body.checkOut);
  if (paging.body?.guestCount) q.set('guests', String(paging.body.guestCount));
  // The detail endpoint resolves the city from the payload, but the anchor is the
  // user's choice — carry it so the page measures the same distance the card did.
  if (paging.body?.cityId) q.set('city', paging.body.cityId);
  if (paging.body?.landmarkKey) q.set('landmark', paging.body.landmarkKey);
  return `/listing.html?${q}`;
}

/**
 * The price corner of a card.
 *
 * On an anonymous Tujia session the figure comes back masked ("1??"), not withheld —
 * each ? is one hidden digit, so the server turns it into a real range. Show that
 * range rather than a fake precise number or a bare dash, and say why it is a range.
 */
function priceBlock(p) {
  if (p.masked && p.fromEUR != null) {
    return `<div>
        <span class="eur">€${p.fromEUR}–€${p.toEUR}</span>
        <span class="unit">/night</span>
      </div>
      <span class="cny masked" title="Tujia only reveals exact prices to logged-in users. The range is what its masked figure (¥${p.fromCNY}??) pins down.">¥${p.fromCNY}–${p.toCNY} · approx</span>`;
  }
  if (p.perNightEUR == null) {
    return `<div><span class="eur">—</span></div><span class="cny masked">price unavailable</span>`;
  }
  return `<div>
      ${p.originalEUR ? `<span class="eur was">€${p.originalEUR}</span>` : ''}
      <span class="eur">€${p.perNightEUR}</span>
      <span class="unit">/night</span>
    </div>
    <span class="cny">¥${p.perNightCNY} CNY</span>`;
}

const money = (n) => Math.round(n).toLocaleString('en');

/**
 * The whole stay, under the nightly price. Tujia sends its own total for the searched
 * dates (after discounts), which beats nights × nightly: the nightly figure is a
 * rounded-up average. Without one, an estimate, said to be one. One night needs no line.
 */
function stayTotal(p) {
  const nights = paging.body ? nightsBetween(paging.body.checkIn, paging.body.checkOut) : 0;
  const s = p.stay;
  const cleaning = p.cleaningFeeCNY > 0 ? ` + €${money(p.cleaningFeeCNY * CNY_TO_EUR)} cleaning` : '';
  if (s && s.nights > 1) {
    const saved = s.originalTotalEUR ? s.originalTotalEUR - s.totalEUR : 0;
    const breakdown = [
      `¥${money(s.totalCNY)} for ${s.nights} nights, Tujia's own total for these dates`,
      ...(s.originalTotalCNY ? [`before discounts ¥${money(s.originalTotalCNY)}`] : []),
      ...s.discounts.map((d) => `${d.name} −¥${money(d.amountCNY)}`),
      ...(cleaning ? [`cleaning fee ¥${money(p.cleaningFeeCNY)}, charged on top`] : []),
    ].join('\n');
    return `<p class="stay-total" title="${esc(breakdown)}">
        <strong>€${money(s.totalEUR)}</strong> for ${s.nights} nights${cleaning}
        ${saved > 0 ? `<span class="saved">saves €${money(saved)}</span>` : ''}
      </p>`;
  }
  if (nights < 2) return '';
  if (p.masked && p.fromEUR != null) {
    return `<p class="stay-total">≈ €${money(p.fromEUR * nights)}–€${money(p.toEUR * nights)} for ${nights} nights${cleaning}</p>`;
  }
  if (p.perNightEUR == null) return '';
  return `<p class="stay-total" title="Estimated: ${nights} × the nightly price. Tujia sent no total for this one.">
      ≈ €${money(p.perNightEUR * nights)} for ${nights} nights${cleaning}</p>`;
}

function card(h) {
  const el = document.createElement('article');
  el.className = 'card';

  const fmt = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`);
  // Minutes read better than metres up to a reasonable walk; beyond that, distance.
  const walk = (km, min) => (min <= 25 ? `${min} min walk` : fmt(km));

  // The score, on its scale, with Tujia's rating word in English ("Excellent"). This
  // stands in for the guest quote the card used to show: that is always Chinese.
  const meta = [];
  if (h.rating) {
    meta.push(`<span class="score">${h.rating}<span class="of">/5</span></span>${
      h.ratingLabel ? ` ${esc(h.ratingLabel)}` : ''}`);
    if (h.reviewCount) meta.push(`${h.reviewCount} review${h.reviewCount === 1 ? '' : 's'}`);
  }
  if (h.room.maxGuests) meta.push(`${h.room.maxGuests} guests`);
  if (h.room.bedrooms) meta.push(`${h.room.bedrooms} bedroom${h.room.bedrooms > 1 ? 's' : ''}`);

  // Location, one block: the nearest station, then how far the place is from what
  // the visitor searched around and from the landmark.
  //
  // When a whole-line filter is active the station is the nearest *on that line*.
  // The globally nearest is often on another line (Line 11 is a loop that interchanges
  // with nearly everything), which reads as a broken filter even though it is accurate,
  // so it follows underneath when it differs.
  const m = h.location.nearestMetro;
  const onLine = h.location.nearestOnLine;
  const station = onLine
    ? { name: onLine.station, lines: [onLine.line], km: onLine.distanceKm, min: onLine.walkMinutes }
    : m && { name: m.station, lines: m.lines, km: m.distanceKm, min: m.walkMinutes };

  const where = [];
  if (station) where.push(`<strong>${esc(stationName(station.name))}</strong>, ${walk(station.km, station.min)}`);
  // Tujia names the anchor in Chinese (万胜围地铁站), so use the English name the search
  // was sent with, and nothing when there was none (a line search still gets a
  // distance, to a point we cannot name). Skip it when it is the station already named.
  const anchorM = h.location.distanceToSearchAnchorM;
  const anchorName = paging.anchorEn;
  if (anchorM != null && anchorName && !(station && bareStation(anchorName) === bareStation(station.name))) {
    where.push(`${fmt(anchorM / 1000)} to ${esc(anchorName)}`);
  }
  // The server measures from the city's first landmark when none was named; show it only
  // when the visitor chose one (see currentLandmark).
  if (paging.body?.landmarkKey && h.location.distanceToLandmarkKm != null && h.location.landmark) {
    where.push(`${fmt(h.location.distanceToLandmarkKm)} to ${esc(h.location.landmark)}`);
  }
  // The place itself on a map: AMap on a phone, Baidu Maps on a desktop (see mapLinks).
  const maps = mapLinks(h.location.lng, h.location.lat, headline(h));
  if (maps) where.push(`<a class="map-link" href="${esc(maps.best.href)}" target="_blank" rel="noopener noreferrer" title="Open this place in ${maps.best.name}">Map ↗</a>`);
  let whereBlock = where.length
    ? `<div class="card-where">
        ${station ? `<span class="metro-lines">${station.lines.map((l) => `<span class="line">${esc(l)}</span>`).join('')}</span>` : ''}
        <span class="card-where-text">${where.join(' · ')}</span>
      </div>`
    : '';
  if (onLine && m && m.station !== onLine.station) {
    whereBlock += `<p class="metro-alt">Closest overall: ${esc(stationName(m.station))} (${esc(m.lines.join(', '))}) · ${fmt(m.distanceKm)}</p>`;
  }

  // Three amenities and at most one deal. Anything the vocabulary has not caught yet
  // would show in Chinese, so it is left out here (the detail page lists everything).
  const english = h.amenities.filter((a) => !/[\u3400-\u9fff]/.test(a));
  const shown = english.slice(0, 3);
  const extra = h.amenities.length - shown.length;
  const chips = [
    ...h.promotions.slice(0, 1).map((p) => `<span class="chip promo">${esc(p)}</span>`),
    ...shown.map((a) => `<span class="chip">${esc(a)}</span>`),
    ...(extra > 0 ? [`<span class="chip more">+${extra}</span>`] : []),
  ].join('');

  el.innerHTML = `
    <div class="card-media slider">
      <div class="slides">${h.images
        .map((src, i) => `<img src="${esc(src)}" alt="Photo ${i + 1} of ${h.images.length}" loading="lazy" referrerpolicy="no-referrer">`)
        .join('')}</div>
      ${
        h.images.length > 1
          ? `<button type="button" class="slide-nav slide-prev" aria-label="Previous photo">‹</button>
             <button type="button" class="slide-nav slide-next" aria-label="Next photo">›</button>
             <span class="slide-count"></span>`
          : ''
      }
      ${h.available ? '' : '<div class="unavailable">Not available</div>'}
    </div>
    <div class="card-body">
      <div class="card-head">
        <h3 class="card-title">${esc(headline(h))}</h3>
        <p class="card-orig" lang="zh-CN" title="${esc(h.nameOriginal)}">${esc(h.nameOriginal)}</p>
      </div>
      <div class="price">${priceBlock(h.price)}</div>
      ${stayTotal(h.price)}
      ${meta.length ? `<p class="card-meta">${meta.join(' · ')}</p>` : ''}
      ${whereBlock}
      <div class="card-foot">
        <div class="chips">${chips}</div>
        <a class="book" href="${esc(detailHref(h))}" target="_blank" rel="noopener">Details ↗</a>
      </div>
    </div>`;

  // Every photo the search returned, swipeable in place; a tap opens them full screen.
  const media = el.querySelector('.card-media');
  if (h.images.length) {
    const slider = wireSlider(media);
    media.querySelector('.slides').addEventListener('click', () =>
      openLightbox(h.images.map((src) => ({ type: 'image', src })), slider.index())
    );
  }
  return el;
}

boot();
