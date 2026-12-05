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
