// 냥자리 - 앱 화면·게임 진행 (v0.3 UX 개편)
import { rng, hashStr, generatePuzzle, decode, makeUnits, findStep, attacks, TIERS } from './engine.js';
import { LEVELS } from './levels.js';
import { CATS, CAT_BY_ID, RARE_LABEL, catSVG } from './cats.js';
import { Social } from './social.js';
import { icon as I } from './icons.js';

export const APP_VER = '0.6.1';
const PRIVACY_URL = 'https://leejiwoong.github.io/nyang-jari/privacy.html';
const PALETTE = [
  { n: '코랄' }, { n: '주황' }, { n: '노랑' }, { n: '연두' }, { n: '민트' },
  { n: '하늘' }, { n: '남색' }, { n: '보라' }, { n: '자주' },
];
const SAVE_KEY = 'nyangjari.v1';
const HINT_COST = 10, CONTINUE_COST = 20, GACHA_COST = 30, TA_SECONDS = 180;
const DAILY_CFG = [ // 일~토
  { n: 9, min: 5, max: 6, label: '일요일 · 최고 난도' },
  { n: 6, min: 1, max: 2, label: '월요일 · 가볍게' },
  { n: 7, min: 2, max: 3, label: '화요일 · 보통' },
  { n: 7, min: 3, max: 4, label: '수요일 · 보통+' },
  { n: 8, min: 3, max: 4, label: '목요일 · 어려움' },
  { n: 8, min: 4, max: 5, label: '금요일 · 어려움+' },
  { n: 9, min: 4, max: 6, label: '토요일 · 전문가' },
];
const CHAPTERS = [
  { a: 0, b: 10, name: '창가 햇살', n: 5, tier: '쉬움', bg: 'c-bg4' },
  { a: 10, b: 25, name: '거실 소파', n: 6, tier: '쉬움', bg: 'c-bg6' },
  { a: 25, b: 50, name: '골목 담장', n: 7, tier: '보통', bg: 'c-bg3' },
  { a: 50, b: 90, name: '지붕 위', n: 8, tier: '어려움', bg: 'c-bg2' },
  { a: 90, b: 140, name: '달빛 정원', n: 9, tier: '전문가', bg: 'c-bg5' },
  { a: 140, b: 200, name: '고양이 별', n: 9, tier: '달인', bg: 'c-bg1' },
];
const chapterOf = i => CHAPTERS.find(c => i >= c.a && i < c.b) || CHAPTERS[CHAPTERS.length - 1];

// ---------- 저장 ----------
function defaults() {
  return {
    v: 1, coins: 30, owned: { cheese: 1 }, fav: 'cheese',
    stage: { stars: {}, unlockedCats: 0 },
    daily: {}, streak: { cur: 0, best: 0, last: '' },
    stats: { played: 0, cleared: 0, perfect: 0, best: {}, ta: 0, mist: 0, hints: 0 },
    set: { autoX: true, sound: true, vib: true, placeMode: false, theme: 'auto', pattern: false },
    tut: false, cur: null, nick: '',
  };
}
let S;
try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { S = defaults(); }
for (const k of ['stage', 'streak', 'stats', 'set']) S[k] = Object.assign(defaults()[k], S[k]);
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { } }

// ---------- 테마 ----------
const darkMQ = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
function applyTheme() {
  const t = S.set.theme || 'auto';
  const dark = t === 'dark' || (t === 'auto' && darkMQ && darkMQ.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = dark ? '#1C1820' : '#FFF6EA';
}
darkMQ && darkMQ.addEventListener && darkMQ.addEventListener('change', applyTheme);
applyTheme();

// ---------- 소리·진동 ----------
let AC = null, NOISE = null;
function audio() {
  AC = AC || new (window.AudioContext || window.webkitAudioContext)();
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function noiseBuf(ac) {
  if (NOISE) return NOISE;
  const len = Math.floor(ac.sampleRate * 0.4);
  const b = ac.createBuffer(1, len, ac.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  NOISE = b; return b;
}
function tone(freqs, dur = 0.12, type = 'sine', vol = 0.12, delay = 0) {
  if (!S.set.sound) return;
  try {
    const ac = audio();
    const t0 = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freqs[0], t0);
    freqs.forEach((f, i) => { if (i) o.frequency.linearRampToValueAtTime(f, t0 + (dur * i) / (freqs.length - 1)); });
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.03);
  } catch { }
}
// 키캡 타건음: 짧은 클릭 어택 + 묵직한 바닥 thock (파일 없이 Web Audio로 합성, 누를 때마다 미세하게 다름)
// kind: 'x'(✕ 표시) · 'place'(고양이 놓기, 더 묵직) · 'erase'(지우기, 가볍게)
function keycap(kind = 'x') {
  if (!S.set.sound) return;
  try {
    const ac = audio();
    const t0 = ac.currentTime + 0.001;
    const pitch = 0.9 + Math.random() * 0.2;
    const cfg = {
      x: { click: 3100, cVol: 0.17, cDur: 0.022, th: 190, tVol: 0.17, tDur: 0.075, low: 0.55, lp: 720 },
      place: { click: 2700, cVol: 0.16, cDur: 0.026, th: 148, tVol: 0.24, tDur: 0.105, low: 0.62, lp: 600 },
      erase: { click: 3900, cVol: 0.11, cDur: 0.016, th: 240, tVol: 0.09, tDur: 0.05, low: 0.4, lp: 900 },
    }[kind] || { click: 3100, cVol: 0.17, cDur: 0.022, th: 190, tVol: 0.17, tDur: 0.075, low: 0.55, lp: 720 };
    // 1) 스위치 클릭 어택 — 밴드패스 노이즈 버스트
    const ns = noiseBuf(ac);
    const s1 = ac.createBufferSource(); s1.buffer = ns;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = cfg.click * pitch; bp.Q.value = 1.1;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const g1 = ac.createGain();
    g1.gain.setValueAtTime(0.0001, t0); g1.gain.exponentialRampToValueAtTime(cfg.cVol, t0 + 0.002); g1.gain.exponentialRampToValueAtTime(0.0001, t0 + cfg.cDur);
    s1.connect(bp).connect(hp).connect(g1).connect(ac.destination);
    s1.start(t0, Math.random() * 0.2); s1.stop(t0 + cfg.cDur + 0.02);
    // 2) 바닥 닿는 thock — 떨어지는 저음 사인
    const o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(cfg.th * 1.9 * pitch, t0); o.frequency.exponentialRampToValueAtTime(cfg.th * pitch, t0 + 0.035);
    const g2 = ac.createGain();
    g2.gain.setValueAtTime(0.0001, t0); g2.gain.exponentialRampToValueAtTime(cfg.tVol, t0 + 0.004); g2.gain.exponentialRampToValueAtTime(0.0001, t0 + cfg.tDur);
    o.connect(g2).connect(ac.destination); o.start(t0); o.stop(t0 + cfg.tDur + 0.02);
    // 3) 하우징 울림 — 낮게 걸러진 짧은 노이즈
    const s2 = ac.createBufferSource(); s2.buffer = ns;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cfg.lp * pitch; lp.Q.value = 0.7;
    const g3 = ac.createGain();
    g3.gain.setValueAtTime(0.0001, t0); g3.gain.exponentialRampToValueAtTime(cfg.cVol * cfg.low, t0 + 0.004); g3.gain.exponentialRampToValueAtTime(0.0001, t0 + cfg.cDur * 1.8);
    s2.connect(lp).connect(g3).connect(ac.destination);
    s2.start(t0, Math.random() * 0.2); s2.stop(t0 + 0.08);
  } catch { }
}
// 첫 터치에서 오디오 잠금을 풀어 둠 (모바일·APK 자동재생 제한 대비)
function unlockAudio() { if (!S.set.sound) return; try { audio(); } catch { } }
window.addEventListener('pointerdown', unlockAudio, { passive: true });
const sfx = {
  tap: () => tone([900], 0.05, 'sine', 0.04),
  x: () => keycap('x'),
  erase: () => keycap('erase'),
  cat: () => { keycap('place'); tone([660, 990], 0.14, 'triangle', 0.09, 0.03); tone([1320], 0.16, 'sine', 0.04, 0.11); },
  // 행·열·구역 완성: 고양이 놓는 소리 위에 얹는 경쾌한 '딱!' 3음 (놓을수록 반음계로 올라감)
  line: n => {
    const semis = [0, 2, 4, 7, 9, 12, 14, 16, 19];
    const f = 880 * Math.pow(2, semis[Math.min(Math.max(n, 1), semis.length) - 1] / 12);
    tone([f], 0.09, 'triangle', 0.05, 0.11);
    tone([f * 1.5], 0.11, 'sine', 0.04, 0.19);
    tone([f * 2], 0.17, 'sine', 0.032, 0.27);
  },
  // 미션 클리어 축하 팡파르
  mission: () => {
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093].forEach((f, i) => tone([f], 0.2, 'triangle', 0.085, i * 0.075));
    [261.63, 329.63, 392, 523.25].forEach(f => tone([f], 0.7, 'sine', 0.032, 0.18));
    [2093, 2637, 3136, 2637].forEach((f, i) => tone([f], 0.2, 'sine', 0.022, 0.66 + i * 0.085));
  },
  bad: () => { keycap('x'); tone([220, 140], 0.28, 'square', 0.05); tone([180, 110], 0.3, 'sine', 0.08); },
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone([f], 0.22, 'triangle', 0.09, i * 0.09)),
  star: k => tone([784 * Math.pow(1.26, k)], 0.25, 'triangle', 0.09),
  coin: () => { tone([988], 0.07, 'square', 0.03); tone([1318], 0.12, 'square', 0.03, 0.06); },
  open: () => tone([440, 660], 0.12, 'sine', 0.05),
};
function vib(ms) { if (S.set.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch { } }

// ---------- 공통 ----------
const $app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = sec => { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
function today(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function addDays(ds, n) { const [y, m, d] = ds.split('-').map(Number); return today(new Date(y, m - 1, d + n)); }
const streakNow = () => (S.streak.last === today() || S.streak.last === addDays(today(), -1)) ? S.streak.cur : 0;
const fishHTML = (n) => `<span class="fish-i">${I('fish')}</span>${n ?? ''}`;
let toastT = null;
function toast(msg, ic) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = (ic ? I(ic, 'sm') : '') + `<span>${esc(msg)}</span>`;
  // 게임 화면에서는 아래 버튼 줄 바로 위에 띄워 판을 가리지 않게 해요
  const host = document.querySelector('.game-scr #gBottom');
  if (host) t.classList.add('in-game');
  (host || document.body).appendChild(t);
  clearTimeout(toastT); toastT = setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, 2000);
}
function sheet(html, { center = false, onMount, dismiss = true } = {}) {
  closeSheet(true);
  const bg = document.createElement('div'); bg.className = 'sheet-bg' + (center ? ' center' : '');
  bg.innerHTML = `<div class="sheet" role="dialog">${html}</div>`;
  if (dismiss) bg.addEventListener('click', e => { if (e.target === bg) closeSheet(); });
  document.body.appendChild(bg); onMount && onMount(bg); return bg;
}
function closeSheet(instant) {
  document.querySelectorAll('.sheet-bg').forEach(b => {
    if (instant) { b.remove(); return; }
    if (b.classList.contains('closing')) return;
    b.classList.add('closing'); setTimeout(() => b.remove(), 200);
  });
}
const sheetOpen = () => !!document.querySelector('.sheet-bg:not(.closing)');
function confetti(n = 40) {
  const col = ['#FF7A59', '#FFC23D', '#5B7CFA', '#2FB574', '#F2668F', '#8C6BF0'];
  for (let i = 0; i < n; i++) {
    const s = document.createElement('div'); s.className = 'confetti';
    s.style.left = Math.random() * 100 + 'vw'; s.style.background = col[i % col.length];
    s.style.animationDuration = 1.6 + Math.random() * 1.6 + 's'; s.style.animationDelay = Math.random() * 0.5 + 's';
    s.style.transform = `rotate(${Math.random() * 360}deg)`;
    document.body.appendChild(s); setTimeout(() => s.remove(), 4000);
  }
}
const coinHTML = () => `<span class="coin" id="coins"><span class="fishc">${I('fish')}</span><span id="coinN">${S.coins}</span></span>`;
function addCoins(n) {
  S.coins += n; save();
  const c = document.getElementById('coins'); if (!c) return;
  c.querySelector('#coinN').textContent = S.coins; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
}
const ownedList = () => [S.fav, ...CATS.map(c => c.id).filter(id => S.owned[id] && id !== S.fav)].filter(id => S.owned[id]);
const starsIcons = (n, max = 3) => Array.from({ length: max }, (_, k) => I('star', k < n ? 'on' : '')).join('');

function pickCat(rand, preferNew = true, minRare = 1) {
  const w = { 1: 70, 2: 25, 3: 5 };
  let pool = CATS.filter(c => c.rare >= minRare);
  if (preferNew) { const fresh = pool.filter(c => !S.owned[c.id]); if (fresh.length) pool = fresh; }
  const tot = pool.reduce((a, c) => a + w[c.rare], 0);
  let x = rand() * tot;
  for (const c of pool) { x -= w[c.rare]; if (x <= 0) return c; }
  return pool[pool.length - 1];
}
function grantCat(cat) {
  const isNew = !S.owned[cat.id];
  S.owned[cat.id] = (S.owned[cat.id] || 0) + 1;
  if (!isNew) S.coins += 10;
  save(); return isNew;
}
const revealHTML = (cat, isNew, title) => `<div class="reveal"><div class="rv-t">${esc(title || (isNew ? '새 고양이를 만났어요!' : '또 만났어요! 츄르 +10'))}</div><div class="rv-cat">${catSVG(cat)}</div><div class="rv-n">${esc(cat.name)}</div><span class="chip ${cat.rare === 3 ? 'gold' : cat.rare === 2 ? 'blue' : 'muted'}">${RARE_LABEL[cat.rare]}</span></div>`;

function colorOrder(seed) {
  const r = rng((seed ^ 0x9E3779B9) >>> 0);
  const o = [...Array(PALETTE.length).keys()];
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}
function thumbHTML(p, seed, cls = '') {
  const o = colorOrder(seed);
  return `<div class="thumb ${cls}" style="grid-template-columns:repeat(${p.n},1fr)">${p.reg.map(g => `<i style="background:var(--r${o[g]})"></i>`).join('')}</div>`;
}

// ---------- 화면 틀 ----------
let CUR = 'home', TICK = null, PENDING_RELOAD = false;
const TABS = [['home', 'house', '홈'], ['stage', 'puzzle', '스테이지'], ['dex', 'book-open', '도감'], ['friends', 'users', '친구'], ['stats', 'chart-column', '기록']];
function screen(name, html, { tab = false, cls = '' } = {}) {
  clearInterval(TICK); TICK = null; closeSheet(true); stopTimer();
  if (name !== 'game') G = null;
  CUR = name;
  const tabs = tab ? `<nav class="tabbar">${TABS.map(([k, ic, t]) => `<button class="tab ${k === name ? 'on' : ''}" data-tab="${k}">${I(ic)}<span>${t}</span>${k === 'home' && !S.daily[today()] && name !== 'home' ? '<i class="dot"></i>' : ''}</button>`).join('')}</nav>` : '';
  $app.innerHTML = `<div class="screen ${tab ? 'with-tab' : ''} ${cls}">${html}</div>${tabs}`;
  window.scrollTo(0, 0);
  $app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { if (b.dataset.tab === CUR) return; sfx.tap(); ROUTES[b.dataset.tab](); });
}
const on = (id, f) => { const el = document.getElementById(id); el && el.addEventListener('click', e => { sfx.tap(); f(e); }); };

