'use strict';

const $ = id => document.getElementById(id);
const audio = $('audio');
const bgm = $('bgm');
const SVG_NS = 'http://www.w3.org/2000/svg';
const STORAGE_KEY = 'lien-am-v2';
const LEGACY_KEY = 'lien-am';
const BGM_TRACKS = {
  'co-phong': 'audio/bgm-co-phong.mp3',
  'sao-dem': 'audio/bgm-sao-dem.mp3',
  'mua-dem': 'audio/bgm-mua-dem.mp3',
  'tran-hai': 'audio/claude-tran-hai.mp3',
  'luan-hoi': 'audio/claude-luan-hoi.mp3',
  'van-thuy': 'audio/claude-van-thuy.mp3',
  'tinh-tam': 'audio/codex-tinh-tam.mp3',
  'co-quan': 'audio/codex-co-quan.mp3',
  'thanh-phong': 'audio/codex-thanh-phong.mp3'
};

const paths = {
  share: 'M9 8l6-6 6 6M15 2v13M6 9H3v12h18v-9',
  backMenu: 'M19 12H5m6 6-6-6 6-6',
  prev: 'M5 5v14M19 5 8 12l11 7Z',
  next: 'M19 5v14M5 5l11 7-11 7Z',
  play: 'M6 4v16l14-8Z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  back: 'M7 2 3 6l4 4M3 6h10a8 8 0 1 1-8 10',
  forward: 'M17 2l4 4-4 4m4-4H11a8 8 0 1 0 8 10',
  speed: 'M3 18a10 10 0 1 1 18 0M12 14l5-6M5 12h1M12 6v1M8 8l1 1',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
  book: 'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
  sound: 'M4 10v5M9 5v14M15 8v9M20 4v16',
  music: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm12-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'
};

function icon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', ['play', 'pause', 'prev', 'next'].includes(name) ? 'currentColor' : 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('stroke-linecap', 'round');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', paths[name] || '');
  svg.appendChild(path);

  if (name === 'back' || name === 'forward') {
    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('x', '12');
    label.setAttribute('y', '17');
    label.setAttribute('font-size', '8');
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('stroke', 'none');
    label.setAttribute('fill', 'currentColor');
    label.setAttribute('font-weight', '600');
    label.textContent = '15';
    svg.appendChild(label);
  }
  return svg;
}

function setChildren(el, ...nodes) {
  while (el.firstChild) el.removeChild(el.firstChild);
  nodes.forEach(node => {
    if (node !== null && node !== undefined) el.appendChild(node);
  });
}

document.querySelectorAll('[data-icon]').forEach(el => {
  el.prepend(icon(el.dataset.icon));
});

const pad = n => String(n).padStart(2, '0');
const clock = s => Math.floor(s / 60) + ':' + pad(Math.floor(s % 60));

let library = [];
let activeStory = null;
let tracks = null;
let index = 0;
let resume = 0;
let rows = [];
let storyLoadSeq = 0;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          speed: typeof parsed.speed === 'string' ? parsed.speed : '1',
          auto: parsed.auto !== false,
          bgmTrack: parsed.bgmTrack === 'off' || Object.prototype.hasOwnProperty.call(BGM_TRACKS, parsed.bgmTrack) ? parsed.bgmTrack : 'co-phong',
          bgmVol: Number.isFinite(parsed.bgmVol) ? Math.min(100, Math.max(0, Math.round(parsed.bgmVol))) : 22,
          lastStory: typeof parsed.lastStory === 'string' ? parsed.lastStory : '',
          stories: parsed.stories && typeof parsed.stories === 'object' ? parsed.stories : {}
        };
      }
    }
    const legacyRaw = localStorage.getItem(LEGACY_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy && typeof legacy === 'object') {
        const migrated = {
          speed: typeof legacy.speed === 'string' ? legacy.speed : '1',
          auto: legacy.auto !== false,
          lastStory: 'the-tu-dai-thua-ky',
          stories: {
            'the-tu-dai-thua-ky': {
              index: Number.isInteger(legacy.index) && legacy.index >= 0 ? legacy.index : 0,
              position: Number.isFinite(legacy.position) && legacy.position >= 0 ? legacy.position : 0
            }
          }
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
        return migrated;
      }
    }
  } catch {}
  return { speed: '1', auto: true, bgmTrack: 'co-phong', bgmVol: 22, lastStory: '', stories: {} };
}

