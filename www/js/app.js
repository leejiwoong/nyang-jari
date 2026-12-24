// 냥자리 - 앱 화면·게임 진행
import { rng, hashStr, generatePuzzle, decode, makeUnits, findStep, attacks, TIERS } from './engine.js';
import { LEVELS } from './levels.js';
import { CATS, CAT_BY_ID, RARE_LABEL, catSVG } from './cats.js';
import { Social } from './social.js';

export const APP_VER = '0.2.0';
const PALETTE = [
  { c: '#FFB8C6', n: '분홍' }, { c: '#FFCB8E', n: '주황' }, { c: '#FFEC8A', n: '노랑' },
  { c: '#C5EB9B', n: '연두' }, { c: '#9EE3D2', n: '민트' }, { c: '#A9D3FF', n: '하늘' },
  { c: '#C4B5FD', n: '보라' }, { c: '#E9C8A8', n: '모래' }, { c: '#D3D8E2', n: '회색' },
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

// ---------- 저장 ----------
function defaults() {
  return {
    v: 1, coins: 30, owned: { cheese: 1 }, fav: 'cheese',
    stage: { stars: {}, unlockedCats: 0 },
    daily: {}, streak: { cur: 0, best: 0, last: '' },
    stats: { played: 0, cleared: 0, perfect: 0, best: {}, ta: 0, mist: 0, hints: 0 },
    set: { autoX: true, sound: true, vib: true, placeMode: false },
    tut: false, cur: null, nick: '',
  };
}
let S;
try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { S = defaults(); }
for (const k of ['stage', 'streak', 'stats', 'set']) S[k] = Object.assign(defaults()[k], S[k]);
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { } }

// ---------- 소리·진동 ----------
let AC = null;
function tone(freqs, dur = 0.12, type = 'sine', vol = 0.12) {
  if (!S.set.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = AC.currentTime;
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freqs[0], t0);
    freqs.forEach((f, i) => { if (i) o.frequency.linearRampToValueAtTime(f, t0 + (dur * i) / (freqs.length - 1)); });
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(AC.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  } catch { }
}
const sfx = {
  tap: () => tone([880], 0.04, 'sine', 0.05),
  x: () => tone([520, 420], 0.06, 'triangle', 0.06),
  cat: () => tone([620, 980, 760], 0.26, 'triangle', 0.12),
  bad: () => tone([180, 120], 0.3, 'sawtooth', 0.08),
  win: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone([f], 0.18, 'triangle', 0.1), i * 110)); },
  coin: () => tone([988, 1318], 0.12, 'square', 0.04),
};
function vib(ms) { if (S.set.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch { } }

// ---------- 공통 ----------
const $app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = sec => { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
function today(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function addDays(ds, n) { const [y, m, d] = ds.split('-').map(Number); return today(new Date(y, m - 1, d + n)); }
function toast(msg) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), 1900);
}
function modal(html, onMount) {
  closeModal();
  const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.innerHTML = `<div class="modal">${html}</div>`;
  document.body.appendChild(bg); onMount && onMount(bg); return bg;
}
function closeModal() { document.querySelectorAll('.modal-bg').forEach(m => m.remove()); }
function confetti() {
  const em = ['🐾', '🐟', '⭐', '💛', '🎀'];
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('div'); s.className = 'confetti'; s.textContent = em[i % em.length];
    s.style.left = Math.random() * 100 + 'vw'; s.style.animationDuration = 1.4 + Math.random() * 1.4 + 's'; s.style.animationDelay = Math.random() * 0.4 + 's';
    document.body.appendChild(s); setTimeout(() => s.remove(), 3400);
  }
}
const coinsHTML = () => `<span class="coins" id="coins">🐟 ${S.coins}</span>`;
function addCoins(n) { S.coins += n; save(); const c = document.getElementById('coins'); if (c) c.textContent = `🐟 ${S.coins}`; }
const ownedList = () => [S.fav, ...CATS.map(c => c.id).filter(id => S.owned[id] && id !== S.fav)].filter(id => S.owned[id]);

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
const newCatHTML = (cat, isNew, title) => `<div class="new-cat"><div style="font-weight:900">${title || (isNew ? '새 고양이를 만났어요!' : '또 만났어요! 🐟+10')}</div><div class="cat-big">${catSVG(cat, { happy: true })}</div><div style="font-weight:900">${esc(cat.name)} <span class="r${cat.rare}c" style="font-size:12px">${RARE_LABEL[cat.rare]}</span></div></div>`;

// ---------- 홈 ----------
function renderHome() {
  G = null; stopTimer();
  const fav = CAT_BY_ID[S.fav] || CATS[0];
  const next = nextStage();
  const d = today(); const dd = S.daily[d];
  const dc = DAILY_CFG[new Date().getDay()];
  const ownedN = Object.keys(S.owned).length;
  const resume = S.cur && S.cur.mode !== 'ta';
  $app.innerHTML = `
    <div class="top"><span style="flex:1"></span>${coinsHTML()}<button class="icon-btn" id="bSet" aria-label="설정">⚙️</button></div>
    <div class="home-hero">
      <div class="hero-cat">${catSVG(fav, { happy: false })}</div>
      <h1 class="logo">냥<b>자리</b></h1>
      <p>고양이마다 딱 맞는 자리를 찾아 주세요</p>
    </div>
    <div class="menu">
      ${resume ? `<button class="btn blue" id="bResume">▶ 하던 퍼즐 이어하기 <span class="sub">${esc(S.cur.label)}</span></button>` : ''}
      <button class="btn primary col" id="bStage">스테이지 ${next + 1}<span class="sub">${LEVELS.length}개 중 ${Object.keys(S.stage.stars).length}개 깸</span></button>
      <button class="daily-card" id="bDaily"><span class="d-ico">${dd ? '🏅' : '📅'}</span><span><div class="d-t">오늘의 퍼즐</div><div class="d-s">${dd ? `완료 · ${fmt(dd.t)} · 내일 또 만나요` : dc.label + ` · ${dc.n}×${dc.n}`}</div></span><span class="d-go">${S.streak.cur ? `🔥${S.streak.cur}일` : '도전'}</span></button>
      <div class="menu-row">
        <button class="btn col" id="bTA">⏱️ 타임어택<span class="sub">최고 ${S.stats.ta}개</span></button>
        <button class="btn col" id="bFree">🎲 자유 플레이<span class="sub">난이도 골라 풀기</span></button>
      </div>
      <div class="menu-row">
        <button class="btn col" id="bDex">📖 고양이 도감<span class="sub">${ownedN}/${CATS.length}마리</span></button>
        <button class="btn col" id="bStats">📊 기록<span class="sub">${S.stats.cleared}판 클리어</span></button>
      </div>
      <button class="btn" id="bFriends">👥 친구 순위표 <span class="sub" style="display:inline">${Social.room ? '· 방 ' + Social.room : '· 친구랑 기록 겨루기'}</span></button>
    </div>
    <div class="note">광고 없음 · 오프라인 플레이 · v${APP_VER}</div>`;
  const on = (id, f) => { const el = document.getElementById(id); el && el.addEventListener('click', () => { sfx.tap(); f(); }); };
  on('bSet', renderSettings);
  on('bResume', () => resumeGame());
  on('bStage', renderStages);
  on('bDaily', () => { if (S.daily[today()]) { toast('오늘 퍼즐은 이미 풀었어요. 내일 또 만나요!'); renderStats(); } else startDaily(); });
  on('bTA', startTA);
  on('bFree', renderFree);
  on('bDex', renderDex);
  on('bStats', renderStats);
  on('bFriends', renderFriends);
  if (!S.tut) showRules(true);
}

