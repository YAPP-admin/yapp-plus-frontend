# 5a단계 — Dev iOS 설정 연결

관련 이슈: #512. 운영 버전 증가는 하지 않는 방향을 사용자와 확인했다.

## 확인된 값

- Dev Apple ID: `6840679190`, Bundle ID: `org.yapp.yappplus.dev`, 표시 이름: `YAPP+ Dev`.
- Doppler `yapp-plus/dev`의 plist를 내용 출력 없이 확인했다. Firebase 프로젝트는
  `yappplus-prod`, Bundle ID는 `org.yapp.yappplus.dev`다.
- `MOBILE_WEB_URL`은 `https://yapp-plus-web-dev.yappplus-official.workers.dev`와 일치한다.
- Dev Google iOS OAuth 클라이언트를 생성하고 Doppler dev에 등록했다.
- 개발·운영 `API_BASE_URL`과 `VITE_API_BASE_URL`의 환경별 연결을 확인했다.
- Dev Apple Developer의 Sign in with Apple 활성화를 사용자가 확인했다.
- 사용자가 기존 Production APNs 키의 Topic에 Dev Bundle ID를 추가하고 Firebase에 키를 업로드했다.
  실제 푸시 수신은 아직 확인하지 않았다.
- 2026-11-30 재조회에서 Doppler `yapp-plus/dev`의 필수 설정이 모두 등록된 것을 확인했다.
  `GOOGLE_IOS_CLIENT_ID`는 Dev iOS ID, `GOOGLE_WEB_CLIENT_ID`는 기존 운영 Web ID와 일치한다.
  개발 백엔드의 실제 audience 설정 일치는 별도로 확인해야 한다.

- 2026-11-30 EAS CLI 27.4.1에서 `testflight-dev` 서명 준비를 완료했다. 기존 팀의 유효한
  배포 인증서를 재사용하고 `org.yapp.yappplus.dev` 전용 App Store 프로비저닝 프로필을
  생성해 active 상태를 확인했다. Apple capability 동기화에는 추가 변경이 없었다.

## 구현 범위

- `APP_VARIANT=dev`로 앱 이름·Bundle ID·scheme과 공개 API·OAuth 설정을 분리한다.
- 운영 `extra`와 OAuth·Bundle·scheme·버전 `1.0.10`은 유지한다. Dev의 최초 소스 버전도
  `1.0.10`이며 빌드 번호는 별도 Bundle ID에서 자동 증가한다.
- Dev는 운영 프로필을 상속하지 않아 운영 웹 URL을 받지 않는다. 공개 값은 Doppler에서 전달한다.
- `testflight-dev`는 EAS `preview` 환경, `dev` OTA 채널, production APNs를 사용한다.
- 수동 workflow에서 프로필을 선택한다. plist의 프로젝트·Bundle ID를 확인하며, IPA artifact
  이름에도 프로필을 포함해 서로 다른 앱의 IPA를 잘못 제출하지 않게 한다.
- 최초 Dev 빌드·제출 결과는 아래 2026-11-30 기록을 따른다. 자동 OTA·자동 빌드는 활성화하지 않는다.

## 운영 버전 유지와 선행 검사 수정

기존 검사로 확인한 운영 Expo 지문은 수정 전후 동일하다. 단, EAS 전체 build 설정을 비교하면
Dev 프로필 추가도 운영 버전 증가를 요구한다. 운영 검사 입력을 `build.base`, `build.testflight`,
공통 CLI 설정으로 한정한다. 필수 프로필 존재만 확인하고 상속 탐색·순환 검사는 하지 않는다.
운영 상속 구조를 바꾸면 비교 대상도 함께 갱신한다.

검사기는 base 브랜치의 코드를 사용한다. 선행 검사 수정 #710은 병합되었고 현재 작업에 반영했다.
Dev 설정 PR에서 후보 검사기로 교체해 검사를 우회하지 않는다. Dev는 후속 정책 변경에 따라 fingerprint를 사용하며 네이티브 빌드는 수동으로 유지한다.

## 남은 준비

1. 개발 백엔드의 Web OAuth audience가 등록한 `GOOGLE_WEB_CLIENT_ID`와 일치하는지 확인한다.
2. 개발 API의 `APPLE_IOS_CLIENT_ID`가 `org.yapp.yappplus.dev`인지 확인한다.
3. 내부 TestFlight 그룹과 Dev 제출용 App Store Connect 권한을 확인한다.
   EAS 빌드 서명은 준비됐으며 Firebase APNs 설정은 첫 실기기 푸시로 검증한다.
4. 최초 Dev 빌드 후 두 앱 동시 설치·로그인·푸시·웹뷰·OTA 분리를 실기기에서 확인한다.

