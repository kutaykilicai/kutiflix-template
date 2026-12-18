'use strict';
/* KUTIFLIX şablonu — istemci mantığı.
   Tüm katalog/arama/detay/yayın verisi yalnızca aynı origin'deki /api/* uçlarından gelir;
   bu uçları sunucudaki MediaProvider (src/providers) karşılar. İstemcide hiçbir dış adres yoktur.
   Profil, Listem ve izleme ilerlemesi tarayıcıda (localStorage) tutulur. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const api = async (p) => {
  const r = await fetch(p, { cache: 'no-store' });
  const type = r.headers.get('content-type') || '';
  if (!type.includes('json')) throw new Error('Sunucudan geçersiz yanıt');
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
  return j;
};

const store = {
  get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};

const AVATAR_COLORS = ['#e50914', '#0a84ff', '#30d158', '#ff9f0a', '#bf5af2', '#64d2ff'];
function avatarUrl(name, i) {
  const c = AVATAR_COLORS[i % AVATAR_COLORS.length];
  const ch = (name || '?').trim().charAt(0).toUpperCase();
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="12" fill="' + c + '"/><text x="50" y="66" font-size="48" font-family="Arial" font-weight="700" fill="#fff" text-anchor="middle">' + ch.replace(/[<>&"']/g, '') + '</text></svg>';
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

const TYPE_LABEL = { film: 'Film', dizi: 'Dizi', anime: 'Anime' };
const typeOf = (it) => TYPE_LABEL[it.type] ? it.type : 'film';

const state = {
  profiles: [], me: null, progress: {}, list: [], rows: [], hero: [],
  heroIdx: 0, tab: 'all', detail: null, queue: [], qi: 0,
  subs: [], subIdx: -1, subWanted: -1,
  lastFocus: null, searchTimer: null, playToken: 0, nextCancelled: false,
};

/* ------------------------------------------------ profil (yerel) */
function loadProfiles() {
  state.profiles = store.get('kfx_profiles', null);
  if (!state.profiles || !state.profiles.length) {
    state.profiles = [{ id: 'p1', name: 'Profil 1' }, { id: 'p2', name: 'Misafir' }];
    store.set('kfx_profiles', state.profiles);
  }
}

function boot() {
  loadProfiles();
  renderGate();
}

function renderGate() {
  const box = $('#profiles');
  box.innerHTML = '';
  state.profiles.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'profile';
    b.innerHTML = '<img alt=""><span></span>';
    b.querySelector('img').src = avatarUrl(p.name, i);
    b.querySelector('span').textContent = p.name;
    b.onclick = () => enter(p, i);
    box.appendChild(b);
  });
  $('.profile', box)?.focus();
}

async function enter(p, i) {
  state.me = p;
  $('#who-img').src = avatarUrl(p.name, i ?? state.profiles.indexOf(p));
  $('#who-name').textContent = p.name;
  $('#gate').hidden = true;
  $('#app').hidden = false;
  state.progress = store.get('kfx_progress_' + p.id, {});
  state.list = store.get('kfx_list_' + p.id, []);
  await loadHome();
  $('#tabs .tab')?.focus();
}

/* ------------------------------------------------ ana sayfa */
async function loadHome() {
  $('#rows').innerHTML = '<div class="empty">Kütüphane getiriliyor…</div>';
  let data;
  try { data = await api('/api/home'); } catch (e) {
    $('#rows').innerHTML = '<div class="empty">Kütüphane yüklenemedi: ' + e.message + '</div>';
    return;
  }
  state.rows = data.rows || [];
  state.hero = data.hero || [];
  renderHero();
  renderRows();
}

let heroTimer = null;
function autoHero() {
  clearInterval(heroTimer);
  if (state.hero.length < 2) return;
  heroTimer = setInterval(() => {
    state.heroIdx = (state.heroIdx + 1) % state.hero.length;
    renderHero();
  }, 9000);
}