// ---------- 홈 ----------
function renderHome() {
  if (PENDING_RELOAD) { location.reload(); return; }
  const fav = CAT_BY_ID[S.fav] || CATS[0];
  const next = nextStage();
  const heroId = S.cur && S.cur.mode === 'stage' ? S.cur.id : next;
  const ch = chapterOf(heroId);
  const chDone = Object.keys(S.stage.stars).filter(k => +k >= ch.a && +k < ch.b).length;
  const allDone = Object.keys(S.stage.stars).length >= LEVELS.length;
  const hp = decode(LEVELS[heroId]);
  const td = today(), dd = S.daily[td], dc = DAILY_CFG[new Date().getDay()];
  const st = streakNow();
  const ownedIds = ownedList();
  const resume = S.cur && S.cur.mode !== 'ta' && S.cur.mode !== 'stage';
  // 이번 주 (월~일)
  const now = new Date(); const dow = (now.getDay() + 6) % 7;
  const week = Array.from({ length: 7 }, (_, k) => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow + k); return today(d); });
  const wnames = ['월', '화', '수', '목', '금', '토', '일'];
  const reward = 20 + Math.min(st + 1, 7) * 5;
  screen('home', `
    <div class="home-top">
      <button class="avatar press" id="bAvatar" aria-label="대표 고양이">${catSVG(fav)}</button>
      <div class="hello"><small>${esc(S.nick || '냥집사')}님, 안녕하세요</small><b class="logo">냥<b>자리</b></b></div>
      ${coinHTML()}
      <button class="ibtn" id="bSet" aria-label="설정">${I('settings')}</button>
    </div>
    <button class="hero press" id="bHero">
      <span class="h-chip">${I('paw-print', 'sm')} ${ch.name} · ${ch.n}×${ch.n}</span>
      <div class="h-title">${allDone ? '모두 깼어요!' : `스테이지 ${heroId + 1}`}</div>
      <div class="h-sub">${S.cur && S.cur.mode === 'stage' ? '하던 퍼즐이 기다려요' : `${ch.tier} · 챕터 ${chDone}/${ch.b - ch.a}`}</div>
      <div class="h-bar"><i style="width:${Math.round(chDone / (ch.b - ch.a) * 100)}%"></i></div>
      <span class="h-go">${I('play', 'sm')} ${S.cur && S.cur.mode === 'stage' ? '이어서 풀기' : allDone ? '다시 풀기' : '풀러 가기'}</span>
      <div class="h-art">${thumbHTML(hp, hashStr('stage' + heroId), 'h-thumb')}<div class="h-cat">${catSVG(fav)}</div></div>
    </button>
    ${resume ? `<button class="resume press" id="bResume">${I('play')}<span>하던 퍼즐 이어하기<small>${esc(S.cur.title || S.cur.label || '')}</small></span></button>` : ''}
    <button class="card daily press" id="bDaily">
      <div class="d-head"><span class="d-ico">${I('calendar-days')}</span><div><div class="d-t">오늘의 퍼즐</div><div class="d-s">${dc.label} · ${dc.n}×${dc.n}</div></div>
      <span class="flame ${st ? '' : 'off'}">${I('flame')}${st}</span></div>
      <div class="week">${week.map((ds, k) => `<div>${wnames[k]}<span class="${S.daily[ds] ? 'ok' : ''} ${ds === td ? 'today' : ''}">${S.daily[ds] ? I('check') : +ds.slice(8)}</span></div>`).join('')}</div>
      <div class="d-foot">${dd ? `<span class="muted">완료 ${fmt(dd.t)} · 다음 퍼즐까지 <b class="num" id="cd"></b></span><span class="chip">${I('circle-check')} 완료</span>` : `<span class="muted">완료하면 ${fishHTML('+' + reward)}${(st + 1) % 7 === 0 ? ' · 새 고양이!' : ''}</span><span class="btn primary sm">${I('play', 'sm')} 도전</span>`}</div>
    </button>
    <div class="modes">
      <button class="mode press" id="bTA"><span class="m-ico c-bg2">${I('timer')}</span><div><div class="m-t">타임어택</div><div class="m-s">3분 · 최고 ${S.stats.ta}개</div></div></button>
      <button class="mode press" id="bFree"><span class="m-ico c-bg3">${I('dices')}</span><div><div class="m-t">자유 플레이</div><div class="m-s">난이도 4단계</div></div></button>
    </div>
    <button class="card collect press" id="bDex">
      <div class="faces">${ownedIds.slice(0, 4).map(id => `<span>${catSVG(CAT_BY_ID[id])}</span>`).join('')}</div>
      <div class="c-main"><div class="c-t">고양이 도감 <span>${ownedIds.length}/${CATS.length}</span></div><div class="bar"><i style="width:${ownedIds.length / CATS.length * 100}%"></i></div></div>
      ${I('chevron-right')}
    </button>
    <div class="muted" style="text-align:center;font-size:12px;margin-top:6px">광고 없음 · 오프라인 플레이 · v${APP_VER}</div>`, { tab: true });
  on('bAvatar', renderDex); on('bSet', renderSettings);
  on('bHero', () => { if (S.cur && S.cur.mode === 'stage') resumeGame(); else startStage(allDone ? 0 : next); });
  on('bResume', resumeGame);
  on('bDaily', () => { if (S.daily[today()]) { toast('오늘 퍼즐은 끝! 내일 또 만나요', 'calendar-days'); } else firstRules(startDaily); });
  on('bTA', () => firstRules(startTA)); on('bFree', renderFree); on('bDex', renderDex);
  if (dd) {
    const cd = () => { const n = new Date(); const t = (new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n) / 1000; const el = document.getElementById('cd'); if (!el) return; el.textContent = `${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor(t % 3600 / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`; if (t < 1.2) setTimeout(renderHome, 1500); };
    cd(); TICK = setInterval(cd, 1000);
  }
}

// ---------- 규칙 ----------
function showRules(after, first) {
  const p = decode(LEVELS[0]); const o = colorOrder(hashStr('stage0'));
  let mini = `<div class="board mini" style="--n:${p.n};width:180px;min-width:0">`;
  for (let i = 0; i < p.n * p.n; i++) {
    const r = (i / p.n) | 0, c = i % p.n, g = p.reg[i];
    mini += `<div class="cell r${o[g]}"><i class="cap"></i>${p.sol[r] === c ? `<div class="cat" style="animation:none">${catSVG(CATS[0])}</div>` : ''}</div>`;
  }
  mini += '</div>';
  sheet(`<h3>이렇게 놀아요</h3>${mini}
    <div class="rules">
      <div class="rule"><span class="n">1</span><span>색 구역마다 고양이 <b>딱 1마리</b></span></div>
      <div class="rule"><span class="n">2</span><span>가로줄·세로줄마다 고양이 <b>딱 1마리</b></span></div>
      <div class="rule"><span class="n">3</span><span>고양이끼리는 <b>대각선까지 붙으면 안 돼요</b></span></div>
    </div>
    <div class="ctrl">
      <div>${I('hand')} 한 번 톡: ✕ 표시</div><div>${I('paw-print')} 두 번 톡·꾹: 고양이</div>
      <div>${I('pencil')} 쭉 끌기: 여러 칸 ✕</div><div>${I('heart')} 틀리면 하트 -1</div>
    </div>
    <div class="btns">${first ? `<button class="btn primary lg" id="mTut">${I('hand')} 스테이지 1에서 차근차근 배우기</button><button class="btn" id="mOk">알겠어요, 바로 할게요</button>` : '<button class="btn primary lg" id="mOk">알겠어요!</button>'}</div>`, {
    onMount: bg => {
      bg.querySelector('#mOk').onclick = () => { if (after) { closeSheet(true); after(); } else closeSheet(); };
      const t = bg.querySelector('#mTut'); if (t) t.onclick = () => { closeSheet(true); startStage(0); };
    },
  });
}
// 처음 온 사람이 스테이지 1(처음 배우기)을 거치지 않고 다른 놀이로 가면 규칙부터 한 번 보여 줘요
function firstRules(then) {
  if (S.tut || S.rules || Object.keys(S.stage.stars).length) { then(); return; }
  S.rules = 1; save(); showRules(then, true);
}

// ---------- 스테이지 ----------
function nextStage() { let i = 0; while (S.stage.stars[i] && i < LEVELS.length - 1) i++; return i; }
function renderStages() {
  const next = nextStage();
  let html = `<div class="topbar"><h2>스테이지</h2>${coinHTML()}</div>`;
  for (const ch of CHAPTERS) {
    const done = Object.keys(S.stage.stars).filter(k => +k >= ch.a && +k < ch.b);
    const stars = done.reduce((a, k) => a + S.stage.stars[k], 0);
    const locked = ch.a > next;
    html += `<section class="chapter ${locked ? 'ch-lock' : ''}"><div class="ch-head"><span class="ch-ico ${ch.bg}">${ch.n}×${ch.n}</span><div class="ch-info"><b>${ch.name}</b><small>${ch.tier} · ${done.length}/${ch.b - ch.a}개</small><div class="bar"><i style="width:${done.length / (ch.b - ch.a) * 100}%"></i></div></div><span class="ch-stars">${I('star')}${stars}/${(ch.b - ch.a) * 3}</span></div><div class="stages">`;
    for (let i = ch.a; i < ch.b && i < LEVELS.length; i++) {
      const s = S.stage.stars[i] || 0, lock = i > next;
      html += lock ? `<button class="stg lock" disabled>${I('lock')}</button>`
        : `<button class="stg press ${i === next && !s ? 'next' : ''} ${s === 3 ? 'perfect' : ''}" data-i="${i}">${i === next && !s ? `<span class="paw">${I('paw-print')}</span>` : ''}${i + 1}<span class="st">${starsIcons(s)}</span></button>`;
    }
    html += '</div></section>';
  }
  screen('stage', html, { tab: true });
  $app.querySelectorAll('.stg[data-i]').forEach(b => b.onclick = () => { sfx.tap(); startStage(+b.dataset.i); });
  const nb = $app.querySelector('.stg.next'); nb && setTimeout(() => nb.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120);
}
function startStage(i) {
  const p = decode(LEVELS[i]); const ch = chapterOf(i);
  startGame({ mode: 'stage', id: i, p, title: `스테이지 ${i + 1}`, sub: `${ch.name} · ${p.n}×${p.n} ${ch.tier}`, seed: hashStr('stage' + i) });
}