const state = loadState();
const rate = $('rate');
if ([...rate.options].some(o => o.value === state.speed)) rate.value = state.speed;
$('auto').checked = state.auto !== false;

const bgmSelect = $('bgmSelect');
const bgmVol = $('bgmVol');
if ([...bgmSelect.options].some(o => o.value === state.bgmTrack)) bgmSelect.value = state.bgmTrack;
bgmVol.value = String(state.bgmVol);

let bgmFadeTimer = null;

function stopBgmFade() {
  if (bgmFadeTimer) {
    clearInterval(bgmFadeTimer);
    bgmFadeTimer = null;
  }
}

function targetBgmVolume() {
  return Math.min(1, Math.max(0, Number(bgmVol.value) / 100));
}

function updateBgmUI() {
  const track = bgmSelect.value;
  const vol = Math.min(100, Math.max(0, Math.round(Number(bgmVol.value))));
  $('bgmLabel').textContent = bgmSelect.selectedOptions[0].text;
  $('bgmVolLabel').textContent = vol + '%';
  bgmVol.style.setProperty('--bpos', vol + '%');
  bgmVol.disabled = track === 'off';
}

function syncBgmPlayback(forcePlay = false) {
  const track = bgmSelect.value;
  if (track === 'off' || !Object.prototype.hasOwnProperty.call(BGM_TRACKS, track)) {
    fadeOutBgm(true);
    return;
  }
  const src = BGM_TRACKS[track];
  if (bgm.getAttribute('src') !== src) {
    bgm.src = src;
  }
  const shouldPlay = forcePlay || (!audio.paused && !audio.ended);
  if (shouldPlay && targetBgmVolume() > 0) {
    fadeInBgm();
  } else {
    fadeOutBgm(false);
  }
}

function fadeInBgm() {
  stopBgmFade();
  const goal = targetBgmVolume();
  if (goal <= 0) {
    bgm.volume = 0;
    return;
  }
  if (bgm.paused) {
    bgm.volume = 0;
    bgm.play().catch(() => {});
  }
  const step = Math.max(0.01, goal / 12);
  bgmFadeTimer = setInterval(() => {
    const next = Math.min(goal, bgm.volume + step);
    bgm.volume = next;
    if (next >= goal - 0.001) {
      bgm.volume = goal;
      stopBgmFade();
    }
  }, 50);
}

function fadeOutBgm(clearSrc = false) {
  stopBgmFade();
  if (bgm.paused) {
    if (clearSrc) bgm.removeAttribute('src');
    return;
  }
  const start = bgm.volume;
  const step = Math.max(0.015, start / 8);
  bgmFadeTimer = setInterval(() => {
    const next = Math.max(0, bgm.volume - step);
    bgm.volume = next;
    if (next <= 0.001) {
      bgm.pause();
      bgm.volume = 0;
      if (clearSrc) bgm.removeAttribute('src');
      stopBgmFade();
    }
  }, 40);
}

updateBgmUI();
bgmSelect.onchange = () => {
  updateBgmUI();
  syncBgmPlayback(false);
  save();
};
bgmVol.oninput = () => {
  updateBgmUI();
  const goal = targetBgmVolume();
  if (bgmSelect.value !== 'off' && !audio.paused) {
    stopBgmFade();
    if (goal > 0) {
      const src = BGM_TRACKS[bgmSelect.value];
      if (bgm.getAttribute('src') !== src) bgm.src = src;
      bgm.volume = goal;
      if (bgm.paused) bgm.play().catch(() => {});
    } else {
      bgm.pause();
    }
  } else if (!bgm.paused) {
    bgm.volume = goal;
  }
  save();
};

function persistState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

function storyPath(story, rel) {
  return story.base ? `${story.base}/${rel}` : rel;
}

