{
const $ = s => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasG = !!window.gsap;
const anim = hasG && !reduce; // tắt toàn bộ chuyển động GSAP khi người dùng chọn giảm chuyển động
const plugins = [window.ScrollTrigger, window.Flip, window.MorphSVGPlugin, window.SplitText].filter(Boolean);
if (hasG && plugins.length) gsap.registerPlugin(...plugins);
const MAX = 30;

// ---------- tên người nhận / người gửi ----------
const clean = raw => String(raw ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX);
const hex = s => [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, '0')).join('');
const unhex = h => { try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array((h.match(/../g) || []).map(x => parseInt(x, 16)))); } catch { return ''; } };
function parseRecipient(href) {
  let u; try { u = new URL(href); } catch { return { to: '', from: '' }; }
  let to = u.searchParams.get('to'), from = u.searchParams.get('from');
  const m = u.hash.match(/^#c-([0-9a-f]*)(?:-([0-9a-f]*))?$/i);
  if (m) { to = unhex(m[1]); from = unhex(m[2] || ''); }
  return { to: clean(to), from: clean(from) };
}

// Bốc ngẫu nhiên không lặp cho tới khi dùng hết kho, và không trùng với lần ngay trước.
function pick(n, used, last = -1) {
  if (used.size >= n) used.clear();
  let i, guard = 0;
  do { i = Math.floor(Math.random() * n); } while ((used.has(i) || (i === last && n > 1)) && ++guard < 500);
  used.add(i); return i;
}

console.assert(parseRecipient('https://x.y/?to=').to === '', 'tên rỗng');
console.assert(parseRecipient('https://x.y/?to=' + 'a'.repeat(50)).to.length === MAX, 'tên dài');
console.assert(!/[<>]/.test(parseRecipient('https://x.y/?to=%3Cscript%3E').to), 'chặn thẻ');
console.assert(parseRecipient('https://x.y/#c-' + hex('Ngọc Ánh')).to === 'Ngọc Ánh', 'hash hex');
{ const u = new Set(); let last = -1, ok = true, seen = new Set();
  for (let k = 0; k < 200; k++) { const i = pick(5, u, last); if (i === last) ok = false; if (k < 5) seen.add(i); last = i; }
  console.assert(ok && seen.size === 5, 'pick không lặp'); }

const { to, from } = parseRecipient(location.href);
document.querySelectorAll('[data-to]').forEach(e => e.textContent = to || 'Bé Ngoan');
document.querySelectorAll('[data-from]').forEach(e => e.textContent = from || 'HungryKhang');

const STAR = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.6 6.6L21 9.3l-5 4.4 1.6 6.8L12 16.9 6.4 20.5 8 13.7 3 9.3l6.4-.7z"/></svg>';
$('#wishes').innerHTML = [
  'Sức khoẻ dồi dào, ngủ đủ giấc, ăn ngon mà chẳng phải lo cân nặng.',
  'Bình an trong lòng, và dịu dàng hơn với chính mình.',
  'Có người để thương, và được thương lại nhiều hơn thế.',
  'Một năm 2027 có nhiều lý do để cười hơn là để lo.',
].map(t => `<li>${STAR}<span>${t}</span></li>`).join('');

// ---------- nhạc: mỗi lần mở bốc 1 bài, đoạn 30 giây phát lặp lại ----------
const SONGS = window.SONGS;
let si = Math.floor(Math.random() * SONGS.length), fails = 0;
const au = new Audio(); au.preload = 'none'; au.loop = true; // preload none: tải khi người xem chạm phong bì, khỏi tốn ~1 MB lúc chưa mở
const music = $('#music'), vin = $('.vinyl');
$('#tracks').innerHTML = SONGS.map((s, i) => `<li><button type="button" data-i="${i}"><span class="n">${i + 1}</span><span>${s.name}</span><span class="a">${s.by}</span></button></li>`).join('');
function load(i) {
  si = (i + SONGS.length) % SONGS.length;
  const s = SONGS[si];
  au.src = s.src;
  $('#songName').textContent = s.name; $('#songBy').textContent = s.by;
  $('#cover').src = $('#label').src = s.art; $('#cover').alt = `Bìa album ${s.name}`;
  $('#fullLink').href = s.link;
  document.querySelectorAll('#tracks button').forEach(b => b.setAttribute('aria-current', +b.dataset.i === si));
  $('#bar').style.width = '0';
}
let wantPlay = false;
function play() { wantPlay = true; music.classList.add('out'); const p = au.play(); p && p.catch(() => { music.classList.remove('playing'); vin.classList.remove('spinning'); }); }
const goSong = i => { load(i); play(); };
const pickSong = i => { fails = 0; goSong(i); };
// ---------- thống kê lượt xem & tương tác (cục bộ + Google Sheet nếu có) ----------
const STATS_KEY = 'christmas_stats_2026';
const SHEET_URL_KEY = 'christmas_sheet_url';
const getSheetUrl = () => {
  try {
    const saved = localStorage.getItem(SHEET_URL_KEY) || '';
    if (/^https:\/\/script\.google\.com\//.test(saved)) return saved;
  } catch {}
  return typeof SHEET_URL !== 'undefined' ? SHEET_URL : '';
};
function dayKey(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function deviceInfo() {
  const ua = navigator.userAgent || '';
  const isMob = /Mobi|Android|iPhone|iPod/i.test(ua) || (innerWidth < 768 && /Mobile|Touch/i.test(ua));
  const isTab = !isMob && /iPad|Tablet/i.test(ua);
  const dev = isMob ? 'Điện thoại' : isTab ? 'Tablet' : 'Máy tính';
  const app = /FBAN|FBAV/i.test(ua) ? 'Facebook' : /Zalo/i.test(ua) ? 'Zalo' : /Instagram/i.test(ua) ? 'Instagram' : /Safari/i.test(ua) && !/Chrome|CriOS/i.test(ua) ? 'Safari' : /Chrome|CriOS/i.test(ua) ? 'Chrome' : '';
  return app ? `${dev} · ${app}` : dev;
}
// mã máy ngẫu nhiên: máy chủ dùng để giới hạn lời chúc/sự kiện theo từng máy (không định danh người dùng)
let cidMem = '';
function cid() {
  try { let v = localStorage.getItem('christmas_cid'); if (!v) { v = crypto.randomUUID(); localStorage.setItem('christmas_cid', v); } return v; }
  catch { return cidMem || (cidMem = (window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now())); }
}
function logStat(ev, detail = '') {
  const now = new Date(), dk = dayKey(now), rec = to || 'Bé Ngoan';
  try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
    const st = {
      counts: raw.counts && typeof raw.counts === 'object' ? raw.counts : { view: 0, open: 0, play: 0, globe: 0, wipe: 0, tree: 0, game: 0 },
      daily: raw.daily && typeof raw.daily === 'object' ? raw.daily : {},
      recipients: raw.recipients && typeof raw.recipients === 'object' ? raw.recipients : {},
      events: Array.isArray(raw.events) ? raw.events : []
    };
    if (ev !== 'wish') st.counts[ev] = (Number(st.counts[ev]) || 0) + 1;
    if (!st.daily[dk]) st.daily[dk] = { views: 0, interactions: 0, wishes: 0 };
    if (ev === 'view') { st.daily[dk].views++; st.recipients[rec] = (Number(st.recipients[rec]) || 0) + 1; }
    else if (ev === 'wish') st.daily[dk].wishes++;
    else st.daily[dk].interactions++;
    st.events.unshift({ time: now.toISOString(), event: ev, detail: String(detail || '').slice(0, 80), to: rec });
    st.events = st.events.slice(0, 200);
    localStorage.setItem(STATS_KEY, JSON.stringify(st));
  } catch {}
  const url = getSheetUrl();
  if (url && ev !== 'wish' && !/^(localhost|127\.)/.test(location.hostname)) { // chạy thử trên máy: không ghi vào số liệu thật
    fetch(url, { method: 'POST', keepalive: true, body: JSON.stringify({ type: 'event', event: ev, detail: String(detail || '').slice(0, 80), to: rec, cid: cid() }) }).catch(() => {});
  }
}
let lastTrackedSong = -1;
au.addEventListener('playing', () => { fails = 0; music.classList.add('playing', 'out'); vin.classList.add('spinning'); $('#toggle').setAttribute('aria-label', 'Tạm dừng'); if (lastTrackedSong !== si) { lastTrackedSong = si; logStat('play', SONGS[si]?.name || ''); } });
au.addEventListener('pause', () => { music.classList.remove('playing'); vin.classList.remove('spinning'); $('#toggle').setAttribute('aria-label', 'Phát nhạc'); });
au.addEventListener('timeupdate', () => { $('#bar').style.width = (au.currentTime / (au.duration || 30) * 100) + '%'; });
// Bài lỗi thì bỏ qua, tối đa một vòng, rồi báo cho người xem.
au.addEventListener('error', () => { if (!wantPlay) return; if (++fails < SONGS.length) goSong(si + 1); else $('#songName').textContent = 'Không phát được nhạc trên thiết bị này'; });
$('#toggle').addEventListener('click', () => au.paused ? play() : au.pause());
$('#nextSong').addEventListener('click', () => pickSong(si + 1));
$('#prevSong').addEventListener('click', () => pickSong(si - 1));
$('#tracks').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pickSong(+b.dataset.i); });
load(si);

// ---------- tạm dừng mọi hiệu ứng lặp vô hạn khi phần đó nằm ngoài màn hình ----------
// CSS: .band/#hero không có .onscreen thì animation dừng. GSAP: các tween lặp đăng ký qua loopTween.
const loopTweens = new Map();
function loopTween(sel, tw) {
  const el = $(sel); if (!el) return tw;
  if (!loopTweens.has(el)) loopTweens.set(el, []);
  loopTweens.get(el).push(tw); tw.paused(!el.classList.contains('onscreen')); return tw;
}
const onscreenIO = new IntersectionObserver(es => es.forEach(e => {
  e.target.classList.toggle('onscreen', e.isIntersecting);
  (loopTweens.get(e.target) || []).forEach(t => t.paused(!e.isIntersecting));
}), { rootMargin: '120px 0px' });
document.querySelectorAll('#hero, #page section.band').forEach(s => onscreenIO.observe(s));

// ---------- tuyết, đổi hướng theo con trỏ ----------
const cv = $('#snow'), cx = cv.getContext('2d');
let W, H, flakes = [], wind = 0, windTo = 0;
// điện thoại: tuyết vẽ 1x, đỡ 4 lần số điểm ảnh
function size() { const d = innerWidth < 700 ? 1 : Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); }
function frame() {
  wind += (windTo - wind) * .02;
  cx.clearRect(0, 0, W, H); cx.fillStyle = '#fff';
  for (const f of flakes) {
    f.w += .015; f.y += f.s; f.x += Math.sin(f.w) * .4 + wind * f.s;
    if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
    if (f.x > W + 5) f.x = -5; else if (f.x < -5) f.x = W + 5;
    cx.globalAlpha = f.a; cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 7); cx.fill();
  }
  cx.globalAlpha = 1;
  requestAnimationFrame(frame);
}
if (!reduce) {
  size(); addEventListener('resize', size);
  addEventListener('pointermove', e => { windTo = (e.clientX / W - .5) * 3; });
  const n = innerWidth < 600 ? 45 : 130;
  for (let i = 0; i < n; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: .8 + Math.random() * 2.4, s: .3 + Math.random() * 1, w: Math.random() * 6, a: .35 + Math.random() * .55 });
  frame();
}