백엔드 인증 설정 확인과 프론트 설정 작업은 병행한다. 인증 설정 확인은 첫 로그인 검증 전에
완료하며, 수신자·채널이 정해지기 전에는 백엔드 요청을 전달 완료로 기록하지 않는다.

Doppler→EAS 공개 값 동기화 및 OTA 배포는 후속 단계다. 이번 수동 빌드는 Doppler 값을 직접 주입한다.
비밀 plist는 runner 임시 파일로만 전달하며 빌드 종료 시 삭제한다.

## 복구

Dev 빌드 문제가 있으면 해당 프로필의 실행을 중단한다. 운영 앱·Firebase를 바꾸거나 Dev 설정을
운영 채널에 게시하지 않는다. 검사 정책 수정 자체가 잘못되면 선행 커밋을 revert하여 이전의
보수적인 전체 EAS 비교로 복구한다.

## 로컬 검증 결과

2026-11-30 모바일 테스트 25개 파일·364개 테스트, 모바일 타입 검사, 변경 코드 린트,
Expo Doctor 20/20을 새 실행으로 통과했다. Turbo 캐시는 사용하지 않았다.
사용자 요청으로 `app.config.test.ts`와 `native-workspace-config.test.ts`는 제거했다.
이전 비교에서는 새 운영 검사기를 양쪽에 적용한 버전·Expo 지문·보조 digest가 모두 같았다.
Actionlint·ShellCheck는 기존 `xcode-27` runner label 경고만 제외하고 통과했다.
Dev EAS 빌드 서명 준비는 완료했다. 실제 GitHub 서비스 토큰·IPA 빌드·제출·실기기 동작은 미검증이다.
전체 check·build는 CI에서 확인하며 로컬에서는 실행하지 않았다.

## PR #711 웹 CI 실패 수정

Dev 설정과 별개로 웹 테스트에서 공지 상세 401 요청 반복과 정산 화면의 5초 timeout이 발생했다.
인증 상태 알림을 100ms 지연한 실험에서 요청 반복을 재현했다. 최종 인증 실패 뒤 업무 캐시를
제거해도 이전 상태를 보는 화면이 재요청하고, 갱신 결과가 로그인 상태를 다시 기록하는 경합이었다.

재인증 필요 확정 시 기존 인증 세대를 무효화하고 이후 세션 조회는 재인증 필요 상태를 유지한다.
이전 화면의 업무 요청은 전송 전에 차단한다. 공지 상세 테스트에는 알림 지연을 유지하고 로그인
전환 후 요청 2회·갱신 1회를 확인한다. 새 로그인은 기존 명시적 인증 작업을 통해 완료한다.
정산 탭·필터 복원 테스트는 기존 reducedMotion 옵션으로 전환 시간 대기만 제거한다.

수정 전 두 인증 회귀 검사가 실패했고 수정 후 통과했다. 관련 인증·계정 경계 89개 테스트와
정산 대상 테스트가 새 실행으로 통과했다. 전체 웹 테스트·CI 재실행과 실기기 확인은 하지 않았다.
문제 발생 시 이 웹 수정 커밋만 되돌려 Dev 모바일 설정과 분리해 복구한다.

## 2026-11-30 최초 Dev 배포와 후속 작업

GitHub 빌드 `46351762789`와 제출 `46357842568`이 성공했다. 소스는
`e361b49205503c8067a197ef3b61fb6e84603ae1`이다. Apple 처리 완료와 설치 가능 여부는
별도 확인 대상이며, 사용자가 실기기 검증을 후순위로 두었다. 후속 정책 변경으로 Dev OTA는 실기기 검증과 별개로 자동 게시하며 빌드·제출은 수동으로 유지한다.

Dev는 `fingerprint` 정책으로 전환한다. 운영 `appVersion`·버전 `1.0.10`은 유지한다.
직접 만든 Dev 지문 artifact 보관과 성공 빌드 조회·분류는 제거했다. EAS 빌드가 runtime을
계산하며 같은 runtime의 OTA만 설치 앱에 적용된다. 네이티브 변경은 수동 새 IPA로 배포한다.
기존 Dev 앱도 새 정책을 내장한 IPA를 설치해야 한다.

`native-snapshot.ts`와 `delivery-policy.ts`는 운영 PR의 appVersion 검사에만 사용한다.
운영 EAS 설정은 base·testflight만 추출한다. 추출에 필요한 루트와 build의 객체 형태만 검사하며
프로필의 세부 유효성 검사는 EAS가 담당한다.
Dev 자동 OTA는 CI의 기존 모바일 영향 판정·검증 성공 후 공통 게시 workflow로 연결한다.
실기기 검증은 별도로 진행하며 실패분은 재실행 또는 최신 main의 수동 update로 처리한다.
운영은 후속 1.0.11 바이너리 심사·출시 때 정책 전환을 검토한다.
