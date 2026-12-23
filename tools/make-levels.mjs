// 스테이지 200개를 미리 만들어 www/js/levels.js 로 저장
// 블록마다 크기·논리 단계를 정하고, 블록 안에서는 점수(어려움) 오름차순 → 뒤로 갈수록 조금씩 어려워짐
import { rng, generatePuzzle, encode } from '../www/js/engine.js';
import { writeFileSync } from 'node:fs';

const BLOCKS = [
  { count: 10, n: 5, min: 1, max: 2 },
  { count: 15, n: 6, min: 1, max: 3 },
  { count: 25, n: 7, min: 2, max: 3 },
  { count: 40, n: 8, min: 3, max: 5 },
  { count: 50, n: 9, min: 4, max: 6 },
  { count: 60, n: 9, min: 5, max: 6 },
];
const rand = rng(20261224);
const out = [];
const seen = new Set();
for (const b of BLOCKS) {
  const pool = [];
  while (pool.length < b.count) {
    const p = generatePuzzle(b.n, rand, b.min, b.max, 200);
    if (!p || p.level < b.min || p.level > b.max) continue;
    const e = encode(p);
    if (seen.has(e)) continue;
    seen.add(e); pool.push({ e, score: p.score, level: p.level });
  }
  pool.sort((a, b2) => a.score - b2.score);
  out.push(...pool);
  console.log(`n=${b.n} lv${b.min}-${b.max}: scores ${pool[0].score}..${pool[pool.length - 1].score}`);
}
const js = '// 자동 생성: node tools/make-levels.mjs (직접 고치지 마세요)\nexport const LEVELS = ' + JSON.stringify(out.map(o => o.e)) + ';\n';
writeFileSync(new URL('../www/js/levels.js', import.meta.url), js);
console.log('levels', out.length, 'bytes', js.length);