function renderHero() {
  const items = state.hero;
  if (!items.length) { $('#hero').style.backgroundImage = ''; return; }
  const it = items[state.heroIdx % items.length];
  $('#hero').style.backgroundImage = "url('" + (it.backdrop || it.poster || '/placeholder.svg') + "')";
  $('#hero-title').textContent = it.title;
  $('#hero-desc').textContent = [TYPE_LABEL[typeOf(it)], it.year, it.note].filter(Boolean).join(' · ');
  $('#hero-play').onclick = () => openDetail(it);
  $('#hero-more').onclick = () => openDetail(it);
  autoHero();
  const dots = $('#hero-dots');
  dots.innerHTML = '';
  items.forEach((_, i) => {
    const d = document.createElement('div');
    d.className = 'dot' + (i === state.heroIdx % items.length ? ' on' : '');
    dots.appendChild(d);
  });
}

function resumeRow() {
  const items = Object.values(state.progress || {}).filter(p => !p.done && p.position > 5).sort((a, b) => b.at - a.at);
  if (!items.length) return null;
  return { id: 'resume', title: state.me.name + ' · Devam et', items };
}

function renderRows() {
  const host = $('#rows');
  host.innerHTML = '';
  const rows = [];
  const res = resumeRow();
  if (res && state.tab === 'all') rows.push(res);
  for (const r of state.rows) {
    if (state.tab === 'all' || r.type === state.tab) rows.push(r);
  }
  if (state.tab === 'list' && state.list.length) rows.push({ id: 'list', title: 'Listem', items: state.list });
  if (!rows.length) {
    host.innerHTML = '<div class="empty">Burada henüz bir şey yok.</div>';
    return;
  }
  for (const r of rows) host.appendChild(rowEl(r));
}

function addArrow(rail, dir) {
  const b = document.createElement('button');
  b.className = 'rail-arrow ' + (dir > 0 ? 'right' : 'left');
  b.textContent = dir > 0 ? '›' : '‹';
  b.setAttribute('aria-label', dir > 0 ? 'Sağa kaydır' : 'Sola kaydır');
  b.onclick = () => rail.scrollBy({ left: dir * rail.clientWidth * 0.86, behavior: 'smooth' });
  return b;
}

function rowEl(r) {
  const sec = document.createElement('section');
  sec.className = 'row';
  const head = document.createElement('div');
  head.className = 'row-head';
  const h = document.createElement('h2');
  h.className = 'row-title';
  h.textContent = r.title;
  head.appendChild(h);
  if (r.id === 'resume') {
    const b = document.createElement('button');
    b.className = 'row-more';
    b.textContent = 'Tümünü temizle';
    b.onclick = () => { state.progress = {}; store.set('kfx_progress_' + state.me.id, {}); renderRows(); };
    head.appendChild(b);
  }
  sec.appendChild(head);

  const wrap = document.createElement('div');
  wrap.className = 'rail-wrap';
  const rail = document.createElement('div');
  rail.className = 'rail';
  for (const it of r.items) {
    const c = document.createElement('button');
    c.className = 'card';
    const prog = r.id === 'resume' ? it.pct : null;
    c.innerHTML = '<img loading="lazy" decoding="async" alt="" onerror="this.onerror=null;this.src=\'/placeholder.svg\'">'
      + '<span class="card-src"></span><span class="card-badge"></span>'
      + (prog ? '<span class="card-progress"><i style="width:' + Number(prog) + '%"></i></span>' : '');
    c.querySelector('img').src = it.poster || it.image || '/placeholder.svg';
    c.querySelector('.card-src').textContent = TYPE_LABEL[typeOf(it)].toLocaleUpperCase('tr');
    c.querySelector('.card-badge').textContent = it.title;
    c.onclick = () => (r.id === 'resume' ? resumePlay(it) : openDetail(it));
    rail.appendChild(c);
  }
  wrap.appendChild(rail);
  wrap.appendChild(addArrow(rail, -1));
  wrap.appendChild(addArrow(rail, 1));
  sec.appendChild(wrap);
  return sec;
}