// ---------- 오늘의 퍼즐 ----------
function dailyPuzzle(ds) {
  const [y, m, d] = ds.split('-').map(Number);
  const cfg = DAILY_CFG[new Date(y, m - 1, d).getDay()];
  const rand = rng(hashStr('nyangjari-daily-' + ds));
  return { p: generatePuzzle(cfg.n, rand, cfg.min, cfg.max, 300), cfg };
}
function startDaily() {
  const ds = today();
  const { p, cfg } = dailyPuzzle(ds);
  startGame({ mode: 'daily', id: ds, p, title: '오늘의 퍼즐', sub: `${+ds.slice(5, 7)}월 ${+ds.slice(8)}일 · ${cfg.n}×${cfg.n}`, seed: hashStr(ds) });
}

// ---------- 자유 플레이 ----------
function renderFree() {
  const desc = { easy: ['5×5~6×6', '규칙 익히기', 'c-bg3'], normal: ['7×7', '줄과 구역 겹쳐 보기', 'c-bg4'], hard: ['8×8', '여러 구역 묶어 보기', 'c-bg2'], expert: ['9×9', '놓아 보고 막히는지 따지기', 'c-bg5'] };
  let html = `<div class="topbar"><button class="ibtn" id="bBack">${I('arrow-left')}</button><h2>자유 플레이</h2>${coinHTML()}</div>
    <p class="muted" style="margin:0 4px 14px;font-size:14px;line-height:1.55">매번 새 퍼즐이 나와요. 정답은 하나뿐이고, 찍지 않고 논리로 풀려요.</p><div class="list">`;
  for (const [k, t] of Object.entries(TIERS)) {
    const best = S.stats.best['f' + k]; const [sz, d, bg] = desc[k];
    html += `<button class="li press" data-k="${k}"><span class="li-ico ${bg}">${I('grid-3x3')}</span><span class="li-t">${t.label} <span class="chip muted">${sz}</span><small>${d}${best ? ` · 최고 ${fmt(best)}` : ''}</small></span><span class="chev">${I('chevron-right')}</span></button>`;
  }
  html += '</div>';
  screen('free', html);
  on('bBack', renderHome);
  $app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { sfx.tap(); firstRules(() => startFree(b.dataset.k)); });
}
function startFree(k) {
  const t = TIERS[k];
  const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  const rand = rng(seed);
  const n = t.sizes[Math.floor(rand() * t.sizes.length)];
  const p = generatePuzzle(n, rand, t.minLevel, t.maxLevel, 300);
  startGame({ mode: 'free', id: k, p, title: '자유 플레이', sub: `${t.label} · ${n}×${n}`, seed });
}

// ---------- 타임어택 ----------
let TA = null;
function startTA() {
  sheet(`<div style="text-align:center"><span class="m-ico c-bg2" style="width:72px;height:72px;border-radius:24px;display:inline-grid;place-items:center;color:#fff">${I('timer', 'xl')}</span></div>
    <h3 style="margin-top:10px">타임어택</h3><p class="lead">3분 동안 6×6 퍼즐을 최대한 많이 풀어요.<br>틀리면 <b>10초</b>가 줄고, 힌트는 없어요.</p>
    <div class="stats3"><div>최고 기록<b>${S.stats.ta}개</b></div><div>한 판 보상<b>${fishHTML(3)}</b></div><div>시간<b>3:00</b></div></div>
    <div class="btns"><button class="btn primary lg" id="mGo">${I('play')} 시작!</button></div>`, {
    onMount: bg => bg.querySelector('#mGo').onclick = () => { closeSheet(true); TA = { left: TA_SECONDS, solved: 0 }; nextTA(); },
  });
}
function nextTA() {
  const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  const p = generatePuzzle(6, rng(seed), 1, 2, 100);
  startGame({ mode: 'ta', id: 'ta', p, title: '타임어택', sub: '6×6 · 틀리면 -10초', seed });
}

// ---------- 게임 ----------
// mark: 0 빈칸, 1 ✕, 2 자동 표시(점), 3 틀린 자리(빨간 ✕), 4 고양이
let G = null, timerId = null, COACH = null;
function startGame(cfg, restored) {
  closeSheet(true);
  const p = cfg.p; const N = p.n;
  const o = colorOrder(cfg.seed || 1);
  const owned = ownedList();
  const off = Math.floor(rng(cfg.seed || 1)() * 100);
  G = {
    ...cfg, N, units: makeUnits(N, p.reg),
    cidx: p.reg.map(g => o[g]), regColor: [...Array(N).keys()].map(g => PALETTE[o[g]]),
    catOf: [...Array(N).keys()].map(g => owned[(g + off) % owned.length]),
    mark: new Array(N * N).fill(0), hearts: 3, mistakes: 0, hints: 0, freeHint: cfg.mode === 'ta' ? 0 : 1,
    elapsed: 0, undo: [], done: false, hint: null, lastPlace: null,
  };
  if (restored) Object.assign(G, restored);
  if (cfg.mode !== 'ta' && !restored) S.stats.played++;
  persistGame();
  renderGame();
  startTimer();
  if (cfg.mode === 'stage' && cfg.id === 0 && !S.tut && !G.mark.includes(4)) setTimeout(() => startCoach(0), 450);
}
function persistGame() {
  if (!G || G.mode === 'ta') { save(); return; }
  if (G.done) { S.cur = null; save(); return; }
  S.cur = { mode: G.mode, id: G.id, title: G.title, sub: G.sub, seed: G.seed, p: G.p, st: { mark: G.mark, hearts: G.hearts, mistakes: G.mistakes, hints: G.hints, freeHint: G.freeHint, elapsed: G.elapsed } };
  save();
}
function resumeGame() {
  const c = S.cur; if (!c) return;
  if (c.mode === 'daily' && c.id !== today()) { S.cur = null; save(); toast('어제 퍼즐은 끝났어요. 오늘 퍼즐로 가요!', 'calendar-days'); startDaily(); return; }
  const title = c.title || c.label || '퍼즐', sub = c.sub || '';
  startGame({ mode: c.mode, id: c.id, title, sub, seed: c.seed, p: c.p }, c.st);
}
function startTimer() {
  stopTimer();
  let last = performance.now();
  timerId = setInterval(() => {
    const now = performance.now(); const dt = (now - last) / 1000; last = now;
    if (!G || G.done || document.hidden || sheetOpen() || COACH) return;
    G.elapsed += dt;
    if (G.mode === 'ta') { TA.left -= dt; if (TA.left <= 0) { TA.left = 0; endTA(); return; } }
    updateTimer();
    if (Math.floor(G.elapsed) % 5 === 0) persistGame();
  }, 250);
}
function stopTimer() { if (timerId) clearInterval(timerId); timerId = null; }
function updateTimer() {
  const t = document.getElementById('timerT'); if (!t || !G) return;
  if (G.mode === 'ta') {
    t.textContent = fmt(TA.left);
    const warn = TA.left < 30;
    document.getElementById('timer')?.classList.toggle('warn', warn);
    const b = document.getElementById('taBar'); if (b) { b.firstElementChild.style.width = (TA.left / TA_SECONDS * 100) + '%'; b.classList.toggle('warn', warn); }
  } else t.textContent = fmt(G.elapsed);
}
const heartsHTML = () => `<span class="hearts" id="hearts">${[0, 1, 2].map(i => `<span class="heart ${i < G.hearts ? '' : 'lost'}" data-h="${i}">${I('heart')}</span>`).join('')}</span>`;
const helpText = () => S.set.placeMode ? '톡: 고양이 놓기 · 쭉 끌기: 여러 칸 ✕' : '톡: ✕ · 두 번 톡/꾹: 고양이 · 쭉 끌기: 여러 칸 ✕';

function renderGame() {
  const N = G.N, ta = G.mode === 'ta';
  let cells = '';
  for (let i = 0; i < N * N; i++) {
    cells += `<div class="cell r${G.cidx[i]}" data-i="${i}"><i class="cap"></i></div>`;
  }
  screen('game', `
    <div class="g-top"><button class="ibtn" id="bPause" aria-label="${ta ? '그만하기' : '일시정지'}">${I(ta ? 'x' : 'pause')}</button><div class="g-title"><b>${esc(G.title)}</b><small>${esc(G.sub || '')}</small></div><button class="ibtn" id="bRule" aria-label="규칙">${I('circle-help')}</button></div>
    <div class="hud" id="hud">
      <div class="hud-seg hud-lives" id="hudLives">${ta ? `<span class="hud-v">${I('trophy')}<span id="taSolved" class="num">${TA.solved}</span></span><span class="hud-lbl">해결</span>` : `${heartsHTML()}<span class="hud-lbl">남은 기회</span>`}</div>
      <div class="hud-seg hud-cats"><span class="hud-v">${I('paw-print')}<span id="catsN" class="num">0/${N}</span></span><span class="hud-lbl">고양이</span></div>
      <div class="hud-seg hud-time" id="timer"><span class="hud-v">${I('timer')}<span id="timerT" class="num"></span></span><span class="hud-lbl">${ta ? '남은 시간' : '시간'}</span></div>
    </div>
    ${ta ? '<div class="ta-bar" id="taBar"><i></i></div>' : ''}
    <div class="board-wrap"><div class="board ${S.set.pattern ? 'pat' : ''}" id="board" data-n="${N}" style="--n:${N}">${cells}</div></div>
    <div class="g-bottom" id="gBottom">
      <div class="tools">
        <button class="tbtn" id="tUndo" aria-label="되돌리기">${I('undo-2')}<span>되돌리기</span></button>
        <div class="seg ${S.set.placeMode ? 'place' : ''}" id="seg" role="tablist" aria-label="탭 동작">
          <button data-m="x" class="${S.set.placeMode ? '' : 'on'}" aria-label="✕ 표시 모드">${I('x')} 표시</button>
          <button data-m="cat" class="${S.set.placeMode ? 'on' : ''}" aria-label="고양이 놓기 모드">${I('paw-print')} 놓기</button>
        </div>
        <button class="tbtn" id="tHint" ${ta ? 'disabled' : ''} aria-label="힌트">${I('lightbulb')}<span>힌트</span><span id="hintBadge"></span></button>
      </div>
      <div class="g-help" id="gHelp">${helpText()}</div>
    </div>`, { cls: 'game-scr' });
  for (let i = 0; i < N * N; i++) paintCell(i);
  const lateToast = document.querySelector('body > .toast'); if (lateToast) { lateToast.classList.add('in-game'); document.getElementById('gBottom').appendChild(lateToast); }
  refreshDone(); updateTimer(); updateTools();
  on('bPause', () => ta ? confirmQuitTA() : pauseMenu());
  on('bRule', showRules);
  on('tUndo', undo);
  on('tHint', askHint);
  $app.querySelectorAll('#seg button').forEach(b => b.onclick = () => {
    const pm = b.dataset.m === 'cat'; if (pm === S.set.placeMode) return;
    S.set.placeMode = pm; save(); sfx.tap(); vib(8);
    document.getElementById('seg').classList.toggle('place', pm);
    $app.querySelectorAll('#seg button').forEach(x => x.classList.toggle('on', (x.dataset.m === 'cat') === pm));
    document.getElementById('gHelp').textContent = helpText();
  });
  bindBoard();
}
function updateTools() {
  if (!G) return;
  const u = document.getElementById('tUndo'); if (u) u.disabled = !G.undo.length || G.done;
  const hb = document.getElementById('hintBadge');
  if (hb && G.mode !== 'ta') hb.outerHTML = G.freeHint > 0 ? `<span id="hintBadge" class="badge">무료</span>` : `<span id="hintBadge" class="badge cost">${I('fish')}${HINT_COST}</span>`;
}
function cellEl(i) { return document.querySelector(`#board .cell[data-i="${i}"]`); }
// 키캡이 눌리는 애니메이션 (짧은 톡에도 보이도록)
function keyHit(i) {
  const el = cellEl(i); if (!el) return;
  el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
  clearTimeout(el._hitT); el._hitT = setTimeout(() => el.classList.remove('hit'), 210);
}
function paintCell(i, anim) {
  const el = cellEl(i); if (!el) return;
  el.querySelectorAll('.mk,.cat,.hpm').forEach(x => x.remove());
  const m = G.mark[i]; let h = '';
  if (m === 1) h = `<span class="mk x ${anim ? 'pop' : ''}">${I('x')}</span>`;
  else if (m === 2) h = '<span class="mk dot"></span>';
  else if (m === 3) h = `<span class="mk wrong">${I('x')}</span>`;
  else if (m === 4) h = `<div class="cat">${catSVG(CAT_BY_ID[G.catOf[G.p.reg[i]]] || CATS[0])}</div>`;
  if (h) el.insertAdjacentHTML('beforeend', h);
}
function refreshDone() {
  const N = G.N; const doneReg = new Set(); let cats = 0;
  for (let i = 0; i < N * N; i++) if (G.mark[i] === 4) { doneReg.add(G.p.reg[i]); cats++; }
  for (let i = 0; i < N * N; i++) { const el = cellEl(i); el && el.classList.toggle('done', doneReg.has(G.p.reg[i]) && G.mark[i] !== 4); }
  const cn = document.getElementById('catsN'); if (cn) cn.textContent = `${cats}/${N}`;
}
function burst(i) {
  const el = cellEl(i); if (!el) return;
  const col = ['#FFC23D', '#FF7A59', '#fff', '#5B7CFA', '#F2668F'];
  el.insertAdjacentHTML('beforeend', '<span class="ring"></span>');
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, d = el.offsetWidth * (0.6 + Math.random() * 0.3);
    const s = document.createElement('span'); s.className = 'spark'; s.style.background = col[k % col.length];
    s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d + 'px');
    el.appendChild(s);
  }
  setTimeout(() => el.querySelectorAll('.spark,.ring').forEach(x => x.remove()), 700);
}
// 고양이를 놓으면 막히는 칸(같은 줄·구역·주변)으로 키캡 반짝임과 점이 물결처럼 퍼짐
function sweepBlocked(from, cells, N) {
  const fr = (from / N) | 0, fc = from % N;
  cells.forEach(x => {
    const el = cellEl(x); if (!el) return;
    const dr = Math.abs(((x / N) | 0) - fr), dc = Math.abs((x % N) - fc);
    const dl = Math.round((Math.max(dr, dc) + Math.min(dr, dc) * 0.35) * 26);
    el.style.setProperty('--sd', dl + 'ms');
    el.classList.remove('sweep'); void el.offsetWidth; el.classList.add('sweep');
    clearTimeout(el._swT); el._swT = setTimeout(() => el.classList.remove('sweep'), 600 + dl);
  });
}