function showRules(first) {
  const p = decode(LEVELS[0]);
  const cols = PALETTE.slice(0, p.n);
  let mini = `<div class="board mini-board" style="--n:${p.n};border-width:2px">`;
  for (let i = 0; i < p.n * p.n; i++) {
    const r = (i / p.n) | 0, c = i % p.n, g = p.reg[i];
    const cls = ['cell', r > 0 && p.reg[i - p.n] !== g ? 'tl' : '', c > 0 && p.reg[i - 1] !== g ? 'll' : ''].join(' ');
    mini += `<div class="${cls}" style="background:${cols[g].c}">${p.sol[r] === c ? `<div class="cat" style="animation:none">${catSVG(CATS[0])}</div>` : ''}</div>`;
  }
  mini += '</div>';
  modal(`<h3>${first ? '냥자리에 온 걸 환영해요!' : '규칙'}</h3>
    ${mini}
    <ul class="rules">
      <li>색 구역마다 고양이 <b>딱 1마리</b></li>
      <li>가로줄·세로줄마다 고양이 <b>딱 1마리</b></li>
      <li>고양이끼리는 <b>대각선까지 붙으면 안 돼요</b></li>
    </ul>
    <ul class="rules" style="color:var(--sub);font-size:14px">
      <li>한 번 탭: ✕ 표시 (아닌 칸 지우기용)</li>
      <li>두 번 탭 또는 꾹 누르기: 고양이 놓기</li>
      <li>손가락으로 쭉 끌기: 여러 칸 ✕</li>
      <li>틀린 자리에 놓으면 하트 -1. 막히면 💡 힌트가 <b>이유까지</b> 알려 줘요</li>
    </ul>
    <div class="btns"><button class="btn primary" id="mOk">알겠어요!</button></div>`, bg => {
    bg.querySelector('#mOk').onclick = () => { S.tut = true; save(); closeModal(); };
  });
}

// ---------- 스테이지 ----------
function nextStage() { let i = 0; while (S.stage.stars[i] && i < LEVELS.length - 1) i++; return i; }
function stageInfo(i) {
  const n = +LEVELS[i].split(':')[0];
  const tier = n <= 6 ? '쉬움' : n === 7 ? '보통' : n === 8 ? '어려움' : '전문가';
  return { n, tier };
}
function renderStages() {
  const next = nextStage();
  const blocks = [[0, 10, '5×5 · 쉬움'], [10, 25, '6×6 · 쉬움'], [25, 50, '7×7 · 보통'], [50, 90, '8×8 · 어려움'], [90, 140, '9×9 · 전문가'], [140, 200, '9×9 · 달인']];
  let html = `<div class="top"><button class="icon-btn" id="bBack">←</button><h2>스테이지</h2>${coinsHTML()}</div>`;
  for (const [a, b, t] of blocks) {
    html += `<div class="sec-title">${t}</div><div class="stage-grid">`;
    for (let i = a; i < b && i < LEVELS.length; i++) {
      const st = S.stage.stars[i] || 0;
      const lock = i > next;
      html += `<button class="stage ${lock ? 'lock' : ''} ${i === next ? 'next' : ''}" data-i="${i}" ${lock ? 'disabled' : ''}>${lock ? '🔒' : i + 1}<small>${st ? '★'.repeat(st) + '☆'.repeat(3 - st) : ''}</small></button>`;
    }
    html += '</div>';
  }
  $app.innerHTML = html;
  document.getElementById('bBack').onclick = renderHome;
  $app.querySelectorAll('.stage:not(.lock)').forEach(b => b.onclick = () => { sfx.tap(); startStage(+b.dataset.i); });
  const nb = $app.querySelector('.stage.next'); nb && nb.scrollIntoView({ block: 'center' });
}
function startStage(i) {
  const p = decode(LEVELS[i]);
  const info = stageInfo(i);
  startGame({ mode: 'stage', id: i, p, label: `스테이지 ${i + 1} · ${info.n}×${info.n} ${info.tier}`, seed: hashStr('stage' + i) });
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
  startGame({ mode: 'daily', id: ds, p, label: `오늘의 퍼즐 · ${ds.slice(5).replace('-', '/')} · ${cfg.n}×${cfg.n}`, seed: hashStr(ds) });
}

// ---------- 자유 플레이 ----------
function renderFree() {
  let html = `<div class="top"><button class="icon-btn" id="bBack">←</button><h2>자유 플레이</h2>${coinsHTML()}</div><div class="tier-grid">`;
  const desc = { easy: '5×5~6×6 · 규칙 익히기', normal: '7×7 · 줄과 구역 겹쳐 보기', hard: '8×8 · 여러 구역 묶어 보기', expert: '9×9 · 놓아 보고 막히는지 따져 보기' };
  for (const [k, t] of Object.entries(TIERS)) {
    const best = S.stats.best['f' + k];
    html += `<button class="btn col" data-k="${k}" style="min-height:72px">${t.label}<span class="sub">${desc[k]}${best ? ` · 최고 ${fmt(best)}` : ''}</span></button>`;
  }
  html += '</div><div class="note">자유 플레이는 매번 새 퍼즐을 만들어요. 정답은 항상 하나뿐이고, 찍지 않고 논리로 풀 수 있어요.</div>';
  $app.innerHTML = html;
  document.getElementById('bBack').onclick = renderHome;
  $app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { sfx.tap(); startFree(b.dataset.k); });
}
function startFree(k) {
  const t = TIERS[k];
  const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  const rand = rng(seed);
  const n = t.sizes[Math.floor(rand() * t.sizes.length)];
  const p = generatePuzzle(n, rand, t.minLevel, t.maxLevel, 300);
  startGame({ mode: 'free', id: k, p, label: `자유 · ${t.label} ${n}×${n}`, seed });
}

// ---------- 타임어택 ----------
function startTA() {
  modal(`<h3>⏱️ 타임어택</h3><p>3분 동안 6×6 퍼즐을 최대한 많이 풀어요.<br>하트 대신 틀리면 <b>10초</b>가 줄어요. 힌트는 없어요.</p><p>최고 기록: <b>${S.stats.ta}개</b></p><div class="btns"><button class="btn primary" id="mGo">시작!</button><button class="btn" id="mNo">다음에</button></div>`, bg => {
    bg.querySelector('#mGo').onclick = () => { closeModal(); TA = { left: TA_SECONDS, solved: 0 }; nextTA(); };
    bg.querySelector('#mNo').onclick = closeModal;
  });
}
let TA = null;
function nextTA() {
  const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  const p = generatePuzzle(6, rng(seed), 1, 2, 100);
  startGame({ mode: 'ta', id: 'ta', p, label: '타임어택', seed });
}