// ---------- mở thư: tấm giấy phóng to thành cả trang (Flip) ----------
const body = document.body, intro = $('#intro'), page = $('#page');
let opened = false, built = false;
function openLetter() {
  if (opened) return; opened = true;
  logStat('open', to || 'Bé Ngoan');
  play(); // gọi ngay trong cú chạm để trình duyệt cho phát nhạc
  try { rideAC = new (window.AudioContext || window.webkitAudioContext)(); loadRideAudio(); } catch {} // tạo trong cú chạm thì mới được phát tiếng xe
  body.classList.add('open');
  if (!anim) return finishOpen();
  setTimeout(prebuild, 150); // việc nặng làm lúc nắp đang mở (trình duyệt rảnh), không dồn vào lúc giấy thư phóng to
  setTimeout(unfold, 1800);
}
function unfold() {
  if (!window.Flip) return finishOpen();
  const r = $('#peek').getBoundingClientRect(), u = document.createElement('div');
  u.className = 'unfold';
  Object.assign(u.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  body.append(u);
  const state = Flip.getState(u);
  u.removeAttribute('style'); u.classList.add('full');
  Flip.from(state, { duration: .9, ease: 'power3.inOut', onComplete() {
    finishOpen();
    gsap.to(u, { opacity: 0, duration: .9, delay: .1, onComplete: () => u.remove() });
  } });
}
// chia 2 nhịp: tính bố cục trước, dựng hiệu ứng ở nhịp sau, để không nhịp nào đứng hình quá lâu
function prebuild() { if (built) return; built = true; body.classList.add('prebuilt'); document.body.offsetHeight; setTimeout(build, 60); }
let rode = false;
function finishOpen() {
  intro.hidden = true; body.classList.remove('locked'); page.inert = false;
  scrollTo(0, 0);
  if (!built) { built = true; build(); }
  if (anim) { heroIn(); window.ScrollTrigger && ScrollTrigger.refresh(); }
  if (!rode) { rode = true; santaRide(); }
  $('#title').focus({ preventScroll: true });
}
$('#env').addEventListener('click', openLetter);
// vừa chạm/rê vào phong bì là bắt đầu tải nhạc, để lúc thư mở nhạc đã sẵn (preload='none' cho lượt tải đầu nhẹ)
['pointerenter', 'pointerdown', 'focus'].forEach(ev => $('#env').addEventListener(ev, () => { if (au.preload === 'none') au.preload = 'auto'; }, { once: true }));

// ---------- âm thanh cho màn ông già Noel: tiếng xe tổng hợp bằng Web Audio, giọng ông đọc bằng giọng đọc của máy ----------
let rideAC = null, rideBufs = {};
// tiếng thật (Pixabay, site/audio): ông cười "ho ho ho", máy xe, xe phóng qua, sang số. Tải ngay khi chạm mở thư.
function loadRideAudio() {
  if (!rideAC) return;
  ['hohoho', 'engine', 'passby', 'gears'].forEach(n => fetch(`audio/${n}.mp3`).then(r => r.arrayBuffer())
    .then(a => new Promise((ok, no) => rideAC.decodeAudioData(a, ok, no))).then(b => { rideBufs[n] = b; }).catch(() => {}));
}
function rideSound(withEngine = true) {
  const ac = rideAC; if (!ac) return null;
  ac.resume && ac.resume();
  const live = [];
  // phát một đoạn tiếng; file chưa tải xong thì bỏ qua lặng lẽ
  const play = (n, { offset = 0, dur, gain = .6, fadeIn = .05, fadeOut = .3, loop = false, loopStart = 0, loopEnd = 0 } = {}) => {
    const buf = rideBufs[n]; if (!buf) return null;
    const src = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime;
    src.buffer = buf; src.loop = loop; if (loop) { src.loopStart = loopStart; src.loopEnd = loopEnd || buf.duration; }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + fadeIn);
    if (dur) { g.gain.setValueAtTime(gain, t + Math.max(fadeIn, dur - fadeOut)); g.gain.linearRampToValueAtTime(0, t + dur); }
    src.connect(g); g.connect(ac.destination); src.start(t, offset, loop ? undefined : dur);
    const h = { src, g, fade(to, tc = .2) { g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(to, ac.currentTime, tc); } };
    live.push(h); return h;
  };
  const noise = (dur, f0, f1, vol) => { // tiếng rít phanh: nhiễu trắng qua lọc dải
    const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const bp = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
    bp.type = 'bandpass'; bp.Q.value = 9; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    n.buffer = b; n.connect(bp); bp.connect(g); g.connect(ac.destination); n.start();
  };
  const horn = () => { // còi "bíp bíp"
    [0, .22].forEach(dt => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + dt;
      o.type = 'square'; o.frequency.value = 440; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.06, t + .02); g.gain.setValueAtTime(.06, t + .14); g.gain.linearRampToValueAtTime(0, t + .17);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .2);
    });
  };
  const engine = withEngine && play('engine', { loop: true, loopStart: .25, loopEnd: 5.5, gain: .55, fadeIn: .3 }); // đoạn máy đều (đo RMS) để lặp
  let stopped = false;
  return {
    horn,
    speed(v) { engine && engine.src.playbackRate.setTargetAtTime(.8 + v * .55, ac.currentTime, .1); }, // máy rít theo tốc độ
    brake() { noise(.6, 3200, 1500, .12); engine && engine.fade(.18, .15); }, // thắng: rít phanh, máy về ga nhỏ
    hoho() { return !!play('hohoho', { gain: .9, fadeIn: .01, fadeOut: .2 }); },
    wheelie() { engine && engine.fade(.7, .1); play('gears', { offset: .2, dur: 1.6, gain: .45 }); play('passby', { dur: 2.8, gain: .8, fadeIn: .01, fadeOut: .8 }); },
    stop() {
      if (stopped) return; stopped = true; const t = ac.currentTime;
      live.forEach(h => { h.fade(0, .15); try { h.src.stop(t + .8); } catch {} });
    },
  };
}
function santaSpeak(text) {
  const ss = window.speechSynthesis; if (!ss || !window.SpeechSynthesisUtterance) return;
  const u = new SpeechSynthesisUtterance(text), vs = ss.getVoices();
  u.voice = vs.find(v => /^vi/i.test(v.lang) && /male|nam/i.test(v.name)) || vs.find(v => /^vi/i.test(v.lang));
  if (!u.voice) return; // máy không có giọng tiếng Việt thì chỉ hiện bóng thoại, tránh giọng Tây đọc tiếng Việt
  u.lang = 'vi-VN'; u.pitch = .55; u.rate = .9; // giọng trầm, chậm cho ra giọng ông già
  ss.cancel(); ss.speak(u);
}
// ---------- ông già Noel chạy xe máy: lượn 2 vòng, thắng gấp, nháy mắt, bốc đầu chạy đi ----------
function santaRide() {
  const ride = $('#ride'), skip = $('#rideSkip');
  if (!ride || !hasG) return;
  const q = s => ride.querySelector(s), mover = q('.mover'), flip = q('.flip'), tilt = q('.tilt');
  const open = q('.head:not(.wink)'), wink = q('.wink'), heads = ride.querySelectorAll('.head'), spark = q('.spark');
  const timers = [], say = $('#rideSay'), who = to || 'Bé Ngoan';
  let tl, track, sfx = null, done = false, vol0 = 1;
  const onKey = e => { if (e.key === 'Escape') end(); };
  function end() {
    if (done) return; done = true;
    tl && tl.kill(); timers.forEach(clearInterval); track && gsap.ticker.remove(track);
    sfx && sfx.stop(); window.speechSynthesis && speechSynthesis.cancel(); au.volume = vol0;
    gsap.killTweensOf(ride.querySelectorAll('*')); ride.remove(); skip.remove(); removeEventListener('keydown', onKey);
  }
  // chờ đủ ảnh mới chạy; thiếu ảnh nào thì bỏ hẳn màn này, thiệp vẫn dùng bình thường
  Promise.all([...ride.querySelectorAll('img')].map(i => i.decode())).then(start, end);
  function start() {
    if (done) return;
    ride.hidden = false; skip.hidden = false;
    skip.addEventListener('click', end); addEventListener('keydown', onKey);
    vol0 = au.volume; au.volume = Math.min(vol0, .35); // nhạc nhỏ lại cho nghe tiếng ông (iOS bỏ qua volume, chấp nhận)
    // bóng lời thoại bám trên đầu ông; tên người nhận chỉ qua textContent
    const talk = (parts, hold = 1.8) => {
      sayOn = true; sayW = 0; // đo lại kích thước ở lần đặt kế tiếp
      say.replaceChildren(...parts.map((p, i) => { if (i % 2) { const b = document.createElement('b'); b.textContent = p; return b; } return document.createTextNode(p); }));
      gsap.killTweensOf(say, 'opacity,scale');
      gsap.fromTo(say, { opacity: 0, scale: .4 }, { opacity: 1, scale: 1, duration: .35, ease: 'back.out(2.5)' });
      gsap.to(say, { opacity: 0, scale: .8, duration: .25, delay: hold, onComplete: () => { sayOn = false; } });
    };
    let sayOn = false, sayW = 0, sayH = 0;
    const placeSay = () => {
      if (!sayOn) return; if (!sayW) { sayW = say.offsetWidth; sayH = say.offsetHeight; } // đọc kích thước một lần mỗi câu, không phải mỗi khung hình
      const s = gsap.getProperty(mover, 'scale') || 1, mx = gsap.getProperty(mover, 'x'), my = gsap.getProperty(mover, 'y');
      const bw = sayW, bh = sayH, hx = mx + rw * s * (dir > 0 ? .62 : .38); // ngay trên đầu ông
      const x = gsap.utils.clamp(8, W - bw - 8, hx - bw / 2);
      const tail = Math.round(gsap.utils.clamp(18, bw - 18, hx - x)) + 'px'; if (tail !== say.dataset.tail) say.style.setProperty('--tail', say.dataset.tail = tail); // chỉ ghi khi đổi, tránh tính lại style mỗi khung hình
      gsap.set(say, { x, y: Math.max(8, my - bh - 6), transformOrigin: `${hx - x}px 100%` });
    };
    // ông lên tiếng: có file "ho ho ho, Merry Christmas" thì bóng thoại chạy theo từng đoạn tiếng; không có thì đọc câu tiếng Việt
    let voiced = false;
    const voice = () => {
      voiced = !!(sfx && sfx.hoho());
      if (voiced) talk(['Hô hô hô!'], 1.55);
      else { talk(['Hô hô hô! Giáng sinh an lành nha, ', who, '!'], 2.6); santaSpeak(`Hô hô hô! Giáng sinh an lành nha, ${who}!`); }
    };
    let dir = 1;
    const W = innerWidth, H = innerHeight, rw = mover.offsetWidth, rh = mover.offsetHeight, mid = (W - rw) / 2;
    const blink = t => t.set(open, { opacity: 0 }).set(wink, { opacity: 1 }, '<').set(open, { opacity: 1 }, '+=.45').set(wink, { opacity: 0 }, '<');
    if (!anim) { // giảm chuyển động: đứng yên giữa màn hình, nháy mắt một lần rồi mờ đi
      gsap.set(mover, { x: mid, y: (H - rh) / 2 });
      placeSay(); sfx = rideSound(false); voice(); // xe đứng yên: không nổ máy
      if (voiced) gsap.delayedCall(1.85, () => !done && talk(['Merry Christmas, ', who, '!'], 1.5));
      tl = gsap.timeline({ onComplete: end, delay: .6 }); blink(tl); tl.to(ride, { opacity: 0, duration: .4 }, '+=3');
      return;
    }
    // 2 lượt chạy ngang, mỗi lượt đi hết ra ngoài khung hình rồi mới quay đầu vào lại; sau đó vào giữa thắng xe
    const off = rw * 1.25, a = Math.min(H * .16, 150), cy = H * .52 - rh / 2, w8 = a * .25;
    const yA = cy + a * .6, yB = cy - a * .6, yC = cy + a * .4;
    const path = [{ x: W * .3, y: yA - w8 }, { x: W * .7, y: yA + w8 }, { x: W + off, y: yA },        // lượt 1: trái -> phải, ra hẳn mép phải
                  { x: W + off * 1.15, y: (yA + yB) / 2 }, { x: W + off, y: yB },                    // quay đầu ngoài khung
                  { x: W * .7, y: yB + w8 }, { x: W * .3, y: yB - w8 }, { x: -off, y: yB },         // lượt 2: phải -> trái, ra hẳn mép trái
                  { x: -off * 1.15, y: (yB + yC) / 2 }, { x: -off, y: yC },                          // quay đầu ngoài khung
                  { x: mid - rw * .35, y: yC }];                                                     // vào giữa màn hình
    const T = 8.4; // tổng thời gian lượn (giây): chạy thong thả
    let px = -off, rot = 0, vS = .3;
    gsap.set(mover, { x: px, y: yA });
    const wheels = ride.querySelectorAll('.wb,.wf'), circ = Math.PI * rw * .275; // bánh xe rộng ~27,5% khung
    track = () => { // bánh quay theo quãng đường, đổi hướng thì lật xe, lên cao (xa) thì nhỏ lại
      const x = gsap.getProperty(mover, 'x'), y = gsap.getProperty(mover, 'y'), dx = x - px; px = x;
      if (Math.abs(dx) > .4 && Math.sign(dx) !== dir) { dir = Math.sign(dx); gsap.to(flip, { scaleX: dir, duration: .25, ease: 'power2.out' }); }
      rot += Math.abs(dx) / circ * 360; gsap.set(wheels, { rotate: rot });
      gsap.set(mover, { scale: .8 + .2 * gsap.utils.clamp(0, 1, (y - cy + a) / (2 * a)) });
      if (sfx) { const v = gsap.utils.clamp(0, 1, Math.abs(dx) / (rw * .045)); vS += (v - vS) * .1; sfx.speed(vS); } // tiếng máy theo tốc độ
      placeSay();
    };
    sfx = rideSound();
    gsap.ticker.add(track);
    const puff = (n = 1) => {
      for (let i = 0; i < n; i++) {
        const s = gsap.getProperty(mover, 'scale'), x = px + (dir > 0 ? .02 : .86) * rw * s, y = gsap.getProperty(mover, 'y') + rh * .7 * s;
        const p = new Image(); p.src = `img/fx-puff-${1 + (Math.random() * 2 | 0)}.webp`; p.className = 'puff'; p.alt = ''; ride.append(p);
        gsap.fromTo(p, { x, y, scale: .35, opacity: .95, rotationY: dir > 0 ? 0 : 180 },
          { x: x - dir * (40 + i * 28), y: y - 14 - Math.random() * 18, scale: 1, opacity: 0, duration: .9, ease: 'power1.out', onComplete: () => p.remove() });
      }
    };
    const bob = [gsap.to(tilt, { y: -3, duration: .16, yoyo: true, repeat: -1, ease: 'sine.inOut' }),
      gsap.to(q('.sack'), { rotate: 4, duration: .4, yoyo: true, repeat: -1, ease: 'sine.inOut' }),
      gsap.fromTo(q('.pom'), { rotate: -10 }, { rotate: 12, duration: .32, yoyo: true, repeat: -1, ease: 'sine.inOut' })];
    timers.push(setInterval(puff, 420));
    const skid = new Image(); skid.src = 'img/fx-skid.webp'; skid.className = 'skid'; skid.alt = ''; ride.append(skid);
    tl = gsap.timeline({ onComplete: end });
    tl.call(() => { sfx && sfx.horn(); talk(['Bíp bíp! ', 'Ông Noel', ' tới đây!'], 1.8); }, null, T * .1)
      .call(() => talk(['Tránh đường nào, quà đang giao gấp!'], 1.8), null, T * .5)
      .to(mover, { duration: T, ease: 'none', motionPath: { path, curviness: 1.1 } }, 0)
      // thắng gấp: chúi về trước quanh bánh trước, vệt thắng + bụi
      .call(() => { clearInterval(timers[0]); bob[0].pause(); gsap.set(tilt, { y: 0 }); puff(2); sfx && sfx.brake();
        const s = gsap.getProperty(mover, 'scale');
        gsap.fromTo(skid, { x: mid + rw * .5 * s, y: gsap.getProperty(mover, 'y') + rh * .93 * s, opacity: .85 }, { opacity: 0, duration: 1.6, delay: .5 }); })
      .to(mover, { x: mid, duration: .6, ease: 'power3.out' })
      .to(tilt, { rotate: 7, transformOrigin: '86% 100%', duration: .22, ease: 'power2.out' }, '<')
      .to(q('.rider'), { rotate: 6, duration: .22, ease: 'power2.out' }, '<')
      .to([tilt, q('.rider')], { rotate: 0, duration: .55, ease: 'elastic.out(1,.45)' }, '-=.3')
      // nháy mắt
      .to(heads, { rotate: -7, duration: .25, ease: 'power2.out' }, '+=.05')
      .call(voice, null, '<')
      .call(() => voiced && talk(['Merry Christmas, ', who, '!'], 1.5), null, '<+=1.85'); // bóng thoại đổi chữ đúng lúc tiếng "Merry Christmas" cất lên
    blink(tl);
    tl.fromTo(spark, { opacity: 0, scale: .3 }, { opacity: 1, scale: 1, duration: .25, ease: 'back.out(3)' }, '-=.45')
      .to(spark, { opacity: 0, duration: .2 }, '+=.25')
      .to(heads, { rotate: 0, duration: .25 }, '<')
      // bốc đầu: xoay quanh bánh sau rồi phóng ra mép phải
      .call(() => { puff(3); bob[0].resume(); timers.push(setInterval(puff, 110)); sfx && sfx.wheelie(); talk(['Đi giao quà tiếp đây, bye bye!'], 1.3); }, null, '+=2')
      .to(tilt, { rotate: -22, transformOrigin: '30.1% 100%', duration: .35, ease: 'power2.out' })
      .to(tilt, { rotate: -15, duration: .3, yoyo: true, repeat: 1, ease: 'sine.inOut' })
      .to(mover, { x: W + rw * .3, duration: 1.1, ease: 'power2.in' }, '<-.15');
  }
}

