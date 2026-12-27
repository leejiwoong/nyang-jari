// 스토어 그림 만들기: 실제 게임 화면을 1080×1920으로 찍고, 대표 이미지(1024×500)를 만들어요.
// 쓰는 법: node tools/store-shots.mjs   (설치된 Chrome을 씀. 결과: store/screenshots/*.png, store/feature-1024x500.png)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { pngInfo, toRgbPng } from './png.mjs';

const TOP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.join(TOP, 'www'), OUT = path.join(TOP, 'store'), SH = path.join(OUT, 'screenshots');
fs.mkdirSync(SH, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = p.startsWith('/_store/') ? path.join(OUT, p.slice(8)) : path.join(ROOT, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch({ channel: process.env.SMOKE_CHANNEL || 'chrome', headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, colorScheme: 'light' });
  const page = await ctx.newPage();
  // 보여 줄 만한 진행 상태(스테이지 23개, 고양이 7마리)를 넣고 시작
  await page.addInitScript(() => {
    const stars = {}; for (let i = 0; i < 23; i++) stars[i] = i % 4 === 3 ? 2 : 3;
    localStorage.setItem('nyangjari.v1', JSON.stringify({ v: 1, coins: 185, owned: { cheese: 1, tux: 1, calico: 1, mackerel: 1, siamese: 1, scottish: 1, black: 1 }, fav: 'cheese', stage: { stars, unlockedCats: 0 }, daily: {}, streak: { cur: 4, best: 6, last: '' }, stats: { played: 30, cleared: 26, perfect: 17, best: {}, ta: 5, mist: 6, hints: 4 }, set: { autoX: true, sound: false, vib: false, placeMode: false, theme: 'light', pattern: false }, tut: true, rules: 1, cur: null, nick: '' }));
  });
  const shot = async name => { await sleep(900); await page.screenshot({ path: path.join(SH, name), type: 'png' }); console.log('  ' + name); };
  await page.goto(URL0); await page.waitForSelector('#bHero');
  await shot('1-home.png');
  await page.evaluate(async () => { window.__nj.startStage(23); await new Promise(r => setTimeout(r, 500)); const G = window.__nj.G, n = G.p.n; for (let r = 0; r < 3; r++) { window.__nj.tryPlace(r * n + G.p.sol[r]); await new Promise(r2 => setTimeout(r2, 350)); } });
  await sleep(1200); await shot('2-play.png');
  await page.click('#tHint'); await shot('3-hint.png');
  await page.evaluate(async () => { const G = window.__nj.G, n = G.p.n; for (let r = 0; r < n; r++) { const i = r * n + G.p.sol[r]; if (G.mark[i] !== 4) { window.__nj.tryPlace(i); await new Promise(r2 => setTimeout(r2, 300)); } } });
  await page.waitForSelector('.sheet-bg #mHome', { timeout: 8000 }); await sleep(1500); await shot('4-clear.png');
  await page.evaluate(() => { document.querySelector('.sheet-bg')?.remove(); window.__nj.renderStages(); }); await shot('5-stages.png');
  await page.evaluate(() => window.__nj.renderDex()); await shot('6-dex.png');
  await ctx.close();

  // 대표 이미지 1024×500: 아이콘 + 이름 + 실제 화면 두 장
  fs.copyFileSync(path.join(ROOT, 'icons', 'icon-512.png'), path.join(OUT, 'icon-512.png'));
  const ctx2 = await browser.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
  const p2 = await ctx2.newPage();
  await p2.setContent(`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${URL0}fonts/fonts.css"><style>
    html,body{margin:0;width:1024px;height:500px;overflow:hidden}
    body{background:linear-gradient(135deg,#FFF1DC 0%,#FFD9B8 55%,#FFB999 100%);font-family:'Jua',system-ui,sans-serif;color:#4A2E1E;position:relative}
    .l{position:absolute;left:64px;top:92px;width:520px}
    .l img{width:112px;height:112px;border-radius:26px;box-shadow:0 10px 26px rgba(150,80,40,.28)}
    h1{font-size:84px;margin:18px 0 4px;font-weight:400;letter-spacing:-1px}
    p{font-size:30px;margin:0;color:#7A4A30;line-height:1.35}
    .tag{display:inline-block;margin-top:18px;padding:8px 18px;border-radius:99px;background:#fff;font-size:22px;color:#D9532F;box-shadow:0 4px 12px rgba(150,80,40,.15)}
    .s{position:absolute;top:44px;width:236px;border-radius:26px;box-shadow:0 18px 40px rgba(120,60,30,.30);border:6px solid #fff}
    .s1{right:290px;transform:rotate(-5deg)} .s2{right:48px;top:70px;transform:rotate(4deg)}
  </style></head><body>
    <div class="l"><img src="${URL0}icons/icon-512.png"><h1>냥자리</h1><p>색 구역마다 고양이 한 마리<br>논리로 푸는 자리 찾기 퍼즐</p><span class="tag">광고 없음 · 스테이지 200개</span></div>
    <img class="s s1" src="${URL0}_store/screenshots/2-play.png"><img class="s s2" src="${URL0}_store/screenshots/3-hint.png">
  </body></html>`, { waitUntil: 'networkidle' });
  await p2.evaluate(() => document.fonts.ready); await sleep(500);
  await p2.screenshot({ path: path.join(OUT, 'feature-1024x500.png'), type: 'png' });
  console.log('  feature-1024x500.png');
  await ctx2.close();
} finally { await browser.close(); server.close(); }
// Play 규격: 스크린샷·대표 이미지는 알파 없는 24비트 PNG. 알파 채널이 붙어 나오면 떼어서 다시 써요.
for (const f of [...fs.readdirSync(SH).filter(n => n.endsWith('.png')).map(n => path.join(SH, n)), path.join(OUT, 'feature-1024x500.png')]) { const b = fs.readFileSync(f); if (pngInfo(b).hasAlphaChannel) { fs.writeFileSync(f, toRgbPng(b)); console.log('  알파 뗌: ' + path.basename(f)); } }

