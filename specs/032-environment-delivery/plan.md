# 실행 계획: 운영 유지와 개발 환경 추가

**브랜치**: `DongjaJ/cloudflare-admin-webview-deploy` | **작성일**: 2026-11-28
**명세**: [spec.md](spec.md) | **이슈**: [#512](https://github.com/YAPP-admin/yapp-plus-frontend/issues/512)

## 요약

기존 Vercel·공개 앱·Firebase·세션을 운영으로 유지하고 Cloudflare와 별도 Dev 앱을 추가한다.
`main` 검증 성공은 개발 배포를 시작한다. 웹·어드민 운영은 수동 실행 시점의 main을 배포한다.
환경 값과 외부 인터페이스는 [배포 계약](contracts/delivery.md)을 단일 기준으로 삼는다.

### 이전 #512와의 차이

| 이전 이슈 정책                    | 이번 확정안                                             |
| --------------------------------- | ------------------------------------------------------- |
| 회원 웹 중심, 어드민 제외         | 웹·어드민·iOS 포함                                      |
| 개발·운영 Vercel 구성             | 운영 Vercel 유지, 개발·PR은 Cloudflare                  |
| `release-vX.Y.Z`로 운영 자동 배포 | 웹·어드민은 실행 시점 main 수동 배포, 성공 후 시각 태그 |
| `yapp-plus-web` Doppler 구성      | `yapp-plus`의 dev·prd로 세 앱 통합                      |
| 네이티브 수동 빌드                | 최초 실기기 검증 뒤 개발 네이티브 조건부 자동 빌드·제출 |

이슈 본문은 별도 수정안으로 준비한다. 과거 명세를 일괄 덮어쓰지 않고 전환 확인 후 정리한다.

## 기술 맥락

- TypeScript, Node `24.20.0`, pnpm `12.3.4`, EAS CLI `27.4.1`을 사용한다.
- 어드민: TanStack Start `1.168.50`·Nitro 유지. 웹뷰: 기존 Vite·Stackflow SPA 유지.
- 모바일: Expo `58.1.0`, 운영 runtime `appVersion`·Dev `fingerprint`, 기존 EAS 프로젝트와 서명 관리 유지.
- 배포: GitHub Actions, Vercel 운영, Workers(웹뷰 정적 자산·어드민 Nitro) 개발·Preview, GitHub macOS 로컬 IPA 빌드.
- 저장: 기존 사용자 저장소 유지. 배포 메타데이터에 비밀·개인 정보를 포함하지 않는다.
- 검증: 기존 Vitest·설정 스크립트와 check/build/expo:doctor, 외부 서비스 및 실기기 확인.
- 목표: 불필요한 배포 생략, 환경 간 캐시 혼용 차단, 운영 연속성. 새 성능 수치는 도입하지 않는다.
- 범위: 세 앱·공용 API 초기화·배포 자동화. Android 구현과 운영 데이터 이관은 제외한다.

## 헌법 점검

기준 소스 `d6f5cf4d275e335e5b677a07ee85e6631e682f81`에서 AGENTS와 헌법을 확인했다.
11월 29일 사용자 승인으로 origin/main의 `137aa5a56ae589a4ff550b249274ba256efef7fa`까지
fast-forward 동기화했다. 웹·어드민은 PR 검증을 전제로 실행 시점 main을 배포하며,
배포 workflow의 중복 CI 조회는 제거한다. 현재 main 보호 규칙 미설정은 준비 항목으로 남긴다.

| 원칙                | 조사 전·설계 후 점검                                        |
| ------------------- | ----------------------------------------------------------- |
| 제품 맥락·최소 범위 | 적용: 기존 서비스 유지, 0단계는 문서만 변경                 |
| 앱·공용 계약 경계   | 적용: 각 앱에서 API 주입, 생성 코드 수정·앱 간 import 없음  |
| 재현 가능한 도구    | 적용: 기존 버전 유지, 추가 CLI·Action은 구현 시 정확히 고정 |
| 변경에 가까운 검증  | 적용: 환경·SHA·분기 회귀 검사와 실제 외부 검증 분리         |
| 검토·복구           | 적용: 단계별 리뷰, PR 800줄 미만, 650줄부터 분리 검토       |

정당화가 필요한 규칙 예외는 없다. 외부 준비는 [readiness.md](readiness.md)에 구분한다.
`.specify/extensions.yml`이 없어 specify/plan 전후 hook은 해당 없음이다.

## 파일 구조

- `specs/032-environment-delivery/`: 명세·계획·조사·모델·계약·검증·준비 상태.
- `.github/workflows/`, `.github/actions/`: SHA 검사·개발 배포·수동 운영·배포 기록.
- `apps/admin/`, `apps/web/`: API 초기화·플랫폼별 빌드와 라우팅.
- `apps/mobile/`: 환경별 설정·EAS 프로필·네이티브 비교·실기기 확인.
- `packages/api/src/runtime-config.ts`, `turbo.json`: 공용 초기화 계약과 환경별 캐시 입력.

## 단계별 구현과 리뷰 단위

각 단계 완료 후 변경량·검증 결과·남은 위험을 제출하고 다음 단계 진행 확인을 받는다.
큰 단계는 기능적으로 독립된 PR로 나눈다. 아래 번호는 Spec Kit 내부 조사 단계와 별개다.

11월 29일 다음 단계 진행 확인을 받았다. 변경량 제한에 따라 1단계를 다음 리뷰 단위로 나눈다.
1a는 운영 자동 웹/OTA 중단과 웹·어드민 main 수동 배포, 1b는 모바일 수동 Build/Submit의
SHA·IPA 출처 연결이다. 1a만으로 1단계 전체 완료를 선언하지 않는다.
1b의 [빌드·제출 정리](stage-1b.md)는 구현했다. 운영 OTA는 [main CI 성공 후 호환 변경 자동 게시](ota-policy.md)로
정책을 변경했다. 다음 구현 리뷰 단위는 2단계 Doppler 통합이며, 운영 OTA는 설정·호환성 검증 연결 후 활성화한다.
2a는 [Doppler 프로젝트 준비](doppler-setup.md)와 앱·CI 연결로 나눈다. 앱 버전 검사·강제 업데이트·
범용 feature flag·브리지 기능 협상은 이번 배포 파이프라인 범위에 추가하지 않는다.
2a-2의 [웹·어드민 앱 연결](doppler-app-config.md)은 후속 브랜치에서 구현하고 리뷰한다.
운영 자격·Vercel 값 비교·실제 배포 확인 전에는 외부 전환 완료로 처리하지 않는다.
2b-1의 [모바일 Firebase 파일 전달](mobile-doppler-config.md)은 별도 리뷰 단위로 준비한다.
개발 모바일의 고정 웹뷰 URL을 확보하기 위해 [웹·어드민 Cloudflare 배포 준비](cloudflare-web.md)를 먼저 진행한다.

| 단계 | 구현·검증 결과                                                                             | 완료 조건과 차단 조건                                          |
| ---- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| 0    | 명세·매핑·복구, 실제 배포·권한·Dev 등록 조사, Android 공유안                               | 증거와 미준비 확인, 미확인 질문 답변·리뷰 전 완료 처리 금지    |
| 1    | 웹 운영 자동 배포 중단, main 수동 배포, 모바일 출처 연결; OTA는 호환성 검증 연결 전 비활성 | 병합만으로 운영 변경 없음; Vercel Git 연동 자동 배포도 확인    |
| 2a   | Doppler 통합·웹 API 직접 주입·모바일 조합 검증                                             | 운영 주소·세션 유지, 환경별 설정·캐시 분리                     |
| 2b   | Doppler→EAS 동기화·plist 임시 전달·Turbo 입력                                              | Build/OTA 설정 일치, 환경 전환 cache miss와 동일 설정 hit      |
| 3    | 웹 SPA 유지·어드민 Nitro 유지·플랫폼별 preset                                              | 두 플랫폼 산출물·직접 URL·새로고침·로그인·세션 유지 통과       |
| 4a   | CI 성공 후 영향 앱만 고정 Dev Workers 배포                                                 | 개발 API·고정 URL·CORS·외부 서비스 도메인 검증                 |
| 4b   | PR Preview 생성·URL/SHA 기록·종료 정리, Vercel Preview 교체                                | 최신 PR head만 배포, 종료 경합·오래된 실행 차단                |
| 5a   | Dev 식별자·scheme·OAuth·Firebase·profile/channel 추가                                      | 운영 설정 보존, Dev TestFlight APNs production, 버전 정책 통과 |
| 5b   | 최초 Dev IPA 빌드·제출·실기기 검증                                                         | 두 앱 설치·로그인·푸시·웹뷰·OTA 확인; Dev OTA 게시는 별도      |
| 6a   | 아래 정책 변경으로 대체: Dev fingerprint 전환                                              | 무관 생략/호환 OTA/네이티브 빌드, 버전 미증가 실패             |
| 6b   | 아래 정책 변경으로 대체: Dev OTA 자동화·네이티브 수동                                      | 중복·오래된 제출 차단, 같은 SHA/IPA 재개, OTA 우회 금지        |
| 7a   | 배포 성공 후 운영 annotated tag와 메타데이터                                               | KST 분 단위·충돌 시 기록 복구                                  |
| 7b   | 웹/OTA 복구 검증·중복 설정과 미사용 자동화 정리                                            | 복구 증거와 전환 확인 뒤 삭제                                  |

## 복구와 중단 기준

- 0단계는 배포 상태를 바꾸지 않는다. 외부 준비를 완료로 추정하지 않는다.
- 1단계 전 Vercel의 현재 배포 ID·alias·이전 정상 배포와 Git 자동 배포 설정을 확보한다.
- 웹 장애는 같은 운영 프로젝트의 이전 정상 배포로 alias를 복구하고 로그인·직접 URL을 확인한다.
- 설정 장애는 해당 환경의 이전 설정과 산출물을 함께 복구한다. 운영 데이터는 변경하지 않는다.
- OTA 장애는 같은 앱·채널·플랫폼·runtime의 이전 검증 업데이트를 재게시하고 수신을 확인한다.
- 네이티브 장애는 자동 배포를 멈추고 수정 빌드를 제출한다. OTA로 네이티브 결함을 덮지 않는다.
- 운영 앱 1.0.8(22)에 runtime 1.0.9 OTA는 도달하지 않는다. 운영 binary를 그대로 유지하는 것과
  최신 소스로 운영 OTA를 발행하는 것을 구분한다. 복구는 호환되는 과거 소스·설정으로만 수행한다.
- 태그 기록 실패는 성공한 배포 URL과 실행 기록을 보존하고 기록만 복구한다. 운영 자동 배포 재활성화를 복구로 쓰지 않는다.

## 검증 전략

[quickstart.md](quickstart.md)에 따라 환경 조합·API 주입·캐시·SHA 검사·모바일 분기를 검증한다.
자동/실기기, 새 실행/캐시 재사용을 구분한다. 외부 확인 없이 실제 전환 완료로 기록하지 않는다.

사용자 리뷰로 어드민 SPA 전환을 취소했다. 기존 Vercel Nitro 배포를 유지하고 개발 빌드에만
`cloudflare_module` preset을 지정한다. 어드민 정적 fallback과 별도 `vercel.json`은 추가하지 않는다.

5a의 [Dev iOS 설정 연결](dev-mobile-config.md)은 운영 `1.0.10`을 유지한다. 운영 검사 범위 분리를
선행 리뷰 단위로 적용한 뒤 Dev 프로필을 추가했다. 최초 빌드·제출은 완료했으며 실기기 확인은 미완료다.

## 2026-11-30 정책 변경 — Dev fingerprint 전환

사용자 리뷰로 Dev 네이티브 자동 빌드를 후순위로 미루고 Expo 기본 runtime 정책을 사용한다.
위 단계표의 6a·6b 자동 분류·빌드 계획은 다음 내용으로 대체한다.

- Dev만 `runtimeVersion.policy=fingerprint`로 변경한다. 운영 `appVersion`·버전 `1.0.10`은 유지한다.
- Dev 빌드와 OTA에 같은 Doppler 설정을 제공하고 Expo가 계산한 runtime으로 수신 호환성을 구분한다.
- GitHub 성공 빌드 검색·지문 artifact·별도 skip/ota/build 분류 workflow는 제거한다.
- 기존 운영 `native-snapshot`·`compareNative`와 PR 버전 검사는 유지한다. Dev 정책으로 실행하지 않는다.
- Dev 네이티브 빌드·내부 TestFlight 제출은 기존 수동 workflow를 사용한다.
- 후속 OTA 연결은 기존 CI 모바일 영향 판정·검증 성공 → 최신 main 확인 → dev 채널 게시로 단순화한다.
  게시 기록·네이티브 빌드 검색은 하지 않으며 실패분은 재실행 또는 수동 update로 처리한다.
- Dev OTA는 실기기 검증과 별개로 자동 게시한다. 기존 appVersion 앱에는 fingerprint OTA가 적용되지 않는다.

이번 검토 단위는 Dev 정책 변경과 불필요한 기준 보관 코드 정리다. 이후 Doppler→EAS 공개 설정
전달과 Firebase plist를 포함한 Build/OTA 지문 일치를 확인하고 자동 OTA를 연결한다.
SDK의 환경별 설정을 확인하기 전에 불완전한 게시 명령을 추가하지 않는다.

### 설치와 운영 전환

기존 Dev 앱은 appVersion runtime을 내장하고 있으므로 새 fingerprint OTA를 받지 않는다.
새 Dev IPA를 수동 빌드·제출·설치한 뒤 로그인·푸시·웹뷰 및 호환 OTA 수신을 검증한다.
현재 소스 버전은 올리지 않는다. 빌드 번호는 기존 EAS 설정으로 자동 증가한다.
운영은 Dev 검증 후 다음 1.0.11 바이너리에 정책을 적용하여 심사·출시하는 계획이며,
이번 변경에서 운영 정책 전환이나 빌드·심사 제출을 실행하지 않는다.

### 운영 fingerprint 전환 선행 검사

사용자 요청에 따라 Dev OTA 수신이 검증됐다고 가정해 운영 전환을 준비한다. 실제 기기 수신은
확인되지 않았으며 검증 성공으로 기록하지 않는다. PR 검사는 기준 브랜치의 검사기를 사용하므로,
정책 전환 전에 운영 native-snapshot이 `appVersion`과 `fingerprint`를 모두 읽도록 확장한다.
기존 버전 증가 검사는 이 단계에서 유지한다. 이후 리뷰 단위에서 운영 runtime·버전·자동 OTA를
변경하며, 설치된 appVersion 앱은 새 fingerprint OTA를 받지 않는다. 문제 시 이 검사 허용 변경을
되돌릴 수 있고 기존 운영 빌드와 OTA 설정은 그대로다.

### 운영 1.0.11 fingerprint 전환 준비

운영 앱 버전을 `1.0.11`로 올리고 Dev와 동일한 fingerprint runtime 정책을 적용한다.
기존 운영 앱은 변경되지 않으며 새로운 runtime은 새 IPA를 설치해야 수신할 수 있다.
운영 IPA 빌드·제출·심사·출시는 별도로 수행하고 자동 OTA는 이 단계에서 활성화하지 않는다.
문제가 있으면 정책·버전 변경을 되돌리고, 이미 제출된 바이너리는 수정 빌드로 복구한다.
Dev 기기 OTA 수신은 사용자 요청대로 검증됐다고 가정하며 실제 검증 기록으로 취급하지 않는다.

운영 자동 OTA는 사용자 요청에 따라 1.0.11 운영 IPA 제출 후 활성화한다. CI의 모바일 영향
판정과 검증 성공 뒤 `testflight` 채널에 게시한다. 심사·출시와 실기기 OTA 수신은 아직
확인되지 않았다. 운영 Firebase plist와 운영 빌드의 웹 URL·APNs 설정을 사용하며,
최신 main이 아니면 게시하지 않는다. 같은 fingerprint의 앱만 OTA를 수신한다. 실패 시 자동
job을 비활성화하고 동일 runtime의 이전 업데이트 또는 수정 IPA로 복구한다.

### 복구

Dev 자동 게시를 중단하고 필요하면 같은 fingerprint의 이전 업데이트를 재게시한다.
네이티브 정책을 되돌릴 때는 해당 정책을 내장한 새 Dev IPA가 필요하며 runtime 문자열을 강제로
맞춰 기존 앱에 다른 네이티브 구성의 OTA를 전달하지 않는다. 운영 배포는 변경하지 않는다.

### 이번 변경 검증

운영 변경 전후 버전·Expo 지문·빌드 설정 digest가 동일함을 확인했다. 실제 Doppler Dev 설정으로
fingerprint 정책·앱 식별자·버전 유지, 같은 plist의 임시 경로 변경 시 지문 동일,
APNs entitlement 변경 시 지문 변경을 확인했다. 설정 원문은 출력하지 않았다.
모바일 타입 검사, 운영 버전 정책 테스트 14개, 변경 코드 린트·포맷, Actionlint·ShellCheck,
Expo Doctor 20/20을 새 실행으로 통과했다. Turbo 캐시는 사용하지 않았다.
실제 새 IPA 빌드·OTA 게시·수신·실기기 검증은 하지 않았다.

## Dev Build/OTA 공개 설정 연결

수동 Dev 빌드는 Doppler 공식 `run --mount --mount-template`으로 공개 설정을 임시 파일로
제공한다. `.github/templates/mobile-dev.env.tmpl`에 필요한 6개 값만 선언한다.
Node의 `--env-file`로 같은 파일을 읽어 EAS `preview` 동기화와 IPA 빌드를 순서대로 실행한다.
직접 dotenv를 생성하거나 `GITHUB_ENV`에 공개 설정을 복사하는 Node 코드는 사용하지 않는다.

대상은 `API_BASE_URL`, `MOBILE_WEB_URL`, `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_WEB_CLIENT_ID`,
고정 `APP_VARIANT=dev`, `APNS_ENVIRONMENT=production`이다. `--only-secrets`로 Doppler에서
가져올 4개 키를 제한하며 누락은 CLI가 차단한다. 토큰·Firebase plist·runner 경로는 템플릿에
포함하지 않는다. EAS CLI를 실행하기 전에 Doppler 토큰도 환경에서 제거한다.
운영 profile에는 동기화를 실행하지 않으며 EAS preview의 다른 키를 일괄 삭제하지 않는다.

Doppler CLI에서 일반 env mount와 only-secrets를 함께 쓰면 JSON 파싱 오류가 발생했다.
템플릿 mount는 JSON 입력을 받아 렌더링하므로 같은 제한을 유지하면서 정상 동작함을 확인했다.
Doppler가 mount 파일의 생성·정리를 맡고 Firebase plist만 기존 always 단계에서 삭제한다.
동기화가 실패하면 빌드를 실행하지 않는다. 기존 setup-eas Action은 고정 버전 CLI의 Node 진입점을
output으로 제공하며 설치 방식은 유지한다.

후속 OTA도 같은 템플릿·Dev 설정과 `eas update --environment preview`를 사용한다.
Firebase plist는 지문 계산에 별도 임시 제공한다. 자동 게시와 실기기 검증은 이번 단계에서
실행하지 않는다. 수동 빌드와 OTA는 mobile-testflight-dev 동시 실행 그룹을 공유한다.
설정 문제는 Doppler 값을 이전 값으로 복구한 뒤 Dev 공개 설정을 다시 동기화한다.
네이티브 구성 변경 시 새 Dev IPA가 필요하며 운영 환경을 Dev 복구 대상으로 사용하지 않는다.

실제 Doppler mount와 Node env-file을 사용하고 EAS 명령만 모의 실행하여 공개 키 6개 제한,
동일 값 전달, 토큰 제외, 정상·실패 시 자동 정리, 동기화 실패 시 빌드 중단을 검증했다.
포맷·Actionlint·ShellCheck·diff 검사도 새 실행으로 통과했다. EAS 원격 동기화·IPA 빌드·OTA
게시·실기기 수신은 실행하지 않았다. 앱 코드 변경이 없어 타입 검사·전체 테스트는 반복하지 않았다.

## Dev 수동 OTA 연결

자동화를 활성화하기 전에 실제 수신을 검증할 수 있도록 기존 `mobile-manual.yml`에
`operation=update`를 추가한다. 새 별도 진단 workflow는 만들지 않는다. main에서만 실행하며
`testflight-dev` 프로필만 허용한다. 운영 update는 source 단계에서 실패한다.

Dev 빌드와 같은 macOS runner·의존성 설치·Doppler 템플릿·APNs production·Firebase 파일을 사용한다.
같은 mount 파일로 EAS preview 동기화 후 `eas update --platform ios --channel dev
--environment preview`를 실행한다. 게시 메시지에 소스 SHA·실행 ID·회차를 기록한다.
실제 네이티브 호환성은 Expo fingerprint가 구분하고 자체 빌드 조회·지문 비교는 하지 않는다.
동기화 실패 시 게시를 중단하고 mount·plist는 종료 시 정리한다. build/submit/update는 같은
profile별 concurrency 그룹을 공유한다.

순서는 fingerprint Dev IPA 빌드·제출·설치 → 수동 update → 같은 runtime의 기기 수신 확인이다.
새 정책을 내장하지 않은 이전 Dev 앱은 이 OTA 검증 대상이 아니다. Build/OTA runtime 일치와 실제 수신은 후속 실기기 검증으로 확인한다.
main CI 자동 연결은 아래 후속 단계에서 활성화하며 게시 성공을 기기 검증 완료로 보지 않는다.
문제가 있으면 Dev update 실행을 멈추고 동일 fingerprint의 이전 업데이트 또는 수정 IPA로 복구한다.

실제 Doppler mount를 사용하되 EAS 명령은 모의 실행하여 preview·dev·ios 제한, 동일 설정 전달,
소스 메시지, 동기화 실패 시 게시 중단, 파일 정리를 확인했다. source 단계의 기존 운영/Dev 빌드,
Dev update 허용·운영 update 차단 4개 사례와 Actionlint·ShellCheck·포맷·diff 검사를 새 실행했다.
실제 EAS 동기화·OTA 게시·IPA 빌드·기기 수신은 실행하지 않았다. 앱 코드 변경이 없어 타입 검사와
전체 테스트·Doctor는 반복하지 않았다.

## Dev 자동 OTA 실행 경로 연결

수동 update의 게시 job을 `mobile-dev-update.yml` 재사용 workflow로 옮긴다.
`ci.yml`의 Dev OTA job은 main push에서 기존 mobile-impact의 required=true이고
mobile-impact·verify가 모두 성공한 경우에만 실행한다. PR과 CI 수동 실행은 제외한다.
별도 workflow_run 자동 workflow는 제거하며 게시 실패는 CI의 해당 배포 job 실패로 표시된다.
웹 배포 job과는 독립적으로 실행한다. 실기기 검증 전에도 Dev 자동 OTA를 게시하며 운영은 비활성화한다.
수동 workflow와 CI의 OTA 호출 job은 mobile-testflight-dev concurrency를 공유한다.
재사용 workflow에는 중복 concurrency를 두지 않는다. Dev build·submit은 수동으로 유지한다.

CI가 이번 push의 모바일 영향을 한 번만 계산한다. 마지막 OTA SHA 조회·배포 쪽 Turbo 감지와
전체 Git 이력 checkout은 제거한다. 이전 게시 실패 후 웹만 변경되면 자동 재시도하지 않는다.
실패 실행을 재실행하거나 최신 main에서 Dev 수동 update를 실행한다. 과거 SHA의 자동 재실행은
최신 main 확인에서 생략되므로 이 경우 수동 update를 사용한다.
최신 main 조회·동기화 오류는 실패로 남긴다. 수동 update는 실행 시점 main을 게시한다.
문제 발생 시 CI의 Dev OTA job 조건을 비활성화하고 동일 runtime의 이전 OTA 또는 수정 IPA로 복구한다.

최신 main 확인과 설정 동기화·게시를 별도 Actions step으로 유지하고 outputs와 if로 연결한다.
Doppler mount에는 동일 공개 설정의 동기화·OTA 실행만 남긴다. always 단계에서 Firebase 파일을 정리한다.
CI 호출 조건과 최신 main 확인을 모의 검증하고 Actionlint·ShellCheck·포맷·diff를 새 실행한다.
게시 단계는 변경하지 않아 앞서 통과한 실제 Doppler mount·모의 EAS 검증을 반복하지 않는다.
실제 OTA 게시·IPA 빌드·기기 수신은 실행하지 않는다.

## 운영 웹·어드민 배포 태그 — 첫 구현 단위

기존 Deploy Manual의 Vercel 배포 성공 후 annotated tag를 생성한다. 별도 HTTP 응답·smoke
검사는 추가하지 않는다. 태그 생성 시각의 KST 분 단위로 이름을 결정하고 앱별 동시 실행을 제한한다.
태그 설명과 Actions Summary에 앱·운영 환경·배포 URL·실제 SHA·실행 회차 링크를 기록한다.
별도 Vercel API 조회와 배포 ID 기록은 하지 않는다. 같은 분에 태그가 겹치면 기록이 실패하며,
기존 태그는 덮어쓰지 않는다. contents: write는 운영 배포 job에만 부여한다.

배포 실패에는 태그가 생성되지 않는다. 기록 실패는 배포 성공과 구분해 Summary에 남긴다.
기록 복구는 아래 수동 절차를 사용한다.
기록 실패 시 배포 job 전체를 재실행하지 말고 성공한 배포 URL을 보존한다.
문제가 있으면 기록 step만 중단하며 기존 Vercel 배포는 유지한다. 태그는 배포 트리거가 아니다.

기록 복구 시 저장된 URL·SHA와 Actions 실행 링크로 다른 이름의 annotated tag를 생성한다.

### 배포 기록 수동 복구

1. 실패한 Deploy Manual 실행의 해당 앱 job에서 `Deploy Production` 성공과 Summary의 SHA·배포 URL을 확인한다.
   같은 실행의 URL을 기록한다. 배포 job 전체를 재실행하면 운영 배포가 다시 실행된다.
2. GitHub의 태그 목록에서 해당 배포 URL이 이미 기록됐는지 먼저 확인한다. 이미 있다면 새 태그를 만들지 않는다.
3. 태그가 없다면 다음 명령의 값을 확인한 배포 정보로 바꾼다. `TAG`는 원래 KST 분 단위 이름을 사용하고,
   같은 이름이 이미 있으면 사용하지 않은 `-2`, `-3`을 붙인다. 원격 태그를 덮어쓰지 않는다.

```sh
git fetch origin --tags
APP_ID=web
TAG=web-prod/YYYYMMDD-HHmm-2
DEPLOYED_SHA='<배포한_커밋_SHA>'
DEPLOYMENT_URL='<Vercel_배포_URL>'
RUN_URL='<Actions_실행_URL>'
git tag -a "$TAG" "$DEPLOYED_SHA" -m "Production: $APP_ID" \
  -m "Deployment: $DEPLOYMENT_URL" -m "Commit: $DEPLOYED_SHA" -m "Actions: $RUN_URL"
git push origin "refs/tags/$TAG"
```

어드민은 `APP_ID=admin`과 `admin-prod/` 이름을 사용한다. push가 실패하면 기존 원격 태그를
이동하거나 강제 push하지 않고 원인을 확인한다. 성공 후 GitHub에서 태그와 메시지를 확인한다.

## 운영 웹·어드민 이전 배포 복구

1. 장애가 난 웹 또는 어드민의 Vercel 프로젝트에서 현재 운영 배포와 이전 정상 배포 URL을 확인한다.
   Git 태그와 Actions Summary가 있다면 배포 URL·SHA를 함께 대조한다.
2. Vercel 대시보드의 해당 프로젝트에서 이전 운영 배포를 선택해 **Instant Rollback**을 실행한다.
   이전 빌드를 다시 제공하므로 당시 빌드 환경과 설정이 적용된다. Hobby 플랜에서는 직전 운영 배포만
   롤백할 수 있고, 복구 가능한 대상은 Vercel 화면에서 확인한다.
3. 운영 도메인에서 로그인과 주요 화면을 확인하고, 복구 대상 URL·SHA·시각·결과를 장애 기록에 남긴다.
   웹과 어드민은 서로 다른 프로젝트이므로 장애 대상만 복구한다.
4. 원인을 수정하고 검증한 새 운영 배포로 돌아갈 때 Vercel의 **Undo Rollback** 또는
   `vercel promote <배포_URL>`을 사용한다. 롤백 중에는 운영 도메인 자동 연결이 중지되므로
   새 빌드 성공만 보고 공개 전환이 완료됐다고 판단하지 않는다.

절차는 [Vercel Instant Rollback 안내](https://vercel.com/docs/instant-rollback)를 기준으로 한다.
실제 운영 롤백과 복구 검증은 실행하지 않았으며, 최초 실행 시 대상과 결과를 별도로 기록한다.

## 웹·어드민 API 환경 변수 검증 보완

- 요구사항: 두 앱은 Doppler로 주입한 `VITE_API_BASE_URL`을 초기화할 때 HTTP(S) URL로 검증하고, 값이 없거나 잘못되면 초기화를 중단한다. 상대 경로로 조용히 대체하지 않는다. 브라우저와 관리자 SSR에 같은 계약을 적용한다.
- 설계: 각 앱이 독립된 환경 경계에서 `@t3-oss/env-core`와 기존 Zod를 사용한다. `VITE_` 공개 값만 클라이언트 스키마에 두며 API 클라이언트에 검증된 값을 전달한다. Vite 빌드 시 별도 검증은 추가하지 않는다.
- 범위: API 주소만 필수로 검증한다. 분석·관측·지도 등의 선택 설정은 유지하며 모바일 EAS 설정 추출은 별도 항목에서 다룬다.
- 헌법 점검: 원본 `747ed74f`, 적용 범위는 앱 설정 경계이며 생성 API와 공용 공개 계약은 변경하지 않는다. 의존성은 고정 버전과 공통 catalog를 사용한다. 개인정보·비밀 값은 공개 스키마에 두지 않는다.
- 검증: 각 앱에서 정상 URL, 미설정, 빈 값과 잘못된 URL을 시험하고 실제 초기화 경로와 관리자 SSR 호환성을 확인한다. 기존 선택 기능 정책, lint·typecheck도 확인한다. 외부 배포는 수행하지 않는다.
- 실패와 복구: 배포 전 해당 환경의 Doppler 값을 바로잡고 재검증한다. 배포 후 장애라면 기존 운영 웹·어드민 이전 배포 복구 절차를 사용한다.

## 운영 EAS 설정 추출의 타입 안전성

- 기존 구조 검사 제외 방침을 변경해 JSON의 루트와 `build`만 배열이 아닌 객체인지 검사한다. 프로필 내용과 `cli`의 세부 유효성은 검사하지 않고 EAS에 맡긴다.
- 유효한 기존 설정의 `base`·`testflight`·`cli` 추출 순서와 JSON 출력을 유지한다. 구조가 없거나 잘못되면 비교 digest를 만들지 않고 명확한 오류로 중단한다.
- 실제 `eas.json`과 대표 입력의 추출 결과 및 digest 유지, 잘못된 JSON과 루트·build의 누락·원시값·배열을 검증한다. 실패하면 올바른 EAS 설정으로 수정하고 검사를 다시 실행한다.
- 타입 안전한 추출 후 `typescript/no-unsafe-assignment`를 전역 오류로 적용한다. 생성 파일, 네이티브 배포 정책, 외부 서비스는 변경하지 않는다.
