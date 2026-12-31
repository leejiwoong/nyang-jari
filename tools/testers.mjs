// 비공개 테스트 관리표 점검: 사람 수, 이메일 모양·겹침, 14일 되는 날을 세고 Console용 이메일 목록(BOM 없음)을 만들어요.
// 쓰는 법: node tools/testers.mjs [관리표.csv]      (기본: store/testers/tracker.csv)
//          node tools/testers.mjs --no-write          목록 파일을 만들지 않고 세기만
// 관리표와 이메일 목록은 .gitignore에 있어요. 테스터 이메일은 저장소에 올리지 않아요.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TOP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const src = args.find(a => !a.startsWith('--')) || path.join(TOP, 'store', 'testers', 'tracker.csv');
const NEED = 12, DAYS = 14;
if (!fs.existsSync(src)) { console.log(`관리표가 없어요: ${src}\nstore/testers/tracker-template.csv 를 tracker.csv 로 복사해서 채워 주세요.`); process.exit(1); }

const text = fs.readFileSync(src, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const rows = text.split('\n').filter(l => l.trim()).map(l => l.split(',').map(c => c.trim()));
const head = rows.shift();
const col = name => head.findIndex(h => h.includes(name));
const cEmail = col('이메일'), cJoin = col('참여한 날'), cOut = col('나간 날');
if (cEmail < 0 || cJoin < 0) { console.log('제목 줄에 "이메일"과 "참여한 날" 칸이 있어야 해요.'); process.exit(1); }

const isEmail = s => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(s);
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));
const plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);

const problems = [], emails = [], joined = [];
const seen = new Set();
rows.forEach((r, i) => {
  const e = (r[cEmail] || '').toLowerCase(); if (!e) return;
  const line = i + 2;
  if (!isEmail(e)) { problems.push(`${line}번째 줄: 이메일 모양이 아니에요`); return; }
  if (seen.has(e)) { problems.push(`${line}번째 줄: 같은 이메일이 두 번 있어요`); return; }
  seen.add(e); emails.push(e);
  const j = r[cJoin] || '', o = cOut >= 0 ? (r[cOut] || '') : '';
  if (j && !isDate(j)) { problems.push(`${line}번째 줄: 참여한 날은 2027-01-15 처럼 적어 주세요`); return; }
  if (o) return;            // 나간 사람은 세지 않아요
  if (j) joined.push(j);
});
joined.sort();

console.log(`이메일 ${emails.length}개, 참여한 사람(나간 사람 빼고) ${joined.length}명, 필요한 사람 ${NEED}명`);
if (joined.length >= NEED) {
  const start = joined[NEED - 1];
  console.log(`${NEED}명째가 참여한 날: ${start} → 14일 연속이 차는 날: ${plus(start, DAYS)} (이날부터 프로덕션 신청 가능, 그동안 아무도 나가지 않았을 때)`);
} else console.log(`아직 ${NEED - joined.length}명이 더 참여해야 14일을 세기 시작해요.`);
if (problems.length) { console.log('\n고칠 곳:'); for (const p of problems) console.log(' - ' + p); }

if (!args.includes('--no-write') && emails.length) {
  const out = path.join(path.dirname(src), 'emails-for-console.csv');
  fs.writeFileSync(out, Buffer.from(emails.join('\n') + '\n', 'utf8'));   // BOM 없이, 한 줄에 주소 하나
  console.log(`\nConsole에 올릴 목록을 만들었어요: ${out} (${emails.length}줄, BOM 없음)`);
}
process.exitCode = problems.length ? 1 : 0;
