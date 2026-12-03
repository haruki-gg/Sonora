// Descargas sin conexión: solo archivos de audio propios
const audio = new Audio(); let offList = [], offPos = -1, offUrl = null;
const idb = new Promise((ok, no) => { const o = indexedDB.open('sonora-offline', 1); o.onupgradeneeded = () => o.result.createObjectStore('songs', { keyPath: 'id' }); o.onsuccess = () => ok(o.result); o.onerror = () => no(o.error) });
const tx = async (mode, fn) => { const db = await idb; return new Promise((ok, no) => { const t = db.transaction('songs', mode), r = fn(t.objectStore('songs')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(Error('No se pudo usar el almacenamiento del dispositivo.')) }) };
function offPlay(n) { offPos = n; const s = offList[n]; if (offUrl) URL.revokeObjectURL(offUrl); offUrl = URL.createObjectURL(s.blob); if (ready) player.pauseVideo(); audio.src = offUrl; audio.volume = $('vol').value / 100; audio.play().catch(() => say('No se pudo reproducir el archivo.')); $('now').textContent = s.name + ' (sin conexión)' }
const offShow = run(async () => {
  offList = await tx('readonly', s => s.getAll());
  show('Sin conexión', offList.map((s, n) => card(s.name, 'En este dispositivo', null, () => offPlay(n))));
  const add = document.createElement('button'); add.textContent = 'Agregar mis archivos'; add.onclick = () => $('files').click();
  const del = document.createElement('button'); del.textContent = 'Quitar la actual'; del.onclick = run(async () => { const s = offList[offPos]; if (!s) throw Error('Reproduce primero la canción que quieres quitar.'); audio.pause(); await tx('readwrite', o => o.delete(s.id)); offPos = -1; offShow() });
  $('chips').append(add, del);
});
$('offline').onclick = () => { say(''); offShow() };
$('files').onchange = run(async e => { for (const f of [...e.target.files]) await tx('readwrite', s => s.put({ id: crypto.randomUUID(), name: f.name.replace(/\.[^.]+$/, ''), blob: f })); e.target.value = ''; await offShow() });
// los controles actúan sobre el audio local cuando es lo que está sonando
let local_ = false; audio.onplay = () => local_ = true;
const ytPlay = play; play = async (...a) => { audio.pause(); local_ = false; return ytPlay(...a) };
const offStep = d => offList.length && offPlay((offPos + d + offList.length) % offList.length);
const wrap = (id, fn) => { const old = $(id).onclick; $(id).onclick = e => local_ ? fn() : old(e) };
wrap('pp', () => audio.paused ? audio.play() : audio.pause()); wrap('next', () => offStep(1)); wrap('prev', () => offStep(-1));
audio.onended = () => $('rep').getAttribute('aria-pressed') === 'true' ? audio.play() : offStep(1);
audio.ontimeupdate = () => { if (audio.duration) $('seek').value = audio.currentTime / audio.duration * 1000 };
const oldSeek = $('seek').onchange; $('seek').onchange = e => { if (local_) audio.currentTime = audio.duration * e.target.value / 1000; else oldSeek(e) };
$('vol').addEventListener('input', () => audio.volume = $('vol').value / 100);
const oldKeys = document.onkeydown; document.onkeydown = e => { if (!local_) return oldKeys(e); if (e.target.closest('input,button')) return; const id = { ' ': 'pp', ArrowRight: 'next', ArrowLeft: 'prev' }[e.key]; if (id) { e.preventDefault(); $(id).click() } };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => say('No se pudo activar el modo sin conexión.'));
