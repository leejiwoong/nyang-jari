// 브라우저 첫 실행 점검: 새 사용자 → 홈 → 스테이지 1 처음 배우기 → 클리어 → 홈 → 다시 열어도 저장 유지
// 쓰는 법: node test/smoke.mjs   (설치된 Chrome을 씀. Edge로 하려면 SMOKE_CHANNEL=msedge)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'www');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`;
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, '..', 'package.json'), 'utf8'));
const OUT = path.join(ROOT, '..', 'test', 'out'); fs.mkdirSync(OUT, { recursive: true });

let pass = 0; const fails = [];
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('  ok  ' + name); } else { fails.push(name + (extra ? ' :: ' + extra : '')); console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch({ channel: process.env.SMOKE_CHANNEL || 'chrome', headless: true });
try {
  for (const vp of [{ width: 360, height: 640 }, { width: 390, height: 844 }]) {
    const tag = `${vp.width}x${vp.height}`;
    console.log(`\n[${tag}]`);
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: 'light' });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const bad404 = []; page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(URL0)) bad404.push(r.url()); });
    const inView = async sel => page.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1; }, sel);

    // 1. 새 사용자 홈
    await page.goto(URL0); await page.waitForSelector('#bHero');
    ok(`${tag} 버전 표시 v${PKG.version}`, (await page.evaluate(() => window.__nj.ver)) === PKG.version && (await page.textContent('#app')).includes('v' + PKG.version));
    ok(`${tag} 홈에 가로 넘침 없음`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    ok(`${tag} 홈 첫 화면에 '풀러 가기'가 보임`, await inView('#bHero'));
    ok(`${tag} 아래 탭 5개`, (await page.locator('.tabbar button, nav button').count()) >= 5 || (await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => ['홈', '스테이지', '도감', '친구', '기록'].includes(b.innerText.trim())).length)) === 5);

    // 2. 스테이지 1을 거치지 않고 오늘의 퍼즐 → 규칙 안내가 먼저
    await page.click('#bDaily');
    await page.waitForSelector('.sheet-bg #mTut', { timeout: 3000 }).catch(() => { });
    ok(`${tag} 처음 온 사람이 오늘의 퍼즐을 누르면 규칙 안내`, await page.locator('.sheet-bg #mTut').count() === 1 && (await page.textContent('.sheet-bg')).includes('딱 1마리'));
    await sleep(600);
    ok(`${tag} 규칙 안내 버튼 두 개가 화면 안`, await inView('.sheet-bg #mTut') && await inView('.sheet-bg #mOk'));
    await page.click('.sheet-bg #mTut');

    // 3. 처음 배우기 4단계
    await page.waitForSelector('.coachbox', { timeout: 4000 }); await sleep(450); // 상자가 아래에서 올라오는 움직임(0.3초)이 끝난 뒤에 재요
    ok(`${tag} 처음 배우기 1/4`, (await page.textContent('.c-step')).includes('1/4'));
    ok(`${tag} 건너뛰기 버튼이 화면 안`, await inView('#cSkip'));
    const overlap = await page.evaluate(() => { const b = document.getElementById('board').getBoundingClientRect(), c = document.querySelector('.coachbox').getBoundingClientRect(), t = document.querySelector('.cell.coach').getBoundingClientRect(); return { targetHidden: t.bottom > c.top, boardCover: Math.max(0, b.bottom - c.top) / b.height }; });
    ok(`${tag} 안내 상자가 판과 눌러야 할 칸을 가리지 않음`, !overlap.targetHidden && overlap.boardCover === 0, JSON.stringify(overlap)); // v0.6.1부터 판을 조금도 가리지 않음
    await page.locator('.cell.coach').dblclick();
    await page.waitForFunction(() => document.querySelector('.c-step')?.innerText.includes('2/4'), null, { timeout: 4000 }).catch(() => { });
    ok(`${tag} 두 번 톡 → 2/4`, (await page.textContent('.c-step').catch(() => '')).includes('2/4'));
    for (const n of ['3/4', '4/4']) { await page.click('#cNext'); await page.waitForFunction(x => document.querySelector('.c-step')?.innerText.includes(x), n, { timeout: 3000 }).catch(() => { }); }
    ok(`${tag} 4/4까지 넘어감`, (await page.textContent('.c-step').catch(() => '')).includes('4/4'));
    await page.click('#cNext'); await sleep(200);
    ok(`${tag} 처음 배우기 끝(저장)`, await page.evaluate(() => window.__nj.S.tut === true && !document.querySelector('.coachbox')));

    // 4. 나머지 고양이를 실제 칸 두 번 톡으로 놓아 클리어
    const cells = await page.evaluate(() => { const G = window.__nj.G; const out = []; for (let r = 0; r < G.p.n; r++) { const i = r * G.p.n + G.p.sol[r]; if (G.mark[i] !== 4) out.push(i); } return out; });
    for (const i of cells) { await page.locator(`#board .cell[data-i="${i}"]`).dblclick(); await sleep(350); }
    await page.waitForSelector('.sheet-bg #mHome', { timeout: 8000 }).catch(() => { });
    ok(`${tag} 스테이지 1 클리어 카드`, await page.locator('.sheet-bg #mHome').count() === 1);
    await sleep(600);
    ok(`${tag} 클리어 카드 버튼이 화면 안`, await inView('.sheet-bg #mNext') && await inView('.sheet-bg #mHome'));
    const s1 = await page.evaluate(() => ({ stars: window.__nj.S.stage.stars[0], coins: window.__nj.S.coins, hearts: window.__nj.G.hearts }));
    ok(`${tag} 실수 없이 별 3개·츄르 늘어남`, s1.stars === 3 && s1.coins > 30 && s1.hearts === 3, JSON.stringify(s1));
    await page.screenshot({ path: path.join(OUT, `smoke-${tag}-clear.png`) });
    await page.click('.sheet-bg #mHome'); await page.waitForSelector('#bHero');
    ok(`${tag} 홈으로 돌아와 스테이지 2 안내`, (await page.textContent('#bHero')).includes('스테이지 2') || (await page.textContent('#app')).includes('스테이지 2'));

    // 5. 다시 열어도 저장 유지, 이제는 규칙 안내 없이 바로 시작
    await page.reload(); await page.waitForSelector('#bHero');
    ok(`${tag} 다시 열어도 저장 유지`, await page.evaluate(() => window.__nj.S.stage.stars[0] === 3 && window.__nj.S.tut === true));
    await page.click('#bTA'); await page.waitForSelector('.sheet-bg #mGo', { timeout: 3000 }).catch(() => { });
    ok(`${tag} 배운 뒤에는 타임어택이 바로 열림`, await page.locator('.sheet-bg #mGo').count() === 1 && await page.locator('.sheet-bg #mTut').count() === 0);
    await page.evaluate(() => document.querySelector('.sheet-bg')?.remove());

    // 6. 설정 → 개인정보 처리방침
    await page.click('#bSet'); await page.waitForSelector('#bPriv');
    await page.click('#bPriv'); await page.waitForSelector('.sheet-bg #mFull'); await sleep(600);
    ok(`${tag} 설정에 개인정보 처리방침`, (await page.getAttribute('.sheet-bg #mFull', 'href')).endsWith('/privacy.html') && await inView('.sheet-bg #mOk'));
    const pr = await page.request.get(URL0 + 'privacy.html');
    ok(`${tag} privacy.html 열림`, pr.status() === 200 && (await pr.text()).includes('개인정보 처리방침'));

    // 7. 탭 화면들이 오류 없이 열리고 가로로 넘치지 않음
    await page.evaluate(() => document.querySelector('.sheet-bg')?.remove());
    for (const r of ['renderStages', 'renderDex', 'renderFriends', 'renderStats', 'renderSettings', 'renderHome']) {
      await page.evaluate(n => window.__nj[n](), r); await sleep(120);
      ok(`${tag} ${r} 가로 넘침 없음`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    ok(`${tag} 콘솔 오류 없음`, errors.length === 0, errors.slice(0, 3).join(' | '));
    ok(`${tag} 없는 파일 요청 없음`, bad404.length === 0, bad404.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // 예전 저장(v0.5.x 모양, rules 칸 없음)이 그대로 읽히는지
  console.log('\n[예전 저장 이어 하기]');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { if (!localStorage.getItem('nyangjari.v1')) localStorage.setItem('nyangjari.v1', JSON.stringify({ v: 1, coins: 123, owned: { cheese: 1, tux: 1 }, fav: 'tux', stage: { stars: { 0: 3, 1: 2 }, unlockedCats: 0 }, daily: {}, streak: { cur: 2, best: 5, last: '' }, stats: { played: 4, cleared: 2, perfect: 1, best: {}, ta: 3, mist: 1, hints: 2 }, set: { autoX: true, sound: false, vib: true, placeMode: false, theme: 'dark', pattern: true }, tut: true, cur: null, nick: '옛친구' })); });
  await page.goto(URL0); await page.waitForSelector('#bHero');
  const old = await page.evaluate(() => { const S = window.__nj.S; return { coins: S.coins, fav: S.fav, stars: Object.keys(S.stage.stars).length, theme: S.set.theme, nick: S.nick, ta: S.stats.ta }; });
  ok('예전 저장 값 유지', old.coins === 123 && old.fav === 'tux' && old.stars === 2 && old.theme === 'dark' && old.nick === '옛친구' && old.ta === 3, JSON.stringify(old));
  ok('예전 저장 홈이 스테이지 3 안내', (await page.textContent('#app')).includes('스테이지 3'));
  await ctx.close();
} finally {
  await browser.close(); server.close();
}
console.log(`\n통과 ${pass}개, 실패 ${fails.length}개`);
if (fails.length) { console.log(fails.map(f => ' - ' + f).join('\n')); process.exit(1); }
