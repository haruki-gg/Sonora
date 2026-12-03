const $ = id => document.getElementById(id);
const read = () => { try { return JSON.parse(localStorage.sonora) || [] } catch { return [] } };
// recuerda el acceso de Google mientras siga vigente (cerca de una hora)
const savedToken = () => { try { const t = JSON.parse(localStorage.sonoraGoogle); return t.until > Date.now() ? t.token : null } catch { return null } };
let library = read(), gToken = savedToken(), player = null, ready = false, queue = [], pos = 0;
const say = t => $('msg').textContent = t;
const save = () => { try { localStorage.sonora = JSON.stringify(library) } catch { say('No se pudo guardar en este navegador.') } };
const run = fn => async (...a) => { try { say(''); await fn(...a) } catch (e) { say(e.message) } };

function card(title, sub, img, onclick) {
  const b = document.createElement('button'); b.className = 'card';
  const i = document.createElement('i'); if (img) i.style.backgroundImage = `url(${JSON.stringify(img)})`; else i.textContent = '♪';
  const t = document.createElement('span'); t.textContent = title;
  const s = document.createElement('small'); s.textContent = sub;
  b.append(i, t, s); b.onclick = run(onclick); return b;
}
function show(title, cards) {
  $('title').textContent = title; $('chips').replaceChildren(); $('grid').replaceChildren(...cards);
}
function home() {
  show('Tu biblioteca', library.map(p => card(p.name, `${p.source} · ${p.tracks.length} canciones`, p.img, () => openList(p))));
  if (!library.length) say('Conecta una cuenta para importar playlists, o busca una canción.');
}
function openList(p) { show(p.name, p.tracks.map((t, n) => card(t.title, t.artist, t.img, () => play(p.tracks, n)))) }
function artists() {
  const all = library.flatMap(p => p.tracks), names = [...new Set(all.map(t => t.artist))].sort();
  show('Artistas', names.map(a => { const l = all.filter(t => t.artist === a); return card(a, `${l.length} canciones`, l[0].img, () => openList({ name: a, tracks: l })) }));
}

window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player('yt', { width: '100%', height: 200, events: {
    onReady: () => ready = true,
    onStateChange: e => { if (e.data === YT.PlayerState.ENDED) { if (repeat) player.playVideo(); else step(1) } },
    onError: () => say('Este video no se puede reproducir aquí. Prueba con otro.') } });
};
async function play(list, n) {
  if (!ready) throw Error('El reproductor aún está cargando.');
  queue = [...list]; pos = n; const t = list[n];
  if (!t.videoId) {
    const found = await youtubeSearch(`${t.artist} ${t.title}`);
    if (!found.length) throw Error('No encontré esa canción en YouTube.');
    t.videoId = found[0].videoId; save();
  }
  current = t; player.loadVideoById(t.videoId); player.setVolume(+$('vol').value); $('now').textContent = `${t.title} · ${t.artist}`;
}
let shuffle = false, repeat = false, upNext = [], current = null;
const step = run(async d => {
  if (d > 0 && upNext.length) { const t = upNext.shift(); queue.splice(pos + 1, 0, t); return play(queue, pos + 1) }
  if (!queue.length) return;
  let n = (pos + d + queue.length) % queue.length;
  if (shuffle && queue.length > 1) do n = Math.floor(Math.random() * queue.length); while (n === pos);
  await play(queue, n);
});

