// Barra del reproductor: portada, tiempos, iconos y silencio
const PLAY = 'M8 5l12 7-12 7z', PAUSE = 'M7 5h4v14H7zM14 5h4v14h-4z';
const artistLine = document.createElement('span'); artistLine.id = 'artist'; $('info').append(artistLine);
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const fill = el => el.style.setProperty('--p', (el.value / el.max * 100) + '%');
let lastVol = 80;
$('mute').onclick = () => { const v = +$('vol').value; if (v) lastVol = v; volume(v ? 0 : lastVol); audio.volume = $('vol').value / 100 };
$('showq').onclick = () => $('queueBtn').click();
setInterval(() => {
  const yt = ready && current && !local_;
  const playing = local_ ? !audio.paused : yt && player.getPlayerState() === 1;
  $('pp').querySelector('path').setAttribute('d', playing ? PAUSE : PLAY);
  const t = local_ ? audio.currentTime : yt ? player.getCurrentTime() || 0 : 0;
  const d = local_ ? audio.duration || 0 : yt ? player.getDuration() || 0 : 0;
  $('tcur').textContent = clock(t); $('tdur').textContent = clock(d);
  if (yt) { if ($('now').textContent !== current.title) $('now').textContent = current.title; artistLine.textContent = current.artist }
  if (local_) artistLine.textContent = '';
  $('cover').style.backgroundImage = yt && current.img ? `url(${JSON.stringify(current.img)})` : '';
  $('cover').textContent = yt && current.img ? '' : '♪';
  const liked = library.find(p => p.id === 'liked');
  $('like').setAttribute('aria-pressed', !!(current && liked?.tracks.some(x => same(x, current))));
  fill($('seek')); fill($('vol'));
}, 300);
