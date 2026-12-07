// Order online dialog: choose a truck, then pickup or delivery.
// [data-order=""] opens the truck chooser; [data-order="sunnyvale"] jumps straight to that truck.
const dialog = document.getElementById('order-dialog');
let lastTrigger = null;
const showStep = (key, focus = true) => {
  dialog.querySelectorAll('[data-step]').forEach(s => { s.hidden = s.dataset.step !== key; });
  if (focus) dialog.querySelector(`[data-step="${key}"] h2`)?.focus({ preventScroll: true });
};
document.querySelectorAll('[data-order]').forEach(btn => btn.addEventListener('click', () => {
  lastTrigger = btn;
  dialog.showModal();
  showStep(btn.dataset.order || 'pick');
}));
dialog.querySelectorAll('[data-step-go]').forEach(btn => btn.addEventListener('click', () => showStep(btn.dataset.stepGo)));
dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => {
  const r = dialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
});
dialog.addEventListener('close', () => lastTrigger?.focus());

// Open/closed status per truck (Pacific time, closed Mondays). Hours come from data-open / data-close ("HH:MM").
const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
const part = type => parts.find(p => p.type === type).value;
const today = part('weekday'), now = +part('hour') * 60 + +part('minute');
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmt = m => { const h = Math.floor(m / 60), mm = m % 60; return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
document.querySelectorAll('[data-status]').forEach(el => {
  const o = toMin(el.dataset.open), c = toMin(el.dataset.close);
  const open = today !== 'Mon' && now >= o && now < c;
  const next = today === 'Mon' || (today === 'Sun' && now >= c) ? `opens Tue ${fmt(o)}` : now < o ? `opens ${fmt(o)}` : `opens tomorrow ${fmt(o)}`;
  el.classList.toggle('is-open', open);
  el.querySelector('[data-status-text]').textContent = open ? `Open now · until ${fmt(c)}` : `Closed · ${next}`;
});

// Hero slider: one slide per truck. Autoplays (unless reduced motion), pauses on hover/focus,
// stops for good once the visitor picks a slide. Swipe, arrow keys and #slide-<truck> links work.
const carousel = document.querySelector('[data-carousel]');
if (carousel) {
  const track = carousel.querySelector('[data-track]');
  const slides = [...carousel.querySelectorAll('[data-slide]')];
  const tabs = [...carousel.querySelectorAll('[data-go]')];
  const pauseBtn = carousel.querySelector('[data-pause]');
  const DELAY = 7000;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index = 0, timer = null, playing = !reduced, hovering = false;

  const go = (n, focusTab = false) => {
    index = (n + slides.length) % slides.length;
    track.style.transform = `translateX(${-100 * index}%)`;
    slides.forEach((s, i) => { const on = i === index; s.setAttribute('aria-hidden', String(!on)); s.inert = !on; });
    tabs.forEach((t, i) => { const on = i === index; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; t.classList.toggle('is-active', on); });
    if (focusTab) tabs[index].focus();
    restartProgress();
  };
  const restartProgress = () => {
    carousel.classList.remove('is-ticking');
    void carousel.offsetWidth; // restart the CSS progress animation
    if (playing) carousel.classList.add('is-ticking');
  };
  const schedule = () => {
    clearInterval(timer);
    carousel.classList.toggle('is-paused', !playing || hovering);
    if (playing && !hovering) timer = setInterval(() => go(index + 1), DELAY);
  };
  const stop = () => {
    playing = false;
    pauseBtn.setAttribute('aria-label', 'Play slideshow');
    carousel.classList.add('is-stopped');
    carousel.classList.remove('is-ticking');
    schedule();
  };
  const userGo = (n, focusTab) => { stop(); go(n, focusTab); };

  tabs.forEach((t, i) => t.addEventListener('click', () => userGo(i)));
  carousel.querySelector('[data-prev]').addEventListener('click', () => userGo(index - 1));
  carousel.querySelector('[data-next]').addEventListener('click', () => userGo(index + 1));
  carousel.querySelector('[role=tablist]').addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); userGo(index + (e.key === 'ArrowRight' ? 1 : -1), true); }
  });
  pauseBtn.addEventListener('click', () => {
    if (playing) return stop();
    playing = true;
    pauseBtn.setAttribute('aria-label', 'Pause slideshow');
    carousel.classList.remove('is-stopped');
    go(index + 1);
    schedule();
  });
  carousel.addEventListener('mouseenter', () => { hovering = true; schedule(); });
  carousel.addEventListener('mouseleave', () => { hovering = false; schedule(); });
  carousel.addEventListener('focusin', () => { hovering = true; schedule(); });
  carousel.addEventListener('focusout', e => { if (!carousel.contains(e.relatedTarget)) { hovering = false; schedule(); } });

  // Swipe (touch and pen); a mostly horizontal drag of 50px+ changes slide.
  let x0 = null, y0 = null;
  track.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { x0 = e.clientX; y0 = e.clientY; } });
  track.addEventListener('pointerup', e => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) userGo(index + (dx < 0 ? 1 : -1));
    x0 = null;
  });
  track.addEventListener('pointercancel', () => { x0 = null; });

  const fromHash = slides.findIndex(s => '#' + s.id === location.hash);
  if (fromHash > 0) { playing = false; carousel.classList.add('is-stopped'); requestAnimationFrame(() => scrollTo(0, 0)); }
  if (reduced) { pauseBtn.setAttribute('aria-label', 'Play slideshow'); carousel.classList.add('is-stopped'); }
  go(Math.max(fromHash, 0));
  schedule();
}

// Highlight the current menu section tab
const menuTabs = document.querySelectorAll('.menu-tabs a');
if (menuTabs.length && 'IntersectionObserver' in window) {
  const byId = Object.fromEntries([...menuTabs].map(a => [a.hash.slice(1), a]));
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return;
    menuTabs.forEach(a => a.classList.remove('is-active'));
    const tab = byId[en.target.id];
    tab.classList.add('is-active');
    tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }), { rootMargin: '-130px 0px -65% 0px' });
  document.querySelectorAll('.menu-section').forEach(s => io.observe(s));
}

document.querySelectorAll('[data-year]').forEach(el => el.textContent = new Date().getFullYear());