// ---------- 게임 ----------
// mark: 0 빈칸, 1 ✕, 2 자동 ✕, 3 틀린 자리(빨간 ✕, 고정), 4 고양이
let G = null, timerId = null;
function startGame(cfg, restored) {
  closeModal();
  const p = cfg.p; const N = p.n;
  const rand = rng(cfg.seed || 1);
  const colorOrder = [...Array(PALETTE.length).keys()];
  for (let i = colorOrder.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [colorOrder[i], colorOrder[j]] = [colorOrder[j], colorOrder[i]]; }
  const owned = ownedList();
  const off = Math.floor(rand() * 100);
  G = {
    ...cfg, N, units: makeUnits(N, p.reg),
    colors: p.reg.map(g => PALETTE[colorOrder[g]]), regColor: [...Array(N).keys()].map(g => PALETTE[colorOrder[g]]),
    catOf: [...Array(N).keys()].map(g => owned[(g + off) % owned.length]),
    mark: new Array(N * N).fill(0), hearts: 3, mistakes: 0, hints: 0, freeHint: cfg.mode === 'ta' ? 0 : 1,
    elapsed: 0, undo: [], done: false, hint: null,
  };
  if (restored) Object.assign(G, restored);
  if (cfg.mode !== 'ta' && !restored) S.stats.played++;
  persistGame();
  renderGame();
  startTimer();
}
function persistGame() {
  if (!G || G.done || G.mode === 'ta') { if (G && G.done) { S.cur = null; } save(); return; }
  S.cur = { mode: G.mode, id: G.id, label: G.label, seed: G.seed, p: G.p, st: { mark: G.mark, hearts: G.hearts, mistakes: G.mistakes, hints: G.hints, freeHint: G.freeHint, elapsed: G.elapsed } };
  save();
}
function resumeGame() {
  const c = S.cur; if (!c) return;
  if (c.mode === 'daily' && c.id !== today()) { S.cur = null; save(); toast('어제 퍼즐은 끝났어요. 오늘 퍼즐로 가요!'); startDaily(); return; }
  startGame({ mode: c.mode, id: c.id, label: c.label, seed: c.seed, p: c.p }, c.st);
}
function startTimer() {
  stopTimer();
  let last = performance.now();
  timerId = setInterval(() => {
    const now = performance.now(); const dt = (now - last) / 1000; last = now;
    if (!G || G.done || document.hidden || document.querySelector('.modal-bg')) return;
    G.elapsed += dt;
    if (G.mode === 'ta') { TA.left -= dt; if (TA.left <= 0) { TA.left = 0; endTA(); } }
    updateTimer();
    if (Math.floor(G.elapsed) % 5 === 0) persistGame();
  }, 250);
}
function stopTimer() { if (timerId) clearInterval(timerId); timerId = null; }
function updateTimer() {
  const t = document.getElementById('timer'); if (!t || !G) return;
  if (G.mode === 'ta') { t.textContent = '⏱ ' + fmt(TA.left); t.classList.toggle('warn', TA.left < 30); }
  else t.textContent = fmt(G.elapsed);
}
const heartsHTML = () => G.mode === 'ta' ? `<span class="ta-score">🐟 ${TA.solved}개</span>` : `<span class="hearts" id="hearts">${[0, 1, 2].map(i => `<span class="${i < G.hearts ? '' : 'lost'}">❤️</span>`).join('')}</span>`;

function renderGame() {
  const N = G.N;
  let cells = '';
  for (let i = 0; i < N * N; i++) {
    const r = (i / N) | 0, c = i % N, g = G.p.reg[i];
    const cls = ['cell',
      r > 0 && G.p.reg[i - N] !== g ? 'tl' : '', c > 0 && G.p.reg[i - 1] !== g ? 'll' : ''].join(' ');
    cells += `<div class="${cls}" data-i="${i}" style="background:${G.colors[i].c}"></div>`;
  }
  const hintLabel = G.mode === 'ta' ? '—' : (G.freeHint > 0 ? `무료 ${G.freeHint}` : `🐟${HINT_COST}`);
  $app.innerHTML = `
    <div class="top"><button class="icon-btn" id="bBack" aria-label="나가기">←</button><h2>${esc(G.label)}</h2>${G.mode === 'ta' ? '' : coinsHTML()}</div>
    <div class="game-info">${heartsHTML()}<span class="timer" id="timer"></span></div>
    <div class="board-wrap"><div class="board" id="board" style="--n:${N}">${cells}</div></div>
    <div id="hintBox"></div>
    <div class="tools">
      <button class="tool" id="tUndo">↩️<span>되돌리기</span></button>
      <button class="tool ${S.set.placeMode ? 'on' : ''}" id="tMode">🐾<span>${S.set.placeMode ? '놓기 모드' : '✕ 모드'}</span></button>
      <button class="tool" id="tHint" ${G.mode === 'ta' ? 'disabled style="opacity:.4"' : ''}>💡<span>힌트 ${hintLabel}</span></button>
      <button class="tool" id="tRule">❔<span>규칙</span></button>
    </div>
    <div class="help-line" id="helpLine">${S.set.placeMode ? '탭하면 고양이를 놓아요 · 끌면 ✕' : '탭: ✕ · 두 번 탭/꾹: 고양이 · 끌기: 여러 칸 ✕'}</div>`;
  for (let i = 0; i < N * N; i++) paintCell(i);
  refreshDone();
  updateTimer();
  document.getElementById('bBack').onclick = () => {
    if (G.mode === 'ta') { modal(`<h3>그만할까요?</h3><p>지금까지 ${TA.solved}개 풀었어요.</p><div class="btns"><button class="btn primary" id="mY">그만하기</button><button class="btn" id="mN">계속하기</button></div>`, bg => { bg.querySelector('#mY').onclick = () => { closeModal(); endTA(); }; bg.querySelector('#mN').onclick = closeModal; }); return; }
    persistGame(); renderHome();
  };
  document.getElementById('tUndo').onclick = undo;
  document.getElementById('tMode').onclick = () => { S.set.placeMode = !S.set.placeMode; save(); sfx.tap(); const b = document.getElementById('tMode'); b.classList.toggle('on', S.set.placeMode); b.querySelector('span').textContent = S.set.placeMode ? '놓기 모드' : '✕ 모드'; document.getElementById('helpLine').textContent = S.set.placeMode ? '탭하면 고양이를 놓아요 · 끌면 ✕' : '탭: ✕ · 두 번 탭/꾹: 고양이 · 끌기: 여러 칸 ✕'; };
  document.getElementById('tHint').onclick = askHint;
  document.getElementById('tRule').onclick = () => showRules(false);
  bindBoard();
}
function cellEl(i) { return document.querySelector(`.cell[data-i="${i}"]`); }
function paintCell(i) {
  const el = cellEl(i); if (!el) return;
  const m = G.mark[i];
  if (m === 0) el.innerHTML = '';
  else if (m === 1) el.innerHTML = '<span class="x">✕</span>';
  else if (m === 2) el.innerHTML = '<span class="x auto">✕</span>';
  else if (m === 3) el.innerHTML = '<span class="x wrong">✕</span>';
  else if (m === 4) el.innerHTML = `<div class="cat">${catSVG(CAT_BY_ID[G.catOf[G.p.reg[i]]] || CATS[0], { happy: G.done })}</div>`;
}
function refreshDone() {
  const N = G.N; const doneReg = new Set();
  for (let i = 0; i < N * N; i++) if (G.mark[i] === 4) doneReg.add(G.p.reg[i]);
  for (let i = 0; i < N * N; i++) { const el = cellEl(i); el && el.classList.toggle('done', doneReg.has(G.p.reg[i])); }
}

