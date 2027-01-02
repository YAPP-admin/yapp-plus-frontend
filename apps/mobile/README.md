# iOS WebView 셸과 EAS 빌드

`apps/mobile`은 YAPP+의 iOS Expo/React Native WebView 셸이다. Android 앱은 별도 Native
프로젝트에서 관리하며, 이 앱은 Android 빌드나 배포를 구성하지 않는다.

## 확정 식별자

| 설정                     | 값                                     |
| ------------------------ | -------------------------------------- |
| 앱 표시 이름             | `YAPP+`                                |
| Expo owner / slug        | `yapp-plus-official` / `yapp-plus`     |
| iOS Bundle ID            | `org.yapp.yappplus`                    |
| EAS Project ID           | `e34d595c-d553-4007-ac7c-8e85d6549e44` |
| App Store Connect App ID | `6830536097`                           |
| WebView 운영 URL         | `https://yapp-plus-web.vercel.app`     |

`app.config.ts`는 iOS Bundle ID, Apple Sign In capability, EAS project ID와 Google iOS URL
scheme를 단일 기준으로 관리한다. Google과 Apple 인증은 네이티브 모듈을 사용하므로 Expo Go가
아닌 development build 또는 TestFlight 빌드에서 확인한다.

Firebase Cloud Messaging은 React Native Firebase의 `app`·`messaging`·`installations` 패키지를
같은 버전으로 사용한다. `GoogleService-Info.plist`는 저장소에 넣지 않으며,
`FIREBASE_IOS_GOOGLE_SERVICES_FILE`에 해당 파일의 절대 경로를 제공한다. EAS에서는 같은 이름의
file 환경 변수로 설정한다. TestFlight 빌드는 이 값이 없거나 파일이 없으면 시작하지 않는다.
Firebase 프로젝트의 iOS 앱 Bundle ID는 반드시 `org.yapp.yappplus`와 일치해야 한다.

FCM 수신에는 Apple Developer의 Push Notifications capability와 APNs 인증 키를 Firebase 프로젝트에
등록해야 한다. 앱 설정은 development 빌드에 `aps-environment=development`, TestFlight에
`aps-environment=production`을 적용한다. 인증 완료·복원·FCM 토큰 변경·앱 복귀 시 저장된 선택과
OS 권한을 확인해 서버 등록을 동기화한다. ON인 설치에서 미결정 권한만 요청하고, OFF 또는
권한 차단이면 등록을 해제한다. Firebase 설정 파일이 없는 로컬 개발 빌드는 알림 기능을 지원하지 않는다.

## 알림 기능의 TestFlight 통합 검증

실제 FCM 검증은 TestFlight의 실기기에서 진행한다. 현재 ARM64 시뮬레이터에서 확인된
messaging/unregistered 실패는 ON 등록·실제 수신 성공으로 간주하지 않는다.
수신·탭의 자동 테스트와 모의 푸시는 Firebase→APNs→실기기 전체 경로의 검증을 대신하지 않는다.

TestFlight에 올리기 전에 다음 조합을 확인한다.

- 네이티브 빌드: Firebase SDK, Push Notifications entitlement, firebase.json의
  banner/list 설정이 포함된 검증 SHA와 앱 버전·빌드 번호·runtime.
- 웹 배포: 네이티브가 로드하는 MOBILE_WEB_URL에 7-C의 탐색·목록 갱신 코드가 포함된 SHA.
  현재 testflight 프로필은 운영 웹 URL을 사용하므로 로컬 웹 변경만으로는 검증할 수 없다.
- 서버·Firebase 환경: 웹 API가 사용하는 서버와 Firebase 설정 파일·서버 발송 프로젝트가
  일치해야 한다. dev에서 받은 plist를 운영 서버 조합에 그대로 사용하지 않는다.
- APNs: Firebase 프로젝트의 Apple 인증 연결과 production entitlement를 확인한다.
  APNs의 production/sandbox 구분은 Firebase의 dev/운영 프로젝트 구분과 별개다.
- 대상: 승인된 테스트 계정·설치 기기에 한정한다. 토큰·FID·개인 정보는 로그나 문서에 남기지 않는다.

firebase.json과 네이티브 SDK 변경은 EAS Update만으로 반영되지 않는다. 기존 설치본에
호환되지 않는 JS를 보내지 않도록 runtime을 구분하고 새 빌드를 설치한다. 빌드·업로드·시험
발송은 실제 실행 대상과 승인 범위를 확인한 뒤 진행한다.

