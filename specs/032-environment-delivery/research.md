# 기술 조사와 결정

## 운영 보존과 별도 앱

**결정**: 기존 앱·연결을 유지하고 Dev Bundle만 추가한다. EAS 환경은 운영 production,
개발 preview를 명시한다. store 프로필의 기본 환경에 의존하지 않는다.
**이유**: 기존 앱 식별자를 바꾸지 않고 동시 설치와 설정 분리가 가능하다.
**대안**: 기존 앱의 Firebase 이동이나 EAS 프로젝트 추가는 불필요하다.
[Expo variants](https://docs.expo.dev/build-reference/variants/),
[EAS 환경](https://docs.expo.dev/eas/environment-variables/usage/).

## 정적 산출물과 라우팅

**결정**: 웹 SPA 유지, 어드민 Start SPA 전환 후 두 플랫폼 산출물을 검증한다.
**이유**: 현재 어드민은 서버 기능 사용 여부와 별개로 Start+Nitro 서버 빌드다.
Start SPA 기본 shell은 `/_shell.html`, Cloudflare SPA fallback은 `/index.html`이므로 출력/라우팅을
일치시켜야 한다. 고정 버전의 옵션과 산출물은 3단계 실제 빌드로 확인한다.
**대안**: SSR Worker나 다른 라우터 도입은 이번 화면 요구에 필요하지 않다.
[Start SPA](https://tanstack.com/start/latest/docs/framework/react/guide/spa-mode),
[Workers SPA](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/).

## 설정·API·캐시

**결정**: Doppler allowlist로 앱별 공개 값만 전달하고 모바일은 EAS 동기화 후 검증한다.
**이유**: EAS Update는 선택 환경의 변수를 사용한다. env:push만으로 삭제된 키 정리를 보장하지
않으므로 관리 대상 키를 따로 검증한다. API 생성 기본 URL 대신 앱 초기화에서 주입한다.
Turbo는 프레임워크 변수를 자동 추론하지만 새 비접두사 입력은 task의 env에 명시해야 한다.
**대안**: 전체 secret export, 생성 코드 수정, Worker runtime 변수만 변경하는 방법은 제외한다.
[Doppler Actions](https://docs.doppler.com/docs/github-actions),
[EAS CLI](https://docs.expo.dev/eas/cli/),
[Turbo 환경](https://turborepo.com/docs/crafting-your-repository/using-environment-variables).

## PR Preview

**결정**: 개발 설정으로 빌드한 정적 자산을 Workers Preview로 배포하고 종료 시 삭제한다.
**이유**: Preview 설정은 운영 설정을 자동 상속하지 않으므로 자산·fallback·빌드 입력을 명시한다.
**대안**: Vercel Preview 유지는 확정 요구와 다르며 개발 주소만 바꾸면 API 번들은 바뀌지 않는다.
[Preview 설정](https://developers.cloudflare.com/workers/previews/configuration/),
[Actions 예시](https://developers.cloudflare.com/workers/previews/examples/).

## 네이티브 호환성과 제출

**결정**: 앱 환경과 배포 형태를 분리하고 TestFlight는 모두 plist 필수·APNs production으로 검증한다.
**이유**: 현재 검사는 프로필 이름 testflight에만 묶여 있다. native-snapshot은 eas.build 전체를
hash하므로 Dev 프로필 추가도 버전 정책에 영향을 준다. 비교 기준을 variant별로 설계하고 최초 전환을
회귀 검사한다. 버전 정책을 우회하지 않으며 구버전 운영 runtime의 OTA 가능 여부를 구분한다.
**대안**: 빌드 오류 시 OTA 전환, 모든 환경을 같은 기준선으로 비교하는 방식은 허용하지 않는다.
[EAS local build](https://docs.expo.dev/build-reference/local-builds/),
[iOS 제출](https://docs.expo.dev/submit/ios/).

Dev는 내부 TestFlight만 사용한다. 업로드와 Apple 처리·설치 가능 상태는 별도 확인한다.
기존 공개 앱은 연결을 유지하므로 이 작업 자체로 새 바이너리 제출을 만들지 않는다.
[Apple 내부 테스터](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/).

설계와 별개인 계정 권한·등록·현재 배포 기준선은 [준비 상태](readiness.md)에 증거와 함께 남긴다.
외부 미확인을 기술 조사 완료로 대체하지 않는다.
