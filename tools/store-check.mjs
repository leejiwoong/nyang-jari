// 스토어 자료 규격 점검: 아이콘·대표 이미지·스크린샷의 크기·형식·알파·용량·비율과 등록 문구 글자 수를 Play 규격과 맞춰 봐요.
// 쓰는 법: node tools/store-check.mjs          결과만 보기 (맞지 않으면 종료 코드 1)
//          node tools/store-check.mjs --write  결과를 store/CHECK.md 로도 적기
// 규격 출처: Play Console 도움말 "미리보기 저작물 추가" (아이콘 512×512 32비트 PNG 1024KB 이하,
//   대표 이미지 1024×500 JPEG 또는 24비트 PNG(알파 없음), 스크린샷 2~8장 JPEG 또는 24비트 PNG(알파 없음),
//   한 변 320~3840px, 긴 변이 짧은 변의 2배 이하, 장당 8MB 이하), 앱 이름 30자·간단한 설명 80자·자세한 설명 4000자
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pngInfo, pngPixels, minAlpha } from './png.mjs';

const TOP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const STORE = path.join(TOP, 'store');
const rows = []; let bad = 0;
const add = (item, rule, actual, ok) => { rows.push([item, rule, actual, ok ? '맞음' : '안 맞음']); if (!ok) bad++; };
const kb = n => n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(2) + 'MB' : Math.round(n / 1024) + 'KB';
const kind = i => `${i.bitDepth * ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[i.colorType] || 0)}비트 PNG(${{ 0: '회색', 2: 'RGB', 3: '팔레트', 4: '회색+알파', 6: 'RGBA' }[i.colorType] || '?'})`;
const load = rel => { const f = path.join(STORE, rel); if (!fs.existsSync(f)) { add(rel, '파일 있음', '없음', false); return null; } const buf = fs.readFileSync(f); try { return { buf, info: pngInfo(buf), size: buf.length }; } catch (e) { add(rel, 'PNG 형식', String(e.message), false); return null; } };

// 1) 아이콘
const icon = load('icon-512.png');
if (icon) {
  add('icon-512.png', '512×512', `${icon.info.width}×${icon.info.height}`, icon.info.width === 512 && icon.info.height === 512);
  add('icon-512.png', '32비트 PNG', kind(icon.info), icon.info.bitDepth === 8 && icon.info.colorType === 6);
  add('icon-512.png', '1024KB 이하', kb(icon.size), icon.size <= 1024 * 1024);
  const same = fs.existsSync(path.join(TOP, 'www/icons/icon-512.png')) && fs.readFileSync(path.join(TOP, 'www/icons/icon-512.png')).equals(icon.buf);
  add('icon-512.png', '앱 아이콘(www/icons/icon-512.png)과 같은 파일', same ? '같음' : '다름', same);
}
// 2) 대표 이미지
const feat = load('feature-1024x500.png');
if (feat) {
  add('feature-1024x500.png', '1024×500', `${feat.info.width}×${feat.info.height}`, feat.info.width === 1024 && feat.info.height === 500);
  add('feature-1024x500.png', '24비트 PNG, 알파 없음', kind(feat.info), feat.info.bitDepth === 8 && feat.info.colorType === 2 && !feat.info.hasAlphaChannel);
  add('feature-1024x500.png', '15MB 이하', kb(feat.size), feat.size <= 15 * 1024 * 1024);
}
// 3) 폰 스크린샷
const dir = path.join(STORE, 'screenshots');
const shots = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /\.(png|jpe?g)$/i.test(f)).sort() : [];
add('screenshots/', '2~8장', `${shots.length}장`, shots.length >= 2 && shots.length <= 8);
const sizes = new Set();
for (const f of shots) {
  const s = load('screenshots/' + f); if (!s) continue;
  const { width: w, height: h } = s.info, lo = Math.min(w, h), hi = Math.max(w, h);
  sizes.add(`${w}×${h}`);
  const g = (a, b) => b ? g(b, a % b) : a, d = g(w, h);
  add('screenshots/' + f, '한 변 320~3840px, 긴 변 ≤ 짧은 변×2', `${w}×${h} (${w / d}:${h / d})`, lo >= 320 && hi <= 3840 && hi <= lo * 2);
  add('screenshots/' + f, '24비트 PNG, 알파 없음', kind(s.info), s.info.bitDepth === 8 && s.info.colorType === 2 && !s.info.hasAlphaChannel);
  add('screenshots/' + f, '8MB 이하', kb(s.size), s.size <= 8 * 1024 * 1024);
}
add('screenshots/', '모두 같은 크기(세로 9:16 권장)', [...sizes].join(', '), sizes.size === 1 && [...sizes][0] === '1080×1920');
if (icon && icon.info.colorType === 6) { const a = minAlpha(pngPixels(icon.buf)); rows.push(['icon-512.png', '참고: 투명한 곳', a === 255 ? '없음(꽉 찬 네모)' : `있음(가장 낮은 알파 ${a})`, '참고']); }

// 4) 등록 문구 글자 수 (store/LISTING.md 에서 읽음)
const md = fs.readFileSync(path.join(STORE, 'LISTING.md'), 'utf8').replace(/\r\n/g, '\n');
const len = s => [...s].length; // 글자(코드 포인트) 수
const title = (md.match(/앱 이름[^\n`]*`([^`\n]+)`/) || [])[1];
const short = (md.match(/## 2\. 짧은 설명[^\n]*\n+`([^`\n]+)`/) || [])[1];
const full = (md.match(/## 3\. 자세한 설명[^\n]*\n+```\n([\s\S]*?)\n```/) || [])[1];
const text = (name, s, max) => { if (s == null) { add(name, `${max}자 이하`, 'LISTING.md에서 못 찾음', false); return; } add(name, `${max}자 이하`, `${len(s)}자 (남은 자리 ${max - len(s)}자)`, len(s) <= max && len(s) > 0); };
text('앱 이름', title, 30); text('짧은 설명', short, 80); text('자세한 설명', full, 4000);

const table = ['| 항목 | 규격 | 지금 | 결과 |', '|---|---|---|---|', ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n');
const summary = `점검 ${rows.filter(r => r[3] !== '참고').length}개 중 안 맞음 ${bad}개`;
console.log(table + '\n\n' + summary);
if (process.argv.includes('--write')) {
  const ver = JSON.parse(fs.readFileSync(path.join(TOP, 'package.json'), 'utf8')).version;
  fs.writeFileSync(path.join(STORE, 'CHECK.md'), `# 스토어 자료 규격 점검 결과\n\n이 파일은 \`node tools/store-check.mjs --write\`가 만들어요. 손으로 고치지 않아요.\n\n- 점검한 버전: v${ver}\n- 결과: ${summary}\n- 상태: 파일이 규격에 맞는지만 본 것이에요. Play Console에 올리거나 제출한 것은 없어요.\n\n${table}\n\n규격: 아이콘 512×512 32비트 PNG 1024KB 이하 / 대표 이미지 1024×500, JPEG 또는 24비트 PNG(알파 없음) / 스크린샷 2~8장, JPEG 또는 24비트 PNG(알파 없음), 한 변 320~3840px, 긴 변이 짧은 변의 2배 이하, 장당 8MB 이하 / 앱 이름 30자, 짧은 설명 80자, 자세한 설명 4000자.\n`);
  console.log('store/CHECK.md 에 적었어요');
}
if (bad) process.exitCode = 1;
