# 오류 수집·환경·배포 계약

## 환경과 설정

조직은 `yapp-0k`, 프로젝트는 `yapp-plus-admin`·`yapp-plus-web`·`yapp-plus-mobile`이다.
DSN·토큰 실제 값은 문서에 기록하지 않는다. SDK 인증과 CI 업로드 토큰은 별도다.

| 대상                        | 활성화와 환경              | 공개 설정                           |
| --------------------------- | -------------------------- | ----------------------------------- |
| Cloudflare 개발 웹·관리자   | enabled / development      | 앱별 DSN·release                    |
| Vercel 운영 웹·관리자       | enabled / production       | 앱별 DSN·release                    |
| YAPP+ Dev / testflight-dev  | release 실행 / development | 모바일 DSN·dev variant              |
| 운영 iOS / testflight       | release 실행 / production  | 모바일 DSN·production variant       |
| PR Preview·로컬·자동 테스트 | disabled                   | 설정 불필요·필수 검사와 업로드 생략 |

웹·관리자 빌드는 VITE_SENTRY_ENABLED, VITE_SENTRY_ENVIRONMENT, VITE_SENTRY_RELEASE와
앱별 VITE_SENTRY_WEB_DSN·VITE_SENTRY_ADMIN_DSN을 사용한다. enabled는 기본 false이며
활성화 시 true 값과 정확한 두 환경 값·유효한 HTTPS DSN·release를 검증한다.
서버는 SENTRY_ENABLED·SENTRY_ENVIRONMENT·SENTRY_RELEASE·SENTRY_ADMIN_DSN을 사용한다.
Cloudflare는 runtime binding에서 읽고 Vercel은 서버 런타임 환경에서 읽는다.
두 서버에 DSN·환경·릴리스를 실제로 제공하고 빌드 변수만 주입한 것으로 완료 처리하지 않는다.

모바일 DSN은 EXPO_PUBLIC_SENTRY_DSN으로 전달하고 환경은 공개 APP_VARIANT 계약에서 결정한다.
SHA는 EXPO_PUBLIC_SENTRY_GIT_SHA로 JS에 주입하며 app.config.extra·네이티브 plugin 설정에 넣지 않는다.
기본 `__DEV__` 실행은 비활성화하고 실제 앱 검증 시에만 명시적 임시 설정을 사용한다.
모바일 DSN·variant는 IPA·OTA에 동일하게 공급한다. EAS preview는 PR Preview와 무관하다.

Doppler dev/prd의 앱별 DSN을 배포별로 선택한다. 업로드에는 SENTRY_ORG·SENTRY_PROJECT·
SENTRY_AUTH_TOKEN만 필요한 단계에 전달한다. 모바일 공개 env template의 허용 목록에 토큰은 넣지 않는다.
SENTRY_AUTH_TOKEN은 client prefix·Expo extra·캐시 키·배포 runtime binding에 넣지 않는다.
Turbo에는 활성화 여부·공개 DSN·환경·release·preset을 입력으로 선언하고 업로드는 캐시와 분리한다.

## 보고 허용 데이터

허용: 예외 유형·정제한 메시지·코드 스택, 앱·환경·release·실행 영역, 정적 오류 코드·HTTP 상태,
정규화 경로, iOS 버전·빌드·variant·runtime·update ID, SDK 기본 비식별 기기·OS 정보.

제외: user 객체·IP 추론, 쿠키·헤더·본문, Query/Mutation key·variables·응답 객체, 원본 브리지 메시지,
console/DOM text breadcrumb, 사진·위치·푸시/설치 토큰·이름·이메일·계좌·로그인 자격.
URL은 허용 origin과 경로 template만 남기고 query/hash·동적 ID를 제거한다. 네트워크·탐색 breadcrumb도 동일하다.
SDK sendDefaultPii=false만으로 충족하지 않으며 beforeSend·beforeBreadcrumb와 해당 SDK의 수집 옵션을 적용한다.
네이티브 자동 크래시·스코프·breadcrumb도 JS 필터만으로 보호된 것으로 간주하지 않는다.
자유 형식 문자열은 토큰·이메일 등 정제 후에도 보장하기 어려우면 정적 메시지로 교체하고 스택을 유지한다.

## 실패와 게시 순서

- 설정 오류·업로드 실패: 수집 대상 배포를 실패시키고 새 버전 게시를 실행하지 않는다.
- PR Preview: Sentry 관련 환경 변수·토큰이 없어도 기존 build/deploy가 성공해야 한다.
- 런타임 전송 오류: 기존 화면·인증·HTTP 응답을 변경하지 않는다.
- OTA: export → 대응 bundle/map 업로드 → 동일 dist를 skip-bundler로 게시한다.
- Native: SDK 추가에 따라 앱 버전을 증가시키고 fingerprint policy를 유지한다.
- 일회성 SHA·CI ID·토큰 변경으로 native fingerprint가 바뀌면 게시 전에 원인을 해결한다.
- API·브리지 공개 계약과 기존 배포 trigger·채널·식별자는 변경하지 않는다.
