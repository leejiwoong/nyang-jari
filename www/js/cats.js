// 고양이 도감 데이터 + SVG 그리기 (그림 파일 없이 코드로 그림)
export const CATS = [
  // 흔함 12
  { id: 'cheese', name: '치즈', rare: 1, fur: '#F6B35B', fur2: '#E08A2E', pattern: 'tabby', eye: '#6B4A1E', desc: '햇볕 좋은 창가 담당. 간식 소리에 제일 먼저 달려와요.' },
  { id: 'mackerel', name: '고등어', rare: 1, fur: '#A7ADB5', fur2: '#5E6670', pattern: 'tabby', eye: '#7BA05B', desc: '줄무늬가 반짝반짝. 생선 이름이지만 생선보다 츄르를 좋아해요.' },
  { id: 'tux', name: '턱시도', rare: 1, fur: '#3B3F48', fur2: '#FFFFFF', pattern: 'tux', eye: '#E3C44B', desc: '언제나 정장 차림. 파티에 초대받으면 꼭 가요.' },
  { id: 'calico', name: '삼색이', rare: 1, fur: '#FFFFFF', fur2: '#F0A048', fur3: '#3B3F48', pattern: 'calico', eye: '#8C6A2A', desc: '세 가지 색 털을 가진 행운의 고양이.' },
  { id: 'black', name: '까망이', rare: 1, fur: '#34363D', fur2: '#34363D', pattern: 'solid', eye: '#F2D04B', desc: '밤에는 눈만 보여요. 숨바꼭질 챔피언.' },
  { id: 'white', name: '하양이', rare: 1, fur: '#FFFFFF', fur2: '#FFFFFF', pattern: 'solid', eye: '#5BA3E0', desc: '눈처럼 하얀 털. 털 빗는 걸 제일 좋아해요.' },
  { id: 'gray', name: '회색이', rare: 1, fur: '#9AA1AB', fur2: '#9AA1AB', pattern: 'solid', eye: '#E9B44C', desc: '조용하고 차분한 성격. 퍼즐 푸는 걸 옆에서 지켜봐요.' },
  { id: 'cream', name: '크림', rare: 1, fur: '#F6DDB0', fur2: '#E8C08A', pattern: 'tabby', eye: '#B07A3A', desc: '부드러운 크림색. 우유 거품 같은 털.' },
  { id: 'cow', name: '젖소', rare: 1, fur: '#FFFFFF', fur2: '#34363D', pattern: 'patch', eye: '#7BA05B', desc: '얼룩무늬가 젖소 같아요. 음메 대신 냥.' },
  { id: 'brown', name: '갈색 태비', rare: 1, fur: '#B98A5E', fur2: '#6E4B2E', pattern: 'tabby', eye: '#7BA05B', desc: '숲속 탐험을 좋아하는 모험가.' },
  { id: 'tortie', name: '카오스', rare: 1, fur: '#4A3B33', fur2: '#D9822B', pattern: 'tortie', eye: '#D9A13B', desc: '검정과 주황이 섞인 신비한 털. 성격도 개성 만점.' },
  { id: 'orangewhite', name: '노랑둥이', rare: 1, fur: '#F6B35B', fur2: '#FFFFFF', pattern: 'bicolor', eye: '#8C6A2A', desc: '배는 하얗고 등은 노래요. 동네 인기 고양이.' },
  // 희귀 8
  { id: 'siamese', name: '샴', rare: 2, fur: '#F4E6CF', fur2: '#5B4334', pattern: 'point', eye: '#4F8FE0', desc: '파란 눈과 초콜릿 얼굴. 수다쟁이예요.' },
  { id: 'blue', name: '러시안블루', rare: 2, fur: '#8E9DB3', fur2: '#8E9DB3', pattern: 'solid', eye: '#5FC48A', desc: '은빛이 도는 푸른 털과 초록 눈.' },
  { id: 'scottish', name: '스코티시', rare: 2, fur: '#C9C2B8', fur2: '#8B8177', pattern: 'tabby', ear: 'fold', eye: '#D9A13B', desc: '접힌 귀가 매력 포인트. 동그란 얼굴.' },
  { id: 'persian', name: '페르시안', rare: 2, fur: '#FFF3E2', fur2: '#F2D9B8', pattern: 'solid', fluffy: true, eye: '#D98B3B', desc: '복슬복슬 긴 털. 우아하게 걸어요.' },
  { id: 'bengal', name: '벵갈', rare: 2, fur: '#E3B067', fur2: '#6E4B2E', pattern: 'spots', eye: '#7BA05B', desc: '표범 무늬를 가진 날쌘돌이.' },
  { id: 'oddeye', name: '오드아이', rare: 2, fur: '#FFFFFF', fur2: '#FFFFFF', pattern: 'solid', eye: ['#5BA3E0', '#E9B44C'], desc: '한쪽은 하늘색, 한쪽은 금색 눈.' },
  { id: 'aby', name: '아비시니안', rare: 2, fur: '#C98B52', fur2: '#8A5530', pattern: 'tabby', eye: '#7BA05B', ear: 'big', desc: '큰 귀로 모든 소리를 들어요.' },
  { id: 'scarf', name: '목도리냥', rare: 2, fur: '#9AA1AB', fur2: '#5E6670', pattern: 'tabby', eye: '#E9B44C', acc: 'scarf', desc: '추운 날에도 목도리 하나면 충분해요.' },
  // 전설 4
  { id: 'king', name: '왕관냥', rare: 3, fur: '#F6B35B', fur2: '#E08A2E', pattern: 'tabby', eye: '#6B4A1E', acc: 'crown', desc: '모든 구역을 다스리는 냥자리의 왕.' },
  { id: 'wizard', name: '마법사냥', rare: 3, fur: '#34363D', fur2: '#34363D', pattern: 'solid', eye: '#7EE0B5', acc: 'wizard', desc: '반짝이는 모자로 정답 칸을 알아낸대요.' },
  { id: 'space', name: '우주냥', rare: 3, fur: '#C3B8FF', fur2: '#8A7BE8', pattern: 'spots', eye: '#F2D04B', acc: 'helmet', desc: '별 사이를 여행하다 퍼즐 보드에 착륙했어요.' },
  { id: 'sakura', name: '벚꽃냥', rare: 3, fur: '#FFE1EA', fur2: '#F7A8C0', pattern: 'tabby', eye: '#E07A9A', acc: 'flower', desc: '봄바람과 함께 찾아오는 분홍 고양이.' },
];
export const CAT_BY_ID = Object.fromEntries(CATS.map(c => [c.id, c]));
export const RARE_LABEL = { 1: '흔함', 2: '희귀', 3: '전설' };