async function getJSON(url, token) {
  const useKey = !token && url.startsWith(YT_API) && CONFIG.youtubeApiKey;
  const r = await fetch(useKey ? url + '&key=' + encodeURIComponent(CONFIG.youtubeApiKey) : url, useKey ? {} : { headers: { Authorization: 'Bearer ' + token } });
  if (r.status === 401 && url.startsWith(YT_API)) { gToken = null; try { delete localStorage.sonoraGoogle } catch {} throw Error('El acceso de Google venció. Inténtalo de nuevo.') }
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw Error(`Error ${r.status}: ${e.error?.message || 'no se pudo consultar'}`) }
  return r.json();
}
// ---------- YouTube ----------
const YT_API = 'https://www.googleapis.com/youtube/v3/';
function googleLogin(then) {
  if (!CONFIG.googleClientId) return say('Falta googleClientId en config.js');
  if (!window.google) return say('Google aún está cargando.');
  say('Abriendo el acceso de Google…');
  google.accounts.oauth2.initTokenClient({ client_id: CONFIG.googleClientId,
    error_callback: e => say(e.type === 'popup_failed_to_open' ? 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes.' : e.type === 'popup_closed' ? 'La ventana de Google se cerró antes de terminar.' : 'Google no pudo iniciar el acceso: ' + e.type),
    scope: 'https://www.googleapis.com/auth/youtube.readonly',
    callback: run(async r => { if (!r.access_token) throw Error('No se autorizó la cuenta.'); gToken = r.access_token; try { localStorage.sonoraGoogle = JSON.stringify({ token: gToken, until: Date.now() + (r.expires_in - 60) * 1000 }) } catch {} await then() }) }).requestAccessToken();
}
const ytTrack = (s, id) => ({ videoId: id, title: s.title, artist: (s.videoOwnerChannelTitle || s.channelTitle || 'Desconocido').replace(/ - Topic$/, ''), img: s.thumbnails?.medium?.url });
async function youtubeSearch(q) {
  if (!gToken && !CONFIG.youtubeApiKey) throw Error('Conecta YouTube Music para buscar y reproducir.');
  const d = await getJSON(`${YT_API}search?part=snippet&type=video&videoCategoryId=10&videoEmbeddable=true&maxResults=20&q=${encodeURIComponent(q)}`, gToken);
  const txt = s => new DOMParser().parseFromString(s, 'text/html').body.textContent;
  return d.items.map(i => { const t = ytTrack(i.snippet, i.id.videoId); t.title = txt(t.title); return t });
}
async function pages(url, token) {
  const out = []; let page = '';
  do { const d = await getJSON(url + (page && '&pageToken=' + page), token); out.push(...d.items); page = d.nextPageToken || '' } while (page);
  return out;
}
async function youtubePlaylists() {
  const lists = await pages(`${YT_API}playlists?part=snippet&mine=true&maxResults=50`, gToken);
  picker('YouTube', lists.map(p => ({ id: p.id, name: p.snippet.title, img: p.snippet.thumbnails?.medium?.url,
    load: async () => (await pages(`${YT_API}playlistItems?part=snippet&maxResults=50&playlistId=${p.id}`, gToken))
      .filter(i => i.snippet.videoOwnerChannelTitle).map(i => ytTrack(i.snippet, i.snippet.resourceId.videoId)) })));
}
// ---------- Spotify (OAuth PKCE) ----------
const redirect = location.origin + location.pathname;
async function spotifyLogin() {
  if (!CONFIG.spotifyClientId) throw Error('Falta spotifyClientId en config.js');
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  const verifier = b64(crypto.getRandomValues(new Uint8Array(48))), state = b64(crypto.getRandomValues(new Uint8Array(16)));
  sessionStorage.verifier = verifier; sessionStorage.state = state;
  const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: CONFIG.spotifyClientId, response_type: 'code', redirect_uri: redirect, state, code_challenge_method: 'S256', code_challenge: challenge, scope: 'playlist-read-private playlist-read-collaborative user-library-read', show_dialog: 'true' });
}
async function spotifyReturn() {
  const p = new URLSearchParams(location.search); if (!p.has('state')) return;
  history.replaceState(null, '', redirect);
  if (p.get('state') !== sessionStorage.state || !p.get('code')) throw Error('No se completó el acceso a Spotify.');
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ client_id: CONFIG.spotifyClientId, grant_type: 'authorization_code', code: p.get('code'), redirect_uri: redirect, code_verifier: sessionStorage.verifier }) });
  if (!r.ok) throw Error('Spotify rechazó el acceso.');
  const token = (await r.json()).access_token;
  const all = async url => { const out = []; while (url) { const d = await getJSON(url, token); out.push(...d.items); url = d.next } return out };
  const lists = await all('https://api.spotify.com/v1/me/playlists?limit=50');
  const toTrack = t => ({ title: t.name, artist: t.artists?.[0]?.name || 'Desconocido', img: t.album?.images?.[0]?.url });
  const liked = { id: 'spotify-liked', name: 'Tus me gusta de Spotify', load: async () => (await all('https://api.spotify.com/v1/me/tracks?limit=50')).map(i => i.track).filter(t => t?.name).map(toTrack) };
  picker('Spotify', [liked, ...lists.filter(Boolean).map(l => ({ id: l.id, name: l.name, img: l.images?.[0]?.url,
    load: async () => (await all(`https://api.spotify.com/v1/playlists/${l.id}/items?limit=50`)).map(i => i.item || i.track).filter(t => t?.name).map(toTrack) }))]);
}
// ---------- Importación ----------
function picker(source, lists) {
  const chosen = new Set();
  show(`Elige playlists de ${source}`, lists.map(l => { const c = card(l.name, 'Tocar para seleccionar', l.img, () => { const on = !chosen.delete(l); if (on) chosen.add(l); c.style.outline = on ? '2px solid #7fe0c3' : '' }); return c }));
  const b = document.createElement('button'); b.textContent = 'Importar seleccionadas';
  b.onclick = run(async () => {
    if (!chosen.size) throw Error('Selecciona al menos una playlist.');
    b.disabled = true; const failed = [];
    for (const l of chosen) {
      say(`Importando ${l.name}…`);
      try { const tracks = await l.load(); library = library.filter(x => x.id !== l.id); library.push({ id: l.id, name: l.name, img: l.img, source, tracks }); save() }
      catch (e) { failed.push(`${l.name} (${e.message})`) }
    }
    home(); say(failed.length ? 'No se importaron: ' + failed.join(', ') : 'Importación terminada.');
  });
  $('chips').append(b);
  if (!lists.length) say('No se encontraron playlists en esta cuenta.');
}
$('home').onclick = () => { say(''); home() };
$('artists').onclick = () => { say(''); artists() };
$('google').onclick = () => googleLogin(youtubePlaylists);
$('spotify').onclick = run(spotifyLogin);
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
$('search').onsubmit = e => { e.preventDefault(); const go = run(async () => { const l = await youtubeSearch($('q').value); show('Resultados', l.map((t, n) => card(t.title, t.artist, t.img, () => play(l, n)))) }); gToken || CONFIG.youtubeApiKey ? go() : googleLogin(go) };
const same = (a, b) => a.title === b.title && a.artist === b.artist;
function local(id, name) { let p = library.find(x => x.id === id); if (!p) library.push(p = { id, name, source: 'Sonora', tracks: [] }); return p }
const need = () => { if (!current) say('Primero reproduce una canción.'); return current };
function like() { if (!need()) return; const p = local('liked', 'Me gusta'), i = p.tracks.findIndex(t => same(t, current)); if (i < 0) p.tracks.push(current); else p.tracks.splice(i, 1); save(); say(i < 0 ? 'Agregada a Me gusta' : 'Quitada de Me gusta') }
const toggle = () => { if (need()) player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo() };
const volume = v => { $('vol').value = v; if (ready) player.setVolume(+$('vol').value) };
const flip = id => { const on = id === 'shuf' ? (shuffle = !shuffle) : (repeat = !repeat); $(id).setAttribute('aria-pressed', on) };
$('pp').onclick = toggle; $('like').onclick = like;
$('shuf').onclick = () => flip('shuf'); $('rep').onclick = () => flip('rep');
$('vol').oninput = e => volume(e.target.value);
$('seek').onchange = e => { if (current) player.seekTo(player.getDuration() * e.target.value / 1000, true) };
setInterval(() => { if (current && ready && player.getDuration() && document.activeElement !== $('seek')) $('seek').value = player.getCurrentTime() / player.getDuration() * 1000 }, 1000);
$('liked').onclick = () => { say(''); openList(local('liked', 'Me gusta')) };
$('addq').onclick = () => { if (need()) { upNext.push(current); say('Agregada a la cola') } };
$('queueBtn').onclick = () => { say(''); show('A continuación', upNext.map((t, i) => card(t.title, t.artist + ' · tocar para quitar', t.img, () => { upNext.splice(i, 1); $('queueBtn').onclick() }))) };
$('newpl').onclick = () => { $('plform').style.display = 'flex'; $('plname').focus() };
$('plform').onsubmit = e => { e.preventDefault(); local('own' + Date.now(), $('plname').value); save(); $('plname').value = ''; $('plform').style.display = 'none'; home() };
$('addpl').onclick = () => { if (!need()) return; const own = library.filter(p => p.id.startsWith('own')); if (!own.length) return say('Primero crea una playlist.');
  $('plpick').replaceChildren(...own.map(p => { const b = document.createElement('button'); b.textContent = p.name; b.onclick = () => { if (!p.tracks.some(t => same(t, current))) p.tracks.push(current); save(); $('plpick').replaceChildren(); say('Agregada a ' + p.name) }; return b })) };
