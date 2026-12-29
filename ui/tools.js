(() => {
const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const nav = document.querySelector('nav'), main = document.querySelector('main');
const rand = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const lines = t => t.split('\n').filter(l => l.trim());
const num = v => { if (v.trim() === '' || !Number.isFinite(+v)) throw 0; return +v; };
const round = n => String(+n.toFixed(6));

// fields: 'type:Label', or an array for a dropdown
const tool = (name, fields, actions) => {
  const section = el('section', { hidden: true });
  section.dataset.name = name;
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
  main.append(section);
  const tab = el('button', { textContent: name });
  tab.dataset.i = main.querySelectorAll('section').length - 1;
  nav.insertBefore(tab, document.getElementById('update'));
};

tool('Password generator', ['number:Length (default 20)'], { Generate: v => {
  const set = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*?';
  return Array.from({ length: Math.min(128, Math.max(8, +v || 20)) }, () => set[rand(set.length)]).join('');
}});
tool('Word counter', ['area:Text'], { Count: t => `${t.split(/\s+/).filter(Boolean).length} words, ${t.length} characters` });
tool('Case converter', ['area:Text'], { UPPER: t => t.toUpperCase(), lower: t => t.toLowerCase(),
  Title: t => t.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()) });
tool('Base64', ['area:Text'], {
  Encode: t => btoa(String.fromCharCode(...new TextEncoder().encode(t))),
  Decode: t => new TextDecoder().decode(Uint8Array.from(atob(t.trim()), c => c.charCodeAt(0))) });
tool('URL encoder', ['area:Text'], { Encode: encodeURIComponent, Decode: decodeURIComponent });
tool('JSON formatter', ['area:JSON'], { Format: t => JSON.stringify(JSON.parse(t), null, 2), Minify: t => JSON.stringify(JSON.parse(t)) });
tool('UUID generator', [], { Generate: () => crypto.randomUUID() });
tool('SHA-256 hash', ['area:Text'], { Hash: async t =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('') });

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
tool('Color converter', ['color:Pick a color'], { Convert: hex => `${hex}\nrgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')})` });
tool('Timestamp converter', ['text:Unix seconds (blank for now)'], { Convert: v => {
  const s = v.trim() ? num(v) : Math.floor(Date.now() / 1000);
  return `${s}\n${new Date(s * 1000).toLocaleString()}\n${new Date(s * 1000).toISOString()}`;
}});
tool('Number bases', ['number:Whole number'], { Convert: v => {
  const n = BigInt(v);
  return `Binary ${n.toString(2)}\nOctal ${n.toString(8)}\nHex ${n.toString(16).toUpperCase()}`;
}});
tool('Percentage', ['number:Percent', 'number:Of this number'], { Calculate: (p, n) => round(num(p) * num(n) / 100) });
tool('Tip splitter', ['number:Bill', 'number:Tip %', 'number:People'], { Split: (b, t, p) => {
  if (num(p) < 1) throw 0;
  return (num(b) * (1 + num(t) / 100) / num(p)).toFixed(2) + ' each';
}});
const days = (a, b) => { const d = Math.round((new Date(b) - new Date(a)) / 864e5); if (Number.isNaN(d)) throw 0; return d; };
tool('Age calculator', ['date:Birthday'], { Calculate: v => {
  const born = new Date(v + 'T00:00'), now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  if (now < new Date(now.getFullYear(), born.getMonth(), born.getDate())) age--;
  if (!(age >= 0)) throw 0;
  return age + ' years old';
}});
tool('Days between dates', ['date:Start', 'date:End'], { Calculate: (a, b) => days(a, b) + ' days' });
tool('Line sorter', ['area:One item per line'], { 'A to Z': t => lines(t).sort((a, b) => a.localeCompare(b)).join('\n'),
  'Z to A': t => lines(t).sort((a, b) => b.localeCompare(a)).join('\n') });
tool('Duplicate remover', ['area:One item per line'], { Remove: t => [...new Set(lines(t))].join('\n') });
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

const search = el('input', { type: 'search', placeholder: 'Search tools' });
search.oninput = () => nav.querySelectorAll('[data-i]').forEach(b => b.hidden = !b.textContent.toLowerCase().includes(search.value.toLowerCase()));
nav.prepend(search);
})();