function hasAudio(track) {
  return Boolean(track && track.audio !== false && Number(track.seconds) > 0);
}

function save() {
  state.speed = rate.value;
  state.auto = $('auto').checked;
  state.bgmTrack = bgmSelect.value;
  state.bgmVol = Math.round(Number(bgmVol.value));
  if (activeStory && tracks && tracks[index]) {
    const playable = hasAudio(tracks[index]);
    const position = playable
      ? (audio.ended ? 0 : (audio.readyState ? audio.currentTime : resume))
      : 0;
    state.lastStory = activeStory.id;
    state.stories[activeStory.id] = { index, position };
  }
  persistState();
}

function speed() {
  $('rateLabel').textContent = rate.selectedOptions[0].text;
  audio.defaultPlaybackRate = audio.playbackRate = Number(rate.value);
}

rate.onchange = () => { speed(); save(); };
$('auto').onchange = save;

function progress(t) {
  const seekEl = $('seek');
  const maxVal = Number(seekEl.max) || 100;
  seekEl.value = t;
  seekEl.style.setProperty('--pos', (100 * t / maxVal) + '%');
  $('elapsed').textContent = clock(t);
  seekEl.setAttribute('aria-valuetext', clock(t) + ' / ' + clock(maxVal));
}

function playing() {
  if (!rows.length || !tracks || !hasAudio(tracks[index])) return;
  const paused = audio.paused;
  setChildren($('play'), icon(paused ? 'play' : 'pause'));
  $('play').setAttribute('aria-label', paused ? 'Phát' : 'Tạm dừng');
  setChildren(rows[index].lastElementChild, icon(paused ? 'play' : 'pause'));
}

async function play() {
  if (!tracks || !hasAudio(tracks[index])) return;
  if (audio.error) audio.load();
  $('status').textContent = '';
  try {
    await audio.play();
  } catch (e) {
    if (e.name !== 'AbortError') {
      $('status').textContent = 'Chưa phát được. Hãy kiểm tra kết nối và nhấn Phát.';
    }
  }
}

function setControlsEnabled(enabled) {
  $('play').disabled = !enabled;
  $('seek').disabled = !enabled;
  $('back').disabled = !enabled;
  $('forward').disabled = !enabled;
  $('download').hidden = !enabled;
}

function clearAudio() {
  if (!audio.paused) audio.pause();
  audio.removeAttribute('src');
  fadeOutBgm(false);
}

function select(i, start = false, time = 0) {
  if (!activeStory || !tracks || !tracks[i]) return;
  const prevRow = rows[index];
  if (prevRow && prevRow !== rows[i]) {
    prevRow.removeAttribute('aria-current');
    setChildren(prevRow.firstElementChild, document.createTextNode(pad(index + 1)));
    setChildren(prevRow.lastElementChild, icon(hasAudio(tracks[index]) ? 'play' : 'book'));
  }

  index = i;
  const track = tracks[i];
  const playable = hasAudio(track);
  const name = 'Chương ' + (i + 1);

  $('number').textContent = name;
  $('current').textContent = track.title;
  $('prev').disabled = !i;
  $('more').hidden = $('next').disabled = i === tracks.length - 1;

  rows[i].setAttribute('aria-current', 'true');

  if (playable) {
    const url = storyPath(activeStory, 'tracks/' + pad(i + 1) + '.mp3');
    setControlsEnabled(true);
    $('download').href = url;
    $('status').textContent = '';
    $('duration').textContent = clock(track.seconds);
    $('seek').max = track.seconds;
    resume = time >= 0 && time < track.seconds ? Number(time) : 0;
    audio.src = url;
    if (resume) audio.currentTime = resume;
    speed();
    progress(resume);
    setChildren(rows[i].firstElementChild, icon('sound'));
    playing();
    if (start) play();
  } else {
    clearAudio();
    setControlsEnabled(false);
    $('download').removeAttribute('href');
    $('duration').textContent = 'Chỉ đọc';
    $('seek').max = 100;
    resume = 0;
    progress(0);
    setChildren($('play'), icon('play'));
    $('play').setAttribute('aria-label', 'Phát');
    setChildren(rows[i].firstElementChild, icon('book'));
    setChildren(rows[i].lastElementChild, icon('book'));
    $('status').textContent = 'Chương này chưa có bản đọc. Bạn có thể đọc phần chữ bên dưới.';
  }

  save();
  if (!$('reader').hidden) showText(i);

  if (playable && 'mediaSession' in navigator && 'MediaMetadata' in window) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: name + ' · ' + track.title,
      artist: activeStory.author,
      album: activeStory.title,
      artwork: [{
        src: new URL(activeStory.cover, location.href).href,
        sizes: '900x900',
        type: 'image/webp'
      }]
    });
  }
}