async function resumePlay(p) {
  if (p.detailId && p.detailId !== p.id) {
    try { state.detail = await api('/api/detail?id=' + encodeURIComponent(p.detailId)); } catch (e) { state.detail = null; }
  } else {
    state.detail = null;
  }
  playEpisode({ id: p.id, title: p.title, poster: p.poster, detailId: p.detailId });
}

/* ------------------------------------------------ detay */
async function openDetail(item) {
  state.lastFocus = document.activeElement;
  const sheet = $('#detail');
  sheet.hidden = false;
  $('#detail-bg').style.backgroundImage = "url('" + (item.backdrop || item.poster || '') + "')";
  $('#detail-poster').src = item.poster || '/placeholder.svg';
  $('#detail-title').textContent = item.title;
  $('#detail-desc').textContent = '';
  $('#detail-chips').innerHTML = '<span class="chip">' + TYPE_LABEL[typeOf(item)] + '</span>';
  $('#detail-seasons').innerHTML = '<div class="empty">Bölümler getiriliyor…</div>';
  $('#detail-close').focus();

  const inList = () => state.list.some(x => x.id === item.id);
  const paintList = () => { $('#detail-list').textContent = inList() ? '✓ Listemde' : '+ Listem'; };
  paintList();
  $('#detail-list').onclick = () => {
    state.list = inList() ? state.list.filter(x => x.id !== item.id) : [...state.list, item];
    store.set('kfx_list_' + state.me.id, state.list);
    paintList();
  };

  let d;
  try {
    d = await api('/api/detail?id=' + encodeURIComponent(item.id));
  } catch (e) {
    $('#detail-seasons').innerHTML = '<div class="empty">Detay alınamadı: ' + e.message + '</div>';
    return;
  }
  state.detail = d;
  if (d.title) $('#detail-title').textContent = d.title;
  if (d.poster) { $('#detail-poster').src = d.poster; $('#detail-bg').style.backgroundImage = "url('" + (d.backdrop || d.poster) + "')"; }
  $('#detail-desc').textContent = d.desc || '';
  renderEpisodes();

  $('#detail-play').onclick = () => {
    const first = allEpisodes(d)[0];
    if (first) playEpisode(first);
    else playEpisode({ id: d.id, title: d.title });
  };
}

function allEpisodes(d) {
  return (d?.seasons || []).flatMap(s => (s.episodes || []).map(e => ({ ...e, season: e.season ?? s.season })));
}

function renderEpisodes() {
  const d = state.detail;
  const host = $('#detail-seasons');
  host.innerHTML = '';
  const eps = allEpisodes(d);
  if (!eps.length) { host.innerHTML = '<div class="empty">Bölüm bulunamadı.</div>'; return; }

  if (d.type === 'film' || eps.length === 1 && !eps[0].episode) {
    const btn = document.createElement('button');
    btn.className = 'btn primary';
    btn.textContent = '▶ Filmi başlat';
    btn.onclick = () => playEpisode(eps[0]);
    host.appendChild(btn);
    return;
  }

  const seasons = (d.seasons || []).map(s => s.season);
  const wrap = document.createElement('div');
  wrap.className = 'season-head';
  const h = document.createElement('h3');
  h.textContent = 'Bölümler';
  wrap.appendChild(h);
  host.appendChild(wrap);

  const grid = document.createElement('div');
  grid.className = 'ep-grid';
  const paint = (season) => {
    grid.innerHTML = '';
    eps.filter(e => season == null || e.season === season).forEach(ep => {
      const b = document.createElement('button');
      b.className = 'ep';
      if (state.progress[ep.id]?.done) b.classList.add('done');
      b.textContent = ep.title ? ep.episode + '. ' + ep.title : 'Bölüm ' + ep.episode;
      b.onclick = () => playEpisode(ep);
      grid.appendChild(b);
    });
  };
  if (seasons.length > 1) {
    const tabs = document.createElement('div');
    tabs.className = 'season-tabs';
    seasons.forEach((s, i) => {
      const b = document.createElement('button');
      b.className = 'ep' + (i === 0 ? ' playing' : '');
      b.textContent = s + '. Sezon';
      b.onclick = () => { $$('.season-tabs .ep', host).forEach(x => x.classList.remove('playing')); b.classList.add('playing'); paint(s); };
      tabs.appendChild(b);
    });
    host.appendChild(tabs);
  }
  host.appendChild(grid);
  paint(seasons.length > 1 ? seasons[0] : null);
  $('.ep', grid)?.focus();
}