document.onkeydown = e => { if (e.target.closest('input,button') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = { ' ': toggle, ArrowRight: () => step(1), ArrowLeft: () => step(-1), ArrowUp: () => volume(+$('vol').value + 5), ArrowDown: () => volume(+$('vol').value - 5), s: () => flip('shuf'), r: () => flip('rep'), l: like }[e.key];
  if (k) { e.preventDefault(); k() } };
async function findArtists(name) {
  const d = await getJSON(`${YT_API}search?part=snippet&type=channel&maxResults=8&q=${encodeURIComponent(name)}`, gToken);
  show('Elige el canal del artista', d.items.map(i => card(i.snippet.channelTitle, 'Ver sus videos', i.snippet.thumbnails?.medium?.url, () => artistPage(i.id.channelId, i.snippet.channelTitle))));
}
async function artistPage(id, name) {
  say('Cargando canciones…');
  const c = await getJSON(`${YT_API}channels?part=contentDetails&id=${id}`, gToken);
  const up = c.items?.[0]?.contentDetails.relatedPlaylists.uploads;
  if (!up) throw Error('Este canal no tiene una lista disponible.');
  const items = await pages(`${YT_API}playlistItems?part=snippet&maxResults=50&playlistId=${up}`, gToken);
  const tracks = items.filter(i => i.snippet.videoOwnerChannelTitle).map(i => ytTrack(i.snippet, i.snippet.resourceId.videoId));
  say(`${tracks.length} videos publicados en este canal`); openList({ name, tracks });
}
$('asearch').onsubmit = e => { e.preventDefault(); const go = run(() => findArtists($('aq').value)); gToken || CONFIG.youtubeApiKey ? go() : googleLogin(go) };
home(); run(spotifyReturn)();