// 입력
let drag = null, lastTap = { i: -1, t: 0 };
function bindBoard() {
  const board = document.getElementById('board');
  const cellAt = e => { const el = document.elementFromPoint(e.clientX, e.clientY); const c = el && el.closest && el.closest('.cell'); return c && board.contains(c) ? +c.dataset.i : -1; };
  board.addEventListener('pointerdown', e => {
    if (G.done) return;
    const i = cellAt(e); if (i < 0) return;
    e.preventDefault();
    try { board.setPointerCapture(e.pointerId); } catch { }
    drag = { start: i, last: i, moved: false, paint: null, changes: [], lp: false };
    drag.timer = setTimeout(() => { if (drag && !drag.moved) { drag.lp = true; vib(15); tryPlace(drag.start); } }, 430);
  });
  board.addEventListener('pointermove', e => {
    if (!drag || G.done) return;
    const i = cellAt(e); if (i < 0 || i === drag.last) return;
    if (!drag.moved) {
      drag.moved = true; clearTimeout(drag.timer);
      drag.paint = G.mark[drag.start] === 0 ? 'x' : 'erase';
      paintDrag(drag.start);
    }
    paintDrag(i); drag.last = i;
  });
  const end = () => {
    if (!drag) return;
    clearTimeout(drag.timer);
    if (drag.moved) { if (drag.changes.length) { G.undo.push(drag.changes); persistGame(); } }
    else if (!drag.lp) tap(drag.start);
    drag = null;
  };
  board.addEventListener('pointerup', end);
  board.addEventListener('pointercancel', end);
  board.addEventListener('contextmenu', e => e.preventDefault());
}
function setMark(i, v, changes) { if (G.mark[i] === v) return; changes.push([i, G.mark[i]]); G.mark[i] = v; paintCell(i); }
function paintDrag(i) {
  const m = G.mark[i];
  if (drag.paint === 'x' && m === 0) { setMark(i, 1, drag.changes); sfx.x(); }
  if (drag.paint === 'erase' && (m === 1 || m === 2)) { setMark(i, 0, drag.changes); sfx.tap(); }
  clearHint();
}
function tap(i) {
  if (G.done) return;
  const m = G.mark[i];
  if (m === 3 || m === 4) return;
  const now = performance.now();
  if (S.set.placeMode) { tryPlace(i); return; }
  if (lastTap.i === i && now - lastTap.t < 340) {
    // 두 번 탭: 첫 탭의 ✕를 되돌리고 고양이 놓기
    const top = G.undo[G.undo.length - 1];
    if (top && top.length === 1 && top[0][0] === i && top.tapX) { G.undo.pop(); G.mark[i] = top[0][1]; paintCell(i); }
    lastTap = { i: -1, t: 0 };
    tryPlace(i); return;
  }
  lastTap = { i, t: now };
  const ch = []; setMark(i, m === 0 ? 1 : 0, ch); ch.tapX = true; G.undo.push(ch);
  m === 0 ? sfx.x() : sfx.tap();
  clearHint(); persistGame();
}
function tryPlace(i, fromHint) {
  if (G.done) return;
  const N = G.N; const r = (i / N) | 0, c = i % N;
  if (G.mark[i] === 4 || G.mark[i] === 3) return;
  clearHint();
  if (G.p.sol[r] === c) {
    const ch = []; setMark(i, 4, ch);
    if (S.set.autoX) for (let x = 0; x < N * N; x++) if (G.mark[x] === 0 && attacks(N, G.p.reg, i, x)) setMark(x, 2, ch);
    G.undo.push(ch);
    sfx.cat(); vib(12);
    refreshDone();
    let cats = 0; for (let x = 0; x < N * N; x++) if (G.mark[x] === 4) cats++;
    if (cats === N) win(); else persistGame();
  } else {
    G.mistakes++; S.stats.mist++;
    const ch = []; setMark(i, 3, ch); // 틀린 자리는 되돌리기 대상이 아님
    sfx.bad(); vib([40, 40, 60]);
    const el = cellEl(i); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    if (G.mode === 'ta') { TA.left = Math.max(0, TA.left - 10); toast('땡! -10초'); updateTimer(); persistGame(); return; }
    G.hearts--;
    const h = document.getElementById('hearts'); if (h) h.outerHTML = heartsHTML();
    persistGame();
    if (G.hearts <= 0) setTimeout(gameOver, 450); else toast(G.hearts === 1 ? '조심! 하트가 하나 남았어요' : '여기는 고양이 자리가 아니에요');
  }
}
function undo() {
  if (G.done) return;
  const ch = G.undo.pop();
  if (!ch) { toast('되돌릴 게 없어요'); return; }
  for (let k = ch.length - 1; k >= 0; k--) { const [i, v] = ch[k]; G.mark[i] = v; paintCell(i); }
  sfx.tap(); clearHint(); refreshDone(); persistGame();
}

