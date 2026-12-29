(() => {
const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const nav = document.querySelector('nav'), main = document.querySelector('main');
const groups = {
  Everyday: ['Autoclicker', 'Translator', 'Clipboard history', 'Quick notes', 'Password generator', 'Random picker'],
  Convert: ['File converter', 'Unit converter', 'Color converter', 'Timestamp converter', 'Number bases'],
  Text: ['Word counter', 'Case converter', 'Line sorter', 'Duplicate remover'],
  Developer: ['JSON formatter', 'Base64', 'URL encoder', 'UUID generator', 'SHA-256 hash'],
  'Time and math': ['Timer', 'Stopwatch', 'Age calculator', 'Days between dates', 'Percentage', 'Tip splitter']
};
const index = name => panels.findIndex(p => p.dataset.name === name);
let pins = [];
try { pins = JSON.parse(localStorage.getItem('pins')) || []; } catch {}

const home = make('div', { id: 'home' });
main.prepend(home);
const homeTab = make('button', { textContent: 'Home' });
nav.querySelector('input').after(homeTab);
const goHome = () => {
  panels.forEach(p => p.hidden = true);
  tabs.forEach(t => t.classList.remove('on'));
  homeTab.classList.add('on');
  home.hidden = false;
  $('title').textContent = 'Home';
};
homeTab.onclick = goHome;
tabs.forEach(t => t.addEventListener('click', () => { home.hidden = true; homeTab.classList.remove('on'); }));
const open = name => tabs[index(name)].click();

const tile = name => {
  const box = make('div', { className: 'tile' });
  const pinned = pins.includes(name);
  const pin = make('button', { className: 'pin', textContent: pinned ? '★' : '☆', title: (pinned ? 'Unpin ' : 'Pin ') + name });
  pin.setAttribute('aria-pressed', pinned);
  pin.onclick = () => {
    pins = pinned ? pins.filter(p => p !== name) : [...pins, name];
    localStorage.setItem('pins', JSON.stringify(pins));
    drawHome();
  };
  box.append(make('button', { textContent: name, onclick: () => open(name) }), pin);
  return box;
};
const drawHome = () => {
  home.replaceChildren();
  for (const [title, names] of Object.entries({ Pinned: pins, ...groups })) {
    const found = names.filter(n => index(n) >= 0);
    if (!found.length) continue;
    const grid = make('div', { className: 'tiles' });
    grid.append(...found.map(tile));
    home.append(make('h3', { textContent: title }), grid);
  }
};

const update = $('update');
for (const [title, names] of Object.entries(groups)) {
  nav.append(make('h3', { textContent: title }), ...names.filter(n => index(n) >= 0).map(n => tabs[index(n)]));
}
nav.append(update);

const search = nav.querySelector('input');
search.placeholder = 'Search (Ctrl+K)';
search.addEventListener('input', () => nav.querySelectorAll('h3').forEach(h => h.hidden = !!search.value));
search.addEventListener('keydown', e => {
  if (e.key === 'Enter') tabs.find(t => !t.hidden)?.click();
});
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); search.focus(); search.select(); }
});

const theme = make('button', { id: 'theme' });
const setTheme = t => {
  document.documentElement.dataset.theme = t;
  theme.textContent = t === 'dark' ? 'Light mode' : 'Dark mode';
  localStorage.setItem('theme', t);
};
theme.onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
document.querySelector('header').append(theme);
setTheme(localStorage.getItem('theme') || 'dark');

drawHome();
goHome();
})();