// 완성된 가로줄·세로줄·구역 셀 목록
function unitCells(type, idx) {
  const N = G.N, out = [];
  if (type === 'row') for (let c = 0; c < N; c++) out.push(idx * N + c);
  else if (type === 'col') for (let r = 0; r < N; r++) out.push(r * N + idx);
  else for (let i = 0; i < N * N; i++) if (G.p.reg[i] === idx) out.push(i);
  return out;
}
// 고양이를 놓아 가로줄·세로줄·구역이 완성되는 순간: 키캡 펀치 바운스 + 파동 링 + 완성된 줄·구역 하이라이트
function impactUnits(i) {
  const N = G.N, r = (i / N) | 0, c = i % N, g = G.p.reg[i];
  const targets = new Map(); // cell → { line, reg }
  const add = (cells, kind) => cells.forEach(x => {
    const t = targets.get(x) || { line: false, reg: false };
    t[kind] = true; targets.set(x, t);
  });
  add(unitCells('row', r), 'line');
  add(unitCells('col', c), 'line');
  add(unitCells('reg', g), 'reg');
  targets.forEach((t, x) => {
    const el = cellEl(x); if (!el) return;
    const dr = Math.abs(((x / N) | 0) - r), dc = Math.abs((x % N) - c);
    const dl = Math.round((Math.max(dr, dc) + Math.min(dr, dc) * 0.45) * 32);
    el.style.setProperty('--ud', dl + 'ms');
    el.classList.remove('uline', 'ureg'); void el.offsetWidth;
    if (t.line) el.classList.add('uline');
    if (t.reg) el.classList.add('ureg');
    clearTimeout(el._uT); el._uT = setTimeout(() => el.classList.remove('uline', 'ureg'), 840 + dl);
  });
  const el = cellEl(i);
  if (el) {
    el.insertAdjacentHTML('beforeend', '<span class="ring clear-ring"></span>');
    setTimeout(() => el.querySelectorAll('.clear-ring').forEach(x => x.remove()), 760);
  }
}
// 미션 클리어: 고양이 칸 반짝임(파동 링 + 별가루)
function winPop(el) {
  if (!el) return;
  el.insertAdjacentHTML('beforeend', '<span class="ring win-ring"></span>');
  const cols = ['#FFE27A', '#FFC23D', '#fff', '#FF9A6B'];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + Math.random() * 0.5, d = el.offsetWidth * (0.55 + Math.random() * 0.45);
    const s = document.createElement('span'); s.className = 'spark winspark'; s.style.background = cols[k % cols.length];
    s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d + 'px');
    s.style.animationDelay = Math.round(Math.random() * 70) + 'ms';
    el.appendChild(s);
  }
  setTimeout(() => el.querySelectorAll('.win-ring,.winspark').forEach(x => x.remove()), 1150);
}
// 미션 클리어: 보드 중심에서 사방으로 퍼지는 별빛·꽃잎 파티클
function starBurst(n = 30) {
  const b = document.getElementById('board');
  const rc = b ? b.getBoundingClientRect() : { left: innerWidth / 2 - 140, top: innerHeight / 2 - 140, width: 280, height: 280 };
  const cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
  const box = document.createElement('div'); box.className = 'party';
  document.body.appendChild(box);
  const cols = ['#FFC23D', '#FF7A59', '#FFD43B', '#F2668F', '#5B7CFA', '#2FB574', '#FFFFFF'];
  for (let k = 0; k < n; k++) {
    const s = document.createElement('span');
    s.className = 'party-p ' + (k % 3 === 1 ? 'petal' : k % 3 === 2 ? 'dot' : 'star');
    const a = (k / n) * Math.PI * 2 + Math.random() * 0.55;
    const dist = rc.width * (0.42 + Math.random() * 0.62);
    s.style.left = cx + 'px'; s.style.top = cy + 'px';
    s.style.background = cols[k % cols.length];
    s.style.setProperty('--tx', Math.round(Math.cos(a) * dist) + 'px');
    s.style.setProperty('--ty', Math.round(Math.sin(a) * dist) + 'px');
    s.style.setProperty('--rot', Math.round(Math.random() * 560 - 280) + 'deg');
    s.style.setProperty('--dur', (0.85 + Math.random() * 0.5).toFixed(2) + 's');
    s.style.setProperty('--delay', (Math.random() * 0.12).toFixed(2) + 's');
    box.appendChild(s);
  }
  setTimeout(() => box.remove(), 1900);
}

// 입력
let drag = null, lastTap = { i: -1, t: 0 };
function setCross(i) {
  document.querySelectorAll('#board .xh,#board .press').forEach(e => e.classList.remove('xh', 'press'));
  if (i < 0 || !G) return;
  const N = G.N, r = (i / N) | 0, c = i % N;
  for (let k = 0; k < N; k++) { cellEl(r * N + k)?.classList.add('xh'); cellEl(k * N + c)?.classList.add('xh'); }
  cellEl(i)?.classList.add('press');
}
function bindBoard() {
  const board = document.getElementById('board');
  const cellAt = e => { const el = document.elementFromPoint(e.clientX, e.clientY); const c = el && el.closest && el.closest('.cell'); return c && board.contains(c) ? +c.dataset.i : -1; };
  const cellW = () => (G ? board.getBoundingClientRect().width / G.N : 40);
  board.addEventListener('pointerdown', e => {
    if (G.done || drag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const i = cellAt(e); if (i < 0) return;
    e.preventDefault();
    try { board.setPointerCapture(e.pointerId); } catch { }
    drag = { start: i, last: i, moved: false, paint: null, changes: [], lp: false, pid: e.pointerId, x: e.clientX, y: e.clientY };
    setCross(i);
    drag.timer = setTimeout(() => { if (drag && !drag.moved) { drag.lp = true; vib(15); tryPlace(drag.start); } }, 400);
  });
  board.addEventListener('pointermove', e => {
    if (!drag || G.done || e.pointerId !== drag.pid) return;
    if (!drag.moved) {
      // 작은 손가락 흔들림은 탭으로 유지: 칸 크기의 1/3(최소 7px) 넘게 움직여야 드래그 시작
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < Math.max(7, cellW() * 0.33)) return;
      if (COACH && COACH.step === 0) return;
      drag.moved = true; clearTimeout(drag.timer);
      drag.paint = G.mark[drag.start] === 0 ? 'x' : 'erase';
      paintDrag(drag.start);
    }
    const i = cellAt(e); if (i < 0 || i === drag.last) return;
    paintDrag(i); drag.last = i; setCross(i);
  });
  const end = e => {
    if (!drag) return;
    if (e && e.pointerId !== undefined && drag.pid !== undefined && e.pointerId !== drag.pid) return;
    clearTimeout(drag.timer); setCross(-1);
    if (drag.moved) { if (drag.changes.length) { G.undo.push(drag.changes); updateTools(); persistGame(); } }
    else if (!drag.lp) tap(drag.start);
    drag = null;
  };
  board.addEventListener('pointerup', end);
  board.addEventListener('pointercancel', end);
  board.addEventListener('lostpointercapture', e => {
    if (!drag || e.pointerId !== drag.pid) return;
    clearTimeout(drag.timer); setCross(-1);
    if (drag.moved && drag.changes.length) { G.undo.push(drag.changes); updateTools(); persistGame(); }
    drag = null;
  });
  board.addEventListener('contextmenu', e => e.preventDefault());
}
function setMark(i, v, changes, anim) { if (G.mark[i] === v) return; changes.push([i, G.mark[i]]); G.mark[i] = v; paintCell(i, anim); }
function paintDrag(i) {
  const m = G.mark[i];
  if (drag.paint === 'x' && m === 0) { setMark(i, 1, drag.changes, true); keyHit(i); sfx.x(); vib(4); }
  if (drag.paint === 'erase' && (m === 1 || m === 2)) { setMark(i, 0, drag.changes); keyHit(i); sfx.erase(); }
  clearHint();
}
function tap(i) {
  if (G.done) return;
  const m = G.mark[i];
  if (m === 3 || m === 4) return;
  const now = performance.now();
  if (S.set.placeMode || (COACH && COACH.step === 0)) {
    if (COACH && COACH.step === 0 && !S.set.placeMode) {
      if (lastTap.i === i && now - lastTap.t < 380) { lastTap = { i: -1, t: 0 }; tryPlace(i); } else { lastTap = { i, t: now }; keyHit(i); vib(5); }
      return;
    }
    tryPlace(i); return;
  }
  if (lastTap.i === i && now - lastTap.t < 360) {
    const top = G.undo[G.undo.length - 1];
    if (top && top.length === 1 && top[0][0] === i && top.tapX) { G.undo.pop(); G.mark[i] = top[0][1]; paintCell(i); }
    lastTap = { i: -1, t: 0 };
    tryPlace(i); return;
  }
  lastTap = { i, t: now };
  keyHit(i);
  const ch = []; setMark(i, m === 0 ? 1 : 0, ch, true); ch.tapX = true; G.undo.push(ch);
  m === 0 ? sfx.x() : sfx.erase(); vib(5);
  clearHint(); updateTools(); persistGame();
}
function tryPlace(i) {
  if (G.done) return;
  const N = G.N; const r = (i / N) | 0, c = i % N;
  if (G.mark[i] === 4 || G.mark[i] === 3) return;
  if (COACH && COACH.step === 0 && i !== COACH.target) { toast('반짝이는 칸을 두 번 톡톡 눌러 보세요', 'hand'); return; }
  keyHit(i);
  clearHint();
  if (G.p.sol[r] === c) {
    const ch = []; setMark(i, 4, ch);
    const blocked = [];
    if (S.set.autoX) for (let x = 0; x < N * N; x++) if (G.mark[x] === 0 && attacks(N, G.p.reg, i, x)) { setMark(x, 2, ch); blocked.push(x); }
    G.undo.push(ch);
    G.lastPlace = i;
    sfx.cat(); vib(14); burst(i);
    // 막히는 칸으로 물결을 퍼뜨리고, 완성된 가로줄·세로줄·구역은 펀치 바운스·파동 링·하이라이트로 '딱!' 하고 알림
    if (blocked.length) sweepBlocked(i, blocked, N);
    impactUnits(i);
    refreshDone(); updateTools();
    let cats = 0; for (let x = 0; x < N * N; x++) if (G.mark[x] === 4) cats++;
    if (COACH && COACH.step === 0) startCoach(1);
    if (cats === N) win(); else { sfx.line(cats); persistGame(); }
  } else {
    G.mistakes++; S.stats.mist++;
    const ch = []; setMark(i, 3, ch);
    sfx.bad(); vib([40, 40, 70]);
    const el = cellEl(i); el.classList.remove('shake', 'flash'); void el.offsetWidth; el.classList.add('shake', 'flash');
    el.insertAdjacentHTML('beforeend', '<span class="ring bad"></span>');
    setTimeout(() => el.querySelectorAll('.ring.bad').forEach(x => x.remove()), 620);
    if (G.mode === 'ta') { TA.left = Math.max(0, TA.left - 10); toast('땡! 10초 줄었어요', 'timer'); updateTimer(); persistGame(); return; }
    G.hearts--;
    const h = document.querySelector(`.heart[data-h="${G.hearts}"]`);
    if (h) { h.classList.add('breaking'); setTimeout(() => h.classList.add('lost'), 300); }
    const hs = document.getElementById('hearts');
    if (hs) { hs.classList.remove('shake'); void hs.offsetWidth; hs.classList.add('shake'); setTimeout(() => hs.classList.remove('shake'), 500); }
    const hl = document.getElementById('hudLives');
    if (hl) { hl.querySelector('.minus')?.remove(); const m = document.createElement('span'); m.className = 'minus'; m.textContent = '-1'; hl.appendChild(m); setTimeout(() => m.remove(), 850); }
    persistGame();
    if (G.hearts <= 0) setTimeout(gameOver, 650); else toast(G.hearts === 1 ? '조심! 하트가 하나 남았어요' : '여기는 고양이 자리가 아니에요', 'heart');
  }
}
function undo() {
  if (G.done) return;
  const ch = G.undo.pop();
  if (!ch) { toast('되돌릴 게 없어요', 'undo-2'); return; }
  for (let k = ch.length - 1; k >= 0; k--) { const [i, v] = ch[k]; G.mark[i] = v; paintCell(i); keyHit(i); }
  sfx.erase(); clearHint(); refreshDone(); updateTools(); persistGame();
}