// 힌트
function unitName(u) {
  if (!u) return '';
  if (u.type === 'row') return `위에서 ${u.idx + 1}번째 가로줄`;
  if (u.type === 'col') return `왼쪽에서 ${u.idx + 1}번째 세로줄`;
  return `${G.regColor[u.idx].n} 구역`;
}
function computeHint() {
  const N = G.N;
  // 정답 칸에 잘못 친 ✕가 있으면 먼저 알려 주기
  for (let i = 0; i < N * N; i++) {
    const r = (i / N) | 0;
    if ((G.mark[i] === 1 || G.mark[i] === 2) && G.p.sol[r] === i % N) return { kind: 'wrongX', place: [], elim: [], fixX: i, focus: [i] };
  }
  const st = { cand: new Uint8Array(N * N), cat: new Uint8Array(N * N) };
  for (let i = 0; i < N * N; i++) { st.cand[i] = G.mark[i] === 0 || G.mark[i] === 4 ? 1 : 0; st.cat[i] = G.mark[i] === 4 ? 1 : 0; }
  const s = findStep(N, G.p.reg, G.units, st);
  if (s && s.level >= 0) return s;
  // 혹시 못 찾으면 정답 한 칸 공개
  for (let r = 0; r < N; r++) { const i = r * N + G.p.sol[r]; if (G.mark[i] !== 4) return { kind: 'reveal', place: [i], elim: [], focus: [] }; }
  return null;
}
function hintText(s) {
  const names = gs => gs.map(g => G.regColor[g].n).join('·');
  const lineNames = (t, ls) => ls.map(l => l + 1).sort((a, b) => a - b).join('·') + (t === 'row' ? '번째 가로줄' : '번째 세로줄');
  switch (s.kind) {
    case 'wrongX': return ['이 ✕는 잘못 쳤어요', '파란 칸에는 사실 고양이가 올 수 있어요. ✕를 지우고 다시 생각해 봐요.'];
    case 'cleanup': return ['먼저 정리부터', '놓인 고양이와 같은 가로줄·세로줄·구역, 그리고 바로 옆(대각선 포함) 칸에는 다른 고양이가 올 수 없어요. 빨간 칸을 ✕로 정리해요.'];
    case 'single': return ['여기밖에 없어요!', `${unitName(s.unit)}에서 고양이가 들어갈 수 있는 칸이 초록 칸 하나만 남았어요. 그래서 여기가 고양이 자리예요.`];
    case 'blocks': return ['남은 칸을 다 막아요', `${unitName(s.unit)}의 남은 칸(파란 칸 ${s.focus.length}개)을 봐요. 빨간 칸에 고양이를 두면 같은 줄이거나 바로 옆이라서 이 칸들이 전부 막혀 버려요. 그러면 ${unitName(s.unit)}에 고양이를 놓을 수 없으니, 빨간 칸은 ✕예요.`];
    case 'confine': return ['구역이 한 줄에 갇혔어요', `${unitName(s.unit)}의 고양이가 갈 수 있는 칸(파란 칸)이 모두 ${unitName(s.line)} 안에 있어요. 그러니 이 줄의 고양이는 ${unitName(s.unit)} 차지! ${unitName(s.line)}의 다른 칸(빨간 칸)은 ✕예요.`];
    case 'claim': return ['줄이 한 구역에 갇혔어요', `${unitName(s.unit)}의 남은 칸(파란 칸)이 모두 ${unitName(s.region)} 안에 있어요. 그러니 ${unitName(s.region)}의 고양이는 이 줄에 와야 해요. ${unitName(s.region)}의 나머지 칸(빨간 칸)은 ✕예요.`];
    case 'groupConfine': return [`${s.k}개 구역 묶어 보기`, `${names(s.groups)} 구역 ${s.k}개의 고양이가 모두 ${lineNames(s.lineType, s.lines)}(${s.k}줄) 안에만 들어갈 수 있어요. ${s.k}줄에 ${s.k}마리가 꽉 차니까, 이 줄들의 다른 구역 칸(빨간 칸)은 ✕예요.`];
    case 'groupClaim': return [`${s.k}줄 묶어 보기`, `${lineNames(s.lineType, s.lines)}(${s.k}줄)의 남은 칸이 모두 ${names(s.groups)} 구역 ${s.k}개 안에 있어요. 이 구역들의 고양이는 이 줄들로 와야 하니까, 구역의 다른 칸(빨간 칸)은 ✕예요.`];
    case 'tryFail': return ['놓아 보면 막혀요', `빨간 칸에 고양이를 놓았다고 해 봐요. 그러면 주변이 차례로 막히다가${s.unit ? ` ${unitName(s.unit)}에` : ''} 고양이를 놓을 자리가 사라져요. 그래서 빨간 칸은 ✕예요.`];
    case 'reveal': return ['정답 한 칸', '초록 칸이 고양이 자리예요.'];
  }
  return ['힌트', ''];
}
function askHint() {
  if (G.done || G.mode === 'ta') return;
  if (G.hint) { clearHint(); return; }
  const s = computeHint(); if (!s) return;
  if (G.freeHint > 0) G.freeHint--;
  else { if (S.coins < HINT_COST) { toast(`츄르(🐟)가 부족해요. 퍼즐을 풀면 모여요!`); return; } addCoins(-HINT_COST); }
  G.hints++; S.stats.hints++;
  G.hint = s; sfx.coin();
  const lbl = document.querySelector('#tHint span'); if (lbl) lbl.textContent = `힌트 ${G.freeHint > 0 ? '무료 ' + G.freeHint : '🐟' + HINT_COST}`;
  showHint();
  persistGame();
}
function showHint() {
  const s = G.hint; const [t, body] = hintText(s);
  clearHighlights();
  const add = (cells, cls) => (cells || []).forEach(i => { const el = cellEl(i); el && el.classList.add(cls); });
  if (s.unit && s.unit.cells) add(s.unit.cells, 'hl-unit');
  if (s.line) add(s.line.cells, 'hl-unit');
  if (s.region) add(s.region.cells, 'hl-unit');
  add(s.focus, 'hl-focus');
  add(s.elim, 'hl-elim');
  add(s.place, 'hl-place');
  document.getElementById('hintBox').innerHTML = `<div class="hint-panel"><h4>💡 ${esc(t)}</h4><p>${esc(body)}</p><div class="row"><button class="btn primary" id="hApply" style="min-height:44px;font-size:15px">이대로 하기</button><button class="btn" id="hClose">닫기</button></div></div>`;
  document.getElementById('hApply').onclick = () => applyHint(s);
  document.getElementById('hClose').onclick = clearHint;
}
function applyHint(s) {
  clearHint();
  if (s.kind === 'wrongX') { const ch = []; setMark(s.fixX, 0, ch); G.undo.push(ch); persistGame(); return; }
  if (s.elim.length) { const ch = []; for (const i of s.elim) if (G.mark[i] === 0) setMark(i, 1, ch); if (ch.length) G.undo.push(ch); sfx.x(); persistGame(); }
  for (const i of s.place) tryPlace(i, true);
}
function clearHighlights() { document.querySelectorAll('.hl-unit,.hl-focus,.hl-elim,.hl-place').forEach(el => el.classList.remove('hl-unit', 'hl-focus', 'hl-elim', 'hl-place')); }
function clearHint() { if (!G) return; G.hint = null; clearHighlights(); const hb = document.getElementById('hintBox'); if (hb) hb.innerHTML = ''; }