검증 순서는 로그인 → 알림 ON·권한 허용 → 앱 실행 중/백그라운드/종료 상태의
공지·일반 푸시 → 화면 이동·뒤로가기 → OFF·권한 차단·계정 전환이다.
상세 시나리오와 실행 기록 양식은
[알림 검증 안내](../../specs/023-member-notifications/quickstart.md#testflight-실행-기록)를 따른다.
실패 시 웹 이전 배포, 동일 runtime의 이전 JS, 네이티브 수정 빌드를 구분해 복구하며
기기 등록 또는 발송 환경 문제는 서버·Firebase 측에서도 별도로 확인한다.

## 빌드 프로필

| 프로필                  | 용도                                        | 설치 대상                    |
| ----------------------- | ------------------------------------------- | ---------------------------- |
| `development`           | 네이티브 인증 개발·디버깅                   | 등록된 실제 기기용 내부 배포 |
| `development-simulator` | UI와 WebView 기본 동작 확인                 | iOS Simulator                |
| `testflight`            | App Store Connect 업로드 및 TestFlight 검증 | TestFlight                   |

세 프로필 모두 `https://yapp-plus-web.vercel.app`을 WebView URL로 사용한다. 이 값은 공개 URL이며
`eas.json`에서 빌드 시점에 명시한다. 로컬 Metro 개발에서는 `MOBILE_WEB_URL`을 HTTPS 주소로
지정하거나, 지정하지 않으면 기존처럼 iOS Simulator의 `localhost:3000`을 사용한다.

## Dev TestFlight

`testflight-dev`는 `YAPP+ Dev` / `org.yapp.yappplus.dev` / ASC `6840679190` 전용이다.
기존 운영 프로필을 상속하지 않으며 `APP_VARIANT=dev`, OTA 채널 `dev`, EAS 환경 `preview`,
APNs `production`을 사용한다. Dev runtime은 `fingerprint` 정책으로 Expo가 네이티브 구성에서
자동 계산한다. 운영도 `fingerprint` 정책으로 호환성을 구분하며 사용자 표시 버전은 출시 단위로 정한다.
Dev 네이티브 변경에는 새 IPA가 필요하며, 기존 appVersion 기반 Dev 앱도 새 빌드를 설치해야 한다.
빌드와 OTA에 같은 환경 설정을 전달해야 하며 네이티브 빌드·제출은 수동으로 유지한다.

수동 `Mobile TestFlight manual` workflow에서 `profile=testflight-dev`를 선택한다.
Doppler `yapp-plus/dev`에 `API_BASE_URL`, `MOBILE_WEB_URL`, `GOOGLE_IOS_CLIENT_ID`,
`GOOGLE_WEB_CLIENT_ID`, `FIREBASE_IOS_GOOGLE_SERVICES_PLIST`가 필요하다. Dev의 누락 값을
운영 OAuth·API로 대체하지 않는다. plist는 Firebase `yappplus-prod`의 Dev Bundle ID와 일치해야 한다.
수동 Dev 빌드는 공개 API·웹뷰·OAuth 값과 APP_VARIANT·APNS_ENVIRONMENT를 EAS `preview`에
동기화한 뒤 같은 값으로 빌드한다. 공개 설정 파일은 Doppler `--mount-template`으로 제공하고
동기화와 빌드는 Node `--env-file`로 같은 파일을 읽는다. plist와 토큰은 동기화하지 않는다. 후속 OTA도 동일한 공개
설정과 plist 입력으로 지문을 계산해야 한다. 제출 시에도 같은 프로필과 빌드 실행 ID·회차를 선택한다.

fingerprint 정책으로 만든 새 Dev IPA를 설치한 뒤, 같은 수동 workflow에서
`profile=testflight-dev`, `operation=update`를 선택해 OTA 수신을 검증한다. 빌드 실행 ID는
입력하지 않는다. 실행 시점 main의 CI 성공과 지정 IPA의 runtime 호환성을 확인한 뒤 EAS `preview` 설정으로 `dev` 채널에 게시하며 운영 프로필의
update는 거부한다. 새 네이티브 구성이 포함되면 기존 앱은 해당 OTA를 받지 않으므로 새 IPA가 필요하다.
게시 성공과 기기 수신은 별도로 확인한다.

`ci.yml`의 기존 `mobile-impact` 결과를 재사용한다. main push에서 모바일 영향이 있고
`mobile-impact`·`verify`가 성공하면 `mobile-dev-update.yml`을 호출한다. PR과 CI 수동 실행은
자동 OTA를 게시하지 않는다. 실기기 검증과 별개로 활성화되며 main 반영 후 적용된다.
수동·자동은 동일 게시 절차를 사용하고 자동 실행만 최신 main을 확인한다.
마지막 OTA 조회와 배포 쪽 중복 Turbo 감지는 하지 않는다. 이번 push만 비교하므로 이전 게시
실패분을 다음 웹 전용 변경에서 자동 재시도하지 않는다. 실패 실행을 재실행하거나 최신 main에서
`Mobile TestFlight manual`의 Dev update를 실행한다. Doppler만 변경한 경우에도 수동 update를 사용한다.
최신 main 조회·동기화 실패는 게시를 중단한다. 게시 성공과 기기 수신 검증은 구분한다.
빌드·제출은 자동화하지 않는다. 중단하려면 CI의 Dev OTA job 조건을 비활성화하고, 동일 runtime의
이전 OTA 또는 수정 IPA로 복구한다.
준비 항목과 운영 버전 유지 절차는 [Dev 설정 계획](../../specs/032-environment-delivery/dev-mobile-config.md)을 따른다.

## 개발용 시작 계측 기록

기존 시작 계측의 구간과 상태를 로컬에서 확인할 때만 Dev 개발 빌드에
`EXPO_PUBLIC_PERF_TEST=true`를 설정한다. `APP_VARIANT=dev`, 개발 빌드의 `__DEV__`, 진단 옵션이 모두
참일 때만 활성화하며, 일반 개발 및 운영 빌드에서는 파일을 기록하지 않는다. 환경 변수는 공개 설정이므로
비밀번호나 토큰을 넣지 않는다. 기존 Dev API·웹 설정을 준비한 뒤 로컬 Metro를 시작할 때 다음처럼 지정한다.

```sh
mise exec -- doppler run --project yapp-plus --config dev \
  --only-secrets API_BASE_URL,MOBILE_WEB_URL,GOOGLE_IOS_CLIENT_ID,GOOGLE_WEB_CLIENT_ID \
  -- env APP_VARIANT=dev EXPO_PUBLIC_PERF_TEST=true \
  pnpm --filter @yapp-plus/mobile exec expo start --dev-client --localhost
```

시작 관찰이 끝나면 앱의 캐시 디렉터리에 `yapp-startup-measurement.json`을 기록한다. 측정 구간 이름,
경과 시간, 시도 유형, 단계와 상태만 포함하고 URL·인증 정보는 기록하지 않는다. 저장 실패는 화면 동작과
기존 Sentry 수집에 전파하지 않는다. 이 파일은 이후 실행에서 덮어쓰지만 실행 전에 자동 삭제되지는 않는다.
새 결과와 이전 결과를 혼동하지 않도록 테스트 전용 기기에서 앱 프로세스를 종료한 뒤 이 측정 파일 하나만
삭제하고, 매 실행 후 새 파일이 생성되지 않으면 계측 누락으로 기록한다. 인증 정보와 웹 캐시는 삭제하지 않는다.
실패·누락을 포함한 반복 실행과 집계는 별도 도구가 필요하다. Debug·시뮬레이터 값은 실기기 성능 기준이 아니다.

## 최초 준비

EAS 계정에 로그인한 뒤, 현재 설정이 조직의 기존 Expo 프로젝트를 가리키는지 확인한다. 이미
`extra.eas.projectId`가 등록되어 있으므로 `eas init`으로 새 프로젝트를 만들지 않는다.

pnpm 12.3.4의 `dlx`는 설치 스크립트 정책 누락으로 실패할 수 있다. 로컬에서는 아래처럼
별도 임시 작업 공간에 CLI를 설치한다. 두 스크립트는 실행하지 않으며 전역 설정은 바꾸지 않는다.
EAS CLI를 업그레이드하면 차단 버전과 필요성을 다시 검토한다. 저장소 루트에서 실행한다.

```sh
EAS_CLI_DIR=$(mktemp -d)
printf '%s\n' '{"private":true,"dependencies":{"eas-cli":"27.4.1"}}' > "$EAS_CLI_DIR/package.json"
cat > "$EAS_CLI_DIR/pnpm-workspace.yaml" <<'POLICY'
allowBuilds:
  dtrace-provider@0.8.8: false
  protobufjs@7.6.6: false
POLICY
mise exec -- pnpm --dir "$EAS_CLI_DIR" install
eas() { mise exec -- "$EAS_CLI_DIR/node_modules/.bin/eas" "$@"; }
cd apps/mobile
eas login
eas config --platform ios --profile testflight
```

출력에서 `org.yapp.yappplus`, EAS Project ID, `MOBILE_WEB_URL`이 기대값인지 확인한다. 인증서,
App Store Connect API 키, Apple 계정 비밀번호는 저장소·이슈·로그에 기록하지 않는다.

이하 `eas` 명령은 위 설치를 마친 같은 터미널에서 실행한다. 새 터미널에서는 CLI 준비를 다시 한다.

## 개발·TestFlight 명령

```sh
# 선택 사항: EAS 클라우드의 실제 기기용 development build
eas build --platform ios --profile development

# 선택 사항: EAS 클라우드의 iOS Simulator 전용 build
eas build --platform ios --profile development-simulator

# TestFlight 운영: macOS 로컬 아카이브 생성 및 지정 IPA 제출
eas build --local --platform ios --profile testflight --output /tmp/yapp-plus.ipa
eas submit --platform ios --profile testflight --path /tmp/yapp-plus.ipa
```

`testflight`은 EAS remote build number를 자동 증가시킨다. 사용자에게 보이는 `version`은 새 출시
주기를 시작할 때 `app.config.ts`에서 명시적으로 바꾼다. 실제 업로드·제출은 새 native build와
TestFlight 배포가 필요한 경우 별도 승인으로 실행한다.

## EAS Update

`testflight` 프로필은 `testflight` 채널과 `fingerprint` runtime 정책을 사용한다. EAS Update는 같은 채널·runtime version을 가진 설치본에 JavaScript와 asset만 배포한다.

```sh
MOBILE_WEB_URL=https://yapp-plus-web.vercel.app \
  eas update \
  --channel testflight \
  --environment production \
  --message "변경 내용을 설명하는 한국어 메시지"
```

`MOBILE_WEB_URL`은 EAS 환경 변수에 저장하지 않고 `eas.json`의 공개 build 환경 변수로 관리한다.
따라서 update를 배포할 때도 같은 값을 명시해 build와 WebView 대상이 달라지지 않게 한다.

다음 변경은 EAS Update로 배포하지 않고 새 TestFlight build를 만든다.

- Expo·React Native·네이티브 모듈 의존성
- `app.config.ts`, Expo config plugin, iOS capability, bundle identifier, URL scheme
- 네이티브 세션·로그인 SDK처럼 JavaScript bundle만 바꿔서는 반영되지 않는 변경

native 변경은 새 fingerprint의 IPA로 검증한다. 기능 PR마다 version을 올리지 않고 출시 준비를
마치는 기능 PR에서 version을 확정할 수 있다. 별도 릴리스 PR은 필수가 아니다. 같은 출시 버전의
시험 IPA는 기존 autoIncrement buildNumber로 구분한다.

TestFlight 운영 제출은 지정 IPA의 `--path`를 사용한다. 별도로 EAS 클라우드에서 만든 빌드를
제출할 때에만 다음처럼 정확한 build ID를 지정한다. `--latest`는 사용하지 않는다.

```sh
eas submit \
  --platform ios \
  --profile testflight \
  --id <EAS_BUILD_ID> \
  --non-interactive
```

## 변경에 따른 배포·검증 기준

| 변경                                      | 배포 방법       | 확인할 조건                                                   |
| ----------------------------------------- | --------------- | ------------------------------------------------------------- |
| WebView가 표시하는 웹 화면                | 웹 배포         | 설치된 앱의 브리지 계약과 호환되는지 확인한다.                |
| 모바일 JavaScript·asset                   | EAS Update      | 설치본의 네이티브 기능과 runtime이 호환돼야 한다.             |
| 네이티브 SDK 추가·변경 또는 네이티브 설정 | 새 앱 빌드·설치 | TestFlight 검증 후 App Store 배포 시 새 버전 심사를 진행한다. |

Firebase 자체가 항상 네이티브인 것은 아니지만 이 앱의 `@react-native-firebase/*`는 iOS SDK를
호출한다. SDK를 처음 포함하거나 네이티브 구성을 변경할 때는 새 빌드가 필요하며, 이후 호환되는
알림 처리 JS 로직만 수정하면 OTA로 배포할 수 있다. 사용자 수나 팀 규모는 이 기술적 구분을 바꾸지 않는다.
OTA도 스토어 정책을 준수해야 하며, 새 runtime의 OTA 게시 성공을 기존 설치본의 업데이트 성공으로 보고하지 않는다.

PR 검사는 native 변경·새 빌드 필요 여부와 버전 형식·역행을 확인한다. 같은 version의 native 변경은
허용하며 OTA 수신 호환성은 Expo fingerprint runtime으로 구분한다. main CI 성공 후 모바일 영향이
있으면 기존 자동 운영·Dev OTA를 게시한다. 수동 빌드·Dev OTA는 실행 시점 main을 사용하며 CI 성공 여부는 운영자가 확인한다.

호환 IPA가 아직 없어도 새 runtime의 OTA를 게시할 수 있다. 다른 runtime의 기존 설치본에는 전달되지
않으며 새 네이티브 기능을 사용하려면 새 IPA를 설치해야 한다. IPA 존재 여부를 조회하거나 OTA 대상을
별도 등록하지 않는다. 빌드·제출은 기존 수동 흐름과 선택 실행·회차·checksum 검사를 유지한다.
상세 정책·복구는 [iOS 출시·OTA 계약](../../specs/031-member-posthog/contracts/mobile-release.md)을 따른다.

로컬 실행 확인과 배포 서버 준비 확인을 구분한다. Firebase 파일 등 로컬에만 있는 입력은 배포
workflow에서 공급하는 경로까지 확인한다. plist의 형식·Bundle ID뿐 아니라 Firebase 프로젝트와
백엔드 발송 환경의 일치 여부도 확인한다. 실제 값이나 인증 정보는 문서·로그에 남기지 않는다.

배포 결과는 아래 단계 중 실제 확인한 지점까지만 보고한다.

| 확인한 상태          | 확인된 사실                    | 다음 확인                                 |
| -------------------- | ------------------------------ | ----------------------------------------- |
| build 성공           | IPA 생성                       | 소스 SHA·실행 ID·회차와 제출할 artifact   |
| submit 성공          | App Store Connect 업로드       | Apple 처리 상태·추가 정보 요청            |
| TestFlight 사용 가능 | 지정 테스터가 설치 가능한 빌드 | 기기의 버전·빌드 번호와 실제 실행         |
| 실기기 검증 완료     | 기록한 사용자 흐름의 동작      | App Store 출시를 원하면 새 버전 심사·출시 |

`Mobile TestFlight update`는 OTA 게시이며 IPA 생성·submit이 아니다. `submit`도 정식 출시 심사
신청이나 출시 완료를 의미하지 않는다. 내부 TestFlight 테스트와 외부 베타 심사, App Store 심사를
구분한다. 운영 방법은 아래 수동 빌드 절차를 따른다.

시뮬레이터 관찰과 mock 기반 테스트는 실제 FCM/APNs 수신 검증을 대신하지 않는다. 실기기에서는
알림 선택 유지, 권한, 포그라운드 수신, 백그라운드·종료 상태의 탭 이동과 알림함 갱신을 확인한다.
기능별 `validation.md`에 환경·앱 버전·빌드·관찰 결과·미검증 항목을 기록하고, 실행 ID처럼 일회성인
정보는 작업 가이드의 규칙으로 추가하지 않는다.

참고: [Expo runtime 호환성](https://docs.expo.dev/eas-update/runtime-versions/),
[Apple TestFlight 개요](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/),
[App Store 새 버전 제출](https://developer.apple.com/help/app-store-connect/update-your-app/create-a-new-version).

## main 자동 OTA와 수동 로컬 빌드

[배포 흐름·복구 흐름·브랜치별 진행 상태](../../specs/019-mobile-testflight-delivery/overview.md)를 Mermaid 다이어그램으로 확인할 수 있다.

운영 자동 OTA는 CI의 `update-production-mobile` job에서 `if: false`로 비활성화되어 있다.
운영 1.0.11 fingerprint IPA의 TestFlight 검증과 심사·출시 후 별도 변경으로 활성화한다.
활성화하면 main push의 CI 검증과 기존 Turbo 모바일 영향 판정이 성공한 뒤 최신 main을 확인하고
iOS `testflight` 채널에 게시한다. 같은 fingerprint의 설치 앱만 해당 업데이트를 받는다.
이번 push만 비교하므로 이전 OTA 실패 후 모바일 영향이 없는 변경은 자동 재시도하지 않는다.
실패 실행을 재실행하거나 별도 수동 복구 절차를 사용한다.
공통 `setup-eas` Action이 pnpm으로 EAS CLI 27.4.1을 임시 작업 공간에 설치한다.
Expo Action의 임시 설치에 저장소의 스크립트 정책이 전달되지 않아 발생하는 오류를 피하도록
`dtrace-provider@0.8.8`과 `protobufjs@7.6.6`의 설치 스크립트를 명시적으로 차단한다.
EAS CLI 업그레이드 시 이 정책을 재검토한다. `EXPO_TOKEN`은 EAS 조회·배포 명령 단계에만 전달한다.
설치 수정에 문제가 있으면 자동 OTA를 중지하고 수정 전 커밋으로 되돌린 뒤 재검증한다.
PR의 `Mobile native compatibility` 검사를 필수 검사로 설정하고 main 직접 push를 제한한다.
네이티브 변경 시 새 빌드가 필요하며, 앱 버전은 출시 단위로 검토한다.
로컬 빌드와 TestFlight 제출은 운영자가 실행한다.
새 runtime의 OTA는 게시돼도 호환되는 설치본이 생기기 전에는 기존 앱에 전달되지 않는다.

```sh
eas build --local --platform ios --profile testflight --output /tmp/yapp-plus.ipa
eas submit --platform ios --profile testflight --path /tmp/yapp-plus.ipa
```

이 명령은 macOS의 Xcode·CocoaPods·fastlane과 Apple 서명 준비가 필요하다.
GitHub Actions의 repository secret `FIREBASE_IOS_GOOGLE_SERVICES_PLIST`에는 배포 환경에 맞는
plist 전체 내용을 등록한다. 빌드 workflow는 이를 runner 임시 파일로 복원하고 plist 형식을 검사한 뒤
`FIREBASE_IOS_GOOGLE_SERVICES_FILE` 환경 변수로 경로를 전달한다. 경로용 Secret은 별도로 등록하지 않는다.
Secret 누락 또는 형식 오류는 빌드 전에 실패하며, 원본 plist는 별도 artifact로 업로드하지 않는다.
잘못된 프로젝트 파일을 등록했다면 Secret을 올바른 파일로 교체한 후 새 빌드를 실행한다.

GitHub에서는 **Actions → Mobile TestFlight manual → Run workflow**에서 branch `main`을 선택한다.

1. 실행할 main SHA의 CI 성공 여부를 확인한 뒤 `operation=build`로 macOS 로컬 빌드를 실행한다. workflow가 CI 결과를 자동 조회하지는 않는다.
2. 성공한 실행의 Summary에서 실행 ID·회차와 IPA를 확인한다. artifact는 30일 보관한다.
3. 새 실행에서 `operation=submit`을 선택하고 `build_run_id`와 `build_attempt`에 해당 값을 입력한다.
4. 해당 회차의 성공·main 출처·checksum이 확인된 IPA만 제출한다.
5. App Store Connect → TestFlight에서 Apple 처리 상태를 확인한다. 처리 중이면 기다리고, 추가 정보 요청이 있으면 해당 항목을 확인한다.
6. 처리 완료 후 필요한 내부 테스트 그룹에 빌드를 추가한다. 자동 배포 그룹은 이미 추가됐을 수 있다.
7. 사용 가능 메일 수신 후 iPhone의 TestFlight에서 버전·빌드 번호를 확인하고 설치한다. 실행·로그인·주요 화면과 OTA 실제 수신을 별도로 확인한다.

2026-11-08에 앱 **1.0.1 / 빌드 20**의 빌드·제출이 성공했고 사용자가 사용 가능 메일 수신을 확인했다.
이는 실기기 실행 확인과는 다르다. 실행 ID와 완료·미완료 항목은 [검증 이력](../../specs/019-mobile-testflight-delivery/validation.md)을 따른다.

`xcode-27` runner에서 Xcode 27.2를 선택하고 iOS SDK가 27 이상인지 검사한다.
Ruby 3.4.12는 mise로, CocoaPods 1.17.0과 fastlane 2.241.2는 해당 Ruby의 gem으로 직접 설치한다.
도구 버전은 [Expo의 iOS 이미지 구성](https://docs.expo.dev/build-reference/infrastructure/#ios-server-images)의
`macos-tahoe-26.6-xcode-27.2`를 기준으로 한다. macOS 이미지를 복제하는 것은 아니며,
Node.js·pnpm은 저장소에 고정된 버전을 유지한다.
따라서 runner에 기본 설치된 Ruby·gem 버전 변경은 빌드 도구 선택에 영향을 주지 않는다.
검사 로그에 실제·기대 버전을 표시하며, Xcode 출력은 끝까지 받은 뒤 비교한다.
Xcode가 runner에서 제거되거나 지정 버전 설치에 실패하면 도구체인을 검토한다.
Apple은 2027년 4월부터 iOS 27 SDK 이상으로 빌드한 바이너리를 요구한다.
이 설정은 빌드 SDK를 변경하며 앱의 최소 지원 iOS 버전을 올리지 않는다.
실제 네이티브 빌드와 App Store Connect 처리 결과로 호환성과 경고 해소를 확인한다.
EAS에 iOS 배포 인증서·프로비저닝 프로필·원격 build number·제출용 App Store Connect API 키를
사전에 준비하고 GitHub에 `EXPO_TOKEN`을 제공해야 한다. 비밀 파일을 artifact에 추가하지 않는다.
공개 저장소의 artifact로 IPA가 공개되므로 앱에 비밀을 포함하지 않는다. 서명 키는 업로드하지 않는다.
artifact가 만료되면 새 build를 실행한다. 빌드 재실행은 새 build number를 사용할 수 있으며,
재실행 시 artifact 이름의 회차도 증가하므로 제출할 회차를 다시 확인한다.
자동 OTA와 수동 작업은 같은 concurrency 그룹을 사용한다. 대기 실행이 취소되면 Actions 결과를 확인한다.
정상 조회 시 이미 게시한 SHA는 생략하지만 조회 실패 시 같은 SHA도 다시 게시될 수 있으므로 실패 시 EAS 대시보드에서 실제 게시 결과를 먼저 확인한다.
문제가 있으면 GitHub에서 자동 OTA workflow를 비활성화하고 실행·대기 작업 종료를 확인한 뒤,
`eas update:rollback`으로 같은 runtime의 정상 업데이트 또는 내장 업데이트로 복구한다.
수정한 main이 준비된 뒤 workflow를 명시적으로 다시 활성화한다. 네이티브 결함은 새 빌드로 수정한다.

영향 판정에 문제가 있으면 게시 단계의 영향 조건을 제거해 항상 OTA를 게시하는 방식으로 복구한다.

Rollback 실전 검증은 아직 수행하지 않았다. 정상 배포를 지금 되돌리지 않고, 실기기 설치와 정상
OTA 수신을 확인한 뒤 테스트 일정·대상 runtime·복구할 업데이트 또는 내장 코드·테스터 영향을
정해 별도 승인 후 진행한다. 복구 후 실기기 동작과 자동 게시 재개까지 확인해야 완료다.

## Pretendard와 SDK 58

루트 레이아웃은 로컬 `assets/fonts/PretendardVariable.ttf`를 `useFonts`로 로드한다. 네이티브
텍스트는 웹 CSS와 달리 서체가 자동 상속되지 않으므로 `Text`와 `TextInput`에 `fontFamily`를
명시한다.

```tsx
<Text style={{ fontFamily: 'Pretendard Variable', fontWeight: '400' }}>안녕하세요</Text>
<TextInput style={{ fontFamily: 'Pretendard Variable', fontWeight: '500' }} />
```

## 검증

네이티브 실행 코드에서 Expo 공개 환경 변수는 `process.env.EXPO_PUBLIC_이름`처럼 정적으로
접근하고 React Native는 공개 진입점에서 가져온다. 린트는 일부 잘못된 접근을 검사하지만 Expo
환경 변수 규칙은 변수 선언 밖의 동적 접근이나 구조 분해 대입을 모두 검출하지 못하므로 코드
리뷰에서도 확인한다. React Native 내부 경로의 정적 import, 타입 import와 문자열 동적 import는
제한한다.

모바일 설정 또는 의존성을 바꾸면 다음을 실행한다.

```sh
mise exec -- node --run expo:doctor
mise exec -- node --run check
mise exec -- node --run build

cd apps/mobile
MOBILE_WEB_URL=https://yapp-plus-web.vercel.app mise exec -- pnpm exec expo config --type public
```

로컬 명령은 Apple 또는 Google의 실제 계정 인증을 대체하지 않는다. 네이티브 인증 구현 후에는
development build와 TestFlight에서 로그인, 세션 복원·갱신, 로그아웃, 탈퇴, WebView 복귀를
검증한다.

### Expo Doctor 실행 기준

필수 CI는 `Run Expo Doctor` 스텝에만 `EXPO_DOCTOR_SKIP_DEPENDENCY_VERSION_CHECK: "true"`를
설정하여 SDK 권장 버전 비교를 제외한다. 설정·peer dependency·중복 네이티브 모듈 등 나머지
검사와 실패 처리는 유지한다. 버전 비교를 제외해도 다른 검사나 네트워크 오류는 CI를 실패시킨다.

| 실행 시점                                            | 검사 범위                          | 결과 처리                                                                              |
| ---------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------- |
| 기존 PR·main CI에서 모바일 영향이 있다고 판정된 경우 | SDK 권장 버전 비교를 제외한 Doctor | 실패하면 기존대로 CI를 실패시킨다.                                                     |
| 모바일 설정 또는 실제 사용 의존성을 변경한 경우      | 로컬 전체 Doctor                   | 작성자가 원인을 확인하고 기존 PR 검증란과 체크리스트에 결과를 기록한다.                |
| 매주 월요일 10:17 KST                                | main의 전체 Doctor                 | 모바일 담당자가 GitHub Actions 결과를 확인한다. PR 병합·배포 조건에는 연결하지 않는다. |
| 모바일 출시 준비                                     | main의 전체 Doctor 수동 실행       | 출시 담당자가 미해결 항목을 확인한다.                                                  |

카탈로그와 Turbo 영향 판정은 유지한다. 웹 전용 카탈로그 항목 변경으로 CI Doctor가 실행되는
것은 허용하지만, 이 경우 작성자에게 모바일 전체 검사를 별도로 요구하지 않는다. 모바일이
직접 또는 공용 패키지를 통해 사용하는 의존성 변경은 로컬 전체 검사 대상이다.

로컬 `mise exec -- node --run expo:doctor`는 기본적으로 버전 비교를 포함한다. 로컬 셸에는
검사 제외 변수를 설정하지 않는다. 정기·수동 검사는 [Mobile dependency health](../../.github/workflows/mobile-doctor.yml)
워크플로의 `EXPO_DOCTOR_SKIP_DEPENDENCY_VERSION_CHECK: "false"` 설정으로 전체 검사를 실행한다.
GitHub Actions에서 해당 워크플로의 **Run workflow**를 선택하고 브랜치를 `main`으로 지정하면
수동 실행할 수 있다. 다른 브랜치에서는 job을 생략한다. 예약 실행은 지연될 수 있다.

실패 시 다음 기준으로 처리한다.

- 최신 패치 권고는 모바일 담당자가 변경 내용을 검토하고 별도의 의존성 업데이트 PR로 처리한다.
  무관한 PR을 막거나 pnpm의 24시간 설치 지연 정책을 즉시 우회하지 않는다.
- 의존성 변경으로 생긴 버전 불일치는 해당 PR에서 수정한다. 의도적인 예외는 이유와 검증 결과를
  PR에 기록한다.
- 네트워크 등 일시적 실패는 수동 재실행으로 확인한다. 원인을 확인하지 않고 패키지를 올리지 않는다.
- 다른 Doctor 오류는 해당 설정·의존성 문제를 수정한다.

정기 점검 실패는 성공으로 숨기지 않고 GitHub Actions 로그에 남긴다. 별도 알림·자동 업데이트·자동
PR은 생성하지 않으며, 이 워크플로를 필수 병합 검사로 등록하지 않는다. 병합 후 첫 수동 실행으로
실제 Actions 환경을 확인한다. 문제가 있으면 기존 CI의 검사 제외 환경 변수 설정을 제거하여 전체
검사로 복구하고, 정기 워크플로를 비활성화한다.

## 참고 자료

- [Expo 앱 설정](https://docs.expo.dev/workflow/configuration/)
- [EAS 빌드 프로필](https://docs.expo.dev/build/eas-json/)
- [EAS Update runtime version](https://docs.expo.dev/eas-update/runtime-versions/)
- [Expo App version 관리](https://docs.expo.dev/build-reference/app-versions/)

Firebase 푸시 SDK·설정이 추가된 앱 runtime은 1.0.6이다. 1.0.5 기반과 구분하며 새 빌드가 필요하다.

## Expo 버전 검사

Expo SDK 58의 권장 패치를 적용하고 기존 설치본의 runtime 유지를 위해 둔
`expo.install.exclude`를 제거했다. 네이티브 의존성 변경은 새 Dev TestFlight 빌드에서
검증하며, 기존 설치본의 OTA 수신 여부는 runtime fingerprint로 확인한다.

## 클립보드 브리지 runtime 1.0.10

`copyClipboard`는 `expo-clipboard`로 텍스트를 복사한다. 이 모듈이 없는 1.0.9 이하 바이너리와 구분하기 위해
앱 버전과 appVersion runtime을 1.0.10로 올렸다. 새 iOS 빌드 설치가 필요하며 OTA만으로 기존
바이너리에 추가할 수 없다. 정산 화면 연결은 완료했고 실제 붙여넣기 검수는 남아 있다.

공용 함수와 구버전·복구 정책은 [클립보드 계약](../../specs/029-dining-settlement-ui/contracts/clipboard.md)을 따른다.

## 모니터링 역할

네이티브 JS 오류·크래시·회원 식별·소스맵·dSYM은 별도 Sentry 작업에서 구성한다. PostHog는 운영 WebView의 행동 분석·녹화를 담당하며 네이티브 SDK를 설치하거나 초기화하지 않는다. PostHog 전용으로 추가했던 application·device·localization 직접 의존성도 제거했다. 다른 Expo 패키지가 사용하는 전이 의존성은 유지한다.

공동 출시 버전은 1.0.12이며 Expo SDK 58 호환 업데이트와 Sentry 준비를 함께 검토한다. 실제 Sentry 초기화 완료 여부는 해당 작업에서 확인한다.

## Sentry SDK 준비

Expo 58의 권장 범위인 @sentry/react-native 8.28.1과 공식 Expo plugin·Metro serializer를 사용한다.
metro.config.mjs가 Expo 기본 설정에 debug ID·소스맵 생성을 연결한다. plugin에는 조직·프로젝트만
지정하며 업로드 토큰·DSN·commit SHA를 app.config 또는 extra에 넣지 않는다. 토큰은 빌드·업로드
단계의 SENTRY_AUTH_TOKEN으로만 전달한다. 공동 출시 버전 1.0.12와 fingerprint runtime은 유지한다.

오류 수집 초기화·WebView 장애 보고·내부 회원 ID 연결을 추가했다. **DEV**·Expo Go와 DSN이 없는
실행에서는 수집하지 않으며 기존 manifest variant로 개발/운영을 구분한다. release/dist는 SDK 기본값을
유지하고 WebView는 native Replay에서 마스킹한다. IPA/OTA workflow에 공개 DSN·진단 SHA와 업로드 전용 토큰을 연결했다. SDK 추가로 runtime이 바뀌므로 출시 전에 새 Dev·운영 IPA가 필요하며,
실제 빌드·제출·실기기 검증이 완료된 것으로 간주하지 않는다.

IPA는 공식 Expo plugin의 Xcode 단계에서 JS map·dSYM을 업로드한다. Doppler dev/prd에서 선택한
EXPO_PUBLIC_SENTRY_DSN만 공개 template로 EAS preview/production에 동기화하며, SENTRY_AUTH_TOKEN은
빌드 프로세스에만 전달한다. SHA는 workflow 환경에서 JS에 주입하고 EAS 공개 동기화 파일에 넣지 않는다.
SDK 내부 코드는 수정하지 않는다. SDK 8.28.1의 dSYM 업로드 스크립트는 실패를 출력하고도
성공 코드로 끝나는 경로가 있어, dSYM 업로드 실패에 따른 IPA 빌드 차단은 아직 보장하지 않는다.

OTA는 같은 공개 설정으로 expo export --platform ios --source-maps → SDK의
sentry-expo-upload-sourcemaps → eas update --skip-bundler --input-dir dist 순서로 실행한다.
업로드 실패 시 게시하지 않는다. 기존 Dev 채널 dev/EAS preview와 운영 채널 testflight/EAS production을
유지한다. Turbo를 거치지 않으므로 캐시가 업로드를 생략하지 않는다. 재시도는 같은 main SHA로 workflow를
다시 실행해 번들 생성부터 수행한다. IPA는 성공한 빌드 artifact만 기존 제출 절차로 선택한다.

[공식 Expo/Sentry 연동](https://docs.expo.dev/guides/using-sentry/)과
[Sentry Expo 소스맵 업로드](https://docs.sentry.io/platforms/react-native/guides/expo/sourcemaps/uploading/expo/)를 따른다.
실제 배포는 검증된 main에서 별도 승인 후 실행하며, OTA 복구는 동일 variant·fingerprint의 정상 업데이트 또는
내장 번들로 한다. 네이티브 결함은 수정 바이너리로 대응한다.