function seek(t) {
  if (!tracks || !hasAudio(tracks[index])) return;
  resume = Math.min(tracks[index].seconds, Math.max(0, t));
  audio.currentTime = resume;
  progress(resume);
  save();
}

audio.onloadedmetadata = () => {
  if (resume && Math.abs(audio.currentTime - resume) > .5) audio.currentTime = resume;
  speed();
};
audio.ontimeupdate = () => {
  if (!audio.readyState) return;
  progress(audio.currentTime);
  save();
};
audio.onplay = () => { playing(); syncBgmPlayback(true); };
audio.onpause = () => { playing(); fadeOutBgm(false); save(); };
audio.onplaying = () => { $('status').textContent = ''; };
audio.onwaiting = () => {
  if (!audio.paused) $('status').textContent = 'Đang tải âm thanh…';
};
audio.onerror = () => {
  if (!audio.getAttribute('src')) return;
  fadeOutBgm(false);
  $('status').textContent = 'Không tải được âm thanh. Nhấn Phát để thử lại.';
};
audio.onended = () => {
  if ($('auto').checked && tracks[index + 1]) {
    select(index + 1, hasAudio(tracks[index + 1]));
  } else {
    fadeOutBgm(false);
    $('status').textContent = tracks[index + 1]
      ? 'Đã hết chương.'
      : 'Bạn đã nghe hết ' + tracks.length + ' chương.';
    save();
  }
};

window.addEventListener('pagehide', save);
$('play').onclick = () => audio.paused ? play() : audio.pause();
$('seek').oninput = event => seek(+event.target.value);
$('back').onclick = () => seek(audio.currentTime - 15);
$('forward').onclick = () => seek(audio.currentTime + 15);
$('next').onclick = () => select(index + 1, hasAudio(tracks[index + 1]));
$('prev').onclick = () => select(index - 1, hasAudio(tracks[index - 1]));

if ('mediaSession' in navigator) {
  for (const [action, fn] of Object.entries({
    play,
    pause: () => audio.pause(),
    previoustrack: $('prev').onclick,
    nexttrack: $('next').onclick,
    seekbackward: $('back').onclick,
    seekforward: $('forward').onclick,
    seekto: e => seek(e.seekTime)
  })) {
    try { navigator.mediaSession.setActionHandler(action, fn); } catch {}
  }
}

async function showText(i) {
  if (!activeStory || !tracks || !tracks[i]) return;
  const storyId = activeStory.id;
  $('heading').textContent = 'Chương ' + (i + 1) + ' · ' + tracks[i].title;
  $('prose').textContent = 'Đang tải chương…';
  try {
    const r = await fetch(storyPath(activeStory, 'chapters/' + pad(i + 1) + '.txt'));
    if (!r.ok) throw Error();
    const body = await r.text();
    if (activeStory && activeStory.id === storyId && index === i) {
      $('prose').textContent = body.trim().replace(/\r?\n/g, '\n\n');
    }
  } catch {
    if (activeStory && activeStory.id === storyId && index === i) {
      $('prose').textContent = 'Không tải được chương. Nhấn Đọc truyện để thử lại.';
    }
  }
}

function tab(read) {
  if (!tracks) return;
  $('catalog').hidden = read;
  $('reader').hidden = !read;
  $('listTab').setAttribute('aria-pressed', String(!read));
  $('readTab').setAttribute('aria-pressed', String(read));
  if (read) showText(index);
}