function closeDetail() {
  $('#detail').hidden = true;
  if (state.lastFocus) state.lastFocus.focus();
}

/* ------------------------------------------------ oynatıcı */
function episodeTitle(ep) {
  const base = state.detail?.title || ep.title || '';
  if (ep.episode) return base + ' · S' + ep.season + 'B' + ep.episode + (ep.title && ep.title !== base ? ' · ' + ep.title : '');
  return ep.title || base;
}

async function playEpisode(ep) {
  const token = ++state.playToken;
  const d = state.detail;
  state.queue = d ? allEpisodes(d).map(e => ({ ...e, detailId: d.id })) : [];
  state.qi = state.queue.findIndex(e => e.id === ep.id);
  state.nextCancelled = false;
  hideNextBox();
  $('#detail').hidden = true;
  $('#player').hidden = false;
  $('#player-title').textContent = episodeTitle(ep);
  status('<div class="spin"></div>Kaynak hazırlanıyor…');
  renderPanel();

  let s;
  try {
    s = await api('/api/stream?id=' + encodeURIComponent(ep.id));
  } catch (e) {
    if (token !== state.playToken) return;
    status('Bu içerik açılamadı.<br><small>' + e.message + '</small>');
    return;
  }
  if (token !== state.playToken || $('#player').hidden) return;
  state.subs = s.subtitles || [];
  attach(s, ep);
}

function attach(s, ep) {
  const v = $('#video');
  status('');
  $$('track', v).forEach(t => t.remove());
  // Altyazı varsayılan KAPALI: yalnızca kullanıcı bu oturumda seçtiyse yeniden açılır.
  state.subIdx = -1;
  $('#player-sub').textContent = 'Altyazı';

  if (s.type === 'hls' && !v.canPlayType('application/vnd.apple.mpegurl')) {
    // HLS için: hls.js gibi bir kütüphane eklenip burada Hls örneği kurulabilir.
    status('Bu tarayıcı HLS akışını doğrudan oynatamıyor.<br><small>Sağlayıcı MP4 döndürmeli ya da HLS kütüphanesi eklenmeli.</small>');
    return;
  }
  v.src = s.src;
  state.subs.forEach(sub => {
    const tr = document.createElement('track');
    tr.kind = 'subtitles'; tr.label = sub.label || sub.lang || 'Altyazı'; tr.srclang = sub.lang || 'tr'; tr.src = sub.src;
    v.appendChild(tr);
  });
  for (const t of v.textTracks) t.mode = 'disabled';

  const startAt = state.progress[ep.id]?.done ? 0 : (state.progress[ep.id]?.position || 0);
  v.onloadedmetadata = () => {
    if (startAt > 3 && startAt < v.duration - 5) { try { v.currentTime = startAt; } catch (e) {} }
    if (state.subWanted > -1 && state.subWanted < state.subs.length) setSub(state.subWanted);
    v.play().catch(() => {});
    $('#player-toggle').focus();
  };
  v.onerror = () => status('Video yüklenemedi.');
  v.dataset.key = ep.id;
  v.dataset.meta = JSON.stringify({ id: ep.id, detailId: ep.detailId || state.detail?.id || ep.id, title: episodeTitle(ep), poster: ep.thumb || state.detail?.poster || ep.poster || '', type: state.detail?.type || ep.type || 'film' });
}

function status(html) {
  const el = $('#player-status');
  el.innerHTML = html;
  el.hidden = !html;
}