// 결과
function win() {
  G.done = true; S.cur = null;
  const N = G.N;
  for (let i = 0; i < N * N; i++) if (G.mark[i] === 4) paintCell(i);
  const cats = [...document.querySelectorAll('.cell')].filter((el, i) => G.mark[i] === 4);
  cats.forEach((el, k) => setTimeout(() => el.classList.add('win'), k * 90));
  sfx.win(); vib([20, 40, 20]);
  if (G.mode === 'ta') {
    TA.solved++; addCoins(3);
    setTimeout(() => { if (TA && TA.left > 0) { const keep = TA; nextTA(); TA = keep; } }, 650);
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
      catHTML = newCatHTML(cat, grantCat(cat), `스테이지 ${clearedN}개 달성 선물!`);
    }
  } else if (G.mode === 'daily') {
    const ds = G.id;
    S.daily[ds] = { t: Math.round(G.elapsed), m: G.mistakes, s: stars };
    if (S.streak.last === addDays(ds, -1)) S.streak.cur++; else if (S.streak.last !== ds) S.streak.cur = 1;
    S.streak.last = ds; S.streak.best = Math.max(S.streak.best, S.streak.cur);
    reward = 20 + Math.min(S.streak.cur, 7) * 5;
    extra = `<p>🔥 ${S.streak.cur}일 연속! (최고 ${S.streak.best}일)</p>`;
    if (S.streak.cur % 7 === 0) { const cat = pickCat(Math.random, true, 2); catHTML = newCatHTML(cat, grantCat(cat), '7일 연속 출석 선물!'); }
  } else {
    reward = Math.ceil(base * 0.6) + (stars === 3 ? 2 : 0);
  }
  addCoins(reward);
  save();
  syncFriends();
  setTimeout(() => {
    confetti();
    const nextBtn = G.mode === 'stage' && G.id < LEVELS.length - 1 ? `<button class="btn primary" id="mNext">다음 스테이지 ▶</button>` : G.mode === 'free' ? `<button class="btn primary" id="mAgain">한 판 더</button>` : '';
    modal(`<h3>클리어! 🎉</h3>
      <div class="stars">${[1, 2, 3].map(k => `<span class="${k <= stars ? '' : 'off'}">⭐</span>`).join('')}</div>
      <div class="result-grid"><div>시간<b>${fmt(G.elapsed)}</b></div><div>실수<b>${G.mistakes}</b></div><div>힌트<b>${G.hints}</b></div></div>
      ${newBest && prevBest ? '<p>⏱️ 최고 기록 경신!</p>' : ''}
      ${extra}
      ${reward ? `<p style="font-weight:900;color:var(--ink)">🐟 +${reward}</p>` : '<p>이미 받은 보상이에요</p>'}
      ${catHTML}
      ${stars < 3 ? '<p style="font-size:13px">실수·힌트 없이 풀면 별 3개, 합쳐서 2번까지는 별 2개!</p>' : ''}
      <div class="btns">${nextBtn}<button class="btn" id="mHome">홈으로</button></div>`, bg => {
      const n = bg.querySelector('#mNext'); n && (n.onclick = () => startStage(G.id + 1));
      const a = bg.querySelector('#mAgain'); a && (a.onclick = () => startFree(G.id));
      bg.querySelector('#mHome').onclick = () => { closeModal(); renderHome(); };
    });
  }, 900);
}
function gameOver() {
  modal(`<h3>하트를 다 썼어요 😿</h3><p>틀린 자리에 3번 놓았어요.<br>힌트는 막힌 이유까지 알려 줘요.</p>
    <div class="btns">
      <button class="btn primary" id="mCont" ${S.coins < CONTINUE_COST ? 'disabled' : ''}>🐟${CONTINUE_COST}로 하트 1개 받고 계속</button>
      <button class="btn" id="mRetry">처음부터 다시</button>
      <button class="btn" id="mHome">홈으로</button>
    </div>`, bg => {
    bg.querySelector('#mCont').onclick = () => { addCoins(-CONTINUE_COST); G.hearts = 1; closeModal(); const h = document.getElementById('hearts'); if (h) h.outerHTML = heartsHTML(); persistGame(); };
    bg.querySelector('#mRetry').onclick = () => { const c = { mode: G.mode, id: G.id, label: G.label, seed: G.seed, p: G.p }; S.cur = null; startGame(c); };
    bg.querySelector('#mHome').onclick = () => { closeModal(); G.done = true; S.cur = null; save(); renderHome(); };
  });
}
function endTA() {
  if (!TA) return;
  const n = TA.solved; const prev = S.stats.ta;
  if (n > prev) S.stats.ta = n;
  if (G) G.done = true;
  save(); TA = null; stopTimer(); syncFriends();
  modal(`<h3>⏱️ 시간 끝!</h3><div class="stars" style="font-size:44px">${n}개</div><p>${n > prev ? '🎉 최고 기록 경신!' : `최고 기록 ${prev}개`}</p><p>🐟 +${n * 3} 받았어요</p><div class="btns"><button class="btn primary" id="mRe">다시 도전</button><button class="btn" id="mHome">홈으로</button></div>`, bg => {
    bg.querySelector('#mRe').onclick = () => { closeModal(); startTA(); };
    bg.querySelector('#mHome').onclick = () => { closeModal(); renderHome(); };
  });
}

