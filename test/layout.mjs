// 판 가림 점검: 여러 화면 크기에서 5×5~9×9 판을 열고, 힌트 상자·토스트·아래 버튼 줄·처음 배우기 상자가 판과 겹치지 않는지 봐요.
// 힌트는 그 판을 끝까지 풀 때 나오는 문구를 전부 열어 봐요(문구 길이에 따라 상자 높이가 달라져서).
// 쓰는 법: node test/layout.mjs   (설치된 Chrome을 씀. Edge로 하려면 SMOKE_CHANNEL=msedge)
//   LAYOUT_SHOT=파일.png  360×640, 7×7 판의 첫 힌트 화면을 그 파일로 저장
//   LAYOUT_REPORT=1       실패해도 끝까지 재고 표만 보여 줌(종료 코드 0)
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launch, sleep, counter, seedSave, OUT } from './lib.mjs';

export const VIEWPORTS = [[320, 568], [360, 640], [390, 844], [412, 915], [800, 360], [800, 1280]];
const STAGE_OF = { 5: 0, 6: 10, 7: 25, 8: 50, 9: 199 }; // 판 크기별 스테이지 번호(0부터). 9×9는 문구가 가장 긴 마지막 스테이지
const MIN_CELL = 28;       // 칸 한 변이 이보다 작으면 실패(px)
const MIN_CELL_HINT = 18;  // 힌트 상자가 열려 판이 작아졌을 때의 최소 칸 크기(px)
const TOL = 0.5;       // 반올림 오차

const { server, url } = await startServer();
const { ok, done } = counter();
fs.mkdirSync(OUT, { recursive: true });
const rows = [];

// 페이지 안에서 재는 함수
const measure = () => {
  const R = e => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  const q = s => document.querySelector(s);
  const out = { iw: innerWidth, ih: innerHeight, board: R(q('#board')), cell: R(q('#board .cell')), top: R(q('.g-top')), hud: R(q('#hud')), undo: R(q('#tUndo')), seg: R(q('#seg')), hintBtn: R(q('#tHint')), toast: R(q('.toast')), hint: R(q('#hintBox')), apply: R(q('#hApply')), close: R(q('#hClose')), coach: R(q('.coachbox')), skip: R(q('#cSkip')), next: R(q('#cNext')) };
  const h = q('#hintBox'); if (h) { const p = h.querySelector('p'); out.hintClip = Math.max(h.scrollHeight - h.clientHeight, p ? p.scrollHeight - p.clientHeight : 0); }
  out.toolsHidden = q('.tools') ? getComputedStyle(q('.tools')).visibility === 'hidden' || getComputedStyle(q('.tools')).display === 'none' : true;
  out.scrollW = document.documentElement.scrollWidth; out.scrollH = document.documentElement.scrollHeight;
  const G = window.__nj.G; out.kind = G && G.hint ? G.hint.kind : ''; out.done = !!(G && G.done);
  if (G) { let c = 0; for (const m of G.mark) if (m === 4) c++; out.cats = c; out.N = G.N; out.willPlace = G.hint ? G.hint.place.length : 0; }
  return out;
};
// 두 상자가 겹친 깊이(px). 안 겹치면 0
const ov = (a, b) => { if (!a || !b) return 0; const x = Math.min(a.r, b.r) - Math.max(a.l, b.l), y = Math.min(a.b, b.b) - Math.max(a.t, b.t); return x > TOL && y > TOL ? Math.round(Math.min(x, y) * 10) / 10 : 0; };
// 들어오는 움직임(아래에서 올라오기)이 끝난 뒤에 재요
const settle = async page => { await sleep(20); await page.waitForFunction(() => !document.getAnimations().some(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('#hintBox,.coachbox,.toast,#board,.screen') && a.playState === 'running' && !(a.effect.getComputedTiming().iterations === Infinity)), null, { timeout: 2000 }).catch(() => { }); };
const inView = (r, m) => !!r && r.w > 0 && r.l >= -TOL && r.t >= -TOL && r.r <= m.iw + TOL && r.b <= m.ih + TOL;