function closePlayer() {
  const v = $('#video');
  saveProgress(true);
  state.playToken++;
  v.pause();
  v.removeAttribute('src'); v.load();
  hideNextBox();
  $('#player').hidden = true;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  if (state.detail && $('#detail-title').textContent) { $('#detail').hidden = false; renderEpisodes(); }
  else { $('#app').hidden = false; renderRows(); }
}

function fmt(t) {
  if (!isFinite(t)) return '00:00';
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = Math.floor(t % 60);
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
}

const hasNext = () => state.qi > -1 && state.qi < state.queue.length - 1;

function nextEp() {
  saveProgress(true);
  if (!hasNext()) return;
  state.qi++;
  playEpisode(state.queue[state.qi]);
}

/* yan panel: mevcut sezonun bölümleri, üstte sezon numarası; tam ekranda gizli */
function renderPanel() {
  const panel = $('#ep-panel');
  const cur = state.qi > -1 ? state.queue[state.qi] : null;
  if (!cur || !cur.episode || state.queue.length < 2) { panel.hidden = true; return; }
  panel.hidden = false;
  $('#ep-panel-head').textContent = cur.season + '. Sezon';
  const list = $('#ep-panel-list');
  list.innerHTML = '';
  state.queue.forEach((ep, i) => {
    if (ep.season !== cur.season) return;
    const b = document.createElement('button');
    b.className = 'ep-panel-item' + (i === state.qi ? ' playing' : '') + (state.progress[ep.id]?.done ? ' done' : '');
    b.textContent = ep.episode + '. ' + (ep.title || 'Bölüm ' + ep.episode);
    b.onclick = () => { if (i === state.qi) return; saveProgress(true); state.qi = i; playEpisode(ep); };
    list.appendChild(b);
  });
  $('.playing', list)?.scrollIntoView({ block: 'nearest' });
}

/* altyazı: kapalı -> 1. altyazı -> ... -> kapalı */
function setSub(idx) {
  const v = $('#video');
  const tracks = [...v.textTracks];
  tracks.forEach(t => { t.mode = 'disabled'; });
  state.subIdx = idx;
  if (idx < 0 || !tracks[idx]) { $('#player-sub').textContent = 'Altyazı'; return; }
  tracks[idx].mode = 'showing';
  $('#player-sub').textContent = 'Altyazı: ' + (state.subs[idx]?.label || tracks[idx].label);
}

function cycleSub() {
  if (!state.subs.length) { $('#player-sub').textContent = 'Altyazı yok'; return; }
  let next = state.subIdx + 1;
  if (next >= state.subs.length) next = -1;
  setSub(next);
  state.subWanted = next; // aynı oturumda sonraki bölümde korunur; sayfa yeniden açılınca kapalı
}

/* sonraki bölüm geri sayımı */
function hideNextBox() { $('#next-box').hidden = true; }

function updateNextBox() {
  const v = $('#video');
  const left = v.duration - v.currentTime;
  if (!hasNext() || state.nextCancelled || !isFinite(left) || left > 15 || v.paused) { hideNextBox(); return; }
  $('#next-text').textContent = 'Sonraki bölüm ' + Math.max(1, Math.ceil(left)) + ' sn';
  $('#next-box').hidden = false;
}

/* ------------------------------------------------ olaylar */
$('#add-profile').onclick = () => askName();
$('#who').onclick = () => { $('#app').hidden = true; $('#gate').hidden = false; renderGate(); };

$('#search-btn').onclick = () => { $('#searchbar').hidden = false; $('#search-input').focus(); };
$('#search-dismiss').onclick = () => { $('#searchbar').hidden = true; $('#search-input').value = ''; renderRows(); };

$('#search-input').oninput = (e) => {
  clearTimeout(state.searchTimer);
  const q = e.target.value.trim();
  state.searchTimer = setTimeout(async () => {
    if (q.length < 2) { renderRows(); return; }
    $('#rows').innerHTML = '<div class="empty">Aranıyor…</div>';
    try {
      const { items } = await api('/api/search?q=' + encodeURIComponent(q));
      $('#rows').innerHTML = '';
      if (!items.length) { $('#rows').innerHTML = '<div class="empty">Sonuç yok.</div>'; return; }
      $('#rows').appendChild(rowEl({ id: 'search', title: '“' + q + '” için sonuçlar', items }));
      $$('#rows .card')[0]?.focus();
    } catch (e) { $('#rows').innerHTML = '<div class="empty">Arama başarısız: ' + e.message + '</div>'; }
  }, 350);
};

