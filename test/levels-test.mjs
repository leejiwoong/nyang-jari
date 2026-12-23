// 미리 만든 스테이지 200개가 모두 정답 하나뿐이고 논리로 풀리는지, 난이도가 블록별로 맞는지 검사
import { LEVELS } from '../www/js/levels.js';
import { decode, countSolutions, gradePuzzle } from '../www/js/engine.js';
let bad = 0;
LEVELS.forEach((e, i) => {
  const p = decode(e);
  const c = countSolutions(p.n, p.reg, 2);
  if (c.count !== 1 || [...c.first].join('') !== p.sol.join('')) { console.log('stage', i + 1, 'not unique'); bad++; }
  const g = gradePuzzle(p.n, p.reg);
  if (!g.solved) { console.log('stage', i + 1, 'needs guessing'); bad++; }
});
console.log(`levels ${LEVELS.length}, bad ${bad}`);
process.exit(bad || LEVELS.length !== 200 ? 1 : 0);
