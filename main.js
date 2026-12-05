// Tabs: Projects, Experience, Skills. Without script all three show in order.
const list = document.querySelector('[role="tablist"]');
const tabs = [...list.querySelectorAll('[role="tab"]')];

function select(tab, { focus = false, remember = true } = {}) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).classList.toggle('is-on', on);
  }
  if (focus) tab.focus();
  if (remember) history.replaceState(null, '', `#${tab.getAttribute('aria-controls')}`);
}

list.hidden = false;
list.addEventListener('click', (e) => {
  const tab = e.target.closest('[role="tab"]');
  if (tab) select(tab);
});
list.addEventListener('keydown', (e) => {
  const i = tabs.indexOf(document.activeElement);
  const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
  if (i < 0 || next === undefined) return;
  e.preventDefault();
  select(tabs[(next + tabs.length) % tabs.length], { focus: true });
});

const fromHash = () => {
  const tab = tabs.find((t) => `#${t.getAttribute('aria-controls')}` === location.hash);
  if (tab) select(tab, { remember: false });
};
window.addEventListener('hashchange', fromHash);
fromHash();

// Recommendations carousel: native swipe via scroll snap, plus previous/next.
const track = document.querySelector('.recs__track');
const nav = document.querySelector('.recs__nav');
const count = nav.querySelector('.recs__count');
const total = track.children.length;
const current = () => Math.round(track.scrollLeft / track.clientWidth) || 0;

nav.hidden = false;
nav.addEventListener('click', (e) => {
  const button = e.target.closest('[data-step]');
  if (!button) return;
  const next = (current() + Number(button.dataset.step) + total) % total;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  track.scrollTo({ left: next * track.clientWidth, behavior: still ? 'auto' : 'smooth' });
});
track.addEventListener('scroll', () => {
  const text = `${current() + 1} / ${total}`;
  if (count.textContent !== text) count.textContent = text;
}, { passive: true });
