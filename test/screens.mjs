// 화면 점검: 밝게·어둡게 테마로 모든 화면과 창을 열어서 넘침·잘림·작은 버튼(44px 미만)·안 보이는 글자(대비)를 찾아요.
// 순위표는 서버에 가지 않고 가짜 응답으로 그려요(googleapis 요청을 전부 가로챔).
// 쓰는 법: node test/screens.mjs     SCREENS_REPORT=1 이면 실패해도 목록만 보여 줌, SCREENS_SHOT=폴더 면 화면을 저장
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launch, sleep, counter, seedSave, OUT } from './lib.mjs';

const VIEWPORTS = [[320, 568], [360, 640], [800, 1280]];
const THEMES = ['light', 'dark'];
const MIN_TOUCH = 44;      // 누르는 것의 최소 크기(px)
const MIN_CONTRAST = 3;    // 이보다 낮으면 '안 보이는 글자'로 보고 실패
// 대비가 3:1보다 낮지만 디자인에서 일부러 그렇게 한 것(색을 바꾸려면 디자인 결정이 필요). 여기 없는 것이 3:1 밑으로 내려가면 실패예요.
const KNOWN = [
  ['.btn.primary, .btn.blue', '코랄·파랑 버튼 위 흰 글자'],
  ['.tab.on, .logo, .chip', '코랄 글자(선택된 아래 탭, 로고, 칩)'],
  ['.hero', '홈 대표 카드(코랄 바탕 위 흰 글자)'],
  ['.ch-ico, .pd-base, .li-ico, .m-ico, .rule .n, .badge, .gacha', '색 아이콘·배지 위 흰 글자'],
  ['.ch-stars, .rk-v small, .rare-row, .chip.gold, .pd-v', '금색·코랄 강조 글자(별, 전설, 순위 기록)'],
  ['.dx.no, .rk.dim, .rk-n, .flame.off, .week', '일부러 흐리게 한 것(못 만난 고양이, 오늘 안 한 친구, 꺼진 불꽃, 지난 요일)'],
];
const knownCount = new Map();
const { server, url } = await startServer();
const { ok, done } = counter();
const SHOT = process.env.SCREENS_SHOT; if (SHOT) fs.mkdirSync(SHOT, { recursive: true });

// 가짜 순위표
const fsDoc = (uid, o) => ({ name: `projects/x/databases/(default)/documents/nj_rooms/TEST12/players/${uid}`, fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }])) });
const today = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
const PLAYERS = [['me1', '냥자리점검이름', 'cheese', 95, 23, 66, 5, 4], ['u2', '고양이집사여덟글', 'tux', 61, 200, 600, 12, 30], ['u3', '루', 'calico', 300, 3, 8, 1, 1], ['u4', '', 'black', 0, 0, 0, 0, 0], ['u5', 'WWWWWWWW', 'siamese', 1234, 120, 355, 9, 100]]
  .map(([uid, name, cat, dt, stage, stars, ta, streak]) => fsDoc(uid, { name, cat, dd: dt ? today : '', dt, stage, stars, ta, streak }));
async function mockNet(page) {
  await page.route(/googleapis\.com/, route => {
    const u = route.request().url(); const json = b => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.includes('accounts:signUp')) return json({ localId: 'me1', idToken: 't', refreshToken: 'r', expiresIn: '3600' });
    if (u.includes('securetoken')) return json({ user_id: 'me1', id_token: 't', refresh_token: 'r', expires_in: '3600' });
    if (u.includes('/players?')) return json({ documents: PLAYERS });
    return json({});
  });
}

