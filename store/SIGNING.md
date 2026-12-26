# 서명과 스토어 빌드

## 1. 브랜치 두 개

| 브랜치 | 용도 | 안드로이드 설정 | 결과물 |
|---|---|---|---|
| `main` | 웹(GitHub Pages)과 QR 시험용 APK | Capacitor 6, targetSdk 34, 저장소에 있는 디버그 키 | Releases의 `nyang-jari.apk` |
| `store-api36` | Play 스토어 제출용 | Capacitor 8, targetSdk 36, minSdk 24, 업로드 키 서명 | AAB (`nyang-jari-<버전>.aab`) |

- Play는 2026-08-31부터 새 앱과 업데이트에 targetSdk 36(Android 16) 이상을 요구합니다. 그래서 제출용은 `store-api36`에서 만듭니다.
- 게임 내용은 `main`에서만 고치고, `store-api36`은 `main`을 병합만 합니다.
- versionCode는 워크플로 실행 번호(GITHUB_RUN_NUMBER)라 빌드마다 자동으로 커집니다. versionName은 `package.json`의 version입니다.

## 2. 업로드 키 (이지웅이 직접, 한 번만)

키와 비밀번호는 저장소·문서·채팅에 넣지 않습니다. 채집왕에 쓴 업로드 키를 같이 써도 되고 새로 만들어도 됩니다.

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

## 3. 워크플로 `스토어 빌드 (AAB)` (`.github/workflows/store-build.yml`, store-api36 브랜치)

- Secrets 네 개가 **있으면**: 업로드 키로 서명한 AAB를 만들고 서명을 확인한 뒤 실행 결과의 Artifacts에 `nyang-jari-<버전>.aab`로 붙입니다(14일 보관). Releases에는 올리지 않습니다.
- Secrets가 **없으면**: 그 자리에서 만든 버리는 임시 키로 AAB 만들기만 연습하고(서명 확인까지), 결과물은 지웁니다. 임시 키 AAB는 Play에 올릴 수 없습니다.
- 두 경우 모두 권한 목록을 검사합니다. INTERNET·VIBRATE 말고 다른 위험 권한(위치·광고 ID·연락처·카메라·마이크 등)이 들어가면 빌드가 멈춥니다.

## 4. Play 앱 서명

Play Console에 첫 AAB를 올릴 때 'Play 앱 서명'을 켭니다(기본값). 사용자에게 가는 최종 서명 키는 Google이 보관하고, 위 업로드 키는 올리는 사람 확인용입니다.
