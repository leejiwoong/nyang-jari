# 서명과 스토어 빌드

## 1. 브랜치 두 개

| 브랜치 | 용도 | 안드로이드 설정 | 결과물 |
|---|---|---|---|
| `main` | 웹(GitHub Pages)과 QR 시험용 APK | Capacitor 6, targetSdk 34, 저장소에 있는 디버그 키 | Releases의 `nyang-jari.apk` |
| `store-api36` | Play 스토어 제출용 | Capacitor 8, targetSdk 36, minSdk 24, 업로드 키 서명 | AAB (`nyang-jari-<버전>.aab`) |

- Play는 2026-08-31부터 새 앱과 업데이트에 targetSdk 36(Android 16) 이상을 요구합니다. 그래서 제출용은 `store-api36`에서 만듭니다. (2027-01-01 다시 확인: https://support.google.com/googleplay/android-developer/answer/11926878 표에 새 앱 = Android 16 (API 36), 2026-08-31부터. 더 높은 요구는 아직 적혀 있지 않습니다.)
- 게임 내용은 `main`에서만 고치고, `store-api36`은 `main`을 병합만 합니다.
- versionCode는 워크플로 실행 번호(GITHUB_RUN_NUMBER)라 빌드마다 자동으로 커집니다. versionName은 `package.json`의 version입니다.
- 실행 번호는 워크플로 파일마다 따로 셉니다. Play에 올라가는 것은 `스토어 빌드 (AAB)`가 만든 AAB뿐이라, Play가 보는 versionCode는 이 워크플로의 번호 하나입니다(2027-01-01 기준 4번까지 씀). `APK 빌드`(main)의 번호(12번까지 씀)는 디버그 키로 서명한 시험용 APK에만 들어가고 Play에 올라가지 않습니다.
- 번호가 뒤로 가는 경우는 두 가지뿐입니다. (1) `store-build.yml` 파일 이름을 바꾸거나 지웠다가 다시 만들면 번호가 1부터 다시 시작합니다. **이 파일 이름을 바꾸지 않습니다.** (2) 끝난 실행을 'Re-run'하면 같은 번호가 다시 나옵니다. 이미 올린 번호면 Play가 거절합니다. **항상 'Run workflow'로 새로 돌립니다.**

## 2. 업로드 키 (이지웅이 직접, 한 번만)

키와 비밀번호는 저장소·문서·채팅에 넣지 않습니다. 채집왕에 쓴 업로드 키를 같이 써도 되고 새로 만들어도 됩니다.

**추천: 세 게임 공통 도구 `C:\Users\misop\play-release\setup-upload-keys.cmd`를 이지웅이 두 번 눌러 실행합니다.** 한 번에 아래를 합니다.

1. 업로드 키 세 개를 `C:\Users\misop\play-upload-keys`에 만듭니다(PKCS12, 별칭 `upload`, 비밀번호는 이지웅이 직접 한 번 입력).
2. 게임마다 저장소에 Secrets 네 개를 넣습니다.
3. 서명 빌드를 시작할지 묻습니다(`스토어 빌드 (AAB)`, 브랜치 `store-api36`).
4. 끝나면 `nyang-jari-aab`를 `C:\Users\misop\play-release\aab\nyang-jari\`에 내려받습니다.
5. 비밀이 아닌 요약을 `upload-keys-result.txt`에 적습니다.

옵션: `-CheckOnly`(확인만), `-FetchOnly`(AAB만 다시 받기), `-Games nyang-jari`(이 게임만). 2027-01-01 기준 이 저장소의 Secrets는 0/4입니다. 아래 명령은 도구 없이 손으로 할 때의 방법입니다.

- 키 저장소 형식: JKS와 PKCS12 둘 다 됩니다. 워크플로는 Base64를 풀어 파일로 만들고 `keytool`(Java 21)과 Gradle이 형식을 알아서 읽습니다. 요즘 `keytool`은 확장자가 `.jks`여도 PKCS12로 만듭니다. PKCS12는 키 비밀번호가 저장소 비밀번호와 같으므로 `ANDROID_KEY_PASSWORD`에 같은 값을 넣습니다.
- 별칭: `ANDROID_KEY_ALIAS`에 넣은 이름을 그대로 씁니다. 워크플로가 빌드 전에 그 별칭으로 키가 열리는지 먼저 확인하고, 안 열리면 멈춥니다.

```powershell
# 새로 만들 때 (비밀번호는 물어보면 직접 입력)
keytool -genkeypair -v -keystore nyangjari-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
# GitHub Secret에 넣을 Base64를 클립보드로
[Convert]::ToBase64String([IO.File]::ReadAllBytes("nyangjari-upload.jks")) | Set-Clipboard
```

저장소 Settings → Secrets and variables → Actions 에 네 개를 넣습니다.

| Secret 이름 | 값 |
|---|---|
| `ANDROID_KEYSTORE_B64` | 키 파일의 Base64 |
| `ANDROID_KEYSTORE_PASSWORD` | 키 저장소 비밀번호 |
| `ANDROID_KEY_ALIAS` | 키 별칭 (위 예시는 `upload`) |
| `ANDROID_KEY_PASSWORD` | 키 비밀번호 |

키 파일 원본과 비밀번호는 따로 안전한 곳에 보관합니다. 잃어버리면 Play Console에서 업로드 키 재설정을 요청해야 합니다.

## 3. 워크플로 `스토어 빌드 (AAB)` (`.github/workflows/store-build.yml`)

- 파일은 main과 store-api36에 똑같이 있습니다(2027-01-01). 기본 브랜치(main)에 있어야 Actions 화면에 'Run workflow' 버튼이 보이기 때문입니다. 빌드는 `store-api36`에서만 됩니다. 다른 브랜치로 돌리면 첫 단계 '브랜치 확인'에서 멈춥니다.
- 돌리는 방법 두 가지: (1) Actions → `스토어 빌드 (AAB)` → Run workflow → 브랜치 `store-api36` (2) `store-api36`에 `www/`, `android/`, `package.json`, `package-lock.json`, `capacitor.config.json`, 이 워크플로 파일 중 하나가 바뀐 커밋을 올리기
- 작업(job)은 `build` 하나입니다. 그 안의 단계 `스토어용 AAB 빌드 (업로드 키가 Secrets에 있을 때만)`가 `./gradlew bundleRelease`로 서명된 AAB를 만들고, 단계 `서명된 AAB 붙이기`가 Artifacts에 `nyang-jari-aab`라는 이름으로 붙입니다. 안의 파일 이름은 `nyang-jari-v<버전>-build.<실행 번호>.aab`입니다.
- Gradle 서명 설정(`android/app/build.gradle`의 `signingConfigs.release`)은 환경 변수 `NJ_KEYSTORE_FILE`, `NJ_KEYSTORE_PASSWORD`, `NJ_KEY_ALIAS`, `NJ_KEY_PASSWORD`만 읽습니다. 워크플로가 Secrets를 이 변수로 넘깁니다. 변수가 없으면 release 서명 설정이 비어 있습니다.
- 실행 요약(Summary)에 targetSdk, versionCode, 권한 목록, AAB 크기, 업로드 키 지문(SHA-256)이 나옵니다. 비밀번호는 나오지 않습니다.

- Secrets 네 개가 **있으면**: 업로드 키로 서명한 AAB를 만들고 서명을 확인한 뒤 실행 결과의 Artifacts에 `nyang-jari-<버전>.aab`로 붙입니다(14일 보관). Releases에는 올리지 않습니다.
- Secrets가 **없으면**: 그 자리에서 만든 버리는 임시 키로 AAB 만들기만 연습하고(서명 확인까지), 결과물은 지웁니다. 임시 키 AAB는 Play에 올릴 수 없습니다.
- 두 경우 모두 권한 목록을 검사합니다. INTERNET·VIBRATE 말고 다른 위험 권한(위치·광고 ID·연락처·카메라·마이크 등)이 들어가면 빌드가 멈춥니다.

## 4. Play 앱 서명

'앱 만들기' 양식에서 `Play 앱 서명 서비스 약관`에 동의하고, 첫 AAB를 올릴 때 'Play 앱 서명'을 켠 채로 둡니다(기본값). 패키지 이름은 AAB를 올릴 때가 아니라 앱을 만들 때 굳습니다(`store/SUBMIT.md` 3절). 사용자에게 가는 최종 서명 키는 Google이 보관하고, 위 업로드 키는 올리는 사람 확인용입니다.
