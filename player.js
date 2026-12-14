'use strict';
const $ = id => document.getElementById(id);
const audio = $('audio');
const paths = {
  share:'M9 8l6-6 6 6M15 2v13M6 9H3v12h18v-9',
  prev:'M5 5v14M19 5 8 12l11 7Z', next:'M19 5v14M5 5l11 7-11 7Z',
  play:'M6 4v16l14-8Z', pause:'M6 4h4v16H6zM14 4h4v16h-4z',
  back:'M7 2 3 6l4 4M3 6h10a8 8 0 1 1-8 10',
  forward:'M17 2l4 4-4 4m4-4H11a8 8 0 1 0 8 10',
  speed:'M3 18a10 10 0 1 1 18 0M12 14l5-6M5 12h1M12 6v1M8 8l1 1',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  list:'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
  book:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
  sound:'M4 10v5M9 5v14M15 8v9M20 4v16'
};
function icon(name) {
  const fill = ['play','pause','prev','next'].includes(name) ? 'currentColor' : 'none';
  const label = ['back','forward'].includes(name)
    ? '<text x="12" y="17" font-size="8" text-anchor="middle" stroke="none" fill="currentColor" font-weight="600">15</text>' : '';
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/>${label}</svg>`;
}
document.querySelectorAll('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
const pad = n => String(n).padStart(2,'0');
const clock = s => Math.floor(s / 60)+':'+pad(Math.floor(s % 60));
let tracks, index = 0, resume = 0, rows, saved = {};
try { saved = JSON.parse(localStorage.getItem('lien-am')) || {}; } catch {}
const rate = $('rate');
if ([...rate.options].some(o => o.value === saved.speed)) rate.value = saved.speed;
$('auto').checked = saved.auto !== false;
function save() {
  if (!tracks) return;
  const position = audio.ended ? 0 : (audio.readyState ? audio.currentTime : resume);
  try {
    localStorage.setItem('lien-am',JSON.stringify({index,position,speed:rate.value,auto:$('auto').checked}));
  } catch {}
}
function speed() {
  $('rateLabel').textContent = rate.selectedOptions[0].text;
  audio.defaultPlaybackRate = audio.playbackRate = Number(rate.value);
}
rate.onchange = () => { speed(); save(); };
$('auto').onchange = save;
function progress(t) {
  const seek = $('seek');
  seek.value = t;
  seek.style.setProperty('--pos',100 * t / Number(seek.max)+'%');
  $('elapsed').textContent = clock(t);
  seek.setAttribute('aria-valuetext', clock(t)+' / '+clock(Number(seek.max)));
}
function playing() {
  if (!rows) return;
  const paused = audio.paused;
  $('play').innerHTML = icon(paused ? 'play' : 'pause');
  $('play').setAttribute('aria-label',paused ? 'Phát' : 'Tạm dừng');
  rows[index].lastElementChild.innerHTML = icon(paused ? 'play' : 'pause');
}
async function play() {
  if (audio.error) audio.load();
  $('status').textContent = '';
  try { await audio.play(); }
  catch (e) {
    if (e.name !== 'AbortError') $('status').textContent = 'Chưa phát được. Hãy kiểm tra kết nối và nhấn Phát.';
  }
}
function select(i, start = false, time = 0) {
  if (!tracks?.[i]) return;
  const old = rows[index];
  old.removeAttribute('aria-current');
  old.firstElementChild.textContent = pad(index+1);
  old.lastElementChild.innerHTML = icon('play');
  index = i;
  const {title,seconds} = tracks[i];
  const name = 'Chương '+(i+1);
  const url = 'tracks/'+pad(i+1)+'.mp3';
  $('number').textContent = name;
  $('current').textContent = title;
  $('download').href = url;
  $('prev').disabled = !i;
  $('more').hidden = $('next').disabled = i === tracks.length-1;
  $('status').textContent = '';
  $('duration').textContent = clock(seconds);
  $('seek').max = seconds;
  resume = time >= 0 && time < seconds ? Number(time) : 0;
  audio.src = url;
  if (resume) audio.currentTime = resume;
  speed();
  progress(resume);
  rows[i].setAttribute('aria-current','true');
  rows[i].firstElementChild.innerHTML = icon('sound');
  playing();
  save();
  if (start) play();
  if (!$('reader').hidden) showText(i);
  if ('mediaSession' in navigator && 'MediaMetadata' in window) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title:name+' · '+title,artist:'Hàm Ngư Lão Bạch',album:document.title,
      artwork:[{src:'cover.webp',sizes:'900x900',type:'image/webp'}]
    });
  }
}
function seek(t) {
  if (!tracks) return;
  resume = Math.min(tracks[index].seconds, Math.max(0,t));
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
audio.onplay = playing;
audio.onpause = () => { playing(); save(); };
audio.onplaying = () => $('status').textContent = '';
audio.onwaiting = () => { if (!audio.paused) $('status').textContent = 'Đang tải âm thanh…'; };
audio.onerror = () => $('status').textContent = 'Không tải được âm thanh. Nhấn Phát để thử lại.';
audio.onended = () => {
  if ($('auto').checked && tracks[index+1]) select(index+1,true);
  else {
    $('status').textContent = tracks[index+1] ? 'Đã hết chương.' : 'Bạn đã nghe hết '+tracks.length+' chương.';
    save();
  }
};
window.addEventListener('pagehide',save);
$('play').onclick = () => audio.paused ? play() : audio.pause();
$('seek').oninput = event => seek(+event.target.value);
$('back').onclick = () => seek(audio.currentTime-15);
$('forward').onclick = () => seek(audio.currentTime+15);
$('next').onclick = () => select(index+1,true);
$('prev').onclick = () => select(index-1,true);
if ('mediaSession' in navigator) {
  for (const [action,fn] of Object.entries({play,pause:()=>audio.pause(),previoustrack:$('prev').onclick,
    nexttrack:$('next').onclick,seekbackward:$('back').onclick,seekforward:$('forward').onclick,seekto:e=>seek(e.seekTime)})) {
    try { navigator.mediaSession.setActionHandler(action, fn); } catch {}
  }
}

async function showText(i) {
  $('heading').textContent = 'Chương '+(i+1)+' · '+tracks[i].title;
  $('prose').textContent = 'Đang tải chương…';
  try {
    const r = await fetch('chapters/'+pad(i+1)+'.txt');
    if (!r.ok) throw Error();
    const body = await r.text();
    if (index === i) $('prose').textContent = body.trim().replace(/\r?\n/g,'\n\n');
  } catch {
    if (index === i) $('prose').textContent = 'Không tải được chương. Nhấn Đọc truyện để thử lại.';
  }
}
function tab(read) {
  if (!tracks) return;
  $('catalog').hidden = read;
  $('reader').hidden = !read;
  $('listTab').setAttribute('aria-pressed',String(!read));
  $('readTab').setAttribute('aria-pressed',String(read));
  if (read) showText(index);
}
$('listTab').onclick = () => tab(false);
$('readTab').onclick = () => tab(true);
$('more').onclick = () => {
  select(index+1,!audio.paused);
  $('reader').scrollIntoView();
};
$('share').onclick = () => {
  if (!tracks) return;
  const t = Math.floor(audio.currentTime || resume);
  const link = new URL(location.pathname,location.origin);
  link.searchParams.set('chuong',index+1);
  link.searchParams.set('t',t);
  $('shareInfo').textContent = 'Chương '+(index+1)+' · '+clock(t);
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
async function init() {
  const response = await fetch('playlist.json');
  if (!response.ok) throw Error();
  tracks = await response.json();
  rows = tracks.map(({title,seconds},i) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.innerHTML = `<span class="num">${pad(i+1)}</span><span></span><span class="stamp">${clock(seconds)}</span><span>${icon('play')}</span>`;
    btn.children[1].textContent = title;
    btn.setAttribute('aria-label','Chương '+(i+1)+' · '+title);
    btn.onclick = () => i === index ? $('play').click() : select(i,true);
    li.append(btn);
    $('chapters').append(li);
    return btn;
  });
  const minutes = Math.round(tracks.reduce((s,c)=>s+c.seconds,0)/60);
  $('summary').textContent = tracks.length+' chương · '+Math.floor(minutes/60)+' giờ '+minutes%60+' phút';
  const query = new URLSearchParams(location.search);
  const shared = Number(query.get('chuong')) - 1;
  if (tracks[shared]) {
    select(shared,false,Number(query.get('t')));
    history.replaceState(null,'',location.pathname);
  } else select(tracks[saved.index] ? saved.index : 0,false,saved.position || 0);
  $('play').disabled = false;
}
init().catch(() => $('status').textContent = 'Không tải được danh sách chương. Hãy tải lại trang.');
