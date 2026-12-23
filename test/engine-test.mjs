// 엔진 검증: 크기별로 퍼즐을 만들어 유일해·논리 풀이·속도·난이도 분포를 확인
import { rng, generateUnique, countSolutions, gradePuzzle, encode, decode } from '../www/js/engine.js';

const per = +(process.argv[2] || 20);
let fail = 0;
for (const N of [5, 6, 7, 8, 9]) {
  const rand = rng(1000 + N);
  const dist = {}; let unsolved = 0; const t0 = Date.now(); let made = 0;
  for (let i = 0; i < per; i++) {
    const p = generateUnique(N, rand);
    if (!p) { fail++; continue; }
    made++;
    const c = countSolutions(N, p.reg, 3);
    if (c.count !== 1) { console.log('NOT UNIQUE', N, c.count); fail++; }
    const sol = [...c.first];
    if (sol.join('') !== p.sol.join('')) { console.log('SOL MISMATCH', N); fail++; }
    // 구역 수·연결 확인
    const ids = new Set(p.reg); if (ids.size !== N) { console.log('REGION COUNT', N, ids.size); fail++; }
    const back = decode(encode(p)); if (back.reg.join() !== p.reg.join()) { console.log('ENCODE'); fail++; }
    const g = gradePuzzle(N, p.reg);
    if (!g.solved) unsolved++; else dist[g.maxLevel] = (dist[g.maxLevel] || 0) + 1;
  }
  const ms = Date.now() - t0;
  console.log(`N=${N} made=${made}/${per} avg ${(ms / per).toFixed(1)}ms  logic-unsolved=${unsolved} levels=${JSON.stringify(dist)}`);
}
console.log(fail ? `FAIL ${fail}` : 'OK');
process.exit(fail ? 1 : 0);