$('listTab').onclick = () => tab(false);
$('readTab').onclick = () => tab(true);
$('more').onclick = () => {
  const nextIdx = index + 1;
  select(nextIdx, hasAudio(tracks[nextIdx]) && !audio.paused);
  $('reader').scrollIntoView();
};

$('share').onclick = () => {
  if (!activeStory || !tracks) return;
  const playable = hasAudio(tracks[index]);
  const t = Math.floor(audio.currentTime || resume);
  const link = new URL(location.pathname, location.origin);
  link.searchParams.set('truyen', activeStory.id);
  link.searchParams.set('chuong', index + 1);
  if (playable) link.searchParams.set('t', t);
  $('shareInfo').textContent = activeStory.title + ' · Chương ' + (index + 1) + (playable ? ' · ' + clock(t) : '');
  $('link').value = link.href;
  $('copy').textContent = 'Sao chép liên kết';
  $('shareBox').showModal();
};

$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('link').value);
    $('copy').textContent = 'Đã sao chép';
  } catch {
    $('link').select();
    $('copy').textContent = 'Chọn Sao chép trên thiết bị';
  }
};

function appendMetaDots(container, parts) {
  setChildren(container);
  parts.forEach((part, idx) => {
    if (idx > 0) container.appendChild(document.createElement('i'));
    container.appendChild(document.createTextNode(part));
  });
}

function renderFooter(story) {
  const footer = $('footer');
  setChildren(
    footer,
    document.createTextNode('Bản dịch tiếng Việt có hỗ trợ AI · Giọng đọc tổng hợp'),
    document.createElement('br')
  );
  if (!story || !Array.isArray(story.sources) || !story.sources.length) {
    footer.appendChild(document.createTextNode('Liên Âm · Thư viện truyện audio và bản đọc chữ'));
    return;
  }
  let appended = 0;
  story.sources.forEach(src => {
    if (!src || typeof src.url !== 'string' || typeof src.label !== 'string') return;
    let parsed;
    try { parsed = new URL(src.url); } catch { return; }
    if (parsed.protocol !== 'https:') return;
    if (appended > 0) footer.appendChild(document.createTextNode(' · '));
    const a = document.createElement('a');
    a.href = parsed.href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = src.label;
    footer.appendChild(a);
    appended++;
  });
}

function renderMenuCards() {
  const grid = $('storyGrid');
  setChildren(grid);
  library.forEach(story => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'story-card';
    card.setAttribute('role', 'listitem');

    const img = document.createElement('img');
    img.className = 'story-card-art';
    img.src = story.cover;
    img.width = 900;
    img.height = 900;
    img.alt = story.coverAlt || story.title;

    const body = document.createElement('div');
    body.className = 'story-card-body';

    const genres = document.createElement('div');
    genres.className = 'story-card-genres';
    appendMetaDots(genres, Array.isArray(story.genres) ? story.genres : []);

    const title = document.createElement('h2');
    title.className = 'story-card-title';
    title.textContent = story.title;

    const author = document.createElement('p');
    author.className = 'story-card-author';
    author.textContent = story.author + ' · ' + (story.voice || 'Giọng nữ Ngọc Huyền');

    const desc = document.createElement('p');
    desc.className = 'story-card-desc';
    desc.textContent = story.summary || '';

    const meta = document.createElement('div');
    meta.className = 'story-card-meta';

    const countBadge = document.createElement('span');
    countBadge.className = 'badge';
    if (story.audioCount > 0 && story.audioCount < story.chapterCount) {
      countBadge.textContent = story.audioCount + ' chương audio · ' + story.chapterCount + ' chương chữ';
    } else if (story.audioCount > 0) {
      countBadge.textContent = story.audioCount + ' chương audio';
    } else {
      countBadge.textContent = story.chapterCount + ' chương chữ';
    }
    meta.appendChild(countBadge);

    if (story.audioCount === 0) {
      const pendingBadge = document.createElement('span');
      pendingBadge.className = 'badge badge-text-only';
      pendingBadge.textContent = 'Đang cập nhật audio';
      meta.appendChild(pendingBadge);
    }

    const savedStory = state.stories[story.id];
    if (savedStory && Number.isInteger(savedStory.index) && savedStory.index >= 0) {
      const chNum = savedStory.index + 1;
      const progBadge = document.createElement('span');
      progBadge.className = 'badge badge-progress';
      progBadge.textContent = (story.audioCount > 0 && savedStory.position > 0)
        ? 'Đang nghe · Chương ' + chNum
        : 'Đang theo dõi · Chương ' + chNum;
      meta.appendChild(progBadge);
    }

    body.append(genres, title, author, desc, meta);
    card.append(img, body);
    card.onclick = () => openStory(story.id, { push: true });
    grid.appendChild(card);
  });
}