// AI 그림이 있는 고양이 id (www/art/cats/<id>.webp). 없으면 아래 SVG 그림으로 그림
export const ART = new Set(CATS.map(c => c.id));
let uid = 0;
export function catSVG(cat, opt = {}) {
  if (ART.has(cat.id)) return `<img class="cat-svg cat-img${opt.silhouette ? ' sil' : ''}" src="art/cats/${cat.id}.webp" alt="" draggable="false">`;
  const id = 'k' + (++uid);
  const happy = opt.happy;
  const sil = opt.silhouette;
  const fur = sil ? '#C9CED8' : cat.fur;
  const f2 = sil ? '#C9CED8' : cat.fur2;
  const f3 = cat.fur3 || '#3B3F48';
  const ear = cat.ear || 'up';
  const line = sil ? '#AEB4C0' : '#3A2E2A';
  let ears;
  if (ear === 'fold') ears = `<path d="M17 42 Q16 24 33 25 Q38 30 30 38 Z" fill="${fur}" stroke="${line}" stroke-width="2.4" stroke-linejoin="round"/><path d="M83 42 Q84 24 67 25 Q62 30 70 38 Z" fill="${fur}" stroke="${line}" stroke-width="2.4" stroke-linejoin="round"/>`;
  else {
    const h = ear === 'big' ? 2 : 10;
    ears = `<path d="M16 46 L19 ${h} L46 28 Z" fill="${fur}" stroke="${line}" stroke-width="2.4" stroke-linejoin="round"/><path d="M84 46 L81 ${h} L54 28 Z" fill="${fur}" stroke="${line}" stroke-width="2.4" stroke-linejoin="round"/>`;
    if (!sil) ears += `<path d="M22 38 L24 ${h + 10} L38 30 Z" fill="#F7B6C2"/><path d="M78 38 L76 ${h + 10} L62 30 Z" fill="#F7B6C2"/>`;
  }
  const head = cat.fluffy
    ? `<path d="M14 58 Q10 48 18 44 Q18 30 34 28 Q42 20 50 24 Q58 20 66 28 Q82 30 82 44 Q90 48 86 58 Q90 68 82 74 Q78 88 62 88 Q56 92 50 89 Q44 92 38 88 Q22 88 18 74 Q10 68 14 58 Z"`
    : `<ellipse cx="50" cy="58" rx="36" ry="31"`;
  let pat = '';
  if (!sil) {
    if (cat.pattern === 'tabby') pat = `<path d="M50 28 L50 40 M41 30 L44 40 M59 30 L56 40" stroke="${f2}" stroke-width="4" stroke-linecap="round"/><path d="M15 55 L26 57 M15 63 L25 63 M85 55 L74 57 M85 63 L75 63" stroke="${f2}" stroke-width="3.4" stroke-linecap="round"/>`;
    if (cat.pattern === 'tux') pat = `<path d="M50 44 L40 66 Q30 82 50 90 Q70 82 60 66 Z" fill="${f2}"/><ellipse cx="50" cy="74" rx="20" ry="13" fill="${f2}"/>`;
    if (cat.pattern === 'calico') pat = `<path d="M12 40 Q30 26 46 30 Q44 50 28 54 Q16 54 12 40 Z" fill="${cat.fur2}"/><path d="M60 26 Q80 22 88 46 Q76 52 64 42 Z" fill="${f3}"/>`;
    if (cat.pattern === 'patch') pat = `<path d="M10 44 Q26 28 40 36 Q38 52 22 56 Z" fill="${f2}"/><ellipse cx="72" cy="78" rx="11" ry="8" fill="${f2}"/>`;
    if (cat.pattern === 'tortie') pat = `<path d="M50 26 Q66 30 64 50 Q56 60 48 50 Q42 38 50 26 Z" fill="${f2}"/><path d="M14 64 Q22 56 32 66 Q26 78 16 74 Z" fill="${f2}"/><ellipse cx="74" cy="76" rx="8" ry="6" fill="${f2}"/>`;
    if (cat.pattern === 'bicolor') pat = `<path d="M14 66 Q30 56 50 58 Q70 56 86 66 Q80 92 50 90 Q20 92 14 66 Z" fill="${f2}"/>`;
    if (cat.pattern === 'point') pat = `<ellipse cx="50" cy="68" rx="20" ry="17" fill="${f2}" opacity=".85"/>`;
    if (cat.pattern === 'spots') pat = `<g fill="${f2}"><ellipse cx="36" cy="38" rx="4" ry="3"/><ellipse cx="62" cy="36" rx="4" ry="3"/><ellipse cx="50" cy="33" rx="3" ry="2.5"/><ellipse cx="22" cy="58" rx="3.5" ry="3"/><ellipse cx="78" cy="58" rx="3.5" ry="3"/><ellipse cx="26" cy="72" rx="3" ry="2.5"/><ellipse cx="74" cy="72" rx="3" ry="2.5"/></g>`;
  }
  const eyes = Array.isArray(cat.eye) ? cat.eye : [cat.eye, cat.eye];
  let face = '';
  if (sil) face = `<text x="50" y="70" text-anchor="middle" font-size="26" font-weight="800" fill="#AEB4C0">?</text>`;
  else {
    if (happy) face += `<path d="M30 58 Q36 50 42 58 M58 58 Q64 50 70 58" stroke="${line}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
    else face += `<ellipse cx="36" cy="57" rx="6.5" ry="7.5" fill="${eyes[0]}" stroke="${line}" stroke-width="1.6"/><ellipse cx="64" cy="57" rx="6.5" ry="7.5" fill="${eyes[1]}" stroke="${line}" stroke-width="1.6"/><ellipse cx="36" cy="58" rx="2.6" ry="5" fill="#1E1A18"/><ellipse cx="64" cy="58" rx="2.6" ry="5" fill="#1E1A18"/><circle cx="38.5" cy="54" r="2" fill="#fff"/><circle cx="66.5" cy="54" r="2" fill="#fff"/>`;
    face += `<path d="M46.5 66 L53.5 66 L50 70 Z" fill="#F08AA0" stroke="${line}" stroke-width="1" stroke-linejoin="round"/><path d="M43 72 Q46.5 76 50 71 Q53.5 76 57 72" stroke="${line}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    face += `<ellipse cx="27" cy="68" rx="5" ry="3" fill="#FF9DB0" opacity=".55"/><ellipse cx="73" cy="68" rx="5" ry="3" fill="#FF9DB0" opacity=".55"/>`;
    face += `<path d="M8 64 L24 66 M9 72 L24 70 M92 64 L76 66 M91 72 L76 70" stroke="${line}" stroke-width="1.3" opacity=".55" stroke-linecap="round"/>`;
  }
  let acc = '';
  if (!sil) {
    if (cat.acc === 'crown') acc = `<path d="M32 30 L34 12 L42 22 L50 8 L58 22 L66 12 L68 30 Z" fill="#FFD43B" stroke="#B8860B" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="22" r="3" fill="#FF6B8A"/>`;
    if (cat.acc === 'wizard') acc = `<path d="M26 32 Q50 24 74 32 L56 2 Q52 -2 48 4 Z" fill="#5B4BC4" stroke="#2E2470" stroke-width="2" stroke-linejoin="round"/><path d="M22 33 Q50 22 78 33 Q50 40 22 33 Z" fill="#7A6AE0" stroke="#2E2470" stroke-width="2"/><path d="M52 12 l2 4 4 .5 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 -.5z" fill="#FFD43B"/>`;
    if (cat.acc === 'helmet') acc = `<ellipse cx="50" cy="56" rx="45" ry="43" fill="#BDE4FF" opacity=".28" stroke="#7FB8E6" stroke-width="2.5"/><path d="M22 28 Q30 18 40 16" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>`;
    if (cat.acc === 'flower') acc = `<g transform="translate(70 28)"><circle r="5" cx="0" cy="-6" fill="#FFB7CC"/><circle r="5" cx="6" cy="-1" fill="#FFB7CC"/><circle r="5" cx="4" cy="6" fill="#FFB7CC"/><circle r="5" cx="-4" cy="6" fill="#FFB7CC"/><circle r="5" cx="-6" cy="-1" fill="#FFB7CC"/><circle r="3" fill="#FFE066"/></g>`;
    if (cat.acc === 'scarf') acc = `<path d="M18 80 Q50 96 82 80 L84 88 Q50 104 16 88 Z" fill="#E5484D" stroke="#9E2A2E" stroke-width="2" stroke-linejoin="round"/><path d="M66 90 L70 100 L78 98 L72 88 Z" fill="#E5484D" stroke="#9E2A2E" stroke-width="2"/>`;
  }
  return `<svg viewBox="0 -4 100 108" class="cat-svg" aria-hidden="true"><defs><clipPath id="${id}">${head}/></clipPath></defs>${ears}${head} fill="${fur}" stroke="${line}" stroke-width="2.4"/><g clip-path="url(#${id})">${pat}</g>${head} fill="none" stroke="${line}" stroke-width="2.4"/>${face}${acc}</svg>`;
}