$$('#tabs .tab').forEach(t => t.onclick = () => {
  $$('#tabs .tab').forEach(x => x.classList.remove('is-active'));
  t.classList.add('is-active');
  state.tab = t.dataset.tab;
  window.scrollTo({ top: 0 });
  renderRows();
});

$('#detail-close').onclick = closeDetail;
$('#detail').onclick = (e) => { if (e.target.id === 'detail') closeDetail(); };

$('#player-back').onclick = closePlayer;
$('#player-toggle').onclick = () => { const v = $('#video'); v.paused ? v.play() : v.pause(); };
$('#player-prev').onclick = () => { $('#video').currentTime = Math.max(0, $('#video').currentTime - 10); };
$('#player-next').onclick = () => { $('#video').currentTime = $('#video').currentTime + 10; };
$('#player-next-ep').onclick = nextEp;
$('#player-sub').onclick = cycleSub;
$('#next-now').onclick = nextEp;
$('#next-cancel').onclick = () => { state.nextCancelled = true; hideNextBox(); };
$('#player-title').ondblclick = () => toggleFullscreen();
$('#video').ondblclick = () => toggleFullscreen();

function toggleFullscreen() {
  const p = $('#player');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else p.requestFullscreen?.().catch(() => {});
}
document.addEventListener('fullscreenchange', () => $('#player').classList.toggle('is-fullscreen', !!document.fullscreenElement));

const video = $('#video');
let uiTimer = null;
function poke() {
  $('#player-ui').classList.remove('hide');
  clearTimeout(uiTimer);
  uiTimer = setTimeout(() => { if (!video.paused) $('#player-ui').classList.add('hide'); }, 3200);
}
$('#player').addEventListener('mousemove', poke);
$('#player').addEventListener('touchstart', poke);

video.addEventListener('timeupdate', () => {
  const d = video.duration || 0;
  const pct = d ? (video.currentTime / d) * 100 : 0;
  $('#scrub-fill').style.width = pct + '%';
  $('#scrub-knob').style.left = pct + '%';
  $('#player-time').textContent = fmt(video.currentTime) + ' / ' + fmt(d);
  $('#player-next-ep').hidden = !hasNext();
  updateNextBox();
});
video.addEventListener('play', () => { $('#player-toggle').textContent = '❚❚'; poke(); });
video.addEventListener('pause', () => { $('#player-toggle').textContent = '▶'; $('#player-ui').classList.remove('hide'); });

let lastSave = 0;
function saveProgress(force) {
  const key = video.dataset.key;
  if (!key || !state.me || !video.duration || video.currentTime < 5) return;
  const now = Date.now();
  if (!force && now - lastSave < 6000) return;
  lastSave = now;
  let meta = {};
  try { meta = JSON.parse(video.dataset.meta || '{}'); } catch (e) {}
  state.progress[key] = { ...meta, position: video.currentTime, duration: video.duration, pct: Math.round(video.currentTime / video.duration * 100), done: false, at: now };
  store.set('kfx_progress_' + state.me.id, state.progress);
}
video.addEventListener('timeupdate', () => saveProgress(false));
video.addEventListener('pause', () => saveProgress(true));

video.addEventListener('ended', () => {
  const key = video.dataset.key;
  if (key && state.me && state.progress[key]) {
    state.progress[key] = { ...state.progress[key], position: 0, done: true, at: Date.now() };
    store.set('kfx_progress_' + state.me.id, state.progress);
  }
  hideNextBox();
  if (hasNext() && !state.nextCancelled) nextEp();
});

