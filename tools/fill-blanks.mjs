// 빈칸 채우기: 공개 연락 이메일과 운영자 이름을 문서·개인정보 처리방침에 넣어요. (자리 목록: store/BLANKS.md)
// 2027-01-01에 ljw1235@gmail.com / smartbear 로 한 번 채웠어요. 이미 채운 자리는 '못 찾음'으로 나와요.
// 쓰는 법: node tools/fill-blanks.mjs --email 주소 --operator "이름"            무엇이 바뀌는지만 보여 줘요 (파일을 고치지 않아요)
//          node tools/fill-blanks.mjs --email 주소 --operator "이름" --write    실제로 고쳐요
//          --date 2027-01-15   시행일로 적을 날짜 (기본: 오늘)
// www/privacy.html 을 고쳐 main에 올리면 웹 배포와 시험용 APK 빌드가 같이 돌아요 (store/BLANKS.md A절).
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
const [y, m, day] = d.split('-').map(Number);

// [파일, 설명, 찾는 글(정규식), 바꿀 글]
const jobs = [
  ['www/privacy.html', 'A-1 문의 장', /<p>개발자: leejiwoong · 문의: <a href="https:\/\/github\.com\/leejiwoong\/nyang-jari\/issues" rel="noopener">github\.com\/leejiwoong\/nyang-jari\/issues<\/a><\/p>/, `<p>운영자: ${esc(operator)} · 문의: <a href="mailto:${esc(email)}">${esc(email)}</a></p>`],
  ['www/privacy.html', 'A-2 시행일', /시행일: \d{4}년 \d{1,2}월 \d{1,2}일/, `시행일: ${y}년 ${m}월 ${day}일`],
  ['PRIVACY.md', 'C-1 문의처', /- 문의처: 지금은 GitHub 이슈 주소입니다\.[^\n]*/, `- 문의처: ${email} (운영자: ${operator}, ${d} 반영)`],
  ['store/CONSOLE.md', 'C-2 공개 이메일', /\| 이메일 주소\(공개\) \| \*\*빈칸\*\* \(`store\/BLANKS\.md` C-1\) \|/, `| 이메일 주소(공개) | ${email} |`],
  ['store/CONSOLE.md', 'C-2 등급 설문 이메일', /\| 이메일 주소 \| \*\*빈칸\*\* \(등급 결과를 받을 이메일, `store\/BLANKS\.md` C-2\) \|/, `| 이메일 주소 | ${email} |`],
  ['store/testers/RECRUIT.md', 'C-3 의견 보낼 곳', /<의견 받을 이메일>/g, email],
  ['store/testers/TESTER-GUIDE.md', 'C-4 의견 보낼 곳', /<의견 받을 이메일>/g, email],
];

let miss = 0; const changed = new Map();
for (const [rel, what, re, to] of jobs) {
  const f = path.join(TOP, rel);
  if (!fs.existsSync(f)) { console.log(`없음   ${rel} (${what})`); miss++; continue; }
  const before = changed.get(f) ?? fs.readFileSync(f, 'utf8');
  const hits = before.match(re);
  if (!hits) { console.log(`못 찾음 ${rel} (${what}) 이미 채웠거나 글이 바뀌었어요`); miss++; continue; }
  const after = before.replace(re, to);
  changed.set(f, after);
  console.log(`${write ? '고침  ' : '바뀔 곳'} ${rel} (${what})\n   - ${String(hits[0]).slice(0, 110)}\n   + ${to.slice(0, 110)}`);
}
if (write) { for (const [f, s] of changed) fs.writeFileSync(f, s); console.log(`\n파일 ${changed.size}개를 고쳤어요. git diff 로 확인한 뒤 올려 주세요.`); }
else console.log(`\n보여 주기만 했어요(파일은 그대로). 실제로 고치려면 --write 를 붙여 주세요.`);
console.log('사람이 직접 할 곳: Play Console 칸(D-1~D-7). store/BLANKS.md 를 봐 주세요.');
if (miss) process.exitCode = 1;
