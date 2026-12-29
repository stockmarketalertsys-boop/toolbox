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