const browser = await launch();
try {
  for (const [w, h] of VIEWPORTS) {
    const tag = `${w}x${h}`;
    console.log(`\n[${tag}]`);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: w < 700, colorScheme: 'light', reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', e => errors.push(String(e)));
    await page.addInitScript(s => { if (!localStorage.getItem('nyangjari.v1')) localStorage.setItem('nyangjari.v1', JSON.stringify(s)); }, seedSave());
    await page.goto(url); await page.waitForSelector('#bHero');

    for (const n of [5, 6, 7, 8, 9]) {
      const nm = `${tag} ${n}×${n}`;
      await page.evaluate(i => window.__nj.startStage(i), STAGE_OF[n]); await sleep(100); await settle(page);
      let m = await page.evaluate(measure);
      const row = { vp: tag, n, board: Math.round(m.board.w), cell: Math.round(m.cell.w * 10) / 10, tools: 0, toast: 0, hintMax: 0, hintKind: '', hintH: 0, hints: 0, hintOut: 0, hintCell: 999 };
      ok(`${nm} 판이 화면 안(잘림 없음)`, inView(m.board, m), JSON.stringify(m.board));
      ok(`${nm} 판이 네모(가로=세로)`, Math.abs(m.board.w - m.board.h) < 1.5, `${m.board.w}x${m.board.h}`);
      ok(`${nm} 칸 크기 ${MIN_CELL}px 이상`, m.cell.w >= MIN_CELL, `${m.cell.w}px`);
      row.tools = Math.max(ov(m.board, m.undo), ov(m.board, m.seg), ov(m.board, m.hintBtn), ov(m.board, m.top), ov(m.board, m.hud));
      ok(`${nm} 위 정보·아래 버튼 줄이 판과 안 겹침`, row.tools === 0, `${row.tools}px`);
      ok(`${nm} 아래 버튼 3개가 화면 안, 높이 44px 이상`, [m.undo, m.seg, m.hintBtn].every(r => inView(r, m) && r.h >= 44), JSON.stringify([m.undo, m.seg, m.hintBtn].map(r => r && Math.round(r.h))));
      ok(`${nm} 게임 화면 넘침 없음`, m.scrollW <= m.iw && m.scrollH <= m.ih + 1, `${m.scrollW}x${m.scrollH}`);

      // 토스트: 틀린 자리에 놓아 '여기는 고양이 자리가 아니에요'를 띄움
      await page.evaluate(() => { const G = window.__nj.G, N = G.N; for (let c = 0; c < N; c++) if (c !== G.p.sol[0] && G.mark[c] === 0) { window.__nj.tryPlace(c); break; } });
      await page.waitForSelector('.toast', { timeout: 2000 }).catch(() => { }); await settle(page);
      m = await page.evaluate(measure);
      row.toast = ov(m.board, m.toast);
      ok(`${nm} 토스트가 판과 안 겹침`, !!m.toast && row.toast === 0, m.toast ? `${row.toast}px` : '토스트 없음');
      ok(`${nm} 토스트가 화면 안`, inView(m.toast, m), JSON.stringify(m.toast));
      await page.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));

      // 힌트: 끝까지 풀면서 나오는 힌트를 전부 열어 봄
      let hintFail = 0, btnFail = 0, clipFail = 0;
      for (let step = 0; step < 140; step++) {
        await page.click('#tHint'); await settle(page);
        m = await page.evaluate(measure);
        if (!m.hint) break;
        row.hints++;
        const o = ov(m.board, m.hint);
        if (o > row.hintMax) { row.hintMax = o; row.hintKind = m.kind; }
        row.hintH = Math.max(row.hintH, Math.round(m.hint.h));
        row.hintCell = Math.min(row.hintCell, Math.round(m.cell.w * 10) / 10);
        if (o > 0 || !inView(m.board, m)) hintFail++;
        if (!inView(m.hint, m)) row.hintOut++;
        if (!inView(m.apply, m) || !inView(m.close, m) || m.apply.h < 44 || m.close.h < 44 || m.close.w < 44) btnFail++;
        if (m.hintClip > 1) clipFail++;
        if (process.env.LAYOUT_SHOT && w === 360 && h === 640 && n === 7 && step === 0) { await sleep(200); await page.screenshot({ path: process.env.LAYOUT_SHOT }); }
        if (m.cats + m.willPlace >= m.N) { await page.click('#hClose'); break; } // 마지막 한 마리는 놓지 않음(클리어 창이 다음 판 위에 뜨지 않게)
        await page.click('#hApply'); await sleep(25);
      }
      ok(`${nm} 힌트 상자가 판을 안 가림 (힌트 ${row.hints}개)`, row.hints > 0 && hintFail === 0, `${hintFail}개 겹침, 최대 ${row.hintMax}px (${row.hintKind})`);
      ok(`${nm} 힌트 상자가 화면 안`, row.hintOut === 0, `${row.hintOut}개`);
      ok(`${nm} 힌트 버튼('이대로 하기', 닫기)이 화면 안, 44px 이상`, btnFail === 0, `${btnFail}개`);
      ok(`${nm} 힌트 글이 잘리지 않음(상자 안에서 스크롤 없음)`, clipFail === 0, `${clipFail}개`);
      ok(`${nm} 힌트가 열려 있어도 칸이 ${MIN_CELL_HINT}px 이상`, row.hintCell >= MIN_CELL_HINT, `${row.hintCell}px`);
      rows.push(row);
    }
    ok(`${tag} 콘솔 오류 없음`, errors.length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();

    // 처음 배우기 상자(새 사용자, 스테이지 1)
    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: w < 700, colorScheme: 'light', reducedMotion: 'reduce' });
    const p2 = await ctx2.newPage();
    await p2.goto(url); await p2.waitForSelector('#bHero');
    await p2.evaluate(() => window.__nj.startStage(0));
    await p2.waitForSelector('.coachbox', { timeout: 4000 });
    let worst = 0, bad = 0;
    for (let s = 0; s < 4; s++) {
      await settle(p2);
      const m = await p2.evaluate(measure);
      worst = Math.max(worst, ov(m.board, m.coach));
      if (!inView(m.coach, m) || !inView(m.skip, m) || (s > 0 && (!inView(m.next, m) || m.next.h < 44))) bad++;
      if (s === 0) await p2.locator('.cell.coach').dblclick(); else await p2.click('#cNext');
      await sleep(80);
    }
    ok(`${tag} 처음 배우기 상자 4단계가 판을 안 가림`, worst === 0, `최대 ${worst}px`);
    ok(`${tag} 처음 배우기 상자·버튼이 화면 안`, bad === 0, `${bad}단계`);
    await ctx2.close();
  }
} finally { await browser.close(); server.close(); }

console.log('\n화면 | 판 | 판 한 변 | 칸 | 버튼 줄 겹침 | 토스트 겹침 | 힌트 수 | 힌트 최대 겹침 | 힌트 상자 최대 높이 | 힌트 열렸을 때 가장 작은 칸');
for (const r of rows) console.log(`${r.vp} | ${r.n}×${r.n} | ${r.board}px | ${r.cell}px | ${r.tools}px | ${r.toast}px | ${r.hints} | ${r.hintMax}px${r.hintKind ? ' (' + r.hintKind + ')' : ''} | ${r.hintH}px | ${r.hintCell}px`);
fs.writeFileSync(path.join(OUT, 'layout.json'), JSON.stringify(rows, null, 1));
done();
if (process.env.LAYOUT_REPORT) process.exitCode = 0;
