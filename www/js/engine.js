// 냥자리 퍼즐 엔진
// 규칙: N×N 보드, N개의 색 구역. 가로줄·세로줄·구역마다 고양이 정확히 1마리.
// 고양이끼리는 대각선 포함 8방향으로 붙을 수 없다.
// 브라우저와 node 양쪽에서 쓰는 ES 모듈.

export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

function shuffle(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

// 두 칸이 서로 "공격"하는지(같은 줄·열·구역 또는 8방향 인접)
export function attacks(N, reg, a, b) {
  if (a === b) return false;
  const ra = (a / N) | 0, ca = a % N, rb = (b / N) | 0, cb = b % N;
  if (ra === rb || ca === cb) return true;
  if (reg[a] === reg[b]) return true;
  return Math.abs(ra - rb) <= 1 && Math.abs(ca - cb) <= 1;
}

// ---------- 해답 개수 세기 (백트래킹, 구역 크기가 작은 순서) ----------
export function countSolutions(N, reg, limit = 2) {
  // 구역 단위로 고르는 편이 가지치기가 잘 된다
  const cellsOf = Array.from({ length: N }, () => []);
  for (let i = 0; i < N * N; i++) cellsOf[reg[i]].push(i);
  const order = [...Array(N).keys()].sort((x, y) => cellsOf[x].length - cellsOf[y].length);
  const occupied = new Uint8Array(N * N); // 금지 카운트
  let rowUsed = 0, colUsed = 0, count = 0;
  const pick = new Int32Array(N);
  let first = null, second = null;
  function mark(c, d) {
    const r = (c / N) | 0, k = c % N;
    for (let dr = -1; dr <= 1; dr++) for (let dk = -1; dk <= 1; dk++) {
      const rr = r + dr, kk = k + dk;
      if (rr < 0 || kk < 0 || rr >= N || kk >= N) continue;
      occupied[rr * N + kk] += d;
    }
  }
  function rec(idx) {
    if (count >= limit) return;
    if (idx === N) {
      count++;
      const sol = new Int32Array(N);
      for (let g = 0; g < N; g++) { const c = pick[g]; sol[(c / N) | 0] = c % N; }
      if (!first) first = sol; else if (!second) second = sol;
      return;
    }
    const g = order[idx];
    for (const c of cellsOf[g]) {
      const r = (c / N) | 0, k = c % N;
      if ((rowUsed >> r) & 1 || (colUsed >> k) & 1 || occupied[c]) continue;
      rowUsed |= 1 << r; colUsed |= 1 << k; mark(c, 1); pick[g] = c;
      rec(idx + 1);
      rowUsed &= ~(1 << r); colUsed &= ~(1 << k); mark(c, -1);
      if (count >= limit) return;
    }
  }
  rec(0);
  return { count, first, second };
}

// ---------- 생성기 ----------
function randomSolution(N, rand) {
  const sol = new Int32Array(N), used = new Uint8Array(N);
  function rec(r) {
    if (r === N) return true;
    const cols = shuffle([...Array(N).keys()], rand);
    for (const c of cols) {
      if (used[c]) continue;
      if (r > 0 && Math.abs(c - sol[r - 1]) <= 1) continue;
      used[c] = 1; sol[r] = c;
      if (rec(r + 1)) return true;
      used[c] = 0;
    }
    return false;
  }
  rec(0);
  return sol;
}

function growRegions(N, sol, rand) {
  const reg = new Int8Array(N * N).fill(-1);
  const frontier = [];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // 구역마다 성장 속도를 다르게 줘서 크기가 들쭉날쭉하게
  const speed = Array.from({ length: N }, () => 0.35 + rand() * 1.3);
  for (let r = 0; r < N; r++) {
    const c = r * N + sol[r];
    reg[c] = r;
    for (const [dr, dc] of dirs) { const rr = r + dr, cc = sol[r] + dc; if (rr >= 0 && cc >= 0 && rr < N && cc < N) frontier.push([rr * N + cc, r]); }
  }
  let left = N * N - N;
  while (left > 0 && frontier.length) {
    // 속도 가중치로 frontier에서 하나 고르기 (몇 개 후보 중 최고)
    let best = -1, bestScore = -1;
    for (let t = 0; t < 3; t++) {
      const i = Math.floor(rand() * frontier.length);
      const s = rand() * speed[frontier[i][1]];
      if (s > bestScore) { bestScore = s; best = i; }
    }
    const [cell, g] = frontier[best];
    frontier[best] = frontier[frontier.length - 1]; frontier.pop();
    if (reg[cell] !== -1) continue;
    reg[cell] = g; left--;
    const r = (cell / N) | 0, c = cell % N;
    for (const [dr, dc] of dirs) { const rr = r + dr, cc = c + dc; if (rr >= 0 && cc >= 0 && rr < N && cc < N && reg[rr * N + cc] === -1) frontier.push([rr * N + cc, g]); }
  }
  return reg;
}

function regionConnectedWithout(N, reg, g, removed) {
  let start = -1, total = 0;
  for (let i = 0; i < N * N; i++) if (reg[i] === g && i !== removed) { total++; if (start < 0) start = i; }
  if (total === 0) return false;
  const seen = new Uint8Array(N * N); const st = [start]; seen[start] = 1; let n = 0;
  while (st.length) {
    const c = st.pop(); n++;
    const r = (c / N) | 0, k = c % N;
    const nb = [];
    if (r > 0) nb.push(c - N); if (r < N - 1) nb.push(c + N); if (k > 0) nb.push(c - 1); if (k < N - 1) nb.push(c + 1);
    for (const d of nb) if (!seen[d] && d !== removed && reg[d] === g) { seen[d] = 1; st.push(d); }
  }
  return n === total;
}

// 유일해 퍼즐 하나 만들기
export function generateUnique(N, rand, maxFix = 80) {
  for (let attempt = 0; attempt < 400; attempt++) {
    const sol = randomSolution(N, rand);
    const reg = growRegions(N, sol, rand);
    const seed = new Uint8Array(N * N);
    for (let r = 0; r < N; r++) seed[r * N + sol[r]] = 1;
    for (let fix = 0; fix < maxFix; fix++) {
      const res = countSolutions(N, reg, 2);
      if (res.count === 1) return { n: N, reg: Array.from(reg), sol: Array.from(sol) };
      const alt = (res.first && [...res.first].some((c, r) => c !== sol[r])) ? res.first : res.second;
      if (!alt) break;
      const cand = [];
      for (let r = 0; r < N; r++) if (alt[r] !== sol[r]) cand.push(r * N + alt[r]);
      shuffle(cand, rand);
      let changed = false;
      for (const q of cand) {
        if (seed[q]) continue;
        const X = reg[q];
        if (!regionConnectedWithout(N, reg, X, q)) continue;
        const r = (q / N) | 0, k = q % N;
        const nbs = [];
        if (r > 0) nbs.push(q - N); if (r < N - 1) nbs.push(q + N); if (k > 0) nbs.push(q - 1); if (k < N - 1) nbs.push(q + 1);
        const ys = shuffle([...new Set(nbs.map(d => reg[d]).filter(y => y !== X))], rand);
        if (!ys.length) continue;
        reg[q] = ys[0]; changed = true; break;
      }
      if (!changed) break;
    }
  }
  return null;
}

// ---------- 사람처럼 푸는 논리 풀이기 (힌트·난이도) ----------
export function makeUnits(N, reg) {
  const rows = [], cols = [], regs = Array.from({ length: N }, () => []);
  for (let r = 0; r < N; r++) { rows.push([]); cols.push([]); }
  for (let i = 0; i < N * N; i++) { rows[(i / N) | 0].push(i); cols[i % N].push(i); regs[reg[i]].push(i); }
  const units = [];
  rows.forEach((cells, i) => units.push({ type: 'row', idx: i, cells }));
  cols.forEach((cells, i) => units.push({ type: 'col', idx: i, cells }));
  regs.forEach((cells, i) => units.push({ type: 'reg', idx: i, cells }));
  return units;
}

// state: { cand: Uint8Array, cat: Uint8Array }
export function newState(N) {
  return { cand: new Uint8Array(N * N).fill(1), cat: new Uint8Array(N * N) };
}

function unitHasCat(u, st) { for (const c of u.cells) if (st.cat[c]) return true; return false; }
function unitCands(u, st) { const out = []; for (const c of u.cells) if (st.cand[c] && !st.cat[c]) out.push(c); return out; }

export function applyStep(st, step) {
  for (const c of step.elim || []) st.cand[c] = 0;
  for (const c of step.place || []) { st.cat[c] = 1; st.cand[c] = 1; }
}

// 다음 한 수 찾기. 쉬운 기법부터. 없으면 null
// opts.maxLevel: 이 단계까지만 사용 (lookahead 안에서 1~2만 쓰기 위함)
export function findStep(N, reg, units, st, opts = {}) {
  const maxLevel = opts.maxLevel ?? 9;
  const cells = N * N;
  // L0: 놓인 고양이가 막는 칸 정리
  {
    const elim = [];
    const src = [];
    for (let p = 0; p < cells; p++) if (st.cat[p]) {
      let used = false;
      for (let x = 0; x < cells; x++) if (st.cand[x] && !st.cat[x] && attacks(N, reg, p, x)) { if (!elim.includes(x)) elim.push(x); used = true; }
      if (used) src.push(p);
    }
    if (elim.length) return { level: 0, kind: 'cleanup', elim, place: [], focus: src, unit: null };
  }
  // 모순 검사(풀이 불가)
  for (const u of units) if (!unitHasCat(u, st) && unitCands(u, st).length === 0) return { level: -1, kind: 'contradiction', unit: u, elim: [], place: [] };
  // L1: 한 칸만 남은 줄/구역
  for (const u of units) {
    if (unitHasCat(u, st)) continue;
    const cs = unitCands(u, st);
    if (cs.length === 1) return { level: 1, kind: 'single', place: [cs[0]], elim: [], unit: u, focus: [] };
  }
  if (maxLevel < 2) return null;
  // L2: 어떤 줄/구역의 남은 후보(2칸 이하)를 모두 막는 칸 → X
  const blocks = (maxCs, level) => {
    const open = units.filter(u => !unitHasCat(u, st)).map(u => ({ u, cs: unitCands(u, st) })).sort((a, b) => a.cs.length - b.cs.length);
    for (const { u, cs } of open) {
      if (cs.length > maxCs) break;
      const elim = [];
      for (let x = 0; x < cells; x++) {
        if (!st.cand[x] || st.cat[x] || cs.includes(x)) continue;
        if (cs.every(c => attacks(N, reg, x, c))) elim.push(x);
      }
      if (elim.length) return { level, kind: 'blocks', elim, place: [], unit: u, focus: cs };
    }
    return null;
  };
  { const s = blocks(2, 2); if (s) return s; }
  if (maxLevel < 3) return null;
  // L3: 구역이 한 줄 안에만 있으면 그 줄의 나머지 X / 줄이 한 구역 안에만 있으면 그 구역 나머지 X
  {
    const regsU = units.filter(u => u.type === 'reg' && !unitHasCat(u, st));
    const lineU = units.filter(u => u.type !== 'reg' && !unitHasCat(u, st));
    for (const u of regsU) {
      const cs = unitCands(u, st);
      for (const t of ['row', 'col']) {
        const key = c => t === 'row' ? (c / N) | 0 : c % N;
        const ks = new Set(cs.map(key));
        if (ks.size === 1) {
          const line = units.find(v => v.type === t && v.idx === [...ks][0]);
          const elim = unitCands(line, st).filter(c => reg[c] !== u.idx);
          if (elim.length) return { level: 3, kind: 'confine', elim, place: [], unit: u, line, focus: cs };
        }
      }
    }
    for (const line of lineU) {
      const cs = unitCands(line, st);
      const gs = new Set(cs.map(c => reg[c]));
      if (gs.size === 1) {
        const u = units.find(v => v.type === 'reg' && v.idx === [...gs][0]);
        const elim = unitCands(u, st).filter(c => !line.cells.includes(c));
        if (elim.length) return { level: 3, kind: 'claim', elim, place: [], unit: line, region: u, focus: cs };
      }
    }
  }
  // L3b: 후보 3~4칸짜리 줄/구역을 모두 막는 칸
  { const s = blocks(4, 3); if (s) return s; }
  if (maxLevel < 4) return null;
  // L4: k개 구역이 k개 줄 안에만 → 그 줄들의 다른 칸 X (그리고 반대)
  {
    const open = units.filter(u => u.type === 'reg' && !unitHasCat(u, st));
    const m = open.length;
    if (m >= 3) {
      const subsets = [];
      for (let mask = 1; mask < (1 << m); mask++) {
        const k = popcount(mask);
        if (k < 2 || k >= m) continue;
        subsets.push(mask);
      }
      subsets.sort((a, b) => popcount(a) - popcount(b));
      for (const mask of subsets) {
        const k = popcount(mask);
        const group = open.filter((_, i) => (mask >> i) & 1);
        const cs = group.flatMap(u => unitCands(u, st));
        for (const t of ['row', 'col']) {
          const key = c => t === 'row' ? (c / N) | 0 : c % N;
          const ks = new Set(cs.map(key));
          if (ks.size === k) {
            const gset = new Set(group.map(u => u.idx));
            const elim = [];
            for (let x = 0; x < cells; x++) if (st.cand[x] && !st.cat[x] && ks.has(key(x)) && !gset.has(reg[x])) elim.push(x);
            if (elim.length) return { level: k >= 3 ? 5 : 4, kind: 'groupConfine', k, lineType: t, lines: [...ks], groups: group.map(u => u.idx), elim, place: [], unit: null, focus: cs };
          }
        }
      }
      // 반대: k개 줄의 후보가 k개 구역 안에만
      for (const t of ['row', 'col']) {
        const lines = units.filter(u => u.type === t && !unitHasCat(u, st));
        const L = lines.length;
        const subs = [];
        for (let mask = 1; mask < (1 << L); mask++) { const k = popcount(mask); if (k >= 2 && k < L) subs.push(mask); }
        subs.sort((a, b) => popcount(a) - popcount(b));
        for (const mask of subs) {
          const k = popcount(mask);
          const group = lines.filter((_, i) => (mask >> i) & 1);
          const cs = group.flatMap(u => unitCands(u, st));
          const gs = new Set(cs.map(c => reg[c]));
          if (gs.size === k) {
            const lineSet = new Set(group.map(u => u.idx));
            const key = c => t === 'row' ? (c / N) | 0 : c % N;
            const elim = [];
            for (let x = 0; x < cells; x++) if (st.cand[x] && !st.cat[x] && gs.has(reg[x]) && !lineSet.has(key(x))) elim.push(x);
            if (elim.length) return { level: k >= 3 ? 5 : 4, kind: 'groupClaim', k, lineType: t, lines: [...lineSet], groups: [...gs], elim, place: [], unit: null, focus: cs };
          }
        }
      }
    }
  }
  if (maxLevel < 6) return null;
  // L6: 여기에 놓아 보면 막히는 칸 → X (가정해 보기)
  for (let x = 0; x < cells; x++) {
    if (!st.cand[x] || st.cat[x]) continue;
    const t = { cand: st.cand.slice(), cat: st.cat.slice() };
    t.cat[x] = 1;
    let bad = null;
    for (let it = 0; it < 60; it++) {
      const s = findStep(N, reg, units, t, { maxLevel: 2 });
      if (!s) break;
      if (s.level === -1) { bad = s.unit; break; }
      // 고양이 두 마리가 서로 공격하면 모순
      applyStep(t, s);
      if (catsConflict(N, reg, t)) { bad = { type: 'conflict' }; break; }
    }
    if (bad) return { level: 6, kind: 'tryFail', elim: [x], place: [], unit: bad.cells ? bad : null, focus: [x] };
  }
  return null;
}

function catsConflict(N, reg, st) {
  const ps = [];
  for (let i = 0; i < N * N; i++) if (st.cat[i]) ps.push(i);
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (attacks(N, reg, ps[i], ps[j])) return true;
  return false;
}

function popcount(x) { let n = 0; while (x) { x &= x - 1; n++; } return n; }

// 처음부터 끝까지 논리로 풀어 보고 난이도 측정
export function gradePuzzle(N, reg) {
  const units = makeUnits(N, reg);
  const st = newState(N);
  let maxLevel = 0, score = 0, steps = 0;
  const used = {};
  for (let it = 0; it < 500; it++) {
    let placed = 0; for (let i = 0; i < N * N; i++) placed += st.cat[i];
    if (placed === N) return { solved: true, maxLevel, score, steps, used };
    const s = findStep(N, reg, units, st);
    if (!s || s.level === -1) return { solved: false, maxLevel, score, steps, used };
    applyStep(st, s);
    steps++;
    if (s.level > 0) { maxLevel = Math.max(maxLevel, s.level); score += [0, 1, 2, 4, 10, 18, 30][s.level]; used[s.level] = (used[s.level] || 0) + 1; }
  }
  return { solved: false, maxLevel, score, steps, used };
}

// 난이도별 설정
export const TIERS = {
  easy: { label: '쉬움', sizes: [5, 6], minLevel: 0, maxLevel: 3 },
  normal: { label: '보통', sizes: [7], minLevel: 3, maxLevel: 4 },
  hard: { label: '어려움', sizes: [8], minLevel: 4, maxLevel: 5 },
  expert: { label: '전문가', sizes: [9], minLevel: 5, maxLevel: 6 },
};

// 원하는 난이도 범위의 퍼즐 만들기 (못 찾으면 가장 가까운 것)
export function generatePuzzle(N, rand, minLevel = 0, maxLevel = 6, tries = 60) {
  let best = null, bestGap = 99;
  for (let t = 0; t < tries; t++) {
    const p = generateUnique(N, rand);
    if (!p) continue;
    const g = gradePuzzle(N, p.reg);
    if (!g.solved) continue;
    p.level = g.maxLevel; p.score = g.score;
    if (g.maxLevel >= minLevel && g.maxLevel <= maxLevel) return p;
    const gap = g.maxLevel < minLevel ? minLevel - g.maxLevel : g.maxLevel - maxLevel;
    if (gap < bestGap) { bestGap = gap; best = p; }
  }
  return best;
}

// 압축 문자열 <-> 퍼즐
export function encode(p) { return p.n + ':' + p.reg.map(x => x.toString(36)).join('') + ':' + p.sol.join(''); }
export function decode(s) {
  const [n, r, so] = s.split(':');
  const N = +n;
  return { n: N, reg: [...r].map(ch => parseInt(ch, 36)), sol: [...so].map(Number) };
}