function showMenu(push = true) {
  save();
  clearAudio();
  activeStory = null;
  tracks = null;
  rows = [];
  $('menuStatus').textContent = '';
  $('playerView').hidden = true;
  $('backToMenu').hidden = true;
  $('share').hidden = true;
  $('menuView').hidden = false;
  document.title = 'Liên Âm · Thư viện truyện audio';
  renderMenuCards();
  renderFooter(null);
  if (push) {
    history.pushState({ view: 'menu' }, '', location.pathname);
  }
}

async function openStory(storyId, opts = {}) {
  const story = library.find(s => s.id === storyId);
  if (!story) {
    showMenu(false);
    return;
  }

  const seq = ++storyLoadSeq;
  const push = Boolean(opts.push);
  save();
  clearAudio();
  activeStory = story;
  tracks = null;
  rows = [];
  index = 0;
  resume = 0;

  $('menuStatus').textContent = '';
  $('menuView').hidden = true;
  $('playerView').hidden = false;
  $('backToMenu').hidden = false;
  $('share').hidden = false;

  $('coverImg').src = story.cover;
  $('coverImg').alt = story.coverAlt || story.title;
  appendMetaDots($('storyGenres'), Array.isArray(story.genres) ? story.genres : []);

  const titleEl = $('storyTitle');
  setChildren(titleEl);
  const titleLines = Array.isArray(story.displayTitle) && story.displayTitle.length
    ? story.displayTitle
    : [story.title];
  titleLines.forEach((line, idx) => {
    if (idx > 0) titleEl.appendChild(document.createElement('br'));
    titleEl.appendChild(document.createTextNode(line));
  });

  appendMetaDots($('storyByline'), [story.author, story.voice || 'Giọng nữ Ngọc Huyền']);
  document.title = story.title + ' · Liên Âm';
  renderFooter(story);

  setChildren($('chapters'));
  $('summary').textContent = '';
  $('number').textContent = '';
  $('current').textContent = 'Đang tải danh sách chương…';
  $('status').textContent = '';
  setControlsEnabled(false);

  if (push) {
    history.pushState({ view: 'story', storyId: story.id }, '', '?truyen=' + encodeURIComponent(story.id));
  }

  try {
    const response = await fetch(storyPath(story, 'playlist.json'), { cache: 'no-cache' });
    if (!response.ok) throw Error();
    const loadedTracks = await response.json();
    if (seq !== storyLoadSeq || !activeStory || activeStory.id !== story.id) return;

    tracks = loadedTracks;
    const listEl = $('chapters');
    setChildren(listEl);

    rows = tracks.map((track, i) => {
      const playable = hasAudio(track);
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      if (!playable) btn.className = 'is-text-only';

      const numSpan = document.createElement('span');
      numSpan.className = 'num';
      numSpan.textContent = pad(i + 1);

      const titleSpan = document.createElement('span');
      titleSpan.textContent = track.title;

      const stampSpan = document.createElement('span');
      stampSpan.className = 'stamp';
      stampSpan.textContent = playable ? clock(track.seconds) : 'Chỉ đọc';

      const iconWrap = document.createElement('span');
      iconWrap.appendChild(icon(playable ? 'play' : 'book'));

      btn.append(numSpan, titleSpan, stampSpan, iconWrap);
      btn.setAttribute('aria-label', 'Chương ' + (i + 1) + ' · ' + track.title);
      btn.onclick = () => {
        if (hasAudio(tracks[i])) {
          if (i === index) $('play').click();
          else select(i, true);
        } else {
          select(i, false);
          tab(true);
        }
      };
      li.appendChild(btn);
      listEl.appendChild(li);
      return btn;
    });

    const audioChapters = tracks.filter(hasAudio);
    const totalMinutes = Math.round(audioChapters.reduce((s, c) => s + Number(c.seconds || 0), 0) / 60);
    const durationText = Math.floor(totalMinutes / 60) + ' giờ ' + (totalMinutes % 60) + ' phút';
    if (audioChapters.length === tracks.length) {
      $('summary').textContent = tracks.length + ' chương · ' + durationText;
    } else if (audioChapters.length > 0) {
      $('summary').textContent = audioChapters.length + ' chương audio · ' + tracks.length + ' chương chữ · ' + durationText;
    } else {
      $('summary').textContent = tracks.length + ' chương chữ · Đang cập nhật audio';
    }

    tab(false);
    const savedStory = state.stories[story.id] || {};
    const requestedCh = Number.isInteger(opts.chapter) ? opts.chapter : null;
    const initialIdx = (requestedCh !== null && tracks[requestedCh])
      ? requestedCh
      : (Number.isInteger(savedStory.index) && tracks[savedStory.index] ? savedStory.index : 0);
    const initialTime = requestedCh !== null
      ? (Number.isFinite(opts.time) && opts.time >= 0 ? opts.time : 0)
      : (Number(savedStory.position) || 0);
    select(initialIdx, false, initialTime);
  } catch {
    if (seq === storyLoadSeq) {
      $('current').textContent = '';
      $('status').textContent = 'Không tải được danh sách chương. Hãy tải lại trang.';
    }
  }
}