// 일시정지
function pauseMenu() {
  const row = (k, ic, bg, t) => `<div class="li"><span class="li-ico ${bg}">${I(ic)}</span><span class="li-t">${t}</span><button class="sw ${S.set[k] ? 'on' : ''}" data-k="${k}" aria-label="${t}"></button></div>`;
  sheet(`<h3>잠깐 쉬어요</h3><p class="lead">${esc(G.title)} · ${fmt(G.elapsed)} · 고양이 ${document.getElementById('catsN')?.textContent || ''}</p>
    <div class="list">${row('sound', 'volume-2', 'c-bg2', '소리')}${row('vib', 'vibrate', 'c-bg5', '진동')}${row('autoX', 'eye', 'c-bg3', '못 가는 칸 점 표시')}${row('pattern', 'palette', 'c-bg6', '색약 도우미 무늬')}</div>
    <div class="btns"><button class="btn primary lg" id="mGo">${I('play')} 계속하기</button><div class="btns row" style="margin:0"><button class="btn" id="mRe">${I('rotate-ccw')} 다시 시작</button><button class="btn" id="mHome">${I('house')} 홈으로</button></div></div>`, {
    onMount: bg => {
      bg.querySelectorAll('.sw').forEach(b => b.onclick = () => { const k = b.dataset.k; S.set[k] = !S.set[k]; save(); b.classList.toggle('on', S.set[k]); sfx.tap(); if (k === 'pattern') document.getElementById('board')?.classList.toggle('pat', S.set.pattern); });
      bg.querySelector('#mGo').onclick = () => closeSheet();
      bg.querySelector('#mRe').onclick = () => { const c = { mode: G.mode, id: G.id, title: G.title, sub: G.sub, seed: G.seed, p: G.p }; S.cur = null; startGame(c); };
      bg.querySelector('#mHome').onclick = () => { persistGame(); renderHome(); };
    },
  });
}
function confirmQuitTA() {
  sheet(`<h3>그만할까요?</h3><p class="lead">지금까지 ${TA.solved}개 풀었어요.</p><div class="btns row"><button class="btn" id="mN">계속하기</button><button class="btn primary" id="mY">그만하기</button></div>`, {
    onMount: bg => { bg.querySelector('#mY').onclick = () => { closeSheet(true); endTA(true); }; bg.querySelector('#mN').onclick = () => closeSheet(); },
  });
}

// 튜토리얼 (스테이지 1 처음)
function startCoach(step) {
  const box = document.getElementById('gBottom'); if (!box || !G) return;
  box.querySelector('.coachbox')?.remove();
  document.querySelectorAll('.cell.coach').forEach(e => e.classList.remove('coach'));
  const steps = [
    '색 구역마다 고양이 <b>딱 1마리</b>예요. 반짝이는 구역은 칸이 하나뿐이라 여기가 고양이 자리! <b>두 번 톡톡</b> 눌러 보세요.',
    '잘했어요! 고양이와 <b>같은 가로줄·세로줄·구역</b>, 그리고 <b>바로 옆(대각선 포함)</b>에는 다른 고양이가 못 와요. 그래서 점을 찍어 뒀어요.',
    '아닌 칸은 <b>한 번 톡</b> 눌러 ✕로 지워 두세요. 손가락으로 <b>쭉 끌면</b> 여러 칸을 한 번에 지울 수 있어요.',
    '틀린 자리에 놓으면 <b>하트</b>가 줄어요. 막히면 <b>힌트</b>가 이유까지 알려 줘요. 이제 나머지 고양이를 찾아 볼까요?',
  ];
  if (step === 0) {
    const s = computeHint();
    const target = s && s.place && s.place[0] != null ? s.place[0] : G.p.sol[0];
    COACH = { step: 0, target };
    cellEl(target)?.classList.add('coach');
  } else COACH = { step };
  const last = step === steps.length - 1;
  box.insertAdjacentHTML('beforeend', `<div class="coachbox"><div class="c-step">처음 배우기 ${step + 1}/${steps.length}</div><p>${steps[step]}</p><div class="c-btns"><button class="c-skip" id="cSkip">건너뛰기</button>${step === 0 ? '' : `<button class="btn primary sm" id="cNext">${last ? '시작!' : '다음'}</button>`}</div></div>`);
  const done = () => { COACH = null; S.tut = true; save(); box.querySelector('.coachbox')?.remove(); document.querySelectorAll('.cell.coach').forEach(e => e.classList.remove('coach')); };
  on('cSkip', done);
  on('cNext', () => last ? done() : startCoach(step + 1));
}

// 힌트
const TECH = { single: '기법 1 · 한 칸만 남음', blocks: '기법 2 · 남은 칸 막기', confine: '기법 3 · 한 줄에 갇힘', claim: '기법 3 · 한 구역에 갇힘', groupConfine: '기법 4 · 묶어 보기', groupClaim: '기법 4 · 묶어 보기', tryFail: '기법 5 · 놓아 보기', cleanup: '정리하기', wrongX: '실수 바로잡기', reveal: '정답 한 칸' };
function unitName(u) {
  if (!u) return '';
  if (u.type === 'row') return `«위에서 ${u.idx + 1}번째 가로줄»`;
  if (u.type === 'col') return `«왼쪽에서 ${u.idx + 1}번째 세로줄»`;
  return `«${G.regColor[u.idx].n} 구역»`;
}
function computeHint() {
  const N = G.N;
  for (let i = 0; i < N * N; i++) {
    const r = (i / N) | 0;
    if ((G.mark[i] === 1 || G.mark[i] === 2) && G.p.sol[r] === i % N) return { kind: 'wrongX', place: [], elim: [], fixX: i, focus: [i] };
  }
  const st = { cand: new Uint8Array(N * N), cat: new Uint8Array(N * N) };
  for (let i = 0; i < N * N; i++) { st.cand[i] = G.mark[i] === 0 || G.mark[i] === 4 ? 1 : 0; st.cat[i] = G.mark[i] === 4 ? 1 : 0; }
  const s = findStep(N, G.p.reg, G.units, st);
  if (s && s.level >= 0) return s;
  for (let r = 0; r < N; r++) { const i = r * N + G.p.sol[r]; if (G.mark[i] !== 4) return { kind: 'reveal', place: [i], elim: [], focus: [] }; }
  return null;
}
function hintText(s) {
  const names = gs => '«' + gs.map(g => G.regColor[g].n).join('·') + '»';
  const lineNames = (t, ls) => '«' + ls.map(l => l + 1).sort((a, b) => a - b).join('·') + (t === 'row' ? '번째 가로줄' : '번째 세로줄') + '»';
  switch (s.kind) {
    case 'wrongX': return ['이 ✕는 잘못 쳤어요', '파란 칸에는 사실 고양이가 올 수 있어요. ✕를 지우고 다시 생각해 봐요.'];
    case 'cleanup': return ['먼저 정리부터', '놓인 고양이와 같은 가로줄·세로줄·구역, 그리고 바로 옆(대각선 포함) 칸에는 다른 고양이가 올 수 없어요. 빨간 칸을 ✕로 정리해요.'];
    case 'single': return ['여기밖에 없어요!', `${unitName(s.unit)}에서 고양이가 들어갈 수 있는 칸이 초록 칸 하나만 남았어요. 그래서 여기가 고양이 자리예요.`];
    case 'blocks': return ['남은 칸을 다 막아요', `${unitName(s.unit)}의 남은 칸(파란 칸 ${s.focus.length}개)을 봐요. 빨간 칸에 고양이를 두면 같은 줄이거나 바로 옆이라서 이 칸들이 전부 막혀요. 그러면 ${unitName(s.unit)}에 고양이를 못 놓으니, 빨간 칸은 ✕예요.`];
    case 'confine': return ['구역이 한 줄에 갇혔어요', `${unitName(s.unit)}의 고양이가 갈 수 있는 칸(파란 칸)이 모두 ${unitName(s.line)} 안에 있어요. 이 줄의 고양이는 ${unitName(s.unit)} 차지! 줄의 다른 칸(빨간 칸)은 ✕예요.`];
    case 'claim': return ['줄이 한 구역에 갇혔어요', `${unitName(s.unit)}의 남은 칸(파란 칸)이 모두 ${unitName(s.region)} 안에 있어요. 그러니 이 구역의 고양이는 이 줄에 와야 해요. 구역의 나머지 칸(빨간 칸)은 ✕예요.`];
    case 'groupConfine': return [`${s.k}개 구역 묶어 보기`, `${names(s.groups)} 구역 ${s.k}개의 고양이가 모두 ${lineNames(s.lineType, s.lines)}(${s.k}줄) 안에만 들어가요. ${s.k}줄에 ${s.k}마리가 꽉 차니까, 이 줄들의 다른 구역 칸(빨간 칸)은 ✕예요.`];
    case 'groupClaim': return [`${s.k}줄 묶어 보기`, `${lineNames(s.lineType, s.lines)}(${s.k}줄)의 남은 칸이 모두 ${names(s.groups)} 구역 ${s.k}개 안에 있어요. 이 구역들의 고양이는 이 줄들로 와야 하니까, 구역의 다른 칸(빨간 칸)은 ✕예요.`];
    case 'tryFail': return ['놓아 보면 막혀요', `빨간 칸에 고양이를 놓았다고 해 봐요. 그러면 주변이 차례로 막히다가${s.unit ? ` ${unitName(s.unit)}에` : ''} 고양이를 놓을 자리가 사라져요. 그래서 빨간 칸은 ✕예요.`];
    case 'reveal': return ['정답 한 칸', '초록 칸이 고양이 자리예요.'];
  }
  return ['힌트', ''];
}
function askHint() {
  if (G.done || G.mode === 'ta' || COACH) return;
  if (G.hint) { clearHint(); return; }
  const s = computeHint(); if (!s) return;
  if (G.freeHint > 0) G.freeHint--;
  else { if (S.coins < HINT_COST) { toast('츄르가 부족해요. 퍼즐을 풀면 모여요!', 'fish'); return; } addCoins(-HINT_COST); }
  G.hints++; S.stats.hints++;
  G.hint = s; sfx.open(); vib(8);
  updateTools(); showHint(); persistGame();
}
function showHint() {
  const s = G.hint; const [t, body] = hintText(s);
  document.querySelectorAll('.toast').forEach(e => e.remove());
  clearHighlights();
  const add = (cells, cls) => (cells || []).forEach(i => { const el = cellEl(i); el && el.classList.add(cls); });
  if (s.unit && s.unit.cells) add(s.unit.cells, 'hl-unit');
  if (s.line) add(s.line.cells, 'hl-unit');
  if (s.region) add(s.region.cells, 'hl-unit');
  add(s.focus, 'hl-focus'); add(s.elim, 'hl-elim'); add(s.place, 'hl-place');
  (s.place || []).forEach(i => { const el = cellEl(i); el && el.insertAdjacentHTML('beforeend', `<span class="hpm">${I('paw-print')}</span>`); });
  const legend = [];
  if (s.kind === 'wrongX') legend.push(['', '파란 칸 · ✕를 지울 칸']);
  else {
    if ((s.focus || []).length) legend.push(['', '파란 칸 · 살펴볼 칸']);
    if ((s.elim || []).length) legend.push(['elim', '빨간 칸 · ✕ 할 칸']);
    if ((s.place || []).length) legend.push(['place', '초록 칸 · 놓을 자리']);
  }
  const legendHTML = legend.length ? `<div class="h-legend">${legend.map(([k, t]) => `<span class="lg"><i class="swatch ${k}"></i>${t}</span>`).join('')}</div>` : '';
  const html = esc(body).replace(/«(.*?)»/g, '<em>$1</em>');
  document.getElementById('gBottom').insertAdjacentHTML('beforeend', `<div class="hint" id="hintBox"><div class="h-top"><span class="h-ico">${I('lightbulb')}</span><b>${esc(t)}</b><span class="chip blue">${TECH[s.kind] || ''}</span></div><p>${html}</p>${legendHTML}<div class="h-btns"><button class="btn primary" id="hApply">${I('check')} 이대로 하기</button><button class="btn" id="hClose">${I('x')}</button></div></div>`);
  on('hApply', () => applyHint(s));
  on('hClose', clearHint);
}
function applyHint(s) {
  clearHint();
  if (s.kind === 'wrongX') { const ch = []; setMark(s.fixX, 0, ch); G.undo.push(ch); updateTools(); persistGame(); return; }
  if (s.elim.length) { const ch = []; for (const i of s.elim) if (G.mark[i] === 0) { setMark(i, 1, ch, true); keyHit(i); } if (ch.length) G.undo.push(ch); sfx.x(); updateTools(); persistGame(); }
  for (const i of s.place) tryPlace(i);
}
function clearHighlights() { document.querySelectorAll('.hl-unit,.hl-focus,.hl-elim,.hl-place').forEach(el => el.classList.remove('hl-unit', 'hl-focus', 'hl-elim', 'hl-place')); document.querySelectorAll('#board .hpm').forEach(el => el.remove()); }
function clearHint() { if (!G) return; G.hint = null; clearHighlights(); document.getElementById('hintBox')?.remove(); }