// 페이지 안에서 한 화면을 살펴보는 함수
const audit = ({ MIN_TOUCH, MIN_CONTRAST, KNOWN }) => {
  const iw = innerWidth, ih = innerHeight;
  const scope = [...document.querySelectorAll('.sheet-bg')].pop() || document.body;
  const vis = e => { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility !== 'visible' || +cs.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 0.5 && r.height > 0.5; };
  const name = e => { const t = (e.getAttribute('aria-label') || e.innerText || e.value || e.placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 16); return `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : ''}${t ? ' "' + t + '"' : ''}`; };
  const out = { overflowX: document.documentElement.scrollWidth - iw, clipped: [], small: [], low: [], mid: [], cut: [], known: [] };
  const y0 = scrollY;
  // 1) 작은 버튼
  const inter = new Set(scope.querySelectorAll('button, a[href], input, select, [role="button"], [onclick]'));
  for (const e of inter) {
    if (!vis(e) || e.closest('#board')) continue;
    const r = e.getBoundingClientRect();
    if (Math.min(r.width, r.height) >= MIN_TOUCH - 0.5) continue;
    // 보이는 모양이 작아도 누르는 자리(::before로 넓힌 자리 포함)가 44px이면 통과: 가운데에서 ±21.5px 지점을 실제로 찍어 봄
    e.scrollIntoView({ block: 'center', inline: 'center' }); const q = e.getBoundingClientRect(), cx = q.left + q.width / 2, cy = q.top + q.height / 2, d = MIN_TOUCH / 2 - 0.5;
    const hit = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && e.contains(t); };
    const wOk = q.width >= MIN_TOUCH - 0.5 || (hit(cx - d, cy) && hit(cx + d, cy)), hOk = q.height >= MIN_TOUCH - 0.5 || (hit(cx, cy - d) && hit(cx, cy + d));
    if (!wOk || !hOk) out.small.push(`${name(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  scrollTo(0, y0);
  // 2) 화면 밖으로 잘린 것
  const game = document.querySelector('.game-scr');
  for (const e of scope.querySelectorAll('*')) {
    if (!vis(e) || e.closest('.party,.confetti,svg')) continue;
    const hasText = [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim());
    if (!hasText && !inter.has(e)) continue;
    const r = e.getBoundingClientRect();
    let scroller = false; for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if ((o === 'auto' || o === 'scroll') && p.scrollWidth > p.clientWidth + 1) { scroller = true; break; } }
    if (!scroller && (r.left < -1 || r.right > iw + 1)) out.clipped.push(`${name(e)} 가로 ${Math.round(r.left)}~${Math.round(r.right)}`);
    if ((game && game.contains(e) || getComputedStyle(e).position === 'fixed') && (r.top < -1 || r.bottom > ih + 1)) out.clipped.push(`${name(e)} 세로 ${Math.round(r.top)}~${Math.round(r.bottom)}`);
    if (hasText) { const cs = getComputedStyle(e); if (cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) out.cut.push(name(e)); }
  }
  // 3) 글자 대비
  const parse = c => { let m = c.match(/^rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(/[,\/\s]+/).filter(Boolean).map(parseFloat); return [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]]; } m = c.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)/); if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] === undefined ? 1 : +m[4]]; return null; };
  const colorsIn = s => (s.match(/rgba?\([^)]+\)|color\(srgb [^)]+\)/g) || []).map(parse).filter(Boolean);
  const over = (f, b) => { const a = f[3]; return [f[0] * a + b[0] * (1 - a), f[1] * a + b[1] * (1 - a), f[2] * a + b[2] * (1 - a), 1]; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const rootBg = parse(getComputedStyle(document.body).backgroundColor) || [255, 255, 255, 1];
  const bgOf = e => { // 뒤 배경 후보들(그러데이션은 색마다)
    const layers = [];
    for (let p = e; p; p = p.parentElement) {
      const cs = getComputedStyle(p); const img = cs.backgroundImage;
      if (img && img.includes('url(')) return null; // 그림 위 글자는 계산하지 않음
      const cols = img && img.includes('gradient') ? colorsIn(img) : [];
      const bc = parse(cs.backgroundColor);
      if (cols.length) { layers.push(cols); if (cols.every(c => c[3] > 0.98)) break; }
      if (bc && bc[3] > 0.02) { layers.push([bc]); if (bc[3] > 0.98) break; }
    }
    let cand = [rootBg.slice(0, 3).concat(1)];
    for (const cols of layers.reverse()) { const next = []; for (const b of cand) for (const c of cols) next.push(over(c, b)); cand = next.slice(0, 12); }
    return cand;
  };
  const seen = new Set();
  const tw = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || seen.has(e) || !vis(e) || e.closest(':disabled,.party,script,style')) continue; seen.add(e);
    const cs = getComputedStyle(e); let fg = parse(cs.color); if (!fg || fg[3] < 0.05) continue;
    if ((cs.webkitBackgroundClip || cs.backgroundClip) === 'text') continue;
    let op = 1; for (let p = e; p; p = p.parentElement) op *= +getComputedStyle(p).opacity;
    if (op < 0.05) continue;
    const bgs = bgOf(e); if (!bgs) continue;
    let worst = 99; for (const b of bgs) worst = Math.min(worst, ratio(over([fg[0], fg[1], fg[2], fg[3] * op], b), b));
    const size = parseFloat(cs.fontSize), big = size >= 24 || (size >= 18.5 && +cs.fontWeight >= 700);
    const item = `${name(e)} ${worst.toFixed(2)}:1 (${Math.round(size)}px)`;
    if (worst < MIN_CONTRAST) { const k = KNOWN.find(([sel]) => e.matches(sel) || e.closest(sel)); if (k) out.known.push(k[1]); else out.low.push(item); } else if (worst < 4.5 && !big) out.mid.push(item);
  }
  return out;
};

// 살펴볼 화면·창. 각 함수는 화면을 그 상태로 만들어요.
const nj = (page, f, ...a) => page.evaluate(([f, a]) => window.__nj[f](...a), [f, a]);
const STATES = [
  ['홈', async p => { await nj(p, 'renderHome'); }],
  ['스테이지 목록', async p => { await nj(p, 'renderStages'); }],
  ['도감', async p => { await nj(p, 'renderDex'); }],
  ['도감 고양이 창', async p => { await nj(p, 'renderDex'); await p.locator('.dex-grid > *').first().click(); await p.waitForSelector('.sheet-bg'); }],
  ['냥 뽑기 결과', async p => { await nj(p, 'renderDex'); await nj(p, 'gacha'); await p.waitForSelector('.sheet-bg #mOk', { timeout: 6000 }); }],
  ['친구(방 없음)', async p => { await p.evaluate(() => localStorage.removeItem('nyangjari.room')); await nj(p, 'renderFriends'); }],
  ...['daily', 'stage', 'ta', 'streak'].map(t => [`순위표 ${t}`, async p => { await p.evaluate(() => localStorage.setItem('nyangjari.room', 'TEST12')); await nj(p, 'renderFriends'); await p.waitForSelector('#rank .rk', { timeout: 5000 }); await p.click(`.ftabs button[data-t="${t}"]`); await sleep(80); }]),
  ['방 나가기 창', async p => { await nj(p, 'renderFriends'); await p.waitForSelector('#rank .rk'); await p.click('#bOut'); await p.waitForSelector('.sheet-bg'); }],
  ['기록', async p => { await p.evaluate(() => localStorage.removeItem('nyangjari.room')); await nj(p, 'renderStats'); }],
  ['설정', async p => { await nj(p, 'renderSettings'); }],
  ['설정 개인정보 창', async p => { await nj(p, 'renderSettings'); await p.click('#bPriv'); await p.waitForSelector('.sheet-bg #mFull'); }],
  ['설정 이름 창', async p => { await nj(p, 'renderSettings'); await p.click('#bNick'); await p.waitForSelector('.sheet-bg #nickIn'); }],
  ['설정 기록 지우기 창', async p => { await nj(p, 'renderSettings'); await p.click('#bReset'); await p.waitForSelector('.sheet-bg'); }],
  ['규칙 창', async p => { await nj(p, 'renderHome'); await nj(p, 'showRules'); await p.waitForSelector('.sheet-bg'); }],
  ['자유 플레이 목록', async p => { await nj(p, 'renderHome'); await p.click('#bFree'); await p.waitForSelector('[data-k]'); }],
  ['타임어택 시작 창', async p => { await nj(p, 'renderHome'); await nj(p, 'startTA'); await p.waitForSelector('.sheet-bg #mGo'); }],
  ['타임어택 게임', async p => { await nj(p, 'renderHome'); await nj(p, 'startTA'); await p.click('.sheet-bg #mGo'); await p.waitForSelector('#taBar'); }],
  ['타임어택 그만하기 창', async p => { await p.click('#bPause'); await p.waitForSelector('.sheet-bg'); }],
  ['오늘의 퍼즐', async p => { await nj(p, 'renderHome'); await nj(p, 'startDaily'); await p.waitForSelector('#board'); }],
  ['오늘의 퍼즐 힌트', async p => { await p.click('#tHint'); await p.waitForSelector('#hintBox'); }],
  ['오늘의 퍼즐 토스트', async p => { await p.click('#hClose'); await p.evaluate(() => { const G = window.__nj.G; for (let c = 0; c < G.N; c++) if (c !== G.p.sol[0]) { window.__nj.tryPlace(c); break; } }); await p.waitForSelector('.toast'); }],
  ['일시정지 창', async p => { await p.click('#bPause'); await p.waitForSelector('.sheet-bg #mGo'); }],
  ['스테이지 9×9', async p => { await nj(p, 'startStage', 199); await p.waitForSelector('#board'); }],
  ['하트 다 씀 창', async p => { await nj(p, 'startStage', 10); for (let k = 0; k < 3; k++) { await p.evaluate(() => { const G = window.__nj.G; for (let i = 0; i < G.N * G.N; i++) if (G.mark[i] === 0 && G.p.sol[(i / G.N) | 0] !== i % G.N) { window.__nj.tryPlace(i); break; } }); await sleep(60); } await p.waitForSelector('.sheet-bg #mCont', { timeout: 4000 }); }],
  ['클리어 창', async p => { await nj(p, 'startStage', 0); await p.evaluate(async () => { const G = window.__nj.G; for (let r = 0; r < G.N; r++) { window.__nj.tryPlace(r * G.N + G.p.sol[r]); await new Promise(z => setTimeout(z, 60)); } }); await p.waitForSelector('.sheet-bg #mHome', { timeout: 9000 }); }],
];

const found = { small: new Map(), clipped: new Map(), low: new Map(), mid: new Map(), cut: new Map(), overflow: new Map() };
const note = (kind, key, where) => { const m = found[kind]; if (!m.has(key)) m.set(key, new Set()); m.get(key).add(where); };
const browser = await launch();
try {
  for (const [w, h] of VIEWPORTS) for (const theme of THEMES) {
    const tag = `${w}x${h} ${theme === 'dark' ? '어둡게' : '밝게'}`;
    console.log(`\n[${tag}]`);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: w < 700, colorScheme: theme, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); await mockNet(page);
    const errors = []; page.on('pageerror', e => errors.push(String(e)));
    await page.addInitScript(s => { if (!localStorage.getItem('nyangjari.v1')) localStorage.setItem('nyangjari.v1', JSON.stringify(s)); }, { ...seedSave({ theme }), nick: '냥자리점검이름'.slice(0, 8) });
    await page.goto(url); await page.waitForSelector('#bHero');
    ok(`${tag} 테마 적용`, await page.evaluate(t => document.documentElement.dataset.theme === t, theme));
    for (const [name, go] of STATES) {
      let r;
      try { await go(page); await sleep(140); r = await page.evaluate(audit, { MIN_TOUCH, MIN_CONTRAST, KNOWN }); }
      catch (e) { ok(`${tag} ${name} 열림`, false, String(e).split('\n')[0]); continue; }
      if (SHOT) await page.screenshot({ path: path.join(SHOT, `${w}x${h}-${theme}-${name.replace(/[^\w가-힣]+/g, '_')}.png`) });
      const where = `${tag} · ${name}`;
      if (r.overflowX > 0) note('overflow', `${name} +${r.overflowX}px`, tag);
      for (const k of ['small', 'clipped', 'low', 'mid', 'cut']) for (const s of r[k]) note(k, s, where);
      for (const s of r.known) knownCount.set(s, (knownCount.get(s) || 0) + 1);
      ok(`${where}: 가로 넘침 없음`, r.overflowX <= 0, `+${r.overflowX}px`);
      ok(`${where}: 화면 밖으로 잘린 글자·버튼 없음`, r.clipped.length === 0, r.clipped.slice(0, 4).join(' | '));
      ok(`${where}: 누르는 것 ${MIN_TOUCH}px 이상`, r.small.length === 0, r.small.slice(0, 5).join(' | '));
      ok(`${where}: 안 보이는 글자 없음(대비 ${MIN_CONTRAST}:1 이상)`, r.low.length === 0, r.low.slice(0, 5).join(' | '));
    }
    ok(`${tag} 콘솔 오류 없음`, errors.length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  // 개인정보 처리방침 페이지(따로 있는 정적 페이지)
  for (const theme of THEMES) {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, colorScheme: theme });
    const page = await ctx.newPage(); await page.goto(url + 'privacy.html');
    const r = await page.evaluate(audit, { MIN_TOUCH: 0, MIN_CONTRAST, KNOWN });
    ok(`privacy.html 320x568 ${theme}: 가로 넘침 없음`, r.overflowX <= 0, `+${r.overflowX}px`);
    ok(`privacy.html 320x568 ${theme}: 안 보이는 글자 없음`, r.low.length === 0, r.low.slice(0, 5).join(' | '));
    for (const s of r.mid) note('mid', s, `privacy.html ${theme}`);
    await ctx.close();
  }
} finally { await browser.close(); server.close(); }

const dump = (title, m) => { if (!m.size) return; console.log(`\n${title} (${m.size}가지)`); for (const [k, v] of m) console.log(` - ${k}  ← ${[...v].slice(0, 3).join(', ')}${v.size > 3 ? ` 외 ${v.size - 3}곳` : ''}`); };
dump('가로 넘침', found.overflow); dump('화면 밖으로 잘림', found.clipped); dump(`${MIN_TOUCH}px보다 작은 버튼`, found.small); dump(`대비 ${MIN_CONTRAST}:1 미만`, found.low);
if (process.env.SCREENS_REPORT) { dump('참고: 대비 3~4.5:1 (작은 글자, 실패로 치지 않음)', found.mid); dump('참고: 말줄임으로 잘린 글자', found.cut); }
else console.log(`\n참고(실패 아님): 대비 3~4.5:1 작은 글자 ${found.mid.size}가지, 말줄임 ${found.cut.size}가지. 목록은 SCREENS_REPORT=1`);
console.log('\n디자인에서 일부러 낮춘 대비(3:1 미만, 실패로 치지 않음):'); for (const [k, v] of knownCount) console.log(` - ${k}: ${v}곳`);
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'screens.json'), JSON.stringify(Object.fromEntries(Object.entries(found).map(([k, m]) => [k, [...m].map(([a, b]) => [a, [...b]])])), null, 1));
done();
if (process.env.SCREENS_REPORT) process.exitCode = 0;