// ---------- hiệu ứng trên trang (chỉ dựng một lần, sau khi mở thư) ----------
let split;
function heroIn() {
  const tl = gsap.timeline();
  tl.from('.eyebrow', { y: 20, opacity: 0, duration: .7 });
  if (split && split.words && split.words.length) {
    tl.from(split.words, { yPercent: 110, opacity: 0, rotate: 4, stagger: .14, duration: 1, ease: 'power3.out' }, '-=.3');
  } else {
    tl.from('#title', { y: 24, opacity: 0, duration: .9, ease: 'power3.out' }, '-=.3');
  }
  tl.from('.sub, .scrollcue', { y: 24, opacity: 0, stagger: .15, duration: .8 }, '-=.5')
    .from('.orn', { scale: 0, opacity: 0, rotate: -30, stagger: .1, duration: 1, ease: 'back.out(1.7)' }, '-=1.2');
}
function build() {
  buildFlight(); setupTree(); // có nhánh riêng cho giảm chuyển động
  if (!anim) return;
  // tách chữ sau khi phông Great Vibes tải xong, kẻo đo sai bề rộng chữ; heroIn có nhánh dự phòng nếu chưa kịp
  if (window.SplitText) document.fonts.ready.then(() => { split = new SplitText('#title', { type: 'words' }); });
  // đồ trang trí: lơ lửng tại chỗ + trôi lệch tầng khi cuộn
  gsap.utils.toArray('.orn').forEach((o, i) => {
    loopTween('#hero', gsap.to(o, { rotate: i % 2 ? 6 : -6, duration: 2.6 + i * .4, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 2 })); // chỉ xoay: đổi scale bắt máy vẽ lại cả bóng đổ mỗi khung hình // chờ heroIn xong để không giành scale/rotate
    if (window.ScrollTrigger) {
      gsap.to(o, { y: +o.dataset.speed, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });
    }
  });
  if (window.ScrollTrigger) {
    gsap.to('.herotext', { y: 120, opacity: .2, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });
  }
  // biểu tượng đổi hình: bông tuyết → cây thông → ngôi sao → trái tim → bông tuyết
  if (window.MorphSVGPlugin) {
    const mt = loopTween('#hero', gsap.timeline({ repeat: -1 }));
    ['#shTree', '#shStar', '#shHeart', '#shFlake'].forEach(s => mt.to('#morph', { morphSVG: s, duration: .9, ease: 'power2.inOut' }, '+=1.1'));
  }
  // các khối hiện dần khi cuộn tới
  if (window.ScrollTrigger) {
    gsap.utils.toArray('.rv').forEach(el => gsap.from(el, { y: 40, opacity: 0, duration: .9, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 90%' } }));
    gsap.from('.box', { y: 60, opacity: 0, stagger: .15, duration: .9, ease: 'back.out(1.4)', clearProps: 'opacity,transform', scrollTrigger: { trigger: '#boxes', start: 'top 85%' } }); // trả lại cho class .dim
    gsap.from('.globe', { scale: .8, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '#globe', start: 'top 75%' } });
    ScrollTrigger.refresh();
    // ảnh tải xong làm trang cao thêm: đo lại mốc cuộn, gộp các lần đổi trong 200ms
    const re = gsap.delayedCall(.2, () => ScrollTrigger.refresh()).pause();
    new ResizeObserver(() => { if (!body.classList.contains('locked')) re.restart(true); }).observe(page);
  }
}

// ---------- quả cầu tuyết ----------
const gc = $('#globeSnow'), gx = gc.getContext('2d');
let gw = 0, gp = [], sp = [], shapeIdx = 0;
const SP_COUNT = 290, GP_COUNT = 190;
const lerp = (a, b, t) => a + (b - a) * t;
function sampleSeg(pts, ax, ay, bx, by, n, c, r = 1.6) {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : .5;
    pts.push({ x: lerp(ax, bx, t), y: lerp(ay, by, t), c, r });
  }
}
function padShape(pts, n) {
  const out = pts.slice(0, n);
  while (out.length < n) {
    const src = pts[out.length % pts.length];
    out.push({ x: src.x + (Math.random() - .5) * .003, y: src.y + (Math.random() - .5) * .003, c: src.c, r: src.r });
  }
  return out;
}
function buildTree(n) {
  const pts = [];
  // ngôi sao đỉnh cây
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2, rad = i % 2 ? .014 : .034;
    pts.push({ x: .5 + Math.cos(a) * rad, y: .165 + Math.sin(a) * rad, c: '#fbe3a4', r: i % 2 ? 1.5 : 2.2 });
  }
  // 3 tầng tán thông (viền rõ nét hơn)
  const tiers = [
    { top: .20, bot: .36, hw: .10, count: 56 },
    { top: .31, bot: .50, hw: .17, count: 82 },
    { top: .44, bot: .66, hw: .24, count: 108 },
  ];
  for (const tr of tiers) {
    for (let i = 0; i < tr.count; i++) {
      const row = Math.pow(Math.random(), .65);
      const y = lerp(tr.top, tr.bot, row);
      const span = tr.hw * row;
      const edge = i % 5 < 3 ? (i % 2 ? 1 : -1) * (.9 + Math.random() * .1) : (Math.random() * 2 - 1) * .85;
      const x = .5 + edge * span;
      const isOrn = i % 11 === 0;
      pts.push({
        x, y,
        c: isOrn ? '#ff5c7a' : (i % 4 === 0 ? '#fbe3a4' : (i % 5 === 0 ? '#f2c46b' : '#fff')),
        r: isOrn ? 2.3 : (1.3 + Math.random() * .8),
      });
    }
  }
  // thân cây
  for (let i = 0; i < 28; i++) {
    pts.push({ x: .48 + Math.random() * .04, y: .66 + Math.random() * .07, c: '#f2c46b', r: 1.5 });
  }
  return padShape(pts, n);
}
function buildFlake(n) {
  const pts = [];
  const cx = .5, cy = .455, arm = .26;
  // vòng tâm lục giác
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(a) * .045, y: cy + Math.sin(a) * .045, c: '#fbe3a4', r: 1.7 });
  }
  // 6 nhánh chính + nhánh phụ đối xứng
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    sampleSeg(pts, cx, cy, cx + dx * arm, cy + dy * arm, 17, '#fff', 1.7);
    pts.push({ x: cx + dx * arm, y: cy + dy * arm, c: '#fbe3a4', r: 2.2 });
    for (const frac of [.44, .72]) {
      const bx = cx + dx * arm * frac, by = cy + dy * arm * frac;
      const len = arm * (frac < .5 ? .34 : .24);
      for (const side of [-1, 1]) {
        const ta = a + side * (Math.PI / 3);
        sampleSeg(pts, bx, by, bx + Math.cos(ta) * len, by + Math.sin(ta) * len, 6, frac > .6 ? '#fbe3a4' : '#fff', 1.45);
      }
    }
  }
  return padShape(pts, n);
}
function buildStar(n) {
  const pts = [];
  const cx = .5, cy = .46, outer = .27, inner = .115;
  const verts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? outer : inner;
    verts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
  }
  for (let i = 0; i < 10; i++) {
    const [ax, ay] = verts[i], [bx, by] = verts[(i + 1) % 10];
    sampleSeg(pts, ax, ay, bx, by, 19, i % 2 ? '#f2c46b' : '#fbe3a4', 1.8);
  }
  // lõi sáng bên trong ngôi sao
  for (let i = 0; i < 100; i++) {
    const a = Math.random() * Math.PI * 2, rad = Math.pow(Math.random(), .7) * inner * .92;
    pts.push({ x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad, c: i % 3 ? '#fff' : '#fbe3a4', r: 1.4 + Math.random() * .8 });
  }
  return padShape(pts, n);
}
function buildHeart(n) {
  const pts = [];
  const cx = .5, cy = .465, sx = .0145, sy = .0145;
  const heartPt = (t, scale = 1) => ({
    x: cx + 16 * Math.pow(Math.sin(t), 3) * sx * scale,
    y: cy - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * sy * scale,
  });
  for (let i = 0; i < 170; i++) {
    const t = (i / 170) * Math.PI * 2;
    const p = heartPt(t, 1);
    pts.push({ x: p.x, y: p.y, c: i % 5 === 0 ? '#fbe3a4' : '#ff5c7a', r: i % 4 === 0 ? 2.1 : 1.7 });
  }
  for (let i = 0; i < 120; i++) {
    const t = Math.random() * Math.PI * 2, sc = .32 + Math.random() * .58;
    const p = heartPt(t, sc);
    pts.push({ x: p.x, y: p.y, c: i % 3 === 0 ? '#fff' : (i % 2 ? '#fbe3a4' : '#ff5c7a'), r: 1.3 + Math.random() * .75 });
  }
  return padShape(pts, n);
}
function buildBell(n) {
  const pts = [];
  // vòng ruy-băng trên đỉnh chuông
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    pts.push({ x: .5 + Math.cos(a) * .036, y: .215 + Math.sin(a) * .028, c: i % 3 === 0 ? '#ff5c7a' : '#fbe3a4', r: 1.7 });
  }
  // thân chuông & vành loe
  for (let i = 0; i < 196; i++) {
    const row = i / 195;
    const y = lerp(.245, .625, row);
    const flare = row > .76 ? Math.pow((row - .76) / .24, 1.5) * .09 : 0;
    const hw = .05 + Math.sin(row * Math.PI * .52) * .125 + flare;
    const side = i % 2 ? 1 : -1;
    const fill = i % 4 === 0 ? (Math.random() * 2 - 1) * .85 : side * (.90 + Math.random() * .10);
    pts.push({ x: .5 + fill * hw, y, c: row > .84 ? '#fbe3a4' : (i % 4 === 0 ? '#fff' : '#f2c46b'), r: row > .84 ? 2.0 : 1.6 });
  }
  // viền đáy chuông
  for (let i = 0; i < 44; i++) {
    const t = i / 43;
    pts.push({ x: lerp(.275, .725, t), y: .628 + Math.sin(t * Math.PI) * .018, c: '#fbe3a4', r: 1.8 });
  }
  // quả lắc chuông
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, rad = (i % 3) * .011;
    pts.push({ x: .5 + Math.cos(a) * rad, y: .675 + Math.sin(a) * rad, c: '#fff', r: 1.9 });
  }
  return padShape(pts, n);
}
const SHAPES = [buildTree, buildFlake, buildStar, buildHeart, buildBell].map(fn =>
  fn(SP_COUNT).map(p => ({ ...p, x: .5 + (p.x - .5) * .68, y: .31 + (p.y - .45) * .64 }))
);