// 결과
function win() {
  G.done = true; S.cur = null; clearHint(); updateTools();
  const N = G.N;
  const catCells = [];
  for (let r = 0; r < N; r++) catCells.push(cellEl(r * N + G.p.sol[r]));
  // 마지막에 놓은 칸에서 물결치듯 고양이들이 차례로 통통 튀는 클리어 웨이브
  const origin = G.lastPlace != null ? G.lastPlace : Math.floor((N * N - 1) / 2);
  const or = (origin / N) | 0, oc = origin % N;
  const wave = catCells.map((el, r) => ({ el, d: Math.abs(r - or) + Math.abs(G.p.sol[r] - oc) })).sort((a, b) => a.d - b.d).map(o => o.el);
  const step = G.mode === 'ta' ? 42 : 62;
  const board = document.getElementById('board');
  board?.classList.add('clearing');
  setTimeout(() => board?.classList.remove('clearing'), 1500);
  wave.forEach((el, k) => setTimeout(() => { if (!el) return; el.classList.add('win'); winPop(el); }, 40 + k * step));
  sfx.mission(); vib([20, 40, 20, 40, 30]);
  const waveEnd = 40 + wave.length * step;
  if (G.mode === 'ta') {
    TA.solved++; addCoins(3);
    const ts = document.getElementById('taSolved'); if (ts) ts.textContent = TA.solved;
    setTimeout(() => { if (TA && TA.left > 0) { const keep = TA; nextTA(); TA = keep; } }, 760);
    return;
  }
  const stars = G.mistakes === 0 && G.hints === 0 ? 3 : G.mistakes + G.hints <= 2 ? 2 : 1;
  S.stats.cleared++; if (stars === 3) S.stats.perfect++;
  const bestKey = G.mode === 'free' ? 'f' + G.id : 'n' + N;
  const prevBest = S.stats.best[bestKey];
  const newBest = !prevBest || G.elapsed < prevBest;
  if (newBest) S.stats.best[bestKey] = Math.round(G.elapsed);
  const base = { 5: 5, 6: 6, 7: 8, 8: 10, 9: 14 }[N] || 8;
  let reward = 0, extra = '', catHTML = '';
  if (G.mode === 'stage') {
    const prev = S.stage.stars[G.id] || 0;
    if (!prev) reward = base + (stars === 3 ? Math.ceil(base / 2) : 0);
    else if (stars > prev) reward = Math.ceil(base / 2);
    S.stage.stars[G.id] = Math.max(prev, stars);
    const clearedN = Object.keys(S.stage.stars).length;
    const due = Math.floor(clearedN / 5);
    if (due > S.stage.unlockedCats) {
      S.stage.unlockedCats = due;
      const cat = pickCat(Math.random, true, clearedN >= 50 ? 2 : 1);
      catHTML = revealHTML(cat, grantCat(cat), `스테이지 ${clearedN}개 달성 선물!`);
    } else extra = `<p class="lead" style="margin:4px 0 0;font-size:13px">새 고양이까지 스테이지 ${5 - clearedN % 5}개</p>`;
  } else if (G.mode === 'daily') {
    const ds = G.id;
    S.daily[ds] = { t: Math.round(G.elapsed), m: G.mistakes, s: stars };
    if (S.streak.last === addDays(ds, -1)) S.streak.cur++; else if (S.streak.last !== ds) S.streak.cur = 1;
    S.streak.last = ds; S.streak.best = Math.max(S.streak.best, S.streak.cur);
    reward = 20 + Math.min(S.streak.cur, 7) * 5;
    extra = `<div class="newbest"><span class="chip">${I('flame')} ${S.streak.cur}일 연속 · 최고 ${S.streak.best}일</span></div>`;
    if (S.streak.cur % 7 === 0) { const cat = pickCat(Math.random, true, 2); catHTML = revealHTML(cat, grantCat(cat), '7일 연속 출석 선물!'); }
  } else reward = Math.ceil(base * 0.6) + (stars === 3 ? 2 : 0);
  S.coins += reward; save();
  syncFriends();
  const fav = CAT_BY_ID[S.fav] || CATS[0];
  // 고양이 웨이브가 퍼진 뒤 꽃가루·별빛이 터지고, 그 흐름이 끝나면 클리어 카드가 떠오름
  setTimeout(() => { confetti(56); starBurst(30); }, Math.max(260, waveEnd - 140));
  setTimeout(() => {
    confetti(22);
    const nextBtn = G.mode === 'stage' && G.id < LEVELS.length - 1 ? `<button class="btn primary lg" id="mNext">다음 스테이지 ${I('chevron-right')}</button>` : G.mode === 'free' ? `<button class="btn primary lg" id="mAgain">${I('dices')} 한 판 더</button>` : '';
    sheet(`<div class="res-cat">${catSVG(fav)}</div><h3>${stars === 3 ? '완벽해요!' : '클리어!'}</h3>
      <div class="stars">${[1, 2, 3].map(k => `<span class="s ${k <= stars ? 'on' : ''}" style="animation-delay:${0.25 + k * 0.22}s">${I('star')}</span>`).join('')}</div>
      <div class="stats3"><div>시간<b>${fmt(G.elapsed)}</b></div><div>실수<b>${G.mistakes}</b></div><div>힌트<b>${G.hints}</b></div></div>
      ${newBest && prevBest ? `<div class="newbest"><span class="chip gold">${I('trophy')} ${N}×${N} 최고 기록!</span></div>` : ''}
      ${reward ? `<div class="reward"><span class="fishc">${I('fish')}</span>+<span id="rwN">0</span></div>` : '<p class="lead" style="margin:4px 0">이미 받은 보상이에요</p>'}
      ${extra}${catHTML}
      ${stars < 3 ? '<p class="lead" style="font-size:13px;margin:8px 0 0">실수·힌트 없이 풀면 별 3개!</p>' : ''}
      <div class="btns">${nextBtn}<button class="btn" id="mHome">${I('house')} 홈으로</button></div>`, {
      center: true, dismiss: false,
      onMount: bg => {
        for (let k = 1; k <= stars; k++) setTimeout(() => { sfx.star(k); vib(12); }, 250 + k * 220);
        const rw = bg.querySelector('#rwN');
        if (rw) { const t0 = performance.now() + 700; const step = now => { const p = Math.min(1, Math.max(0, (now - t0) / 700)); rw.textContent = Math.round(reward * p); if (p < 1) requestAnimationFrame(step); else sfx.coin(); }; requestAnimationFrame(step); }
        bg.querySelector('#mNext')?.addEventListener('click', () => startStage(G.id + 1));
        bg.querySelector('#mAgain')?.addEventListener('click', () => startFree(G.id));
        bg.querySelector('#mHome').onclick = () => renderHome();
      },
    });
  }, Math.max(1150, waveEnd + 520));
}
function gameOver() {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  sheet(`<div style="text-align:center"><span class="heart lost" style="display:inline-block;width:76px;height:76px">${I('heart')}</span></div><h3>하트를 다 썼어요</h3><p class="lead">틀린 자리에 3번 놓았어요.<br>힌트는 막힌 이유까지 알려 줘요.</p>
    <div class="btns">
      <button class="btn primary lg" id="mCont" ${S.coins < CONTINUE_COST ? 'disabled' : ''}>${I('heart')} 하트 1개 받고 계속 · ${fishHTML(CONTINUE_COST)}</button>
      <div class="btns row" style="margin:0"><button class="btn" id="mRetry">${I('rotate-ccw')} 처음부터</button><button class="btn" id="mHome">${I('house')} 홈으로</button></div>
    </div>`, {
    center: true, dismiss: false,
    onMount: bg => {
      bg.querySelector('#mCont').onclick = () => { addCoins(-CONTINUE_COST); G.hearts = 1; closeSheet(); const h = document.getElementById('hearts'); if (h) h.outerHTML = heartsHTML(); persistGame(); };
      bg.querySelector('#mRetry').onclick = () => { const c = { mode: G.mode, id: G.id, title: G.title, sub: G.sub, seed: G.seed, p: G.p }; S.cur = null; startGame(c); };
      bg.querySelector('#mHome').onclick = () => { G.done = true; S.cur = null; save(); renderHome(); };
    },
  });
}
function endTA(quit) {
  if (!TA) return;
  const n = TA.solved; const prev = S.stats.ta;
  if (n > prev) S.stats.ta = n;
  if (G) G.done = true;
  save(); TA = null; stopTimer(); syncFriends();
  if (n > prev && n > 0) confetti(30);
  sheet(`<div style="text-align:center"><span class="m-ico c-bg2" style="width:72px;height:72px;border-radius:24px;display:inline-grid;place-items:center;color:#fff">${I('trophy', 'xl')}</span></div><h3 style="margin-top:8px">${quit ? '수고했어요!' : '시간 끝!'}</h3>
    <div class="reward" style="font-size:48px">${n}개</div>
    <p class="lead">${n > prev ? '최고 기록을 새로 세웠어요!' : `최고 기록 ${prev}개`} · ${fishHTML('+' + n * 3)}</p>
    <div class="btns row"><button class="btn" id="mHome">${I('house')} 홈으로</button><button class="btn primary" id="mRe">${I('rotate-ccw')} 다시 도전</button></div>`, {
    center: true, dismiss: false,
    onMount: bg => { bg.querySelector('#mRe').onclick = () => { closeSheet(true); startTA(); }; bg.querySelector('#mHome').onclick = () => renderHome(); },
  });
}

