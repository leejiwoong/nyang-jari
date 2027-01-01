# 냥자리 🐱 - 고양이 자리 찾기 논리 퍼즐

색 구역마다 고양이 한 마리씩, 딱 맞는 자리를 찾아 주는 광고 없는 논리 퍼즐입니다.

- 웹으로 하기: https://leejiwoong.github.io/nyang-jari/
- 안드로이드 APK: https://github.com/leejiwoong/nyang-jari/releases/latest/download/nyang-jari.apk

## 규칙

1. 색 구역마다 고양이 **딱 1마리**
2. 가로줄·세로줄마다 고양이 **딱 1마리**
3. 고양이끼리는 **대각선까지 붙으면 안 됨**

조작: 한 번 탭 = ✕ / 두 번 탭·꾹 누르기 = 고양이 놓기 / 끌기 = 여러 칸 ✕. 틀린 자리에 놓으면 하트 -1(3개).

## 참고한 게임과 만든 방식 (REA)

Meowdoku: Brain Puzzle Games(Oakever Games, 1,000만+ 다운로드)의 **공개 스토어 설명과 리뷰만** 보고 게임 구조를 분석했습니다. 코드·그림·소리는 가져오지 않았고 모두 새로 만들었습니다. (이 퍼즐 규칙 자체는 Star Battle/Queens 계열의 오래된 공개 퍼즐 형식입니다.)

| 원작에서 확인한 것 | 냥자리에서 한 것 |
|---|---|
| 색 구역 + 줄 + 대각선 인접 금지 규칙, 두 번 탭 배치, 하트 3개 | 같은 규칙·조작 + 꾹 누르기, 끌어서 여러 칸 ✕, 탭으로 바로 놓기 모드 |
| 리뷰 불만 1: 판 사이 긴 전면 광고 | 광고 없음 |
| 리뷰 불만 2: 힌트가 "여기 고양이" 한 줄뿐, 이유 설명 없음 | 힌트가 사람이 푸는 순서대로 **이유를 문장으로 설명**하고 관련 칸을 색으로 보여 줌 |
| 리뷰 불만 3: 한 번 틀리면 끝이라 되돌리기가 쓸모없음 | 틀린 자리는 하트만 깎이고 판은 계속, 되돌리기는 ✕·고양이 모두 됨 |
| 리뷰 불만 4: 단계 난이도가 들쭉날쭉 | 논리 풀이기로 퍼즐마다 난이도 점수를 매겨 스테이지를 쉬운 순으로 정렬 |
| 리뷰 요청: 최고 기록·판 수·정답률, 모으는 재미 | 기록 화면(크기별 최고 기록·실수 없이 비율·출석 달력), 고양이 도감 24마리 |
| 데일리 퍼즐, 오프라인 | 오늘의 퍼즐(요일별 난이도, 연속 출석 보상), 웹은 서비스 워커로 오프라인 |

## 구조

- `www/js/engine.js` 퍼즐 엔진: 생성기(무작위 정답 → 구역 키우기 → 정답이 둘 이상이면 경계 칸을 옮겨 하나로 만들기), 해답 개수 세기, 사람처럼 푸는 논리 풀이기(힌트·난이도)
- `www/js/levels.js` 스테이지 200개 (`npm run levels`로 다시 만듦)
- `www/js/app.js` 화면·게임 진행, `www/js/cats.js` 고양이 24마리(SVG 코드 그림)
- `android/` Capacitor 6 안드로이드 프로젝트. main에 올리면 GitHub Actions가 APK를 만들어 Releases에 올림
- 검사: `node test/engine-test.mjs 60`, `node test/levels-test.mjs`, 브라우저 점검 3가지(설치된 Chrome 사용): 첫 실행 `node test/smoke.mjs`, 판 가림 `node test/layout.mjs`(화면 6가지 × 판 5×5~9×9에서 힌트 상자·토스트·버튼이 판을 안 가리는지), 화면 `node test/screens.mjs`(밝게·어둡게 모든 화면의 넘침·잘림·44px 미만 버튼·글자 대비)
- 스토어 자료 규격 점검: `node tools/store-check.mjs`(그림 크기·형식·알파·용량, 등록 문구 글자 수. 결과는 `store/CHECK.md`)
- 스토어 출시 준비: `store/SUBMIT.md`(점검표), `store/LISTING.md`, `store/SIGNING.md`, `store/IAP.md`, `store/GUARDIAN.md`, 개인정보 처리방침 `PRIVACY.md`
- 2027-01-01 추가: `store/OWNER-STEPS.md`(이지웅이 누를 순서), `store/CONSOLE.md`(Play Console에 붙여 넣을 값), `store/BLANKS.md`(이메일·운영자 이름을 채운 자리 기록, `tools/fill-blanks.mjs`), `store/testers/`(비공개 테스트 12명·14일 준비물, `tools/testers.mjs`), `store/CONTRAST.md`(버튼 색 대비 점검)

힌트 단계: ① 한 칸만 남은 줄·구역 ② 남은 칸을 모두 막는 칸 ③ 구역이 한 줄에 갇힘/줄이 한 구역에 갇힘 ④ 2개 구역·줄 묶어 보기 ⑤ 3개 이상 묶어 보기 ⑥ 놓아 보면 막히는 칸.