function gsize() { const r = gc.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); if (!r.width || Math.round(r.width) === Math.round(gw)) return; gw = r.width; gc.width = gc.height = gw * d; gx.setTransform(d, 0, 0, d, 0, 0); }
function gseed() {
  const fallCount = Math.round(GP_COUNT * .65);
  gp = Array.from({ length: GP_COUNT }, (_, i) => {
    const fall = i < fallCount;
    const x = fall ? .18 + Math.random() * .64 : .14 + Math.random() * .72;
    const f = .78 + Math.sin(x * Math.PI) * .07 + Math.random() * .05;
    return {
      x,
      y: fall ? .08 + Math.random() * (f - .08) : f,
      vx: 0,
      vy: fall ? .0006 + Math.random() * .0012 : 0,
      r: .9 + Math.random() * 1.7,
      a: .55 + Math.random() * .4,
      spd: .0006 + Math.random() * .001,
      fall,
      f,
      ph: Math.random() * Math.PI * 2,
    };
  });
  sp = SHAPES[0].map(t => ({ x: t.x, y: t.y, tx: t.x, ty: t.y, vx: 0, vy: 0, c: t.c, r: t.r, ph: Math.random() * Math.PI * 2 }));
}
function gdraw(now) {
  if (!gw) return;
  const t = now * .001;
  gx.clearRect(0, 0, gw, gw);
  // 1. hạt hình Giáng sinh phát sáng + nhấp nháy
  for (const p of sp) {
    if (!reduce) {
      p.vx = (p.vx + (p.tx - p.x) * .038) * .86;
      p.vy = (p.vy + (p.ty - p.y) * .038) * .86;
      p.x += p.vx; p.y += p.vy;
    }
    gx.globalAlpha = reduce ? .96 : .68 + .32 * Math.sin(t * 2.6 + p.ph);
    gx.fillStyle = p.c;
    gx.shadowColor = p.c;
    gx.shadowBlur = p.r * 4.5;
    gx.beginPath(); gx.arc(p.x * gw, p.y * gw, p.r, 0, 7); gx.fill();
  }
  gx.shadowBlur = 0;
  // chấm lõi sắc nét cho từng hạt hình
  gx.fillStyle = '#fff';
  for (const p of sp) {
    gx.globalAlpha = reduce ? .85 : .62 + .35 * Math.sin(t * 2.6 + p.ph);
    gx.beginPath(); gx.arc(p.x * gw, p.y * gw, p.r * .46, 0, 7); gx.fill();
  }
  // 2. tuyết nền rơi nhẹ liên tục (~65%) & lắng ở ụ tuyết đáy cầu (~35%)
  gx.fillStyle = '#fff';
  for (const p of gp) {
    if (!reduce) {
      p.vy += p.fall ? .000045 + p.spd * .025 : .00011;
      p.vx = p.vx * .985 + Math.sin(t * 1.4 + p.ph) * .00004;
      p.vy *= .985;
      p.x += p.vx; p.y += p.vy;
      if (p.y > p.f) {
        if (p.fall) {
          p.y = .06 + Math.random() * .08;
          p.x = .22 + Math.random() * .56;
          p.vy = .0005 + Math.random() * .001;
          p.vx = (Math.random() - .5) * .0012;
        } else {
          p.y = p.f; p.vy = 0; p.vx *= .5;
        }
      }
      if (p.x < .08 || p.x > .92) p.vx *= -1;
    }
    gx.globalAlpha = p.a;
    gx.beginPath(); gx.arc(p.x * gw, p.y * gw, p.r, 0, 7); gx.fill();
  }
  gx.globalAlpha = 1;
}
let gOn = false, gRafG = 0; // chỉ vẽ quả cầu khi nó nằm trong màn hình
function gframe(now) { gRafG = 0; if (!gOn) return; gdraw(now); gRafG = requestAnimationFrame(gframe); }
new IntersectionObserver(es => { gOn = es[0].isIntersecting; if (gOn && !reduce && !gRafG) gRafG = requestAnimationFrame(gframe); }).observe(gc);
gseed();
requestAnimationFrame(now => { gsize(); if (reduce) gdraw(0); });
new ResizeObserver(() => { gsize(); if (reduce) gdraw(0); }).observe(gc); // #page ẩn lúc đầu nên phải đo lại khi nó hiện