const scrub = $('.scrub');
const seekTo = (e) => {
  const r = scrub.getBoundingClientRect();
  const x = (e.touches?.[0]?.clientX ?? e.clientX) - r.left;
  if (video.duration) video.currentTime = Math.max(0, Math.min(1, x / r.width)) * video.duration;
};
scrub.addEventListener('click', seekTo);

document.addEventListener('keydown', (e) => {
  const k = e.key;
  const inPlayer = !$('#player').hidden;

  if (inPlayer) {
    poke();
    if (k === ' ' || k === 'Enter') { e.preventDefault(); $('#player-toggle').click(); return; }
    if (k === 'ArrowRight') { e.preventDefault(); video.currentTime += 10; return; }
    if (k === 'ArrowLeft') { e.preventDefault(); video.currentTime -= 10; return; }
    if (k === 'ArrowUp') { e.preventDefault(); video.volume = Math.min(1, video.volume + .1); return; }
    if (k === 'ArrowDown') { e.preventDefault(); video.volume = Math.max(0, video.volume - .1); return; }
    if (k === 'f' || k === 'F') { toggleFullscreen(); return; }
    if (k === 'Escape' || k === 'Backspace') { if (!document.fullscreenElement) { e.preventDefault(); closePlayer(); } return; }
  } else if (!$('#detail').hidden) {
    if (k === 'Escape' || k === 'Backspace') { e.preventDefault(); closeDetail(); }
  } else if (!$('#app').hidden) {
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      const cards = $$('#rows .card');
      const i = cards.indexOf(document.activeElement);
      if (i > -1) {
        e.preventDefault();
        const rail = cards[i].closest('.rail');
        const idx = [...rail.children].indexOf(cards[i]);
        const nextRail = (k === 'ArrowDown' ? rail.parentElement.nextElementSibling : rail.parentElement.previousElementSibling)?.querySelector('.rail');
        const target = nextRail?.children[Math.min(idx, nextRail.children.length - 1)];
        (target || document.activeElement).focus();
      }
    }
    if (k === '/') { e.preventDefault(); $('#search-btn').click(); }
  }
});

history.replaceState({ v: 0 }, '');
window.addEventListener('popstate', () => {
  if (!$('#player').hidden) { closePlayer(); history.pushState({ v: 0 }, ''); }
  else if (!$('#detail').hidden) { closeDetail(); history.pushState({ v: 0 }, ''); }
});

function modal(title, bodyHtml, onOk, okLabel = 'Tamam') {
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = bodyHtml + '<div class="modal-err" id="modal-err" hidden></div>';
  $('#modal').hidden = false;
  $('#modal-ok').textContent = okLabel;
  $('#modal-ok').disabled = false;

  const fail = (msg) => {
    const el = $('#modal-err');
    el.hidden = false;
    el.textContent = msg;
  };
  const run = async () => {
    if ($('#modal-ok').disabled) return;
    $('#modal-ok').disabled = true;
    $('#modal-err').hidden = true;
    try {
      if (onOk && (await onOk()) === false) { $('#modal-ok').disabled = false; return; }
      $('#modal').hidden = true;
    } catch (e) {
      fail(e.message || 'İşlem başarısız');
      $('#modal-ok').disabled = false;
    }
  };
  $('#modal-ok').onclick = run;
  $('#modal-cancel').onclick = () => { $('#modal').hidden = true; };
  const inp = $('#modal-body input');
  if (inp) {
    inp.focus();
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } };
  }
}

function askName() {
  modal('Yeni profil', '<input id="new-name" maxlength="24" placeholder="İsim" autocomplete="off">', () => {
    const name = ($('#new-name').value || '').trim();
    if (!name) throw new Error('İsim boş olamaz');
    state.profiles.push({ id: 'n' + Date.now(), name });
    store.set('kfx_profiles', state.profiles);
    renderGate();
  }, 'Ekle');
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

if (window.matchMedia('(min-width: 1500px)').matches) document.body.classList.add('tv-mode');
window.matchMedia('(min-width: 1500px)').addEventListener('change', (e) => document.body.classList.toggle('tv-mode', e.matches));

boot();
