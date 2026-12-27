# 스토어 자료 규격 점검 결과

이 파일은 `node tools/store-check.mjs --write`가 만들어요. 손으로 고치지 않아요.

- 점검한 버전: v0.6.1
- 결과: 점검 30개 중 안 맞음 0개
- 상태: 파일이 규격에 맞는지만 본 것이에요. Play Console에 올리거나 제출한 것은 없어요.

| 항목 | 규격 | 지금 | 결과 |
|---|---|---|---|
| icon-512.png | 512×512 | 512×512 | 맞음 |
| icon-512.png | 32비트 PNG | 32비트 PNG(RGBA) | 맞음 |
| icon-512.png | 1024KB 이하 | 256KB | 맞음 |
| icon-512.png | 앱 아이콘(www/icons/icon-512.png)과 같은 파일 | 같음 | 맞음 |
| feature-1024x500.png | 1024×500 | 1024×500 | 맞음 |
| feature-1024x500.png | 24비트 PNG, 알파 없음 | 24비트 PNG(RGB) | 맞음 |
| feature-1024x500.png | 15MB 이하 | 337KB | 맞음 |
| screenshots/ | 2~8장 | 6장 | 맞음 |
| screenshots/1-home.png | 한 변 320~3840px, 긴 변 ≤ 짧은 변×2 | 1080×1920 (9:16) | 맞음 |
| screenshots/1-home.png | 24비트 PNG, 알파 없음 | 24비트 PNG(RGB) | 맞음 |
| screenshots/1-home.png | 8MB 이하 | 533KB | 맞음 |
| screenshots/2-play.png | 한 변 320~3840px, 긴 변 ≤ 짧은 변×2 | 1080×1920 (9:16) | 맞음 |
| screenshots/2-play.png | 24비트 PNG, 알파 없음 | 24비트 PNG(RGB) | 맞음 |
| screenshots/2-play.png | 8MB 이하 | 530KB | 맞음 |
| screenshots/3-hint.png | 한 변 320~3840px, 긴 변 ≤ 짧은 변×2 | 1080×1920 (9:16) | 맞음 |
| screenshots/3-hint.png | 24비트 PNG, 알파 없음 | 24비트 PNG(RGB) | 맞음 |
| screenshots/3-hint.png | 8MB 이하 | 568KB | 맞음 |
| screenshots/4-clear.png | 한 변 320~3840px, 긴 변 ≤ 짧은 변×2 | 1080×1920 (9:16) | 맞음 |
| screenshots/4-clear.png | 24비트 PNG, 알파 없음 | 24비트 PNG(RGB) | 맞음 |
| screenshots/4-clear.png | 8MB 이하 | 356KB | 맞음 |
| screenshots/5-stages.png | 한 변 320~3840px, 긴 변 ≤ 짧은 변×2 | 1080×1920 (9:16) | 맞음 |
| screenshots/5-stages.png | 24비트 PNG, 알파 없음 | 24비트 PNG(RGB) | 맞음 |
| screenshots/5-stages.png | 8MB 이하 | 313KB | 맞음 |
| screenshots/6-dex.png | 한 변 320~3840px, 긴 변 ≤ 짧은 변×2 | 1080×1920 (9:16) | 맞음 |
| screenshots/6-dex.png | 24비트 PNG, 알파 없음 | 24비트 PNG(RGB) | 맞음 |
| screenshots/6-dex.png | 8MB 이하 | 500KB | 맞음 |
| screenshots/ | 모두 같은 크기(세로 9:16 권장) | 1080×1920 | 맞음 |
| icon-512.png | 참고: 투명한 곳 | 있음(가장 낮은 알파 0) | 참고 |
| 앱 이름 | 30자 이하 | 18자 (남은 자리 12자) | 맞음 |
| 짧은 설명 | 80자 이하 | 48자 (남은 자리 32자) | 맞음 |
| 자세한 설명 | 4000자 이하 | 439자 (남은 자리 3561자) | 맞음 |

규격: 아이콘 512×512 32비트 PNG 1024KB 이하 / 대표 이미지 1024×500, JPEG 또는 24비트 PNG(알파 없음) / 스크린샷 2~8장, JPEG 또는 24비트 PNG(알파 없음), 한 변 320~3840px, 긴 변이 짧은 변의 2배 이하, 장당 8MB 이하 / 앱 이름 30자, 짧은 설명 80자, 자세한 설명 4000자.
