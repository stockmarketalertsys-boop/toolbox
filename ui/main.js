const $ = id => document.getElementById(id);
const { core, event, clipboardManager: clip } = window.__TAURI__;
const say = t => $('clickStatus').textContent = t;

$('start').onclick = () => core.invoke('start_clicking', { ms: Math.round(+$('ms').value) || 200 })
  .then(() => say('Move your mouse to the target. Press F8 to stop.'), say);
$('stop').onclick = () => core.invoke('stop_clicking').then(() => say('Stopped.'));
event.listen('clicker', e => say(e.payload));

for (const [code, name] of [['en','English'],['fr','French'],['es','Spanish'],['de','German'],['ar','Arabic'],['hi','Hindi'],['zh-CN','Chinese'],['ja','Japanese']]) {
  $('from').add(new Option(name, code)); $('to').add(new Option(name, code));
}
$('to').value = 'fr';
$('go').onclick = async () => {
  if (!$('src').value.trim()) return;
  $('out').textContent = 'Translating…';
  try {
    const q = new URLSearchParams({ q: $('src').value, langpair: $('from').value + '|' + $('to').value });
    const data = await (await fetch('https://api.mymemory.translated.net/get?' + q)).json();
    if (+data.responseStatus !== 200) throw 0;
    $('out').textContent = data.responseData.translatedText;
  } catch { $('out').textContent = 'Translation failed. Check your connection or try shorter text.'; }
};

let clips = [], last = '';
setInterval(async () => {
  if (!$('watch').checked) return;
  const text = await clip.readText().catch(() => '');
  if (!text || text === last) return;
  last = text;
  clips = [text, ...clips.filter(c => c !== text)].slice(0, 10);
  $('clips').replaceChildren(...clips.map(c => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.textContent = c; b.onclick = () => clip.writeText(c); li.append(b); return li;
  }));
}, 1000);

let end = 0;
$('run').onclick = () => end = Date.now() + Math.max(1, +$('mins').value) * 60000;
setInterval(() => {
  if (!end) return;
  const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
  $('left').textContent = s ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : 'Time is up!';
  if (!s) end = 0;
}, 250);

$('notes').value = localStorage.getItem('notes') || '';
$('notes').oninput = () => localStorage.setItem('notes', $('notes').value);

core.invoke('who_am_i').then(([pc, user]) => $('me').textContent = pc + ' · ' + user);

const panels = [...document.querySelectorAll('section')], tabs = [...document.querySelectorAll('nav [data-i]')];
const show = i => {
  panels.forEach((p, n) => p.hidden = n !== i);
  tabs.forEach((t, n) => t.classList.toggle('on', n === i));
  $('title').textContent = panels[i].dataset.name;
};
tabs.forEach((t, i) => t.onclick = () => show(i));
show(0);

const win = window.__TAURI__.window.getCurrentWindow();
$('min').onclick = () => win.minimize();
$('max').onclick = () => win.toggleMaximize();
$('close').onclick = () => win.close();

window.__TAURI__.updater.check().then(update => {
  if (!update) return;
  const b = $('update');
  b.hidden = false;
  b.textContent = 'Install update ' + update.version;
  b.onclick = async () => {
    b.disabled = true;
    b.textContent = 'Updating…';
    try {
      await update.downloadAndInstall();
      await window.__TAURI__.process.relaunch();
    } catch {
      b.disabled = false;
      b.textContent = 'Update failed. Try again';
    }
  };
}).catch(console.error);

const parseCsv = text => {
  const rows = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows.at(-1).push(cell);
  const [head, ...body] = rows.filter(r => r.length > 1 || r[0]);
  return body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
};

const toCsv = list => {
  if (!Array.isArray(list) || !list.length) throw new Error('JSON must be a list of objects.');
  const head = [...new Set(list.flatMap(Object.keys))];
  const quote = v => '"' + String((typeof v === 'object' && v ? JSON.stringify(v) : v) ?? '').replaceAll('"', '""') + '"';
  return [head, ...list.map(o => head.map(h => o[h]))].map(r => r.map(quote).join(',')).join('\n');
};

$('convert').onclick = async () => {
  const file = $('file').files[0], kind = $('kind').value, out = t => $('converted').textContent = t;
  if (!file) return out('Pick a file first.');
  if (file.size > 20e6) return out('Pick a file under 20 MB.');
  out('Converting…');
  try {
    let blob;
    if (['png', 'jpg', 'ico'].includes(kind)) {
      const image = await createImageBitmap(file);
      const scale = kind === 'ico' ? Math.min(1, 256 / Math.max(image.width, image.height)) : 1;
      const width = Math.max(1, Math.round(image.width * scale)), height = Math.max(1, Math.round(image.height * scale));
      const canvas = Object.assign(document.createElement('canvas'), { width, height });
      const ctx = canvas.getContext('2d');
      if (kind === 'jpg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); }
      ctx.drawImage(image, 0, 0, width, height);
      blob = await new Promise(done => canvas.toBlob(done, kind === 'jpg' ? 'image/jpeg' : 'image/png', 0.92));
      if (kind === 'ico') {
        const head = new DataView(new ArrayBuffer(22));
        head.setUint16(2, 1, true); head.setUint16(4, 1, true);
        head.setUint8(6, width % 256); head.setUint8(7, height % 256);
        head.setUint16(10, 1, true); head.setUint16(12, 32, true);
        head.setUint32(14, blob.size, true); head.setUint32(18, 22, true);
        blob = new Blob([head.buffer, blob]);
      }
    } else if (kind === 'b64.txt') {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
      blob = new Blob([btoa(binary)]);
    } else if (kind === 'tsv' || kind === 'md') {
      const rows = parseCsv((await file.text()).replace(/^\uFEFF/, ''));
      if (!rows.length) throw new Error('The CSV has no data rows.');
      const head = Object.keys(rows[0]);
      const table = [head, ...rows.map(r => head.map(h => r[h]))].map(r => r.map(v => v.replace(/[\t\r\n]+/g, ' ')));
      if (kind === 'md') table.splice(1, 0, head.map(() => '---'));
      blob = new Blob([table.map(r => kind === 'tsv' ? r.join('\t') : '| ' + r.map(v => v.replaceAll('|', '\\|')).join(' | ') + ' |').join('\n')]);
    } else {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      blob = new Blob([kind === 'json' ? JSON.stringify(parseCsv(text), null, 2) : toCsv(JSON.parse(text))]);
    }
    const data = Array.from(new Uint8Array(await blob.arrayBuffer()));
    const name = file.name.replace(/\.[^.]*$/, '') + '.' + kind;
    out('Saved to ' + await core.invoke('save_converted', { name, data }));
  } catch (e) {
    out('Conversion failed: ' + (e.message || e));
  }
};
