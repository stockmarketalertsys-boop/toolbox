(() => {
const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const nav = document.querySelector('nav'), main = document.querySelector('main');
const rand = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const lines = t => t.split('\n').filter(l => l.trim());
const num = v => { if (v.trim() === '' || !Number.isFinite(+v)) throw 0; return +v; };
const round = n => String(+n.toFixed(6));

// fields: 'type:Label', or an array for a dropdown
const panel = name => {
  const section = el('section', { hidden: true });
  section.dataset.name = name;
  main.append(section);
  const tab = el('button', { textContent: name });
  tab.dataset.i = main.querySelectorAll('section').length - 1;
  nav.insertBefore(tab, document.getElementById('update'));
  return section;
};

const tool = (name, fields, actions) => {
  const section = panel(name);
  const inputs = fields.map(f => {
    if (Array.isArray(f)) { const s = el('select'); f.forEach(o => s.add(new Option(o))); return s; }
    const [type, label] = f.split(':');
    const i = type === 'area' ? el('textarea') : el('input', { type });
    i.placeholder = i.title = label;
    return i;
  });
  const out = el('textarea', { readOnly: true, placeholder: 'Result' });
  const buttons = Object.entries(actions).map(([label, run]) => el('button', {
    textContent: label,
    onclick: async () => {
      try { const result = await run(...inputs.map(i => i.value), out); if (result !== undefined) out.value = result; }
      catch { out.value = 'Check your input and try again.'; }
    }
  }));
  section.append(...inputs, ...buttons, out);
};

tool('Password generator', ['number:Length (default 20)'], { Generate: v => {
  const set = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*?';
  return Array.from({ length: Math.min(128, Math.max(8, +v || 20)) }, () => set[rand(set.length)]).join('');
}});
tool('Word counter', ['area:Text'], { Count: t => `${t.split(/\s+/).filter(Boolean).length} words, ${t.length} characters` });

const units = { mm: ['len', .001], cm: ['len', .01], m: ['len', 1], km: ['len', 1000], inch: ['len', .0254], foot: ['len', .3048], mile: ['len', 1609.344],
  g: ['mass', 1], kg: ['mass', 1000], oz: ['mass', 28.349523], lb: ['mass', 453.59237],
  ml: ['vol', .001], litre: ['vol', 1], 'US cup': ['vol', .2365882], 'US gallon': ['vol', 3.785412],
  'km/h': ['speed', 1], mph: ['speed', 1.609344], KB: ['data', 1e3], MB: ['data', 1e6], GB: ['data', 1e9], GiB: ['data', 1073741824],
  '°C': ['temp'], '°F': ['temp'], K: ['temp'] };
tool('Unit converter', ['number:Value', Object.keys(units), Object.keys(units)], { Convert: (v, a, b) => {
  const [kind, x] = units[a], [other, y] = units[b];
  if (kind !== other) return 'Pick two units of the same kind.';
  if (kind !== 'temp') return round(num(v) * x / y) + ' ' + b;
  const c = a === '°C' ? num(v) : a === '°F' ? (num(v) - 32) / 1.8 : num(v) - 273.15;
  return round(b === '°C' ? c : b === '°F' ? c * 1.8 + 32 : c + 273.15) + ' ' + b;
}});
tool('Tip splitter', ['number:Bill', 'number:Tip %', 'number:People'], { Split: (b, t, p) => {
  if (num(p) < 1) throw 0;
  return (num(b) * (1 + num(t) / 100) / num(p)).toFixed(2) + ' each';
}});
const days = (a, b) => { const d = Math.round((new Date(b) - new Date(a)) / 864e5); if (Number.isNaN(d)) throw 0; return d; };
tool('Days between dates', ['date:Start', 'date:End'], { Calculate: (a, b) => days(a, b) + ' days' });
tool('Random picker', ['area:One choice per line'], { Pick: t => { const l = lines(t); if (!l.length) throw 0; return l[rand(l.length)]; } });
let began = 0, saved = 0, timer;
const elapsed = () => ((saved + (began ? Date.now() - began : 0)) / 1000).toFixed(1) + ' s';
tool('Stopwatch', [], {
  'Start or pause': out => {
    if (began) { saved += Date.now() - began; began = 0; clearInterval(timer); }
    else { began = Date.now(); timer = setInterval(() => out.value = elapsed(), 100); }
    return elapsed();
  },
  Reset: () => { clearInterval(timer); began = saved = 0; return elapsed(); } });

let audio;
addEventListener('click', () => audio ||= new AudioContext());
window.beep = () => { if (!audio) return; const o = audio.createOscillator(); o.connect(audio.destination); o.start(); o.stop(audio.currentTime + .6); };
const today = () => new Date().toLocaleDateString('en-CA');

const list = (name, key, hint, { daily, money } = {}) => {
  const section = panel(name);
  const text = el('input', { placeholder: hint }), amount = el('input', { type: 'number', placeholder: 'Amount', hidden: !money });
  const add = el('button', { textContent: 'Add' }), total = el('p'), ul = el('ul');
  let items = [];
  try { items = JSON.parse(localStorage.getItem(key)) || []; } catch {}
  const draw = () => {
    localStorage.setItem(key, JSON.stringify(items));
    ul.replaceChildren(...items.map((item, n) => {
      const li = el('li'), label = el('label'), box = el('input', { type: 'checkbox', hidden: !!money });
      box.checked = daily ? item.done === today() : !!item.done;
      box.onchange = () => { item.done = box.checked ? today() : ''; draw(); };
      label.append(box, ' ' + item.text + (money ? ` · ${item.amount.toFixed(2)} · ${item.date}` : ''));
      li.append(label, el('button', { textContent: 'Delete', onclick: () => { items.splice(n, 1); draw(); } }));
      return li;
    }));
    if (money) total.textContent = 'This month: ' + items.filter(i => i.date.startsWith(today().slice(0, 7))).reduce((s, i) => s + i.amount, 0).toFixed(2);
  };
  add.onclick = () => {
    if (!text.value.trim() || (money && !(+amount.value > 0))) return;
    items.push({ text: text.value.trim(), ...(money && { amount: +amount.value, date: today() }) });
    text.value = amount.value = '';
    draw();
  };
  text.onkeydown = amount.onkeydown = e => { if (e.key === 'Enter') add.click(); };
  section.append(text, amount, add, total, ul);
  draw();
  addEventListener('focus', draw);
};
list('To-do list', 'todos', 'What needs doing?');
list('Shopping list', 'shopping', 'Add an item');
list('Habit tracker', 'habits', 'A daily habit, like “stretch”', { daily: true });
list('Expense tracker', 'expenses', 'What did you buy?', { money: true });

const getJson = async url => { const r = await fetch(url); if (!r.ok) throw 0; return r.json(); };
tool('Weather', ['text:City name'], { 'Check weather': async city => {
  const place = (await getJson('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(city.trim()))).results?.[0];
  if (!place) return 'City not found.';
  const w = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,apparent_temperature&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=3&timezone=auto`);
  const d = w.daily;
  return [`${place.name}, ${place.country}`, `Now ${w.current.temperature_2m} °C, feels like ${w.current.apparent_temperature} °C`,
    ...d.time.map((day, i) => `${day}: ${d.temperature_2m_min[i]} to ${d.temperature_2m_max[i]} °C, ${d.precipitation_probability_max[i]}% chance of rain or snow`),
    'Weather data by Open-Meteo.com'].join('\n');
}});

const money = ['CAD', 'USD', 'EUR', 'GBP', 'INR', 'JPY', 'CNY', 'AUD', 'CHF', 'MXN'];
tool('Currency converter', ['number:Amount', money, money], { Convert: async (v, from, to) => {
  const amount = num(v);
  if (from === to) return `${amount.toFixed(2)} ${to}`;
  const data = await getJson(`https://api.frankfurter.dev/v1/latest?base=${from}&symbols=${to}`);
  return `${(amount * data.rates[to]).toFixed(2)} ${to}\nReference rate from ${data.date}`;
}});

const calc = s => {
  const t = s.replace(/\s/g, '').match(/\d*\.?\d+|./g) || [];
  let i = 0;
  const factor = () => {
    const x = t[i++];
    if (x === '-') return -factor();
    if (x === '(') { const v = expr(); if (t[i++] !== ')') throw 0; return v; }
    return num(x ?? '');
  };
  const term = () => { let v = factor(); while (t[i] === '*' || t[i] === '/') t[i++] === '*' ? v *= factor() : v /= factor(); return v; };
  const expr = () => { let v = term(); while (t[i] === '+' || t[i] === '-') t[i++] === '+' ? v += term() : v -= term(); return v; };
  const v = expr();
  if (i < t.length || !Number.isFinite(v)) throw 0;
  return round(v);
};
tool('Calculator', ['text:Example: (12 + 8) * 3'], { Calculate: calc });
tool('Discount calculator', ['number:Price', 'number:Percent off'], { Calculate: (p, off) => {
  const price = num(p), saved = price * num(off) / 100;
  return `You pay ${(price - saved).toFixed(2)}\nYou save ${saved.toFixed(2)}`;
}});

let ends = 0, ticker;
tool('Focus timer', [], {
  'Focus 25 min': out => focus(out, 25, 'Time for a break!'),
  'Break 5 min': out => focus(out, 5, 'Break is over.'),
  Stop: () => { clearInterval(ticker); return 'Stopped.'; }
});
function focus(out, minutes, done) {
  clearInterval(ticker);
  ends = Date.now() + minutes * 60000;
  ticker = setInterval(() => {
    const s = Math.max(0, Math.ceil((ends - Date.now()) / 1000));
    out.value = s ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : done;
    if (!s) { clearInterval(ticker); window.beep(); }
  }, 250);
  return minutes + ':00';
}

const search = el('input', { type: 'search', placeholder: 'Search tools' });
search.oninput = () => nav.querySelectorAll('[data-i]').forEach(b => b.hidden = !b.textContent.toLowerCase().includes(search.value.toLowerCase()));
nav.prepend(search);
})();
