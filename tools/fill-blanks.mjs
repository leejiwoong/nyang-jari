// 연락처 바꾸기: 공개 연락 이메일과 운영자 이름을 개인정보 처리방침·문서에서 한 번에 바꿔요. (자리 목록: store/BLANKS.md)
// 지금 값은 www/privacy.html 의 '7. 문의' 줄에서 읽어요. 옛 값을 이 파일에 적어 두지 않아요.
// 쓰는 법: node tools/fill-blanks.mjs --email 주소 --operator "이름"            무엇이 바뀌는지만 보여 줘요 (파일을 고치지 않아요)
//          node tools/fill-blanks.mjs --email 주소 --operator "이름" --write    실제로 고쳐요
//          --date 2027-01-15   시행일로 적을 날짜 (기본: 오늘)
// www/privacy.html 을 고쳐 main에 올리면 웹 배포와 시험용 APK 빌드가 같이 돌아요 (store/BLANKS.md A절).
// 운영자 이름은 처리방침 두 파일에서만 바꿔요. 다른 문서의 운영자 이름과 store/BLANKS.md(기록)는 '손으로 볼 곳'으로 보여 줘요.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TOP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = name => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : undefined; };
const email = arg('email'), operator = arg('operator'), write = process.argv.includes('--write');
const d = arg('date') || new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
if (!email || !operator) { console.log('쓰는 법: node tools/fill-blanks.mjs --email 주소 --operator "이름" [--date 2027-01-15] [--write]'); process.exit(1); }
if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) { console.log('이메일 모양이 아니에요: ' + email); process.exit(1); }
if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { console.log('날짜는 2027-01-15 처럼 적어 주세요'); process.exit(1); }
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const lit = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const [y, m, day] = d.split('-').map(Number);

const CONTACT = /<p>운영자: ([^<]+?) · 문의: <a href="mailto:([^"]+)">[^<]*<\/a><\/p>/;
const now = fs.readFileSync(path.join(TOP, 'www/privacy.html'), 'utf8').match(CONTACT);
if (!now) { console.log("www/privacy.html 에서 '운영자: … · 문의: …' 줄을 못 찾았어요. 글이 바뀌었는지 봐 주세요."); process.exit(1); }
const [, oldOp, oldMail] = now;
console.log(`지금 값: ${oldMail} / ${oldOp}\n새 값:   ${email} / ${operator}\n`);
const mailRe = new RegExp(lit(oldMail), 'g');

// [파일, 설명, 찾는 글(정규식), 바꿀 글]
const jobs = [
  ['www/privacy.html', 'A-1 문의 장', CONTACT, `<p>운영자: ${esc(operator)} · 문의: <a href="mailto:${esc(email)}">${esc(email)}</a></p>`],
  ['www/privacy.html', 'A-1 그 밖의 이메일', mailRe, esc(email)],
  ['www/privacy.html', 'A-2 시행일', /시행일: \d{4}년 \d{1,2}월 \d{1,2}일/, `시행일: ${y}년 ${m}월 ${day}일`],
  ['PRIVACY.md', 'C-1 운영자', /^- 운영자: .*$/m, `- 운영자: ${operator}`],
  ['PRIVACY.md', 'C-1 문의처', /^- 문의처: .*$/m, `- 문의처: ${email} (운영자: ${operator}, ${d} 반영)`],
  ...['PRIVACY.md', 'store/CONSOLE.md', 'store/LISTING.md', 'store/SUBMIT.md', 'store/OWNER-STEPS.md', 'store/testers/RECRUIT.md', 'store/testers/TESTER-GUIDE.md']
    .map(f => [f, '이메일', mailRe, email]),
];

let miss = 0; const changed = new Map();
for (const [rel, what, re, to] of jobs) {
  const f = path.join(TOP, rel);
  if (!fs.existsSync(f)) { console.log(`없음   ${rel} (${what})`); miss++; continue; }
  const before = changed.get(f) ?? fs.readFileSync(f, 'utf8');
  const hits = before.match(re);
  if (!hits) { if (re !== mailRe) { console.log(`못 찾음 ${rel} (${what}) 글이 바뀌었어요`); miss++; } continue; }
  const after = before.replace(re, () => to);
  if (after === before) continue;
  changed.set(f, after);
  console.log(`${write ? '고침  ' : '바뀔 곳'} ${rel} (${what}${re.global ? ', ' + hits.length + '곳' : ''})\n   - ${String(hits[0]).slice(0, 110)}\n   + ${to.slice(0, 110)}`);
}
if (write) { for (const [f, s] of changed) fs.writeFileSync(f, s); console.log(`\n파일 ${changed.size}개를 고쳤어요. git diff 로 확인한 뒤 올려 주세요.`); }
else console.log(`\n보여 주기만 했어요(파일은 그대로). 실제로 고치려면 --write 를 붙여 주세요.`);

// 손으로 볼 곳: 문서에 적힌 운영자 이름(패키지 이름 속 글자는 빼요)과 기록 파일
if (oldOp !== operator) {
  const opRe = new RegExp('(?<![\\w.])' + lit(oldOp) + '(?![\\w.])');
  console.log('\n손으로 볼 곳 (운영자 이름이 적힌 문서 줄):');
  for (const rel of ['store/CONSOLE.md', 'store/LISTING.md', 'store/SUBMIT.md', 'store/OWNER-STEPS.md', 'store/BLANKS.md']) {
    const f = path.join(TOP, rel); if (!fs.existsSync(f)) continue;
    fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => { if (opRe.test(line)) console.log(`   ${rel}:${i + 1}`); });
  }
}
console.log('기록 파일 store/BLANKS.md 는 자동으로 고치지 않아요. 바꾼 날짜와 값을 손으로 적어 주세요.');
console.log('사람이 직접 할 곳: Play Console 칸(D-1~D-7). store/BLANKS.md 를 봐 주세요.');
if (miss) process.exitCode = 1;