// ---------- 도감 ----------
function renderDex() {
  const ownedN = Object.keys(S.owned).length;
  let html = `<div class="top"><button class="icon-btn" id="bBack">←</button><h2>고양이 도감</h2>${coinsHTML()}</div>
    <div class="dex-top"><span style="font-weight:800">${ownedN}/${CATS.length}마리 · 탭해서 대표 고양이로</span><button class="btn blue" id="bGacha" style="min-height:42px;font-size:14px">🎁 냥 뽑기 🐟${GACHA_COST}</button></div>
    <div class="dex-grid">`;
  for (const c of CATS) {
    const own = S.owned[c.id];
    html += `<button class="dex r${c.rare}" data-id="${c.id}">${own > 1 ? `<span class="cnt">×${own}</span>` : ''}${S.fav === c.id ? '<span class="fav">⭐</span>' : ''}${catSVG(c, { silhouette: !own })}<div class="nm">${own ? esc(c.name) : '???'}</div><div class="rr r${c.rare}c">${RARE_LABEL[c.rare]}</div></button>`;
  }
  html += `</div><div class="note">스테이지 5개마다, 오늘의 퍼즐 7일 연속마다 새 고양이가 와요.<br>모은 고양이는 퍼즐 보드에 나와요.</div>`;
  $app.innerHTML = html;
  document.getElementById('bBack').onclick = renderHome;
  document.getElementById('bGacha').onclick = () => {
    if (S.coins < GACHA_COST) { toast('츄르(🐟)가 부족해요'); return; }
    addCoins(-GACHA_COST);
    const cat = pickCat(Math.random, false);
    const isNew = grantCat(cat); sfx.win();
    modal(`<h3>🎁 냥 뽑기</h3>${newCatHTML(cat, isNew)}<p>${esc(cat.desc)}</p><div class="btns"><button class="btn primary" id="mOk">좋아요</button></div>`, bg => { bg.querySelector('#mOk').onclick = () => { closeModal(); renderDex(); }; });
  };
  $app.querySelectorAll('.dex').forEach(b => b.onclick = () => {
    const c = CAT_BY_ID[b.dataset.id];
    if (!S.owned[c.id]) { toast('아직 못 만난 고양이예요'); return; }
    modal(`<div class="cat-big" style="width:140px;height:140px;margin:0 auto">${catSVG(c)}</div><h3>${esc(c.name)}</h3><div class="r${c.rare}c" style="font-weight:800">${RARE_LABEL[c.rare]}</div><p>${esc(c.desc)}</p><div class="btns"><button class="btn primary" id="mFav">${S.fav === c.id ? '⭐ 지금 대표 고양이' : '대표 고양이로 정하기'}</button><button class="btn" id="mClose">닫기</button></div>`, bg => {
      bg.querySelector('#mFav').onclick = () => { S.fav = c.id; save(); syncFriends(); closeModal(); renderDex(); };
      bg.querySelector('#mClose').onclick = closeModal;
    });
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
  for (let d = 1; d <= days; d++) {
    const ds = today(new Date(y, m, d));
    cal += `<div class="d ${S.daily[ds] ? 'ok' : ''} ${ds === today() ? 'today' : ''}">${S.daily[ds] ? '🐾' : d}</div>`;
  }
  const rows = [5, 6, 7, 8, 9].map(n => `<tr><td>${n}×${n} 최고 기록</td><td>${st.best['n' + n] ? fmt(st.best['n' + n]) : '-'}</td></tr>`).join('');
  $app.innerHTML = `<div class="top"><button class="icon-btn" id="bBack">←</button><h2>기록</h2>${coinsHTML()}</div>
    <div class="card"><div class="stat-grid"><div>시작한 판<b>${st.played}</b></div><div>클리어<b>${st.cleared}</b></div><div>실수 없이<b>${rate}%</b></div><div>연속 출석<b>🔥${S.streak.cur}</b></div><div>최고 연속<b>${S.streak.best}</b></div><div>타임어택<b>${st.ta}개</b></div></div></div>
    <div class="card"><div style="font-weight:900;margin-bottom:8px">${y}년 ${m + 1}월 오늘의 퍼즐</div><div class="cal">${cal}</div></div>
    <div class="card"><table class="best">${rows}<tr><td>쓴 힌트 / 실수</td><td>${st.hints} / ${st.mist}</td></tr></table></div>`;
  document.getElementById('bBack').onclick = renderHome;
}

// ---------- 설정 ----------
function renderSettings() {
  const row = (k, t, d) => `<div class="set-row"><span>${t}<small>${d}</small></span><button class="sw ${S.set[k] ? 'on' : ''}" data-k="${k}" aria-label="${t}"></button></div>`;
  $app.innerHTML = `<div class="top"><button class="icon-btn" id="bBack">←</button><h2>설정</h2><span style="width:40px"></span></div>
    <div class="card">
      ${row('autoX', '자동 ✕', '고양이를 놓으면 못 가는 칸에 연한 ✕를 쳐 줘요')}
      ${row('placeMode', '탭으로 바로 놓기', '한 번 탭에 고양이를 놓아요 (✕는 끌기로)')}
      ${row('sound', '소리', '효과음')}
      ${row('vib', '진동', '놓을 때·틀릴 때 짧게 떨려요')}
    </div>
    <div class="card"><button class="btn" id="bRules" style="width:100%">❔ 규칙 다시 보기</button></div>
    <div class="card"><button class="btn" id="bReset" style="width:100%;color:var(--bad)">기록 모두 지우기</button></div>
    <div class="note">냥자리 v${APP_VER} · 광고 없음 · 기록은 이 기기에만 저장돼요</div>`;
  document.getElementById('bBack').onclick = renderHome;
  $app.querySelectorAll('.sw').forEach(b => b.onclick = () => { const k = b.dataset.k; S.set[k] = !S.set[k]; save(); b.classList.toggle('on', S.set[k]); sfx.tap(); });
  document.getElementById('bRules').onclick = () => showRules(false);
  document.getElementById('bReset').onclick = () => modal(`<h3>정말 지울까요?</h3><p>스테이지·도감·츄르·기록이 모두 사라져요.</p><div class="btns"><button class="btn primary" id="mY" style="background:var(--bad);box-shadow:0 4px 0 #B83A3A">모두 지우기</button><button class="btn" id="mN">취소</button></div>`, bg => {
    bg.querySelector('#mY').onclick = () => { localStorage.removeItem(SAVE_KEY); S = defaults(); save(); closeModal(); renderHome(); };
    bg.querySelector('#mN').onclick = closeModal;
  });
}

// ---------- 친구 순위표 ----------
function myRecord() {
  const days = Object.keys(S.daily).sort();
  const last = days[days.length - 1] || '';
  const alive = S.streak.last === today() || S.streak.last === addDays(today(), -1);
  return {
    name: (S.nick || '냥집사').slice(0, 8), cat: S.fav || 'cheese',
    stage: Object.keys(S.stage.stars).length,
    stars: Object.values(S.stage.stars).reduce((a, b) => a + b, 0),
    streak: alive ? S.streak.cur : 0, ta: S.stats.ta || 0,
    dd: last, dt: last ? Math.min(864000, S.daily[last].t || 0) : 0, ver: APP_VER,
  };
}
function syncFriends() { if (Social.room && S.nick) Social.sync(myRecord()).catch(() => { }); }
const cleanNick = v => String(v || '').replace(/[<>&"'`\\/]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);
let FR_TAB = 'daily';
function askNick(after) {
  modal(`<h3>친구에게 보일 이름</h3><p>순위표에 이 이름과 대표 고양이가 보여요. (최대 8글자)</p>
    <input id="nickIn" maxlength="8" value="${esc(S.nick)}" placeholder="예: 지웅" class="txt-in">
    <div class="btns"><button class="btn primary" id="mOk">좋아요</button><button class="btn" id="mNo">취소</button></div>`, bg => {
    const inp = bg.querySelector('#nickIn'); setTimeout(() => inp.focus(), 50);
    bg.querySelector('#mOk').onclick = () => { const v = cleanNick(inp.value); if (!v) { toast('이름을 적어 주세요'); return; } S.nick = v; save(); closeModal(); after && after(); };
    bg.querySelector('#mNo').onclick = closeModal;
  });
}
function renderFriends() {
  const room = Social.room;
  let html = `<div class="top"><button class="icon-btn" id="bBack">←</button><h2>친구 순위표</h2>${coinsHTML()}</div>`;
  if (!room) {
    html += `<div class="card" style="text-align:center"><div style="font-size:44px">👥</div><div style="font-weight:900;font-size:17px;margin:4px 0">친구 방에서 기록 겨루기</div>
      <p style="color:var(--sub);font-size:14px;margin:4px 0 12px;line-height:1.5">방을 만들고 6자리 코드를 친구에게 알려 주세요.<br>같은 방 친구끼리만 오늘의 퍼즐 시간·스테이지·타임어택·연속 출석을 겨뤄요.</p>
      <button class="btn primary" id="bMake" style="width:100%">🏠 새 방 만들기</button></div>
      <div class="card"><div style="font-weight:900;margin-bottom:8px">친구 방에 들어가기</div>
      <div style="display:flex;gap:8px"><input id="codeIn" maxlength="6" placeholder="방 코드 6자리" class="txt-in code"><button class="btn blue" id="bJoin" style="min-height:48px">들어가기</button></div></div>
      <div class="note">회원가입 없이 이 기기에 익명 아이디가 만들어져요. 이름·대표 고양이·기록 숫자만 올라가요.</div>`;
    $app.innerHTML = html;
    document.getElementById('bBack').onclick = renderHome;
    const enter = code => {
      const go = async () => {
        try { await Social.sync(myRecord(), code); } catch { toast('인터넷 연결을 확인해 주세요'); return; }
        Social.room = code; sfx.win(); renderFriends();
      };
      S.nick ? go() : askNick(go);
    };
    document.getElementById('bMake').onclick = () => enter(Social.newCode());
    document.getElementById('bJoin').onclick = () => { const c = document.getElementById('codeIn').value.trim().toUpperCase(); if (!Social.validCode(c)) { toast('방 코드는 영문·숫자 6자리예요'); return; } enter(c); };
    return;
  }
  const tabs = [['daily', '📅 오늘'], ['stage', '🧩 스테이지'], ['ta', '⏱️ 타임'], ['streak', '🔥 출석']];
  html += `<div class="card room-card"><div><div style="font-size:12px;color:var(--sub);font-weight:800">우리 방 코드</div><div class="rcode">${room}</div></div><button class="btn blue" id="bShare" style="min-height:44px;font-size:14px">코드 보내기</button></div>
    <div class="ftabs">${tabs.map(([k, t]) => `<button data-t="${k}" class="${FR_TAB === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div id="rank" class="card"><div class="note" style="margin:8px 0">불러오는 중…</div></div>
    <div class="menu-row"><button class="btn" id="bRf">🔄 새로고침</button><button class="btn" id="bNick">✏️ 이름 바꾸기</button></div>
    <button class="btn" id="bOut" style="width:100%;margin-top:10px;color:var(--bad)">방 나가기</button>`;
  $app.innerHTML = html;
  document.getElementById('bBack').onclick = renderHome;
  document.getElementById('bShare').onclick = async () => {
    const text = `냥자리 친구 방에 들어와! 방 코드: ${room}\n웹: https://leejiwoong.github.io/nyang-jari/`;
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(text); toast('초대 문구를 복사했어요'); } catch { toast('방 코드: ' + room); }
  };
  $app.querySelectorAll('.ftabs button').forEach(b => b.onclick = () => { FR_TAB = b.dataset.t; sfx.tap(); $app.querySelectorAll('.ftabs button').forEach(x => x.classList.toggle('on', x === b)); drawRank(); });
  document.getElementById('bRf').onclick = () => { sfx.tap(); loadRank(); };
  document.getElementById('bNick').onclick = () => askNick(loadRank);
  document.getElementById('bOut').onclick = () => modal(`<h3>방에서 나갈까요?</h3><p>이 방 순위표에서 내 기록이 지워져요. 코드로 다시 들어올 수 있어요.</p><div class="btns"><button class="btn primary" id="mY">나가기</button><button class="btn" id="mN">취소</button></div>`, bg => {
    bg.querySelector('#mY').onclick = async () => { closeModal(); await Social.leave(); renderFriends(); };
    bg.querySelector('#mN').onclick = closeModal;
  });
  let players = null;
  async function loadRank() {
    const el = document.getElementById('rank'); if (!el) return;
    try {
      if (S.nick) await Social.sync(myRecord(), room);
      players = await Social.players(room);
    } catch { el.innerHTML = '<div class="note" style="margin:8px 0">인터넷에 연결되면 친구 순위가 보여요 📶</div>'; return; }
    drawRank();
  }
  function drawRank() {
    const el = document.getElementById('rank'); if (!el || !players) return;
    const me = Social.me(); const td = today(), yd = addDays(td, -1);
    const val = p => FR_TAB === 'daily' ? (p.dd === td ? p.dt : null) : FR_TAB === 'stage' ? (p.stage || 0) : FR_TAB === 'ta' ? (p.ta || 0) : ((p.dd === td || p.dd === yd) ? (p.streak || 0) : 0);
    const label = (p, v) => FR_TAB === 'daily' ? (v == null ? '아직' : fmt(v)) : FR_TAB === 'stage' ? `${v}판 <small>★${p.stars || 0}</small>` : FR_TAB === 'ta' ? `${v}개` : `${v}일`;
    const list = players.map(p => ({ p, v: val(p) })).sort((a, b) => {
      if (FR_TAB === 'daily') { if (a.v == null) return b.v == null ? 0 : 1; if (b.v == null) return -1; return a.v - b.v; }
      return (b.v - a.v) || (FR_TAB === 'stage' ? (b.p.stars || 0) - (a.p.stars || 0) : 0);
    });
    if (!list.length) { el.innerHTML = '<div class="note" style="margin:8px 0">아직 아무도 없어요. 코드를 친구에게 보내 보세요!</div>'; return; }
    let rank = 0, prevV;
    const head = { daily: `오늘(${td.slice(5).replace('-', '/')}) 퍼즐을 빨리 푼 순서`, stage: '깬 스테이지 수 (같으면 별 많은 순)', ta: '타임어택 3분 최고 기록', streak: '오늘의 퍼즐 연속 출석' }[FR_TAB];
    el.innerHTML = `<div class="rk-head">${head} · ${list.length}명</div>` + list.map(({ p, v }, i) => {
      const counted = !(FR_TAB === 'daily' && v == null);
      if (counted && v !== prevV) rank = i + 1; prevV = v;
      const medal = !counted ? '·' : rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank;
      const cat = CAT_BY_ID[p.cat] || CATS[0];
      return `<div class="rk ${p.uid === me ? 'me' : ''} ${counted ? '' : 'dim'}"><span class="rk-n">${medal}</span><span class="rk-cat">${catSVG(cat)}</span><span class="rk-name">${esc(p.name || '냥집사')}${p.uid === me ? ' <b>나</b>' : ''}</span><span class="rk-v">${label(p, v)}</span></div>`;
    }).join('');
  }
  loadRank();
}

// ---------- 시작 ----------
document.addEventListener('visibilitychange', () => { if (document.hidden) persistGame(); });
window.addEventListener('pagehide', () => persistGame());
// 안드로이드 뒤로 가기(Capacitor)
function onBack() {
  if (document.querySelector('.modal-bg')) { closeModal(); return; }
  const back = document.getElementById('bBack');
  if (back) back.click();
  else window.Capacitor?.Plugins?.App?.exitApp?.();
}
window.Capacitor?.Plugins?.App?.addListener?.('backButton', onBack);
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor) navigator.serviceWorker.register('sw.js').catch(() => { });
window.__nj = { get S() { return S; }, get G() { return G; }, startStage, startDaily, startFree, tryPlace, computeHint, renderHome };
renderHome();