// ---------- 도감 ----------
let DEX_F = 'all';
function renderDex() {
  const ownedN = Object.keys(S.owned).filter(k => CAT_BY_ID[k]).length;
  const byR = r => [CATS.filter(c => c.rare === r && S.owned[c.id]).length, CATS.filter(c => c.rare === r).length];
  const list = CATS.filter(c => DEX_F === 'all' || (DEX_F === 'no' ? !S.owned[c.id] : c.rare === +DEX_F));
  let html = `<div class="topbar"><h2>고양이 도감</h2>${coinHTML()}</div>
    <div class="card dex-head"><div class="ringp" style="--p:${ownedN / CATS.length * 100}"><div>${ownedN}</div></div><div><b style="font-size:17px">${ownedN === CATS.length ? '모두 모았어요!' : `${CATS.length - ownedN}마리를 더 만날 수 있어요`}</b>
      <div class="rare-row"><span>흔함 ${byR(1).join('/')}</span><span style="color:var(--blue)">희귀 ${byR(2).join('/')}</span><span style="color:#C38D00">전설 ${byR(3).join('/')}</span></div>
      <div class="muted" style="font-size:12px;margin-top:6px">스테이지 5개 · 7일 출석마다 새 고양이</div></div></div>
    <button class="gacha press" id="bGacha"><span class="g-ico">${I('gift', 'lg')}</span><span><b>냥 뽑기</b><small>희귀 25% · 전설 5% · 겹치면 츄르 10 돌려받기</small></span><span class="g-cost">${I('fish', 'sm')}${GACHA_COST}</span></button>
    <div class="filters">${[['all', '전체'], ['1', '흔함'], ['2', '희귀'], ['3', '전설'], ['no', '못 만남']].map(([k, t]) => `<button data-f="${k}" class="${DEX_F === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="dex-grid">`;
  for (const c of list) {
    const own = S.owned[c.id];
    html += `<button class="dx press r${c.rare} ${own ? '' : 'no'}" data-id="${c.id}">${own > 1 ? `<span class="cnt">×${own}</span>` : ''}${S.fav === c.id ? `<span class="fav">${I('star')}</span>` : ''}<div class="art">${catSVG(c, { silhouette: !own })}</div><div class="nm">${own ? esc(c.name) : '???'}</div><div class="rr">${starsIcons(c.rare, c.rare)}</div></button>`;
  }
  html += `</div>${list.length ? '' : `<div class="empty">${I('sparkles', 'lg')}다 만났어요!</div>`}`;
  screen('dex', html, { tab: true });
  $app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { DEX_F = b.dataset.f; sfx.tap(); renderDex(); });
  on('bGacha', gacha);
  $app.querySelectorAll('.dx').forEach(b => b.onclick = () => {
    const c = CAT_BY_ID[b.dataset.id]; sfx.tap();
    if (!S.owned[c.id]) { toast('아직 못 만난 고양이예요', 'lock'); return; }
    sheet(`<div class="detail-art r${c.rare}">${catSVG(c)}</div><h3>${esc(c.name)}</h3>
      <div style="text-align:center"><span class="chip ${c.rare === 3 ? 'gold' : c.rare === 2 ? 'blue' : 'muted'}">${RARE_LABEL[c.rare]}</span> <span class="chip muted">만난 횟수 ${S.owned[c.id]}</span></div>
      <p class="lead" style="margin-top:12px">${esc(c.desc)}</p>
      <div class="btns"><button class="btn ${S.fav === c.id ? '' : 'primary'} lg" id="mFav" ${S.fav === c.id ? 'disabled' : ''}>${I('star')} ${S.fav === c.id ? '지금 대표 고양이예요' : '대표 고양이로 정하기'}</button></div>`, {
      onMount: bg => { bg.querySelector('#mFav').onclick = () => { S.fav = c.id; save(); syncFriends(); toast(`${c.name}이(가) 대표 고양이가 됐어요`, 'star'); renderDex(); }; },
    });
  });
}
function gacha() {
  if (S.coins < GACHA_COST) { toast('츄르가 부족해요. 퍼즐을 풀면 모여요!', 'fish'); return; }
  addCoins(-GACHA_COST);
  const cat = pickCat(Math.random, false);
  const isNew = grantCat(cat);
  sheet(`<div class="gift-box">${I('gift')}</div><p class="lead">두근두근…</p>`, {
    center: true, dismiss: false,
    onMount: bg => {
      vib([10, 60, 10, 60, 10]); sfx.open();
      setTimeout(() => {
        sfx.win(); vib(30); if (cat.rare >= 2 || isNew) confetti(cat.rare === 3 ? 60 : 30);
        bg.querySelector('.sheet').innerHTML = `${revealHTML(cat, isNew)}<p class="lead" style="margin-top:10px">${esc(cat.desc)}</p><div class="btns row"><button class="btn" id="mOk">닫기</button><button class="btn blue" id="mAgain" ${S.coins < GACHA_COST ? 'disabled' : ''}>${I('gift', 'sm')} 한 번 더</button></div>`;
        bg.querySelector('#mOk').onclick = () => renderDex();
        bg.querySelector('#mAgain').onclick = () => { closeSheet(true); renderDex(); gacha(); };
      }, 950);
    },
  });
}

// ---------- 기록 ----------
function renderStats() {
  const st = S.stats;
  const rate = st.cleared ? Math.round((st.perfect / st.cleared) * 100) : 0;
  const now = new Date(); const y = now.getFullYear(), m = now.getMonth();
  const first = new Date(y, m, 1).getDay(); const days = new Date(y, m + 1, 0).getDate();
  let cal = ['일', '월', '화', '수', '목', '금', '토'].map(d => `<div class="h">${d}</div>`).join('');
  for (let i = 0; i < first; i++) cal += '<div></div>';
  let monthN = 0;
  for (let d = 1; d <= days; d++) {
    const ds = today(new Date(y, m, d)); if (S.daily[ds]) monthN++;
    cal += `<div class="d ${S.daily[ds] ? 'ok' : ''} ${ds === today() ? 'today' : ''}">${S.daily[ds] ? I('paw-print') : d}</div>`;
  }
  const bests = [5, 6, 7, 8, 9].map(n => [n, st.best['n' + n]]);
  const maxB = Math.max(1, ...bests.map(b => b[1] || 0));
  const stat = (ic, bg, v, t) => `<div class="stat"><span class="s-ico ${bg}">${I(ic)}</span><b>${v}</b><small>${t}</small></div>`;
  screen('stats', `<div class="topbar"><h2>기록</h2>${coinHTML()}</div>
    <div class="stat-grid">${stat('grid-3x3', 'c-bg1', st.cleared, '클리어')}${stat('sparkles', 'c-bg4', rate + '%', '실수 없이')}${stat('flame', 'c-bg6', streakNow(), '연속 출석')}${stat('medal', 'c-bg5', S.streak.best, '최고 연속')}${stat('timer', 'c-bg2', st.ta, '타임어택')}${stat('star', 'c-bg3', Object.values(S.stage.stars).reduce((a, b) => a + b, 0), '모은 별')}</div>
    <div class="card"><h3>${I('calendar-days')} ${m + 1}월 오늘의 퍼즐 <span class="chip" style="margin-left:auto">${monthN}일 완료</span></h3><div class="cal">${cal}</div></div>
    <div class="card"><h3>${I('trophy')} 크기별 최고 기록</h3><div class="bests">${bests.map(([n, t]) => `<div class="best-row"><span>${n}×${n}</span><div class="bar"><i style="width:${t ? Math.max(8, (1 - t / (maxB * 1.15)) * 100) : 0}%"></i></div><span class="t">${t ? fmt(t) : '-'}</span></div>`).join('')}</div>
    <div class="muted" style="font-size:12px;margin-top:12px">시작한 판 ${st.played} · 쓴 힌트 ${st.hints} · 실수 ${st.mist}</div></div>`, { tab: true });
}

// ---------- 설정 ----------
function renderSettings() {
  const row = (k, ic, bg, t, d) => `<div class="li"><span class="li-ico ${bg}">${I(ic)}</span><span class="li-t">${t}<small>${d}</small></span><button class="sw ${S.set[k] ? 'on' : ''}" data-k="${k}" aria-label="${t}"></button></div>`;
  const link = (id, ic, bg, t, d = '', cls = '') => `<button class="li press ${cls}" id="${id}"><span class="li-ico ${bg}">${I(ic)}</span><span class="li-t">${t}${d ? `<small>${d}</small>` : ''}</span><span class="chev">${I('chevron-right')}</span></button>`;
  screen('settings', `<div class="topbar"><button class="ibtn" id="bBack">${I('arrow-left')}</button><h2>설정</h2></div>
    <div class="sec">화면</div>
    <div class="list"><div class="li"><span class="li-ico c-bg5">${I('sun-moon')}</span><span class="li-t">테마</span><span class="segs" id="theme">${[['auto', '자동'], ['light', '밝게'], ['dark', '어둡게']].map(([k, t]) => `<button data-t="${k}" class="${S.set.theme === k ? 'on' : ''}">${t}</button>`).join('')}</span></div>
      ${row('pattern', 'palette', 'c-bg6', '색약 도우미 무늬', '구역마다 무늬로 색 구분을 도와요')}</div>
    <div class="sec">플레이</div>
    <div class="list">${row('autoX', 'eye', 'c-bg3', '못 가는 칸 점 표시', '고양이 주변 못 가는 칸에 점을 찍어요')}${row('placeMode', 'paw-print', 'c-bg1', '톡 한 번에 고양이 놓기', '✕는 손가락으로 끌어서 표시')}</div>
    <div class="sec">소리·진동</div>
    <div class="list">${row('sound', 'volume-2', 'c-bg2', '소리', '효과음 · 키캡 타건음')}${row('vib', 'vibrate', 'c-bg5', '진동', '놓을 때·틀릴 때 짧게 떨려요')}</div>
    <div class="sec">도움</div>
    <div class="list">${link('bRules', 'circle-help', 'c-bg4', '규칙 보기')}${link('bTut', 'hand', 'c-bg3', '처음 배우기 다시 하기', '스테이지 1에서 하나씩 알려 줘요')}${link('bNick', 'pencil', 'c-bg2', '내 이름', esc(S.nick || '아직 없음'))}</div>
    <div class="sec">정보</div>
    <div class="list">${link('bPriv', 'lock', 'c-bg5', '개인정보 처리방침', '무엇을 저장하고 어떻게 지우는지')}</div>
    <div class="list">${link('bReset', 'trash-2', 'c-bg7', '기록 모두 지우기', '스테이지·도감·츄르·기록과 순위표의 내 기록이 사라져요', 'danger')}</div>
    <div class="muted" style="text-align:center;font-size:12px;margin-top:8px">냥자리 v${APP_VER} · 광고 없음 · 기록은 이 기기에만 저장돼요</div>`);
  on('bBack', renderHome);
  $app.querySelectorAll('.sw').forEach(b => b.onclick = () => { const k = b.dataset.k; S.set[k] = !S.set[k]; save(); b.classList.toggle('on', S.set[k]); sfx.tap(); vib(6); });
  $app.querySelectorAll('#theme button').forEach(b => b.onclick = () => { S.set.theme = b.dataset.t; save(); applyTheme(); sfx.tap(); $app.querySelectorAll('#theme button').forEach(x => x.classList.toggle('on', x === b)); });
  on('bRules', showRules);
  on('bTut', () => { S.tut = false; save(); startStage(0); });
  on('bNick', () => askNick(renderSettings));
  on('bPriv', showPrivacy);
  on('bReset', () => sheet(`<h3>정말 지울까요?</h3><p class="lead">스테이지·도감·츄르·기록이 모두 사라지고 되돌릴 수 없어요. 친구 순위표에 올린 내 기록도 지워져요.</p><div class="btns row"><button class="btn" id="mN">취소</button><button class="btn primary" id="mY" style="background:var(--bad);box-shadow:0 4px 0 #B83A3A">모두 지우기</button></div>`, {
    onMount: bg => { bg.querySelector('#mY').onclick = () => { if (Social.room) Social.leave().catch(() => { }); localStorage.removeItem(SAVE_KEY); S = defaults(); save(); applyTheme(); renderHome(); }; bg.querySelector('#mN').onclick = () => closeSheet(); },
  }));
}