$('brandHome').onclick = () => {
  if ($('menuView').hidden) showMenu(true);
};
$('backToMenu').onclick = () => showMenu(true);

window.addEventListener('popstate', () => {
  const query = new URLSearchParams(location.search);
  const truyen = query.get('truyen');
  if (truyen && library.some(s => s.id === truyen)) {
    const ch = Number(query.get('chuong')) - 1;
    const t = Number(query.get('t'));
    openStory(truyen, {
      push: false,
      chapter: Number.isInteger(ch) && ch >= 0 ? ch : null,
      time: Number.isFinite(t) && t >= 0 ? t : null
    });
  } else {
    showMenu(false);
  }
});

async function init() {
  const response = await fetch('library.json', { cache: 'no-cache' });
  if (!response.ok) throw Error();
  library = await response.json();

  const query = new URLSearchParams(location.search);
  const truyen = query.get('truyen');
  const rawCh = Number(query.get('chuong'));
  const ch = Number.isInteger(rawCh) && rawCh >= 1 ? rawCh - 1 : null;
  const rawT = Number(query.get('t'));
  const t = Number.isFinite(rawT) && rawT >= 0 ? rawT : null;

  if (truyen && library.some(s => s.id === truyen)) {
    await openStory(truyen, { push: false, chapter: ch, time: t });
    if (ch !== null || t !== null) {
      history.replaceState({ view: 'story', storyId: truyen }, '', '?truyen=' + encodeURIComponent(truyen));
    }
  } else if (!truyen && ch !== null && library[0]) {
    await openStory(library[0].id, { push: false, chapter: ch, time: t });
    history.replaceState({ view: 'story', storyId: library[0].id }, '', '?truyen=' + encodeURIComponent(library[0].id));
  } else {
    showMenu(false);
    if (location.search) {
      history.replaceState({ view: 'menu' }, '', location.pathname);
    }
  }
}

window.addEventListener('error', () => {
  if (!library.length) {
    $('menuStatus').textContent = 'Trình duyệt gặp lỗi khi tải trang. Hãy tải lại hoặc cập nhật trình duyệt.';
  }
});

init().catch(() => {
  $('menuStatus').textContent = 'Không tải được thư viện truyện. Hãy tải lại trang.';
});
