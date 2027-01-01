# 이지웅이 누를 순서 (냥자리)

2027-01-01 09:15 고침. 위에서부터 차례로 해요. 비밀번호·키 값은 이 문서에도 저장소에도 적지 않아요.
지금 상태: 준비물은 **준비됨**, Play Console에 올린 것(**제출됨**)과 통과한 앱 항목(**승인됨**)은 없어요. 앱도 아직 만들지 않았어요.

## 끝난 것

- 본인 확인: 승인됨 (2026-12-31)
- 전화번호 인증: 승인됨 (2027-01-01 08:45, 전화번호 두 개 모두 '전화번호 확인됨'). '앱 만들기'가 열려 있어요
- 공개 연락 이메일 `ljw1235@gmail.com`, 운영자 이름 `smartbear`: 확정하고 문서와 개인정보 처리방침에 넣었어요 (`store/BLANKS.md`)

## 할 일

| # | 할 일 | 어디서 | 쓰는 것 |
|:-:|---|---|---|
| 1 | `setup-upload-keys.cmd` 두 번 누르기. 업로드 키 → Secrets 4개 → 서명 빌드 → AAB 내려받기까지 한 번에 해요 | `C:\Users\misop\play-release\setup-upload-keys.cmd` | 비밀번호 한 번 직접 입력 |
| 2 | 패키지 이름 마지막 확인: `com.leejiwoong.nyangjari` | 머릿속 | `store/SUBMIT.md` 3절 |
| 3 | 앱 만들기 (이때 패키지 이름이 굳어요) | Play Console → 앱 만들기 | 아래 '앱 만들기 양식' |
| 4 | 앱 콘텐츠 선언: 개인정보처리방침, 앱 액세스, 광고(없음), 콘텐츠 등급, 타겟층(13세 이상), 데이터 보안 | Play Console → 정책 → 앱 콘텐츠 | `store/CONSOLE.md` 4절 |
| 5 | 스토어 등록정보: 이름, 설명, 아이콘, 대표 이미지, 스크린샷 6장, 카테고리, 연락 이메일 | Play Console → 사용자 늘리기 → 앱 정보 | `store/LISTING.md` 1~3절, `store/CONSOLE.md` 2~3절, `store/` 그림 |
| 6 | 내부 테스트에 AAB 올리기, 내 폰에 설치해 보기 | 테스트 및 출시 → 테스트 → 내부 테스트 | `C:\Users\misop\play-release\aab\nyang-jari\` 안의 `.aab` |
| 7 | 비공개 테스트 만들기: 국가 대한민국, 테스터 이메일 목록, 같은 AAB → 검토 보내기 | 테스트 및 출시 → 테스트 → 비공개 테스트 | `store/testers/README.md` |
| 8 | 테스터 12명 이상이 참여한 채로 14일 연속 유지 | 카카오톡·문자 | `store/testers/RECRUIT.md`, `TESTER-GUIDE.md` |
| 9 | 프로덕션 액세스 신청 (질문 세 묶음) | Play Console 대시보드 | `store/testers/README.md` 5절 |
| 10 | 승인 뒤 프로덕션 출시 → 국가 대한민국 → 검토 보내기 (마지막 제출) | 테스트 및 출시 → 프로덕션 | 7번의 AAB 또는 새 빌드 |

## 앱 만들기 양식 (3번)

| 칸 | 넣을 값 |
|---|---|
| 앱 이름 (30자) | `냥자리 - 고양이 자리 찾기 퍼즐` |
| 패키지 이름 | `com.leejiwoong.nyangjari` → '사용 가능 여부 확인' 누르기 (2027-01-01에 '사용 가능한 패키지 이름'으로 나왔어요) |
| 기본 언어 | 처음에 `영어(미국)`으로 보여요. **`한국어`로 바꿔요** |
| 앱 또는 게임 | 게임 |
| 유료 또는 무료 | 무료 |
| 선언 세 개 | `개발자 프로그램 정책`, `Play 앱 서명 서비스 약관`, `미국 수출법`. 직접 읽고 체크해요 |

## 줄마다 한두 줄 설명

1. 키는 `C:\Users\misop\play-upload-keys`에 생겨요(PKCS12, 별칭 `upload`). 이 폴더와 비밀번호를 따로 안전하게 보관해요. 결과 요약은 `upload-keys-result.txt`에 적혀요. 지금 이 저장소의 Secrets는 0/4예요.
2. 패키지 이름은 첫 AAB를 올릴 때가 아니라 **앱을 만들 때** 굳어요. 만든 뒤에는 못 바꿔요. 바꾸고 싶으면 1번 전에 말해 주세요. 안드로이드 설정을 고치고 다시 빌드해야 해요.
3. 무료로 내면 나중에 유료로 바꿀 수 없어요.
4. 표에 '보수적 선택', '추정'이라고 적힌 답은 화면의 설명을 읽고 한 번 더 판단해 주세요.
5. 태블릿 스크린샷은 넣지 않아요(첫 출시는 폰만). 연락 이메일은 `ljw1235@gmail.com`이에요.
6. 내부 테스트는 선언을 다 채우기 전에도 올릴 수 있어요.
7. 비공개 테스트는 4~5번(앱 설정)을 다 끝내야 열려요. Google 검토가 한 번 있어요.
8. 14일은 12명째가 참여한 날부터 세요. 중간에 나갔다 들어오면 그 사람은 다시 세요. 15명쯤 모아 두면 안전해요.
9. 검토는 보통 7일 안에 끝난다고 적혀 있어요. 테스터가 12명보다 적거나 사용 흔적이 적으면 테스트를 더 하라고 할 수 있어요.
10. 이 버튼이 실제 출시예요. 누르기 전에 `store/SUBMIT.md` 점검표를 한 번 더 봐요.

## 1번 도구가 안 될 때 손으로 하는 길

- Secrets 이름 확인(값은 다시 보이지 않아요): https://github.com/leejiwoong/nyang-jari/settings/secrets/actions
  `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
- 서명 빌드: https://github.com/leejiwoong/nyang-jari/actions/workflows/store-build.yml → Run workflow → 브랜치 **`store-api36`**. `main`으로 돌리면 첫 단계에서 멈춰요. 끝난 실행을 'Re-run'하지 말고 매번 새로 돌려요(버전 번호가 커져야 해요).
- AAB 받기: 끝난 실행 화면 아래 Artifacts의 `nyang-jari-aab` (14일 보관). 안에 `nyang-jari-v0.6.1-build.<번호>.aab`가 있어요. 요약 칸의 '업로드 키 지문'도 확인해요.
- 도구 옵션: `-CheckOnly`(확인만), `-FetchOnly`(AAB만 다시 받기), `-Games nyang-jari`(이 게임만)

## 아직 이지웅이 정할 것

- 패키지 이름 `com.leejiwoong.nyangjari` 확정 (2번)
- 코랄 버튼 색: 추천은 'v0.6.1 그대로 출시, A안(3:1)은 v0.6.2에 넣기'예요 (`store/CONTRAST.md`)
