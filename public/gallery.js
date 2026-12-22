'use strict';

/*
 * Photos and videos, shared by the result cards and the listing page.
 *
 * Both are the same mechanism: a row of slides in a horizontal scroll-snap track, so a
 * phone swipes natively and a trackpad scrolls sideways, with arrows and a counter on
 * top for a mouse. The lightbox is a <dialog> holding one such track at full screen.
 *
 * Tujia's media sits on pic.tujia.com and needs no Referer: images load with
 * referrerpolicy="no-referrer", and the mp4s answer any origin.
 */

/**
 * Wire a `.slider` element: `.slides` holds the slides; `.slide-prev`, `.slide-next`
 * and `.slide-count` are optional. Safe to call again after the slides change: the
 * count is read live, and listeners are attached once.
 */
function wireSlider(root, onChange) {
  if (root._slider) return root._slider;
  const track = root.querySelector('.slides');
  const prev = root.querySelector('.slide-prev');
  const next = root.querySelector('.slide-next');
  const counter = root.querySelector('.slide-count');

  const count = () => track.children.length;
  const index = () => (track.clientWidth ? Math.round(track.scrollLeft / track.clientWidth) : 0);
  const go = (i, smooth = true) =>
    track.scrollTo({
      left: Math.max(0, Math.min(count() - 1, i)) * track.clientWidth,
      behavior: smooth ? 'smooth' : 'instant',
    });

  let last = -1;
  const sync = () => {
    const i = index();
    if (counter) counter.textContent = `${i + 1} / ${count()}`;
    if (prev) prev.disabled = i <= 0;
    if (next) next.disabled = i >= count() - 1;
    if (i !== last) {
      last = i;
      onChange?.(i);
    }
  };
  track.addEventListener('scroll', sync, { passive: true });
  // The arrows sit inside a card that may react to clicks, so they stop here.
  prev?.addEventListener('click', (e) => { e.stopPropagation(); go(index() - 1); });
  next?.addEventListener('click', (e) => { e.stopPropagation(); go(index() + 1); });

  root._slider = { go, index, sync, reset: () => { last = -1; sync(); } };
  sync();
  return root._slider;
}

const fmtSeconds = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const escAttr = (s) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

/** One lightbox slide. `item` is `{ type: 'image', src }` or `{ type: 'video', src, poster }`. */
function lightboxSlide(item, i, n) {
  if (item.type === 'video') {
    return `<figure class="slide">
      <video src="${escAttr(item.src)}" ${item.poster ? `poster="${escAttr(item.poster)}"` : ''}
        controls playsinline preload="none"></video>
      ${item.caption ? `<figcaption>${escAttr(item.caption)}</figcaption>` : ''}
    </figure>`;
  }
  return `<figure class="slide">
    <img src="${escAttr(item.src)}" alt="Photo ${i + 1} of ${n}" loading="lazy" referrerpolicy="no-referrer">
  </figure>`;
}

let lightbox = null;

/** The single full-screen viewer, built on first use. */
function getLightbox() {
  if (lightbox) return lightbox;
  const dialog = document.createElement('dialog');
  dialog.className = 'lightbox slider';
  dialog.setAttribute('aria-label', 'Photos and videos');
  dialog.innerHTML = `
    <div class="slides" tabindex="0"></div>
    <button type="button" class="slide-nav slide-prev" aria-label="Previous">‹</button>
    <button type="button" class="slide-nav slide-next" aria-label="Next">›</button>
    <p class="slide-count" aria-live="polite"></p>
    <button type="button" class="lightbox-close" aria-label="Close">×</button>`;
  document.body.appendChild(dialog);

  const videos = () => dialog.querySelectorAll('video');
  // A video keeps playing when swiped away unless told otherwise.
  const slider = wireSlider(dialog, (i) => {
    videos().forEach((v) => {
      if (v.closest('.slide') !== dialog.querySelector('.slides').children[i]) v.pause();
    });
  });

  dialog.querySelector('.lightbox-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); slider.go(slider.index() - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); slider.go(slider.index() + 1); }
  });
  // Emptying the track stops any video download still running.
  dialog.addEventListener('close', () => {
    videos().forEach((v) => v.pause());
    dialog.querySelector('.slides').textContent = '';
    document.documentElement.classList.remove('lightbox-open');
  });

  lightbox = { dialog, slider };
  return lightbox;
}

/** Open the viewer on `items`, at `start`. */
function openLightbox(items, start = 0) {
  if (!items.length) return;
  const { dialog, slider } = getLightbox();
  dialog.querySelector('.slides').innerHTML = items.map((it, i) => lightboxSlide(it, i, items.length)).join('');
  document.documentElement.classList.add('lightbox-open');
  dialog.showModal();
  slider.go(start, false);
  slider.reset();
  dialog.querySelector('.slides').focus({ preventScroll: true });
}
