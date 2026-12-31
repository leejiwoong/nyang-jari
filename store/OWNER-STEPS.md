# 이지웅이 누를 순서 (냥자리)

2027-01-01 만듦. 위에서부터 차례로 해요. 비밀번호·키 값은 이 문서에도 저장소에도 적지 않아요.
지금 상태: 준비물은 **준비됨**, Play Console에 올린 것(**제출됨**)과 통과한 것(**승인됨**)은 없어요.

| # | 할 일 | 어디서 | 쓰는 것 |
|:-:|---|---|---|
| 1 | 전화번호 인증 끝내기 | Play Console (계정 `smartbear`) | 없음 |
| 2 | 공개 연락 이메일·운영자 이름 정하기 → 빈칸 채우기 | PC | `store/BLANKS.md`, `node tools/fill-blanks.mjs` |
| 3 | 업로드 키 만들기 (세 게임 공통 도구를 한 번 실행) | PC, PowerShell | `C:\Users\misop\play-release\setup-upload-keys.ps1` |
| 4 | GitHub Secrets 4개 확인 (3번 도구가 넣어 줘요. 이름만 확인) | https://github.com/leejiwoong/nyang-jari/settings/secrets/actions | `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` |
| 5 | 서명된 AAB 만들기: 워크플로 `스토어 빌드 (AAB)` → Run workflow → 브랜치 **`store-api36`** 고르기 | https://github.com/leejiwoong/nyang-jari/actions/workflows/store-build.yml | 없음 |
| 6 | AAB 받기: 끝난 실행 화면 아래 Artifacts의 `nyang-jari-aab` (zip 안에 `nyang-jari-v0.6.1-build.<번호>.aab`) | 같은 실행 화면 | 요약 칸의 '업로드 키 지문'도 확인 |
| 7 | 패키지 이름 마지막 확인: `com.leejiwoong.nyangjari`. 첫 AAB를 올리면 못 바꿔요 | PC | `store/SUBMIT.md` 3절 |
| 8 | 앱 만들기: 이름, 한국어, 게임, 무료, 선언 두 개는 직접 읽고 체크 | Play Console → 앱 만들기 | `store/CONSOLE.md` 1절 |
| 9 | 앱 콘텐츠 선언: 개인정보처리방침, 앱 액세스, 광고(없음), 콘텐츠 등급, 타겟층(13세 이상), 데이터 보안 | Play Console → 정책 → 앱 콘텐츠 | `store/CONSOLE.md` 4절 |
| 10 | 스토어 등록정보: 이름, 설명, 아이콘, 대표 이미지, 스크린샷 6장, 카테고리, 연락 이메일 | Play Console → 사용자 늘리기 → 앱 정보 | `store/LISTING.md` 1~3절, `store/CONSOLE.md` 2~3절, `store/` 그림 |
| 11 | 내부 테스트에 6번 AAB 올리기 (Play 앱 서명은 켠 채로), 내 폰에 설치해 보기 | 테스트 및 출시 → 테스트 → 내부 테스트 | `store/SIGNING.md` 4절 |
| 12 | 비공개 테스트 만들기: 국가 대한민국, 테스터 이메일 목록 올리기, 같은 AAB로 출시 → 검토 보내기 | 테스트 및 출시 → 테스트 → 비공개 테스트 | `store/testers/README.md`, `emails-for-console.csv` |
| 13 | 테스터 12명 이상이 참여(옵트인)한 채로 14일 연속 유지 | 카카오톡·문자 | `store/testers/RECRUIT.md`, `TESTER-GUIDE.md`, 관리표 |
| 14 | 프로덕션 액세스 신청 (대시보드 → 프로덕션 신청, 질문 세 묶음 답하기) | Play Console 대시보드 | `store/testers/README.md` 5절 |
| 15 | 승인 뒤 프로덕션 출시 만들기 → 국가 대한민국 → 검토 보내기 (마지막 제출) | 테스트 및 출시 → 프로덕션 | 12번에서 쓴 AAB 또는 새 빌드 |

## 줄마다 한두 줄 설명

1. 전화번호 인증이 끝나야 앱을 만들 수 있어요. 본인 확인은 2026-12-31에 통과했어요.
2. 이메일을 먼저 채우면 AAB 안의 방침 사본도 같이 맞아요. `www/privacy.html`을 고쳐 main에 올리면 공개 페이지가 바뀌고, 시험용 APK 릴리스(`v0.6.1-build.<번호>`)가 하나 더 생겨요. 그 뒤 main을 `store-api36`에 합쳐요(Aside에게 시키면 돼요).
3. 키 파일과 비밀번호는 도구가 물어볼 때 직접 넣어요. 키 파일 원본과 비밀번호는 따로 안전한 곳에 보관해요. 저장소 폴더 안에 두지 않아요.
4. 값은 화면에 다시 보이지 않아요. 이름 네 개가 목록에 있는지만 봐요.
5. 'Run workflow' 버튼에서 브랜치를 `store-api36`로 바꿔야 해요. `main`으로 돌리면 첫 단계에서 멈춰요(일부러 막아 뒀어요). 끝난 실행을 'Re-run'하지 말고 매번 'Run workflow'로 새로 돌려요. 그래야 버전 번호(versionCode)가 커져요.
6. Artifacts는 14일 뒤에 지워져요. Secrets가 없으면 `nyang-jari-aab`가 안 생기고 '임시 키 연습'만 돼요.
7. 바꾸고 싶으면 올리기 전에 말해 주세요. 바꾸면 main과 store-api36의 안드로이드 설정 네 군데를 고치고 다시 빌드해야 해요.
8. 무료로 내면 나중에 유료로 바꿀 수 없어요.
9. 표에 '보수적 선택', '추정'이라고 적힌 답은 화면의 설명을 읽고 한 번 더 판단해 주세요.
10. 태블릿 스크린샷은 넣지 않아요(첫 출시는 폰만).
11. 내부 테스트는 선언을 다 채우기 전에도 올릴 수 있어요. 이때 Play가 패키지 이름을 굳혀요.
12. 비공개 테스트는 9~10번(앱 설정)을 다 끝내야 열려요. Google 검토가 한 번 있어요.
13. 14일은 12명째가 참여한 날부터 세요. 중간에 나갔다 들어오면 그 사람은 다시 세요. 15명쯤 모아 두면 안전해요.
14. 검토는 보통 7일 안에 끝난다고 적혀 있어요. 테스터가 12명보다 적거나 사용 흔적이 적으면 테스트를 더 하라고 할 수 있어요.
15. 이 버튼이 실제 출시예요. 누르기 전에 `store/SUBMIT.md` 점검표를 한 번 더 봐요.
