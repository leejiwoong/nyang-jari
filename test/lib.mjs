// 브라우저 점검들이 같이 쓰는 것: www 폴더를 여는 작은 서버, Chrome 열기, 통과/실패 세기
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const TOP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.join(TOP, 'www');
export const OUT = path.join(TOP, 'test', 'out');
export const PKG = JSON.parse(fs.readFileSync(path.join(TOP, 'package.json'), 'utf8'));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

export async function startServer(root = ROOT) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { server, url: `http://127.0.0.1:${server.address().port}/` };
}
export const launch = () => chromium.launch({ channel: process.env.SMOKE_CHANNEL || 'chrome', headless: true });
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export function counter() {
  let pass = 0; const fails = [];
  const ok = (name, cond, extra = '') => { if (cond) { pass++; if (!process.env.QUIET) console.log('  ok  ' + name); } else { fails.push(name + (extra ? ' :: ' + extra : '')); console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); } return !!cond; };
  const done = () => { console.log(`\n통과 ${pass}개, 실패 ${fails.length}개`); if (fails.length) { console.log(fails.map(f => ' - ' + f).join('\n')); process.exitCode = 1; } };
  return { ok, done, get pass() { return pass; }, fails };
}

// 보여 줄 만한 진행 상태. 저장 형식(nyangjari.v1)은 앱과 같아요.
export function seedSave({ theme = 'light', tut = true, coins = 99999 } = {}) {
  const stars = {}; for (let i = 0; i < 200; i++) stars[i] = 3;
  return { v: 1, coins, owned: { cheese: 1, tux: 1, calico: 1, mackerel: 1, siamese: 1, scottish: 1, black: 1 }, fav: 'cheese', stage: { stars: tut ? stars : {}, unlockedCats: 0 }, daily: {}, streak: { cur: 4, best: 6, last: '' }, stats: { played: 30, cleared: 26, perfect: 17, best: {}, ta: 5, mist: 6, hints: 4 }, set: { autoX: true, sound: false, vib: false, placeMode: false, theme, pattern: false }, tut, rules: tut ? 1 : 0, cur: null, nick: '' };
}