function showPrivacy() {
  sheet(`<h3>개인정보 처리방침</h3>
    <div class="rules">
      <div class="rule"><span class="n">1</span><span>놀이 기록은 <b>이 기기에만</b> 저장돼요. 회원가입·광고·위치 수집이 없어요.</span></div>
      <div class="rule"><span class="n">2</span><span>친구 순위표를 쓸 때만 <b>내가 적은 이름·대표 고양이·기록 숫자</b>와 익명 아이디가 서버(Firebase)에 올라가요. 방 코드를 아는 친구만 봐요.</span></div>
      <div class="rule"><span class="n">3</span><span><b>방 나가기</b>나 <b>기록 모두 지우기</b>를 누르면 서버의 내 기록이 지워져요.</span></div>
    </div>
    <p class="lead" style="margin:10px 0 0">이름에는 실명·전화번호를 적지 마세요.</p>
    <div class="btns"><a class="btn" style="text-decoration:none" href="${PRIVACY_URL}" target="_blank" rel="noopener" id="mFull">${I('info', 'sm')} 전체 내용 보기</a><button class="btn primary lg" id="mOk">확인</button></div>`, { onMount: bg => bg.querySelector('#mOk').onclick = () => closeSheet() });
}

// ---------- 친구 순위표 ----------
function myRecord() {
  const days = Object.keys(S.daily).sort();
  const last = days[days.length - 1] || '';
  return {
    name: (S.nick || '냥집사').slice(0, 8), cat: S.fav || 'cheese',
    stage: Object.keys(S.stage.stars).length,
    stars: Object.values(S.stage.stars).reduce((a, b) => a + b, 0),
    streak: streakNow(), ta: S.stats.ta || 0,
    dd: last, dt: last ? Math.min(864000, S.daily[last].t || 0) : 0, ver: APP_VER,
  };
}
function syncFriends() { if (Social.room && S.nick) Social.sync(myRecord()).catch(() => { }); }
const cleanNick = v => String(v || '').replace(/[<>&"'`\\/]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);
let FR_TAB = 'daily';
function askNick(after) {
  sheet(`<h3>내 이름</h3><p class="lead">친구 순위표에 이 이름과 대표 고양이가 보여요. (최대 8글자)<br>실명·전화번호 말고 별명을 적어 주세요.</p>
    <input id="nickIn" maxlength="8" value="${esc(S.nick)}" placeholder="예: 지웅" class="txt-in" enterkeyhint="done">
    <div class="btns"><button class="btn primary lg" id="mOk">좋아요</button></div>`, {
    onMount: bg => {
      const inp = bg.querySelector('#nickIn'); setTimeout(() => inp.focus(), 80);
      const ok = () => { const v = cleanNick(inp.value); if (!v) { toast('이름을 적어 주세요', 'pencil'); return; } S.nick = v; save(); closeSheet(true); after && after(); };
      bg.querySelector('#mOk').onclick = ok; inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    },
  });
}
function renderFriends() {
  const room = Social.room;
  let html = `<div class="topbar"><h2>친구 순위표</h2>${coinHTML()}</div>`;
  if (!room) {
    html += `<div class="card" style="text-align:center;padding:22px 18px"><span class="m-ico c-bg1" style="width:72px;height:72px;border-radius:24px;display:inline-grid;place-items:center;color:#fff">${I('users', 'xl')}</span>
      <div class="disp" style="font-size:22px;margin:12px 0 4px">친구랑 기록 겨루기</div>
      <p class="muted" style="font-size:14px;margin:0 0 16px;line-height:1.6">방을 만들고 6자리 코드를 친구에게 보내 주세요.<br>오늘의 퍼즐 시간·스테이지·타임어택·연속 출석을 겨뤄요.</p>
      <button class="btn primary lg block" id="bMake">${I('house')} 새 방 만들기</button></div>
      <div class="card"><h3>${I('door-open')} 친구 방에 들어가기</h3>
      <div style="display:flex;gap:8px"><input id="codeIn" maxlength="6" placeholder="코드 6자리" class="txt-in code" autocapitalize="characters"><button class="btn blue" id="bJoin">들어가기</button></div></div>
      <div class="muted" style="font-size:12px;text-align:center;line-height:1.6;margin-top:4px">회원가입 없이 이 기기에 익명 아이디가 만들어져요.<br>이름·대표 고양이·기록 숫자만 올라가요.</div>`;
    screen('friends', html, { tab: true });
    const enter = code => {
      const go = async () => {
        try { await Social.sync(myRecord(), code); } catch { toast('인터넷 연결을 확인해 주세요', 'info'); return; }
        Social.room = code; sfx.win(); renderFriends();
      };
      S.nick ? go() : askNick(go);
    };
    on('bMake', () => enter(Social.newCode()));
    on('bJoin', () => { const c = document.getElementById('codeIn').value.trim().toUpperCase(); if (!Social.validCode(c)) { toast('방 코드는 영문·숫자 6자리예요', 'info'); return; } enter(c); });
    return;
  }
  const tabs = [['daily', 'calendar-days', '오늘'], ['stage', 'puzzle', '스테이지'], ['ta', 'timer', '타임'], ['streak', 'flame', '출석']];
  html += `<div class="card room-card"><div><div class="muted" style="font-size:12px;font-weight:800">우리 방 코드</div><div class="rcode">${room}</div></div><button class="btn blue sm" id="bShare">${I('share-2', 'sm')} 초대하기</button></div>
    <div class="ftabs">${tabs.map(([k, ic, t]) => `<button data-t="${k}" class="${FR_TAB === k ? 'on' : ''}">${I(ic)}${t}</button>`).join('')}</div>
    <div id="rank" class="card"><div class="empty">불러오는 중…</div></div>
    <div class="modes" style="margin-bottom:0"><button class="btn" id="bRf">${I('refresh-cw', 'sm')} 새로고침</button><button class="btn" id="bNick">${I('pencil', 'sm')} 이름 바꾸기</button></div>
    <button class="btn danger block" id="bOut" style="margin-top:12px">${I('log-out', 'sm')} 방 나가기</button>`;
  screen('friends', html, { tab: true });
  on('bShare', async () => {
    const text = `냥자리 친구 방에 들어와! 방 코드: ${room}\n웹: https://leejiwoong.github.io/nyang-jari/`;
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(text); toast('초대 문구를 복사했어요', 'check'); } catch { toast('방 코드: ' + room); }
  });
  $app.querySelectorAll('.ftabs button').forEach(b => b.onclick = () => { FR_TAB = b.dataset.t; sfx.tap(); $app.querySelectorAll('.ftabs button').forEach(x => x.classList.toggle('on', x === b)); drawRank(); });
  on('bRf', () => loadRank());
  on('bNick', () => askNick(renderFriends));
  on('bOut', () => sheet(`<h3>방에서 나갈까요?</h3><p class="lead">이 방 순위표에서 내 기록이 지워져요.<br>코드로 다시 들어올 수 있어요.</p><div class="btns row"><button class="btn" id="mN">취소</button><button class="btn primary" id="mY">나가기</button></div>`, {
    onMount: bg => { bg.querySelector('#mY').onclick = async () => { closeSheet(true); await Social.leave(); renderFriends(); }; bg.querySelector('#mN').onclick = () => closeSheet(); },
  }));
  let players = null;
  async function loadRank() {
    const el = document.getElementById('rank'); if (!el) return;
    try {
      if (S.nick) await Social.sync(myRecord(), room);
      players = await Social.players(room);
    } catch { if (document.getElementById('rank')) document.getElementById('rank').innerHTML = `<div class="empty">${I('info', 'lg')}인터넷에 연결되면 친구 순위가 보여요</div>`; return; }
    drawRank();
  }
  function drawRank() {
    const el = document.getElementById('rank'); if (!el || !players) return;
    const me = Social.me(); const td = today(), yd = addDays(td, -1);
    const val = p => FR_TAB === 'daily' ? (p.dd === td ? p.dt : null) : FR_TAB === 'stage' ? (p.stage || 0) : FR_TAB === 'ta' ? (p.ta || 0) : ((p.dd === td || p.dd === yd) ? (p.streak || 0) : 0);
    const label = (p, v) => FR_TAB === 'daily' ? (v == null ? '아직' : fmt(v)) : FR_TAB === 'stage' ? `${v}판 <small>★${p.stars || 0}</small>` : FR_TAB === 'ta' ? `${v}개` : `${v}일`;
    const short = (p, v) => FR_TAB === 'daily' ? (v == null ? '-' : fmt(v)) : FR_TAB === 'stage' ? `${v}판` : FR_TAB === 'ta' ? `${v}개` : `${v}일`;
    const list = players.map(p => ({ p, v: val(p) })).sort((a, b) => {
      if (FR_TAB === 'daily') { if (a.v == null) return b.v == null ? 0 : 1; if (b.v == null) return -1; return a.v - b.v; }
      return (b.v - a.v) || (FR_TAB === 'stage' ? (b.p.stars || 0) - (a.p.stars || 0) : 0);
    });
    if (!list.length) { el.innerHTML = `<div class="empty">${I('users', 'lg')}아직 아무도 없어요. 코드를 친구에게 보내 보세요!</div>`; return; }
    const head = { daily: `오늘(${+td.slice(5, 7)}/${+td.slice(8)}) 퍼즐을 빨리 푼 순서`, stage: '깬 스테이지 수 · 같으면 별 많은 순', ta: '타임어택 3분 최고 기록', streak: '오늘의 퍼즐 연속 출석' }[FR_TAB];
    let rank = 0, prevV; const ranks = [];
    list.forEach(({ v }, i) => { const counted = !(FR_TAB === 'daily' && v == null); if (counted && v !== prevV) rank = i + 1; prevV = v; ranks.push(counted ? rank : 0); });
    const counted = list.filter((_, i) => ranks[i]);
    let pod = '';
    if (counted.length >= 2) {
      const slot = (k, cls) => { const e = counted[k]; if (!e) return '<div></div>'; const cat = CAT_BY_ID[e.p.cat] || CATS[0]; return `<div class="pd ${cls}"><div class="pd-cat">${cls === 'p1' ? `<span class="pd-crown">${I('crown')}</span>` : ''}${catSVG(cat)}</div><div class="pd-n">${esc(e.p.name || '냥집사')}</div><div class="pd-v">${short(e.p, e.v)}</div><div class="pd-base">${cls.slice(1)}</div></div>`; };
      pod = `<div class="podium">${slot(1, 'p2')}${slot(0, 'p1')}${slot(2, 'p3')}</div>`;
    }
    el.innerHTML = `<div class="rk-head">${head} · ${list.length}명</div>${pod}` + list.map(({ p, v }, i) => {
      const cat = CAT_BY_ID[p.cat] || CATS[0];
      return `<div class="rk ${p.uid === me ? 'me' : ''} ${ranks[i] ? '' : 'dim'}"><span class="rk-n">${ranks[i] || '·'}</span><span class="rk-cat">${catSVG(cat)}</span><span class="rk-name">${esc(p.name || '냥집사')}${p.uid === me ? '<b>나</b>' : ''}</span><span class="rk-v">${label(p, v)}</span></div>`;
    }).join('');
  }
  loadRank();
}

// ---------- 시작 ----------
const ROUTES = { home: renderHome, stage: renderStages, dex: renderDex, friends: renderFriends, stats: renderStats };
document.addEventListener('visibilitychange', () => { if (document.hidden) persistGame(); });
window.addEventListener('pagehide', () => persistGame());
function onBack() {
  if (sheetOpen()) { if (!document.querySelector('.sheet-bg.center')) closeSheet(); return; }
  const back = document.getElementById('bBack') || document.getElementById('bPause');
  if (back) { back.click(); return; }
  if (CUR !== 'home') { renderHome(); return; }
  window.Capacitor?.Plugins?.App?.exitApp?.();
}
window.Capacitor?.Plugins?.App?.addListener?.('backButton', onBack);
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor) {
  const hadCtrl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update && r.update()).catch(() => { });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadCtrl) return; if (G && !G.done) PENDING_RELOAD = true; else location.reload(); });
}
window.__nj = { ver: APP_VER, get S() { return S; }, get G() { return G; }, get TA() { return TA; }, startStage, startDaily, startFree, tryPlace, computeHint, renderHome, renderStages, renderDex, renderFriends, renderStats, renderSettings, startTA, showRules, gacha };
renderHome();