const dreamsUsed = new Set(); let lastDream = -1;
function shake() {
  logStat('globe', ['Cây thông', 'Bông tuyết', 'Ngôi sao', 'Trái tim', 'Chuông Noel'][(shapeIdx + 1) % SHAPES.length] || '');
  if (!gw) gsize();
  shapeIdx = (shapeIdx + 1) % SHAPES.length;
  const next = SHAPES[shapeIdx];
  for (let i = 0; i < sp.length; i++) {
    const p = sp[i], tgt = next[i];
    p.tx = tgt.x; p.ty = tgt.y; p.c = tgt.c; p.r = tgt.r;
    if (reduce) {
      p.x = tgt.x; p.y = tgt.y; p.vx = 0; p.vy = 0;
    } else {
      const dx = p.x - .5, dy = p.y - .31, dist = Math.hypot(dx, dy) || .01;
      const rad = .008 + Math.random() * .014, swirl = .012 + Math.random() * .014;
      p.vx += (dx / dist) * rad - (dy / dist) * swirl + (Math.random() - .5) * .008;
      p.vy += (dy / dist) * rad + (dx / dist) * swirl - .005 + (Math.random() - .5) * .008;
    }
  }
  if (reduce) {
    gdraw(0);
  } else {
    for (const p of gp) {
      const dx = p.x - .5, dy = p.y - .5, dist = Math.hypot(dx, dy) || .01;
      p.vy = -(.008 + Math.random() * .014) + (dx / dist) * .005;
      p.vx = (Math.random() - .5) * .014 - (dy / dist) * .01;
    }
  }
  lastDream = pick(DREAMS.length, dreamsUsed, lastDream);
  const d = $('#dream');
  if (anim) {
    gsap.timeline().to('#globeBtn', { keyframes: { rotate: [-9, 8, -6, 5, -2, 0] }, duration: .9, ease: 'power1.inOut' });
    gsap.timeline().to(d, { opacity: 0, y: -8, duration: .25, onComplete: () => { d.textContent = DREAMS[lastDream]; } })
      .to(d, { opacity: 1, y: 0, duration: .5, delay: .25 });
  } else d.textContent = DREAMS[lastDream];
}
$('#globeBtn').addEventListener('click', shake);
$('#shake').addEventListener('click', shake);

// ---------- mở quà ----------
const giftsUsed = new Set(), wishesUsed = new Set();
let lastGift = -1, lastWish = -1;
const tag = $('#tag');
function openBox(box) {
  if (box.classList.contains('opened')) return;
  box.classList.add('opened'); box.dataset.label ??= box.getAttribute('aria-label'); box.setAttribute('aria-label', box.dataset.label.replace('Mở hộp quà', 'Hộp quà') + ' đã mở'); box.setAttribute('aria-disabled', 'true');
  lastGift = pick(GIFTS.length, giftsUsed, lastGift);
  lastWish = pick(WISHES.length, wishesUsed, lastWish);
  const g = GIFTS[lastGift];
  $('#tagImg').src = `img/item-${g.img}.webp`; $('#tagImg').alt = g.name;
  $('#tagName').textContent = g.name; $('#tagNote').textContent = g.note; $('#tagWish').textContent = WISHES[lastWish];
  tag.hidden = false; $('#rewrap').hidden = false;
  const left = document.querySelectorAll('.box:not(.opened)').length;
  $('#rewrap').textContent = left ? 'Gói lại cả ba hộp' : 'Gói lại và mở lần nữa';
  if (anim) {
    const lid = box.querySelector('.lid');
    gsap.timeline()
      .to(box, { keyframes: { rotate: [-5, 5, -3, 0] }, duration: .4 })
      .to(lid, { yPercent: -24, xPercent: 22, rotate: 18, duration: .7, ease: 'back.out(1.8)' })
      .fromTo(tag, { y: 40, opacity: 0, scale: .94 }, { y: 0, opacity: 1, scale: 1, duration: .7, ease: 'power3.out' }, '-=.3')
      .fromTo('#tagImg', { scale: 0, rotate: -20 }, { scale: 1, rotate: 0, duration: .7, ease: 'back.out(2)' }, '-=.5');
  } else box.querySelector('.lid').style.transform = 'translate(22%,-24%) rotate(18deg)';
  tag.scrollIntoView({ block: 'nearest', behavior: anim ? 'smooth' : 'auto' });
}
$('#boxes').addEventListener('click', e => { const b = e.target.closest('.box'); if (b) openBox(b); });
$('#rewrap').addEventListener('click', () => {
  if (hasG) gsap.killTweensOf(['.box', '.lid', tag, '#tagImg']);
  document.querySelectorAll('.box').forEach(b => { b.classList.remove('opened'); if (b.dataset.label) b.setAttribute('aria-label', b.dataset.label); b.removeAttribute('aria-disabled'); });
  const lids = document.querySelectorAll('.lid');
  if (anim) gsap.to(lids, { yPercent: 0, xPercent: 0, rotate: 0, duration: .6, ease: 'power2.inOut', stagger: .08 });
  else lids.forEach(l => l.style.transform = '');
  tag.hidden = true; $('#rewrap').hidden = true;
});

// ---------- 2b. chuyến bay của ông già Noel (cuộn trang = xe bay theo đường vàng) ----------
const fmap = $('#fmap'), froute = $('#froute'), sleigh = $('#sleigh'), fstatus = $('#fstatus');
// [tên, vị trí trên đường bay 0..1, giờ đến (giờ VN), bưu thiếp]
const STOPS = [['Bắc Cực', 0, '17:00', ''], ['Hà Nội', .38, '23:05', 'pc-hanoi'], ['Huế', .56, '23:12', 'pc-hue'], ['Đà Nẵng', .66, '23:18', 'pc-danang'],
  ['TP. Hồ Chí Minh', .84, '23:26', 'pc-hcm'], ['Nhà ' + (to || 'Bé Ngoan'), 1, '00:00', 'letter-scene']];

// ---------- bảng theo dõi theo giờ thật (lịch trình tự đặt, lấy ý tưởng từ các trang theo dõi ông già Noel) ----------
const VN = 7 * 3600e3;
const vnTime = (y, mo, d, hm) => { const [h, m] = hm.split(':'); return Date.UTC(y, mo - 1, d, +h, +m) - VN; };
// trước khi tới Việt Nam ông đi qua các vùng này (đi từ đông sang tây, khoảng một múi giờ mỗi giờ)
const WORLD = [['Thái Bình Dương', '17:00'], ['New Zealand', '17:30'], ['Úc', '18:40'], ['Nhật Bản', '20:10'], ['Hàn Quốc', '21:05'], ['Trung Quốc', '22:00']];
const GIFTS_TOTAL = 8e9;
function schedule(y) {
  const legs = [...WORLD, ...STOPS.slice(1).map(s => [s[0], s[2]])].map(([n, hm]) => [n, vnTime(y, 12, hm === '00:00' ? 25 : 24, hm)]);
  return { T: vnTime(y, 12, 24, '17:00'), E: vnTime(y, 12, 25, '18:00'), legs, home: legs[legs.length - 1][1] };
}
function trackState(now) {
  const y = new Date(now + VN).getUTCFullYear();
  let s = schedule(y);
  if (now >= s.E) { const n = schedule(y + 1); return { st: 'done', left: n.T - now, gifts: GIFTS_TOTAL }; }
  if (now < s.T) return { st: 'before', left: s.T - now, gifts: 0 };
  const gifts = Math.floor(GIFTS_TOTAL * (now - s.T) / (s.E - s.T));
  if (now >= s.home) return { st: 'visited', left: s.E - now, gifts };
  const i = s.legs.findIndex(l => l[1] > now);
  return { st: 'flying', next: s.legs[i][0], at: s.legs[i - 1] ? s.legs[i - 1][0] : 'Bắc Cực', left: s.legs[i][1] - now, gifts };
}
{ const t = (d, hm) => trackState(vnTime(2026, 12, d, hm));
  console.assert(t(10, '12:00').st === 'before', 'track trước giờ bay');
  console.assert(t(24, '23:20').next === 'TP. Hồ Chí Minh', 'track 23:20 → TP.HCM');
  console.assert(t(25, '00:10').st === 'visited', 'track đã ghé nhà');
  console.assert(t(26, '08:00').st === 'done', 'track đã về làng');
  console.assert(t(24, '18:00').gifts <= t(24, '23:00').gifts && t(24, '23:00').gifts <= t(25, '12:00').gifts, 'số quà không giảm'); }
const fmtLeft = ms => {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), p = n => String(n).padStart(2, '0');
  return d ? `${d} ngày ${h} giờ` : h ? `${p(h)}:${p(m)}:${p(s % 60)}` : `${p(m)}:${p(s % 60)}`;
};
// ?now=2026-12-24T23:20 chỉ để thử giao diện; không có múi giờ thì hiểu là giờ Việt Nam
const nowOffset = (() => { const q = new URLSearchParams(location.search).get('now'); if (!q) return 0;
  const t = Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(q) ? q : q + '+07:00'); return isNaN(t) ? 0 : t - Date.now(); })();
let lastMsg = '';
function tickBoard() {
  const nowMs = Date.now() + nowOffset, r = trackState(nowMs), who = to || 'Bé Ngoan';
  const cur = new Date(nowMs), hh = cur.getHours(), mm = cur.getMinutes(), ss = cur.getSeconds(), p2 = n => String(n).padStart(2, '0');
  if ($('#tNow')) $('#tNow').textContent = `${p2(hh)}:${p2(mm)}:${p2(ss)}`;
  $('#hHand')?.setAttribute('transform', `rotate(${((hh % 12 + mm / 60) * 30).toFixed(1)} 50 50)`);
  $('#mHand')?.setAttribute('transform', `rotate(${((mm + ss / 60) * 6).toFixed(1)} 50 50)`);
  $('#sHand')?.setAttribute('transform', `rotate(${(ss * 6).toFixed(1)} 50 50)`);
  const set = (k1, v1, k2) => { $('#t1k').textContent = k1; $('#t1v').textContent = v1; $('#t2k').textContent = k2; };
  let msg;
  if (r.st === 'before') { set('Cất cánh từ', 'Bắc Cực', 'Cất cánh sau'); msg = `Ông đang chuẩn bị quà ở Bắc Cực. Đêm 24/12, ông sẽ ghé nhà ${who} lúc 00:00.`; }
  else if (r.st === 'flying') { set('Điểm tiếp theo', r.next, 'Đến sau'); msg = `Ông đang phóng xe qua ${r.at}. Đêm nay ông ghé nhà ${who} lúc 00:00.`; }
  else if (r.st === 'visited') { set('Đã ghé', `Nhà ${who}`, 'Về làng sau'); msg = `Ông đã ghé nhà ${who} lúc 00:00 và đang đi tiếp sang phía tây.`; }
  else { set('Ông đã về', 'Làng Bắc Cực', 'Giáng sinh sau'); msg = `Ông đã về làng nghỉ ngơi. Hẹn ${who} Giáng sinh năm sau!`; }
  $('#t2v').textContent = fmtLeft(r.left); $('#t3v').textContent = r.gifts.toLocaleString('vi-VN');
  if (msg !== lastMsg) $('#tstatus').textContent = lastMsg = msg; // chỉ đổi khi trạng thái đổi, để trình đọc màn hình không đọc mỗi giây
}
tickBoard(); setInterval(() => { if (!document.hidden) tickBoard(); }, 1000);

// bưu thiếp: tới điểm nào thì lật ra bưu thiếp điểm đó
let pcShown = -1;
function showPostcard(k) {
  if (k === pcShown) return; pcShown = k;
  const card = $('#postcard'), s = STOPS[k];
  const swap = () => { if (s[3]) { $('#pcImg').src = `img/${s[3]}.webp`; $('#pcCap').textContent = `${s[0]} · ${s[2]}`; } card.classList.toggle('on', !!s[3]); };
  if (!anim) return swap();
  gsap.killTweensOf(card);
  gsap.timeline().to(card, { rotateY: 90, duration: .18, ease: 'power1.in', onComplete: swap })
    .fromTo(card, { rotateY: -90 }, { rotateY: 0, duration: .6, ease: 'back.out(2.2)' });
}
// Đường bay đi qua đúng vị trí các địa danh trên bản đồ do Codex vẽ (toạ độ theo viewBox; assets/map-points.json).
// Mỗi mảng: Bắc Cực, [điểm lượn giữa đường], Hà Nội, Huế, Đà Nẵng, TP.HCM, nhà. Điểm có via:true không phải điểm dừng.
const MAP_PTS = {
  wide: [[160, 95], [400, 70, 1], [644, 140], [696, 261], [747, 325], [696, 426], [644, 504]],
  tall: [[100, 78], [135, 170, 1], [164, 258], [196, 350], [233, 409], [192, 484], [148, 533]],
};
// Catmull-Rom qua các điểm -> chuỗi cubic Bézier cho thuộc tính d
function smoothPath(P) {
  let d = `M${P[0][0]} ${P[0][1]}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}, ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}
let mapStops = [];
function flightPath() {
  const tall = innerWidth < 700, P = MAP_PTS[tall ? 'tall' : 'wide'];
  fmap.setAttribute('viewBox', tall ? '0 0 400 620' : '0 0 1000 560');
  const img = $('#fmapImg'); img.setAttribute('width', tall ? 400 : 1000); img.setAttribute('height', tall ? 620 : 560);
  img.dataset.src = `img/map-${tall ? 'tall' : 'wide'}.webp`; // gán href ở buildFlight, sau khi mở thư
  mapStops = P.filter(p => !p[2]);
  return smoothPath(P);
}
function drawStops(d) {
  froute.setAttribute('d', d); $('#froute-bg').setAttribute('d', d);
  const L = froute.getTotalLength(), g = $('#fstops'), tall = innerWidth < 700; g.textContent = '';
  // vị trí từng điểm dừng trên đường (0..1): lấy mẫu dọc đường, chọn chỗ gần điểm dừng nhất, không lùi lại
  let from = 0;
  mapStops.forEach(([x, y], i) => {
    let best = from, bd = Infinity;
    for (let s = from; s <= 400; s++) { const q = froute.getPointAtLength(L * s / 400), dd = (q.x - x) ** 2 + (q.y - y) ** 2; if (dd < bd) { bd = dd; best = s; } }
    STOPS[i][1] = i === 0 ? 0 : i === mapStops.length - 1 ? 1 : best / 400; from = best;
  });
  STOPS.forEach(([name, t], i) => {
    const p = froute.getPointAtLength(L * t), s = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    s.setAttribute('class', 'stop' + (i === STOPS.length - 1 ? ' home' : ''));
    s.innerHTML = '<circle r="7"/><text></text>';
    s.querySelector('circle').setAttribute('cx', p.x); s.querySelector('circle').setAttribute('cy', p.y);
    const tx = s.querySelector('text'); tx.textContent = i ? `${name} · ${STOPS[i][2]}` : name; // tên người nhận: chỉ qua textContent
    tx.setAttribute('x', p.x + (tall && i ? (p.x > 200 ? -14 : 14) : 0)); tx.setAttribute('y', i ? (tall ? p.y + 5 : p.y - 16) : p.y + (tall ? 50 : 52)); // Bắc Cực: nhãn dưới điểm, xe (neo 65% chiều cao) đứng phía trên
    tx.setAttribute('text-anchor', tall && i ? (p.x > 200 ? 'end' : 'start') : 'middle');
    g.append(s);
  });
}
// nhãn tràn mép (vd "TP. Hồ Chí Minh · 23:26" trên khổ dọc) thì lật trái hoặc đặt dưới điểm; đo khi trang đã có bố cục và phông đã tải
function fitStopLabels() {
  const vw = fmap.viewBox.baseVal.width;
  document.querySelectorAll('#fstops .stop').forEach((s, i) => {
    const tx = s.querySelector('text'), bb = tx.getBBox();
    if (!i || bb.x + bb.width <= vw - 4 && bb.x >= 4) return;
    const cx = +s.querySelector('circle').getAttribute('cx'), cy = +s.querySelector('circle').getAttribute('cy');
    // lật sang trái nếu vừa; không vừa cả hai bên thì đặt giữa, ngay dưới điểm
    if (cx - 14 - bb.width >= 4) { tx.setAttribute('text-anchor', 'end'); tx.setAttribute('x', cx - 14); }
    else { tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('x', Math.min(Math.max(cx, bb.width / 2 + 4), vw - bb.width / 2 - 4)); tx.setAttribute('y', cy + 22); }
  });
}
let flightKey = '';
function setFlight(prog) {
  let k = 0; STOPS.forEach(([, t], i) => { if (prog >= t - .001) k = i; });
  const key = k + (prog >= .999 ? 'e' : prog < .02 ? 's' : ''); if (key === flightKey) return; flightKey = key; // cuộn liên tục: chỉ sửa DOM khi đổi chặng
  document.querySelectorAll('#fstops .stop').forEach((s, i) => s.classList.toggle('on', i <= k));
  showPostcard(k);
  fstatus.textContent = prog >= .999 ? `Đã đến nhà ${to || 'Bé Ngoan'}! Quà đã nằm dưới gốc cây rồi.`
    : prog < .02 ? 'Cuộn xuống để ông nổ máy, bốc đầu rời Bắc Cực.' : `Ông đang phóng xe qua ${STOPS[k][0]}…`;
}
drawStops(flightPath());
function buildFlight() {
  const mi = $('#fmapImg'); if (mi.dataset.src) mi.setAttribute('href', mi.dataset.src);
  document.fonts.ready.then(fitStopLabels);
  if (!anim || !window.MotionPathPlugin || !window.ScrollTrigger) {
    // giảm chuyển động: vẽ sẵn cả đường, xe đã đến nơi
    const L = froute.getTotalLength(), p = froute.getPointAtLength(L), r = fmap.getBoundingClientRect(), vb = fmap.viewBox.baseVal;
    Object.assign(sleigh.style, { left: (p.x / vb.width * 100) + '%', top: (p.y / vb.height * 100) + '%' });
    return setFlight(1);
  }
  let lastX = 0;
  gsap.set(sleigh, { xPercent: -50, yPercent: -50, left: 0, top: 0 });
  const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: {
    trigger: '#fmap', start: 'bottom bottom-=12', end: '+=160%', pin: '#flight', // ghim khi bản đồ đã hiện trọn trong màn hình
     scrub: .6, onUpdate: st => setFlight(st.progress), invalidateOnRefresh: true } });
  tl.fromTo(froute, { drawSVG: '0%' }, { drawSVG: '100%', duration: 1 }, 0)
    .to(sleigh, { duration: 1, motionPath: { path: froute, align: froute, alignOrigin: [.5, .65], autoRotate: false },
      onUpdate() { const x = gsap.getProperty(sleigh, 'x'); if (Math.abs(x - lastX) > .5) gsap.set(sleigh, { scaleX: x < lastX ? -1 : 1 }); lastX = x; } }, 0); // quay đầu theo hướng bay
  loopTween('#flight', gsap.fromTo(sleigh.querySelector('.wl'), { rotate: -12 }, { rotate: -22, duration: .7, yoyo: true, repeat: -1, ease: 'sine.inOut' })); // bốc đầu nhún nhẹ; xoay lớp trong vì motionPath đang giữ x/y
}

// ---------- 3b. ô cửa sổ phủ sương: lau để đọc lời nhắn ----------
// mỗi lần mở thiệp, 4 ô kính hiện 4 lời chúc may mắn khác nhau, bốc ngẫu nhiên từ 50
const LUCK = ['An khang', 'Thịnh vượng', 'Bình an', 'May mắn', 'Phát tài', 'Vạn sự như ý', 'Dồi dào sức khoẻ', 'Hạnh phúc', 'Tài lộc', 'Thuận buồm xuôi gió',
  'Tiền vào như nước', 'Gia đình êm ấm', 'Tình yêu ngọt ngào', 'Thành công', 'Đỗ đạt', 'Thăng tiến', 'Niềm vui', 'Ấm áp', 'Rực rỡ', 'Ước mơ thành thật',
  'Tràn đầy năng lượng', 'Bình yên', 'Cát tường', 'Như ý', 'Sum vầy', 'Phúc lộc', 'Hanh thông', 'Toả sáng', 'Lạc quan', 'Bạn bè chân thành',
  'Ngủ ngon mỗi tối', 'Lương tăng vù vù', 'Học hành tấn tới', 'Mạnh khoẻ', 'Trẻ mãi', 'Cười thật nhiều', 'Gặp người tốt', 'Quý nhân phù trợ', 'Đủ đầy', 'Thảnh thơi',
  'Vững vàng', 'Dũng cảm', 'Tươi vui', 'Viên mãn', 'Trọn vẹn', 'Phát đạt', 'Bình an vô sự', 'Mọi việc hanh thông', 'Mơ gì được nấy', 'Ấm no'];
console.assert(LUCK.length === 50 && new Set(LUCK).size === 50, '50 lời chúc may mắn, không trùng');
{ const used = new Set(); $('#luck').querySelectorAll('span').forEach(s => { s.textContent = LUCK[pick(LUCK.length, used)]; }); }
const fog = $('#fog'), fg = fog.getContext('2d');
let fw = 0, fh = 0, wiping = false, lastPt = null;
function fogFill(alpha) {
  fg.globalCompositeOperation = 'source-over'; fg.globalAlpha = alpha;
  const g = fg.createLinearGradient(0, 0, fw, fh);
  g.addColorStop(0, '#e8f0f2'); g.addColorStop(.55, '#dfe9ec'); g.addColorStop(1, '#d9e4e8');
  fg.fillStyle = g; fg.fillRect(0, 0, fw, fh); fg.globalAlpha = 1;
}
function fogTexture() {
  fg.globalCompositeOperation = 'source-over';
  const spots = [[.2, .25, .45], [.78, .22, .38], [.52, .68, .5], [.18, .82, .34], [.84, .76, .4]];
  spots.forEach(([px, py, pr]) => {
    const x = fw * px, y = fh * py, r = Math.max(fw, fh) * pr;
    const rg = fg.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, 'rgba(255, 255, 255, .42)');
    rg.addColorStop(.55, 'rgba(232, 240, 242, .18)');
    rg.addColorStop(1, 'rgba(217, 228, 232, 0)');
    fg.fillStyle = rg; fg.fillRect(0, 0, fw, fh);
  });
  const count = Math.min(260, Math.round((fw * fh) / 900));
  for (let i = 0; i < count; i++) {
    const x = Math.random() * fw, y = Math.random() * fh, sz = .7 + Math.random() * 1.4;
    fg.fillStyle = i % 3 ? 'rgba(255, 255, 255, .55)' : 'rgba(205, 220, 226, .45)';
    fg.beginPath(); fg.arc(x, y, sz, 0, Math.PI * 2); fg.fill();
  }
}
function fogSize() {
  const r = fog.getBoundingClientRect(); if (!r.width || (Math.round(r.width) === fw && Math.round(r.height) === fh)) return;
  fw = Math.round(r.width); fh = Math.round(r.height); fog.width = fw; fog.height = fh;
  fogFill(1); fogTexture();
}
function wipeAt(x, y) {
  fg.globalCompositeOperation = 'destination-out'; fg.lineCap = fg.lineJoin = 'round';
  fg.lineWidth = Math.max(34, fw * .07); fg.strokeStyle = '#000';
  fg.beginPath(); fg.moveTo(...(lastPt || [x, y])); fg.lineTo(x, y); fg.stroke(); lastPt = [x, y];
}
const fogPt = e => { const r = fog.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
fog.addEventListener('pointerdown', e => { wiping = true; lastPt = null; fog.setPointerCapture(e.pointerId); wipeAt(...fogPt(e)); });
fog.addEventListener('pointermove', e => { if (wiping || e.pointerType === 'mouse') wipeAt(...fogPt(e)); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => fog.addEventListener(t, () => { wiping = false; lastPt = null; }));
$('#wipe').addEventListener('click', () => { fg.clearRect(0, 0, fw, fh); logStat('wipe', 'Lau sạch cả ô kính'); });
// sương đọng lại rất chậm, để lau xong vẫn kịp đọc
// chỉ bật đồng hồ khi ô cửa trong màn hình, khỏi đánh thức máy 3 lần/giây vô ích
let fogT = 0; new IntersectionObserver(es => { clearInterval(fogT); fogT = es[0].isIntersecting && setInterval(() => { if (fw && !document.hidden) fogFill(.014); }, 300); }).observe(fog);
new ResizeObserver(fogSize).observe(fog);

// ---------- 3c. trang trí cây thông ----------
const treebox = $('#treebox'), tray = $('#tray'), lights = $('#lights');
// vị trí treo sẵn (phần trăm trong khung cây) cho người bấm/không kéo được
const SLOTS = [[40, 38], [61, 50], [37, 62], [63, 70]], TOP = [50, 7]; // đo theo tree.png: ngọn y≈5%, tán rộng nhất y≈70%
let hung = 0;
function inTree(x, y) { // tam giác tán cây: ngọn (50,5), đáy (10,78)-(90,78)
  if (y < 5 || y > 78) return false; const half = (y - 5) / 73 * 40; return Math.abs(x - 50) <= half;
}
function hang(btn, x, y) {
  const top = btn.dataset.slot === 'top';
  if (top) [x, y] = TOP;
  const img = btn.querySelector('img').cloneNode();
  img.className = 'hung' + (top ? ' topper' : ''); img.style.left = x + '%'; img.style.top = y + '%';
  treebox.append(img); btn.hidden = true; hung++;
  if (anim) gsap.from(img, { scale: 1.6, opacity: 0, duration: .5, ease: 'back.out(2)' });
  if (top) lightUp();
  else $('#treemsg').textContent = `Đã treo ${hung} món. ` + (tray.querySelector('.star:not([hidden])') ? 'Còn ngôi sao trên ngọn nữa.' : '');
  $('#untree').hidden = false;
}
function lightUp() {
  logStat('tree', 'Thắp sáng cây thông');
  treebox.classList.add('lit');
  $('#treemsg').textContent = `Cây đã sáng rồi! Chúc ${to || 'Bé Ngoan'} một Giáng sinh lấp lánh như thế này.`;
  if (!lights.childElementCount) for (let i = 0; i < 26; i++) {
    let x, y; do { x = 10 + Math.random() * 80; y = 12 + Math.random() * 74; } while (!inTree(x, y));
    const b = document.createElement('i'); b.style.left = x + '%'; b.style.top = y + '%'; b.style.animationDelay = (Math.random() * 1.6).toFixed(2) + 's'; lights.append(b);
  }
  if (anim) gsap.fromTo(lights.children, { scale: 0 }, { scale: 1, stagger: { each: .03, from: 'random' }, duration: .4, ease: 'back.out(3)' });
}
tray.addEventListener('click', e => {
  const b = e.target.closest('.deco'); if (!b || b.dataset.dragged) return;
  const s = b.dataset.slot; hang(b, ...(s === 'top' ? TOP : SLOTS[+s]));
});
$('#untree').addEventListener('click', () => {
  treebox.querySelectorAll('.hung').forEach(i => i.remove()); treebox.classList.remove('lit'); lights.textContent = '';
  tray.querySelectorAll('.deco').forEach(b => { b.hidden = false; gsap.set(b, { x: 0, y: 0 }); delete b.dataset.dragged; });
  hung = 0; $('#treemsg').textContent = ''; $('#untree').hidden = true;
});
function setupTree() {
  if (!window.Draggable) return;
  Draggable.create('.deco', { zIndexBoost: true,
    onDragStart() { this.target.dataset.dragged = 1; },
    onRelease() {
      const b = this.target, r = treebox.getBoundingClientRect(), e = this.pointerEvent;
      const pt = e.changedTouches ? e.changedTouches[0] : e;
      const x = (pt.clientX - r.left) / r.width * 100, y = (pt.clientY - r.top) / r.height * 100;
      const ok = b.dataset.slot === 'top' ? (Math.abs(x - 50) < 18 && y < 26) : inTree(x, y);
      if (Math.abs(this.x) + Math.abs(this.y) < 6) { gsap.set(b, { x: 0, y: 0 }); delete b.dataset.dragged; return; } // chỉ là cú bấm, để click xử lý
      if (ok) { gsap.set(b, { x: 0, y: 0 }); hang(b, x, y); }
      else gsap.to(b, { x: 0, y: 0, duration: .4, ease: 'back.out(2)' });
      setTimeout(() => delete b.dataset.dragged, 0);
    } });
}

// ---------- 3d. trò chơi thả quà vào ống khói ----------
const gcv = $('#gameCv'), gctx = gcv.getContext('2d'), gameEl = $('#game');
const loadImg = src => { const i = new Image(); i.dataset.src = src; return i; }; // chỉ tải khi trò chơi đến gần màn hình
const gImg = { moto: { body: loadImg('img/moto-rest.webp'), wb: loadImg('img/moto-wheel-back.webp'), wf: loadImg('img/moto-wheel-front.webp') },
  gifts: ['gift-red', 'gift-green', 'gift-cream'].map(n => loadImg(`img/${n}.webp`)), houses: ['house-a', 'house-b'].map(n => loadImg(`img/${n}.webp`)) };
new IntersectionObserver((es, io) => { if (!es[0].isIntersecting) return; io.disconnect();
  [gImg.moto.body, gImg.moto.wb, gImg.moto.wf, ...gImg.gifts, ...gImg.houses].forEach(i => { i.src = i.dataset.src; });
}, { rootMargin: '800px 0px' }).observe(gameEl);
// đọc độ trong suốt của ảnh nhà: đỉnh mái theo từng cột + khoảng miệng ống khói (phần cao nhất của hình)
const houseMask = img => {
  const w = 120, h = Math.round(w * img.naturalHeight / img.naturalWidth), c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, top = new Float32Array(w).fill(1);
  for (let cx = 0; cx < w; cx++) for (let cy = 0; cy < h; cy++) if (d[(cy * w + cx) * 4 + 3] > 140) { top[cx] = cy / h; break; }
  const min = Math.min(...top); let a = top.findIndex(v => v <= min + .025), b = a; while (b + 1 < w && top[b + 1] <= min + .025) b++;
  return { top, mouth: [a / w, (b + 1) / w], mouthY: min, ar: img.naturalWidth / img.naturalHeight };
};
let GW = 0, GH = 0, gState = 'idle', gScore = 0, gLeft = 30, gT = 0, gLast = 0, gRaf = 0, gVisible = false, gLastDrop = 0, gSpeed = 0;
let houses = [], drops = [], pops = [], gSnow = [];
const sleighS = { x: 0, y: 0, vx: 0, w: 0 };
const bestKey = 'noel-drop-best', getBest = () => { try { return +localStorage.getItem(bestKey) || 0; } catch { return 0; } };
$('#gBest').textContent = getBest();
function gResize() {
  const r = gcv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); if (!r.width) return;
  GW = r.width; GH = r.height; gcv.width = GW * d; gcv.height = GH * d; gctx.setTransform(d, 0, 0, d, 0, 0);
  gSnow = Array.from({ length: 50 }, () => ({ x: Math.random() * GW, y: Math.random() * GH, r: .6 + Math.random() * 1.6, v: 12 + Math.random() * 24 }));
  if (gState !== 'play') gDraw();
}
new ResizeObserver(gResize).observe(gcv);
new IntersectionObserver(es => { gVisible = es[0].isIntersecting; if (gVisible && gState === 'play' && !gRaf) { gLast = performance.now(); gRaf = requestAnimationFrame(gLoop); } }, { threshold: .2 }).observe(gameEl);
function addHouse(x) {
  const k = Math.random() < .5 ? 0 : 1, img = gImg.houses[k]; if (!img.complete || !img.naturalWidth) return x + GW * .3;
  img.mask ??= houseMask(img);
  const h = GH * (.34 + Math.random() * .08), w = h * img.mask.ar;
  houses.push({ img, m: img.mask, x, w, h, y: GH - h }); return x + w + GW * (.04 + Math.random() * .12);
}
function gStart() {
  logStat('game', 'Chơi thả quà');
  gState = 'play'; gScore = 0; gLeft = 30; gT = 0; drops = []; pops = []; houses = []; gSpeed = GW * .085; sleighS.x = GW / 2; sleighS.vx = 0;
  let x = GW * .2; while (x < GW * 1.6) x = addHouse(x);
  $('#gScore').textContent = 0; $('#gOver').hidden = true; $('#gDrop').disabled = false; gameEl.focus({ preventScroll: true });
  gLast = performance.now(); if (!gRaf) gRaf = requestAnimationFrame(gLoop);
}
function gEnd() {
  gState = 'over'; $('#gDrop').disabled = true;
  const best = Math.max(getBest(), gScore); try { localStorage.setItem(bestKey, best); } catch {} $('#gBest').textContent = best;
  const who = to || 'Bé Ngoan';
  $('#gTitle').textContent = `${who} đã gửi ${gScore} món quà!`;
  $('#gMsg').textContent = gScore >= 12 ? 'Đúng là trợ lý số một của ông già Noel!' : gScore >= 6 ? 'Giỏi lắm! Các bạn nhỏ sáng mai sẽ rất vui.'
    : gScore >= 1 ? 'Khởi đầu tốt rồi, thử lần nữa nhé!' : 'Ông già Noel tin lần sau bạn sẽ làm được!';
  $('#gStart').textContent = 'Chơi lại'; $('#gOver').hidden = false;
}
function gDrop() {
  if (gState !== 'play' || performance.now() - gLastDrop < 260) return; gLastDrop = performance.now();
  const s = GW * .055; drops.push({ x: sleighS.x, y: sleighS.y + sleighS.w * .12, vx: sleighS.vx * .3, vy: 0, s, img: gImg.gifts[drops.length % 3], bounced: false, a: 1, rot: 0 });
}
function gLoop(now) {
  gRaf = 0; if (gState !== 'play' || !gVisible) return;
  const dt = Math.min(.05, (now - gLast) / 1000); gLast = now; gT += dt; gLeft -= dt;
  if (gLeft <= 0) { gLeft = 0; gDraw(); return gEnd(); }
  $('#gTime').textContent = Math.ceil(gLeft);
  const sp = gSpeed * (1 + gT / 40);
  // xe bay qua lại phía trên
  const nx = GW / 2 + Math.sin(gT * .8) * GW * .34; sleighS.vx = (nx - sleighS.x) / dt || 0; sleighS.x = nx;
  sleighS.w = GW * (GW < 600 ? .26 : .16); sleighS.y = Math.max(GH * .1, sleighS.w * .866 * .45 + 4); // gốc toạ độ = bao quà; chừa chỗ cho đầu ông
  // nhà trôi sang trái
  for (const hs of houses) hs.x -= sp * dt;
  houses = houses.filter(hs => hs.x + hs.w > -20);
  const lastH = houses[houses.length - 1]; if (!lastH || lastH.x + lastH.w < GW * 1.3) addHouse(lastH ? lastH.x + lastH.w + GW * (.04 + Math.random() * .12) : GW);
  // quà rơi
  const g = GH * 1.5;
  for (const d of drops) {
    const py = d.y; d.vy += g * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vx * dt * .01;
    if (d.bounced) { d.a -= dt * 1.6; continue; }
    const bottom = d.y + d.s / 2;
    for (const hs of houses) {
      if (d.x < hs.x || d.x > hs.x + hs.w) continue;
      const fx = (d.x - hs.x) / hs.w, col = Math.min(hs.m.top.length - 1, Math.floor(fx * hs.m.top.length)), roof = hs.y + hs.m.top[col] * hs.h;
      if (bottom < roof) continue;
      const mouthY = hs.y + hs.m.mouthY * hs.h;
      if (fx >= hs.m.mouth[0] - .06 && fx <= hs.m.mouth[1] + .06 && py + d.s / 2 <= mouthY + 10) { // nới rộng miệng ống khói cho dễ chơi // lọt miệng ống khói từ phía trên
        d.done = true; gScore++; $('#gScore').textContent = gScore;
        pops.push({ x: d.x, y: mouthY - 10, t: 0 });
      } else { d.bounced = true; d.vy = -Math.abs(d.vy) * .35; d.vx = (Math.random() < .5 ? -1 : 1) * GW * .15; }
      break;
    }
  }
  drops = drops.filter(d => !d.done && d.a > 0 && d.y < GH + 40);
  for (const p of pops) p.t += dt; pops = pops.filter(p => p.t < .9);
  for (const f of gSnow) { f.y += f.v * dt; f.x -= sp * dt * .15; if (f.y > GH) f.y = -4; if (f.x < 0) f.x += GW; }
  gDraw(); gRaf = requestAnimationFrame(gLoop);
}
function gDraw() {
  if (!GW) return; const c = gctx;
  const bg = c.createLinearGradient(0, 0, 0, GH); bg.addColorStop(0, '#0b1a2a'); bg.addColorStop(1, '#17324a'); c.fillStyle = bg; c.fillRect(0, 0, GW, GH);
  c.fillStyle = '#fff'; for (const f of gSnow) { c.globalAlpha = .7; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 7); c.fill(); } c.globalAlpha = 1;
  for (const hs of houses) c.drawImage(hs.img, hs.x, hs.y, hs.w, hs.h);
  c.fillStyle = '#e9f1f4'; c.fillRect(0, GH - 6, GW, 6);
  for (const d of drops) { c.save(); c.globalAlpha = Math.max(0, d.a); c.translate(d.x, d.y); c.rotate(d.rot); c.drawImage(d.img, -d.s / 2, -d.s / 2, d.s, d.s); c.restore(); }
  const mo = gImg.moto;
  if (gState === 'play' && mo.body.naturalWidth && mo.wb.naturalWidth && mo.wf.naturalWidth) {
    // các lớp xe dùng chung khung 640×554: bao quà ở (27.1%, 43.3%), tâm bánh sau (30.1%, 84.1%), bánh trước (86.2%, 84.1%)
    const w = sleighS.w, h = w * 554 / 640, wy = h * .841;
    c.save(); c.translate(sleighS.x, sleighS.y); if (sleighS.vx < 0) c.scale(-1, 1);
    c.translate(-w * .271, -h * .433);
    c.translate(w * .301, wy); c.rotate(-.17); c.translate(-w * .301, -wy); // bốc đầu quanh bánh sau
    for (const [im, cx] of [[mo.wb, .301], [mo.wf, .862]]) { c.save(); c.translate(w * cx, wy); c.rotate(gT * 9); c.translate(-w * cx, -wy); c.drawImage(im, 0, 0, w, h); c.restore(); }
    c.drawImage(mo.body, 0, 0, w, h); c.restore();
  }
  c.textAlign = 'center'; c.font = `600 ${Math.round(GW * .035 + 10)}px "Be Vietnam Pro",sans-serif`;
  for (const p of pops) { c.globalAlpha = 1 - p.t / .9; c.fillStyle = '#f2c46b'; c.fillText('+1', p.x, p.y - p.t * 40); } c.globalAlpha = 1;
}
$('#gStart').addEventListener('click', gStart);
$('#gDrop').addEventListener('click', gDrop);
gcv.addEventListener('pointerdown', e => { if (gState === 'play') { e.preventDefault(); gDrop(); } });
gameEl.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && gState === 'play') { e.preventDefault(); gDrop(); } });
// ---------- gửi lại lời chúc + sổ lưu bút (cách làm của thiệp "Thư mời") ----------
// Dán URL ứng dụng web Apps Script (xem apps-script/Code.gs) vào đây. Để trống thì lời chúc được lưu cục bộ trên trình duyệt.
const SHEET_URL = 'https://script.google.com/macros/s/AKfycbzBuVWDA60wz8IGQX4XJk0OvfeysvTIlNWNB9GVjavb_mauQLh5tz1y_E_bqT80mKzfIQ/exec';
const WALL_KEY = 'christmas_wall_2026';
const WALL_LIMIT = 50;
const STICKERS = {
  'item-snowman': 'item-snowman.webp',
  'item-cocoa': 'item-cocoa.webp',
  'item-candle': 'item-candle.webp',
  'item-star': 'item-star.webp',
  'orn-bells': 'orn-bells.webp',
  'orn-wreath': 'orn-wreath.webp',
  'orn-bauble': 'orn-bauble.webp',
  'orn-stocking': 'orn-stocking.webp',
  'holly': 'holly.webp',
  'wax-seal': 'wax-seal.webp',
};
const wf = $('#wf'), wfMsg = $('#wfMsg'), wfBtn = $('#wfBtn'), stkGrid = $('#stkGrid'), sender = from || 'HungryKhang';
let pickedSticker = '';
if (to) wf.elements.name.value = to;
function clearSticker() {
  pickedSticker = '';
  stkGrid?.querySelectorAll('.stk').forEach(b => b.setAttribute('aria-pressed', 'false'));
}
stkGrid?.addEventListener('click', e => {
  const btn = e.target.closest('.stk');
  if (!btn) return;
  const id = btn.dataset.stk;
  if (!Object.prototype.hasOwnProperty.call(STICKERS, id)) return;
  const next = pickedSticker === id ? '' : id;
  clearSticker();
  if (next) {
    pickedSticker = next;
    btn.setAttribute('aria-pressed', 'true');
  }
});
function readLocalWall() {
  try {
    const raw = JSON.parse(localStorage.getItem(WALL_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter(w => w && typeof w.message === 'string').slice(0, WALL_LIMIT) : [];
  } catch { return []; }
}
function saveLocalWish(entry) {
  try {
    const list = [entry, ...readLocalWall()].slice(0, WALL_LIMIT);
    localStorage.setItem(WALL_KEY, JSON.stringify(list));
  } catch {}
}
function wishCard(w) {
  const card = document.createElement('article'); card.className = 'wish';
  if (w.sticker && Object.prototype.hasOwnProperty.call(STICKERS, w.sticker)) {
    const stk = document.createElement('img'); stk.className = 'wish-sticker';
    stk.src = `img/${STICKERS[w.sticker]}`; stk.alt = ''; stk.loading = 'lazy';
    card.append(stk);
  }
  const h = document.createElement('h4'); h.textContent = w.name; // dữ liệu người khác gửi: chỉ qua textContent
  const p = document.createElement('p'); p.textContent = w.message;
  card.append(h, p);
  return card;
}
async function loadWall() {
  if (!SHEET_URL) {
    const list = readLocalWall();
    $('#wallList').replaceChildren(...list.map(wishCard));
    $('#wall').hidden = !list.length;
    return;
  }
  try {
    const { list = [] } = await (await fetch(SHEET_URL)).json();
    $('#wallList').replaceChildren(...list.map(wishCard)); $('#wall').hidden = !list.length;
  } catch {} // sổ lưu bút chỉ là phần thêm; form vẫn chạy khi không tải được
}
// mã gửi do máy chủ cấp (dùng một lần, hợp lệ sau 3 giây): xin sẵn khi người xem bắt đầu điền form
let wishTk = null; // { p: Promise<string>, at: thời điểm nhận }
function fetchTk() {
  const at = Date.now();
  const p = fetch(`${SHEET_URL}?mode=token`).then(r => r.json()).then(o => o.tk || '').catch(() => '');
  wishTk = { p, at }; return wishTk;
}
wf.addEventListener('focusin', () => { if (SHEET_URL && !wishTk) fetchTk(); });
async function takeTk() {
  const t = wishTk || fetchTk(); wishTk = null;
  const tk = await t.p, wait = 3300 - (Date.now() - t.at);
  if (wait > 0) await new Promise(r => setTimeout(r, wait)); // máy chủ từ chối mã mới nhận dưới 3 giây
  return tk;
}
wf.addEventListener('submit', async e => {
  e.preventDefault();
  const f = wf.elements, name = clean(f.name.value) || 'Một người bạn', message = f.message.value.trim().slice(0, 600);
  if (f.website.value) return; // honeypot: chỉ bot mới điền ô ẩn
  if (!message) { wfMsg.textContent = 'Bạn viết vài dòng chúc trước đã nhé'; return f.message.focus(); }
  wfBtn.disabled = true; wfBtn.textContent = 'Đang gửi…'; wfMsg.textContent = '';
  try {
    if (!SHEET_URL) { // chưa cài sổ lưu bút: lưu cục bộ & treo ngay lên sổ lưu bút
      const entry = { name, message, sticker: pickedSticker, time: new Date().toISOString() };
      saveLocalWish(entry);
      $('#wallList').prepend(wishCard(entry)); $('#wall').hidden = false;
      wfMsg.textContent = 'Đã treo lời chúc lên sổ lưu bút cho những người đến sau!';
    } else {
      // body là chuỗi (text/plain) để khỏi bị CORS preflight, Apps Script không trả lời được preflight
      const tk = await takeTk();
      const res = await fetch(SHEET_URL, { method: 'POST', body: JSON.stringify({ name, message, sticker: pickedSticker, cid: cid(), tk }) });
      const out = await res.json().catch(() => ({ error: 'Sổ lưu bút đang bận, bạn thử lại sau ít phút nhé' }));
      if (!out.ok) { wishTk = { p: Promise.resolve(tk), at: 0 }; throw new Error(out.error || 'Gửi chưa được'); } // lời bị lọc: mã chưa dùng, sửa rồi gửi lại bằng chính mã đó
      wfMsg.textContent = `Cảm ơn ${name}! ${sender} nhận được lời chúc rồi.`; loadWall();
    }
    logStat('wish', name);
    wfBtn.textContent = 'Đã gửi ✓'; f.message.value = ''; clearSticker();
    setTimeout(() => { wfBtn.disabled = false; wfBtn.textContent = 'Gửi thêm lời chúc'; }, 2500);
  } catch (err) {
    wfMsg.textContent = err instanceof TypeError ? 'Mạng đang chập chờn, bạn thử gửi lại nhé' : err.message;
    wfBtn.disabled = false; wfBtn.textContent = 'Gửi lời chúc';
  }
});
loadWall();
logStat('view', deviceInfo());
}
