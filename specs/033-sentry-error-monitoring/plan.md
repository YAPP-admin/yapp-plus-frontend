# 구현 계획: 개발·운영 Sentry 오류 추적

**브랜치**: `DongjaJ/sentry` | **작성일**: 2026-12-03 | **명세**: [spec.md](spec.md)

**이슈**: [#720](https://github.com/YAPP-admin/yapp-plus-frontend/issues/720)

## 요약

세 앱의 오류 수집·정제·배포 산출물 연결을 앱별로 도입한다. Sentry 프로젝트는 앱별 3개이고
환경은 development·production 두 개다. PR Preview는 설정 필수 검사·전송·업로드에서 제외한다.
조직·CLI·프로젝트 준비와 웹 오류 전용 초기 구현은 완료했다. 2026-12-05 사용자 승인으로 Tracing·Replay·Profiling·진단 로그까지 확대했으며 기본 오류 진단 복원(T035)은 구현·자동 검증을 마쳤고 확대 기능 설정·정제·자동 검증(T036)은 구현했으며 실제 브라우저 수신·배포 검증(T037)은 남아 있다.

## 기술 맥락

- 언어·도구: TypeScript, Node.js 24.20.0, pnpm 12.3.4. mise 고정 버전을 사용한다.
- 회원 웹: React·Vite·Stackflow·TanStack Query·react-error-boundary.
- 관리자: TanStack Start 1.169.0·Router 1.170.43·Nitro 3.0.260903-beta. Start 공식 SDK 최소 버전을 충족하고 Router는 Start의 직접 의존 버전에 맞춘다.
- iOS: Expo 58·React Native 0.88.1·Expo Router·fingerprint runtime.
- 배포: Cloudflare 개발 웹·관리자, Vercel 운영, xcode-27 로컬 IPA·EAS dev/testflight OTA.
- 저장소·성능: 신규 DB·공용 패키지 없음. 수집 장애가 사용자 응답을 기다리게 하지 않는다.
- 검증: Vitest·Testing Library, 두 관리자 preset 빌드·Workers 실행, 실기기 TestFlight.
- 의존성 후보: JS SDK 11.23.0, React Native SDK 8.28.1(Expo 58 권장 범위). JS는 조사일 npm 조회, 모바일은 Expo 58 권장 범위이며 구현 시
  호환성·release age·설치 스크립트 정책을 확인하고 catalog에 정확한 버전으로 고정한다.

## 헌법 점검

기준 원문: origin/main `51201f3d6317845fe71c55c5ae11a4be29e6f5d2`의 AGENTS.md와
현재 `.specify/memory/constitution.md`. 문서 작성 당시 작업 브랜치는 원격보다 69커밋 뒤였다. 2026-12-05 사용자 승인으로
origin/main `c9800764`까지 fast-forward하고 최신 앱·배포 지침을 재확인했다.

| 원칙                | 설계 전·후 판단과 근거                                                            |
| ------------------- | --------------------------------------------------------------------------------- |
| 제품 맥락·최소 범위 | 적용. 기존 회원·운영진 기능의 장애 진단만 추가하고 Preview를 제외한다.            |
| 앱·공개 계약 경계   | 적용. 앱 내부 모듈을 사용하고 API·브리지·생성 코드는 변경하지 않는다.             |
| 도구·의존성         | 적용. 기존 런타임을 유지하며 Sentry에 필요한 SDK만 고정한다.                      |
| 가까운 검증         | 적용. 분류·정제·배포 순서는 단위 검사, SDK 전송·심볼은 실제 앱으로 검증한다.      |
| 리뷰·복구·크기      | 적용. 문서·웹·관리자·모바일을 별도 리뷰 단위로 두고 650줄부터 PR 분리를 검토한다. |
| 외부 변경           | 적용. #720이 기준이며 Git·계정·배포 변경은 승인 범위를 확인한다.                  |

서버의 Cloudflare 어댑터는 공식 Nitro 통합 예제가 없으므로 관리자 단계 시작 시 호환성 검증을
필수 통과 조건으로 둔다. 실패하면 플랫폼 변경이나 기능 누락으로 우회하지 않고 리뷰에 보고한다.

## 구조와 인터페이스

문서는 이 디렉터리의 spec·plan·research·data-model·contracts·quickstart·tasks·validation으로 구성한다.
제품 코드는 `apps/web/src/app/monitoring`, `apps/admin/src/monitoring`, `apps/mobile/src/monitoring`에
앱 내부 진입점을 둔다. 공통 API와 브리지 타입은 유지한다. 환경 변수 계약은
[contracts/monitoring.md](contracts/monitoring.md)를 따른다.

- 웹은 API setup·React root보다 먼저 초기화한다. Query/Mutation의 전역 오류 처리와 기존 오류 경계에
  보고를 연결하며 shared UI에는 앱이 보고 callback을 주입한다. generated SDK는 수정하지 않는다.
- 관리자는 NITRO_PRESET에서 정한 빌드 상수와 상대 경로 dynamic import로 Node·Worker 서버 모듈을 분리하고 브라우저에서 서버 코드를 import하지 않는다.
  Start는 1.169.0 이상 호환 버전으로 최소 업그레이드하며 CSRF 기본 보호를 보존한다.
- Vercel은 공식 TanStack SDK의 서버 시작 초기화·request/function middleware를 사용한다.
- 두 preset에 공식 sentryTanstackStart 플러그인을 적용해 활성 빌드의 hidden 소스맵·debug ID와 최종 Nitro map의 원본 코드 합성을 사용한다. Node는 instrument.server.ts의 Nitro 시작 훅으로 초기화하고 Workers는 요청별 바인딩으로 초기화한다. 활성 관리자 빌드에서는 플러그인이 업로드·map 삭제까지 담당하고 release 자동 생성·telemetry는 끈다. 관리자 build만 캐시를 끄고 업로드 토큰을 passThroughEnv로 전달해 재실행에서도 업로드를 보장한다. start.ts는 createIsomorphicFn으로 서버 middleware를 브라우저 번들에서 제외하고 CSRF middleware를 명시한다.
- 관리자의 공통 정책은 monitoring/policy.ts·observability.ts에서 공유하고, client 진입점이 SDK 보고·Router 추적 함수를 report-error.ts에 등록한다. 공유 앱 코드는 브라우저 SDK를 직접 import하지 않는다. React 19 root 오류 콜백은 수집 활성 상태에만 연결하며 서버 응답 middleware에서 Document-Policy를 제공한다.
- Cloudflare는 Nitro가 요청에 제공하는 runtime.cloudflare의 env·context를 검증해 Worker SDK의
  withSentry에 전달하는 소스 관리 서버 어댑터를 사용한다. Start handler의 opts와 waitUntil을 보존한다.
  request/function middleware는 보고 소유자를 정해 중복 초기화·보고를 피한다.
- iOS는 초기화 모듈·Expo 플러그인·Metro 설정·루트 wrapper와 WebView 생명주기 오류를 연결한다.
  SDK 기본 release/dist를 유지하고 variant·SHA·update ID·runtime을 진단 태그로 추가한다.

## 수집과 배포 동작

- 설정이 없거나 disabled이면 초기화·필수 검사·업로드를 생략한다. 수집 대상 배포는 명시적 enable과
  유효한 앱별 DSN·환경·release를 요구한다. NODE_ENV=production만으로 활성화하지 않는다.
- ApiError·검증된 HTTP status로 4xx/5xx를 분류한다. 취소·인증·오프라인 판정은 기존 도메인 규칙을
  재사용하고 임의의 TypeError 전체를 오프라인으로 간주하지 않는다. 원본 응답 body는 읽거나 첨부하지 않는다.
- 같은 Error 객체의 중복 제거는 SDK에 맡기고 SDK의 미처리 예외·React 보고와 함께 통합 검증한다.
  서로 다른 요청·새 오류까지 메시지 문자열로 합치지 않는다.
- SDK 기본 integration을 기준으로 필요한 설정만 변경한다. 오류 메시지·스택·cause를 보존하고 민감 필드만 정제하며 이벤트 전체 재구성을 제거한다. 네트워크·탐색 breadcrumb를 정제하고 콘솔·DOM 원문은 제외한다.
- 개발·운영의 오류·trace·Replay 세션/오류·지원되는 profile 샘플링은 1.0이다. 명시적 진단 로그를 허용하며 오류·span·Replay·로그의 별도 전송 경로마다 민감값을 검증한다.
- 웹 Browser Profiling은 Chromium과 Document-Policy: js-profiling이 필요하다. Safari·WKWebView에서는 미지원으로 기록한다. Stackflow 탐색의 trace 연결은 실제 전환으로 확인한다.
- 관리자 Node/Workers의 tracing·로그를 검증한다. 서버 profiling은 런타임별 SDK 지원·추가 의존성을 해당 단계에서 확인하며 Workers에 Node profiler를 넣지 않는다.
- 모바일은 Hermes JS·iOS native profiling과 Replay 지원·마스킹을 새 바이너리로 확인한다. WebView 내용은 웹 Replay가 담당하고 모바일 Replay의 WebView 영역은 차단·마스킹을 검증해 이중 원문 녹화를 막는다.
- 웹 build는 hidden 소스맵을 만들고 배포 upload는 Turbo 캐시로 생략되지 않게 별도 실행한다.
  debug ID 주입이 최종 파일과 대응되는지 확인한 뒤 업로드하고 공개 .map을 제거한 후 게시한다.
- 두 관리자 preset은 공식 플러그인으로 최종 서버·클라이언트 산출물을 각각 업로드하고 생성한 map을 제거한다. release는 앱명과 checkout SHA로 고정한다.
- IPA는 빌드 시 JS 소스맵·dSYM 업로드 성공을 요구하며 업로드 비밀 없이 public config 평가가 가능해야 한다.
- OTA는 기존 환경 동기화 뒤 같은 환경으로 expo export를 한 번 실행하고 해당 dist를 업로드한다.
  성공 후 eas update --skip-bundler --input-dir로 같은 산출물만 게시한다. 환경·channel·runtime을 교차 확인한다.
- 업로드 실패 시 게시하지 않는다. 동일 소스·산출물 재시도 절차를 기록하며 비밀 없는 산출물만
  비공개 저장소에 제한 보관한다. 공개 GitHub artifact에는 소스맵을 올리지 않는다.

## 리뷰 단위와 복구

1. 연결·명세: 이 문서와 수집·설정 계약을 리뷰한다. 앱 코드는 아직 수정하지 않는다.
2. 회원 웹: 개발 배포에서 실제 오류·정제·소스맵·업로드 실패를 검증한 뒤 리뷰한다.
3. 관리자: Start/Router 최소 업그레이드를 별도 PR로 먼저 리뷰한다. 이후 SDK 설치·Cloudflare 어댑터 검증을 진행하고 두 preset·CSRF·요청 격리를 확인해 리뷰한다. 업그레이드와 두 SDK 설치를 합치면 lockfile만 803줄이므로 같은 PR에 넣지 않는다.
4. 모바일: SDK·Expo/Metro 준비, 오류/관측 수집, IPA/OTA 전달을 각각 800줄 미만 리뷰로 분리한다. 공동 출시 계약의 1.0.12와 fingerprint를 유지하고 두 새 바이너리·OTA를 검증한다.
5. 운영 확인: 검증된 main 배포 후 실제 원본 스택을 확인하고 임시 오류 trigger를 제거한다.

각 리뷰 단위는 lockfile까지 계산해 PR 800줄 미만으로 분리한다. 최소 의존성 변경만으로 초과하면
실제 줄 수와 이유를 먼저 보고한다. 브랜치·commit·push·PR·배포 승인을 리뷰 승인으로 대체하지 않는다.
웹·서버는 이전 플랫폼 배포로 복구하고, 모바일은 동일 variant·fingerprint의 정상 OTA 또는
내장 bundle로 복구한다. 네이티브 결함은 새 수정 바이너리가 필요하다.

## 회원 웹 단계의 PR 분리

문서와 웹 SDK 의존성 준비만으로 650줄을 넘으므로 수집 구현과 배포 연동을 후속 PR로 분리한다.
의존성은 `7f7497ee`에 먼저 커밋했고, 문서는 별도 커밋으로 관리한다.
첫 PR은 문서와 고정 SDK 설치 검증만 포함하고 수집 활성화·배포 변경은 포함하지 않는다.
후속 PR은 오류 수집·정제·회귀 테스트, 관측 기능 확대, 소스맵·배포 순서로 나눈다. 확대 구현 전 누적 변경량을 계산하고 필요하면 별도 브랜치 생성을 승인받는다.
각 PR은 실제 base와 lockfile·untracked를 포함해 다시 계산하며 800줄 미만을 유지한다.
commit·push·PR 생성은 별도 승인 후 수행하고 같은 PR에서 commit만 나눠 크기를 회피하지 않는다.

## 검증 계획

[quickstart.md](quickstart.md)의 사례를 수행하고 [validation.md](validation.md)에 새 실행·캐시·미실행을 기록한다.
단계별 관련 테스트·타입·포맷·린트, 두 preset 빌드와 Workers 실행, Expo Doctor를 포함한다.
전체 check/build는 CI 결과를 확인하며 로컬 전체 실행은 광범위한 최종 변경 검증이 필요할 때 수행한다.
현재 브랜치 AGENTS와 사용자가 제공한 지침의 전체 check/build 요구도 최종 검증 범위에 유지한다.
이 문서 단계에서는 문서 구조·링크·작업 번호·포맷만 검사한다.

## T036 웹 관측 설정의 구현 경계

- BrowserSession은 모든 integration setup이 끝나기 전에 세션 정제 hook을 등록해 첫 전송부터 IP를 제거하고 did는 현재 내부 회원 ID로 맞춘다. 오류·span·로그는 각각의 SDK hook에서 정제한다.
- Replay는 SDK 기본 transport·압축을 사용한다. 텍스트/입력 마스킹·미디어 차단과 본문 수집 비활성화를 유지한다. 메타데이터 URL은 event processor, 추가 네트워크·탐색 이벤트는 beforeAddRecordingEvent에서 정제한다. 녹화 JSON·DOM 속성·profile 자료는 재작성하지 않는다.
- 녹화 내부 페이지 URL·일부 DOM 속성은 기본 마스킹으로 제거되지 않는다. 민감 영역은 공식 data-sentry-block으로 차단하고 실제 녹화의 URL·속성·CSS 배경 이미지를 운영 적용 전에 점검한다. 모든 녹화 query/hash 제거를 보장하지 않으며 100% 수집 정책은 유지한다.
- tracePropagationTargets=[]로 기존 API의 CORS·공개 계약을 유지한다. 요청 시간은 수집하며 서버까지의 trace 연결은 관리자 단계에서 CORS와 함께 검증한다.

- 자동 수집 API URL은 `/api/:path`로 통일한다. OpenAPI 경로 조각을 수동 복제하지 않으며 엔드포인트별 구분은 제공하지 않는다. 요청 방식·상태·소요 시간은 유지한다.

- span·로그 속성은 허용 목록으로 제한하지 않는다. 내부 회원 ID를 제외한 사용자·인증·본문 필드만 제외하고 문자열의 알려진 민감값과 URL을 정제한다. 새 SDK 속성·측정값·본문 크기·span 연결은 보존한다. 제품 코드는 원본 사용자 정보·응답·입력값을 진단 속성에 첨부하지 않는다.
- Replay는 성능·설정 이벤트 구조를 보존하며 URL과 알려진 민감 필드만 정제한다. 콘솔·DOM breadcrumb 원문 제외는 유지한다. 메타데이터의 SDK context·태그·정규화한 탐색 이름도 보존한다. 이 필드 기반 처리는 임의의 중첩 개인정보를 모두 탐지하는 장치가 아니다.

- 앱 Provider에서 인증 cache를 구독해 최초 복원·계정 전환·승인 대기의 내부 회원 ID만 setUser로 연결한다. 로그아웃·탈퇴·재인증 필요·cache 제거·구독 해제는 식별값을 지우고 일시 실패는 유지한다. 인증 feature·브리지 계약은 변경하지 않는다. 오류·Replay는 user.id만, span·로그는 user.id 속성만 허용하며 다른 사용자 정보와 인증·본문 제외는 유지한다. 롤백 시 사용자 연결을 해제하고 기존 사용자 필드 제거 정책으로 복구한다.

## T011부터 T014 웹 배포 구현 경계

- hidden map은 활성 웹 빌드에만 생성한다. 기존 GitHub Actions에서 공개 환경·SHA release를 직접 주입하고 env -u SENTRY_AUTH_TOKEN으로 빌드에서 업로드 토큰을 제거한다. 신규 SDK/plugin 의존성은 추가하지 않고 고정 @sentry/cli@4.6.0으로 최종 산출물에 debug ID를 주입한다.
- 업로드는 Turbo 밖에서 처리하며 CLI 처리 완료 확인 후 map을 삭제한다. Cloudflare는 업로드 뒤 최신 main을 다시 확인하고 게시한다. Vercel 웹은 prebuilt static 산출물을 처리한 뒤 게시하며 관리자 경로는 유지한다.
- 두 웹 호스팅에 Document-Policy: js-profiling을 연결한다. 저장소에 기존 웹 CSP 제한은 없어 새 CSP는 만들지 않는다. 실제 플랫폼 응답의 CSP·worker 실행과 지원 브라우저 수신은 T037에서 확인한다.

- 웹 배포용 별도 실행 스크립트·테스트·TypeScript 설정은 두지 않는다. 기존 Actions에 고정 CLI inject·upload·map 삭제를 직접 연결하며 업로드 실패는 기본 셸 오류 전파로 게시를 중단한다.

- 2026-12-07 사용자 지시로 deploy-preview.yml과 해당 workflow만 사용하던 deployment-config-changed action을 제거한다. Vercel action의 Preview 분기·전용 입력도 제거하고 운영 배포만 지원한다. 개발·운영·PR CI·Storybook 배포와 EAS preview 환경은 유지한다.

- 웹 실제 수신 검증에서 서버 추정 지역 정보가 남는 것을 확인해 프로젝트의 IP 저장 차단과 $user.geo.** 제거 규칙을 적용한다. SDK의 전송 전 정제만으로 서버 추정 값까지 제거됐다고 간주하지 않는다. 이후 앱 단계에도 같은 서버 설정을 확인한다.

## T020부터 T022 관리자 배포 구현 경계

- 개발 Cloudflare와 운영 Vercel은 활성 관리자 빌드에서 공식 Sentry 플러그인으로 소스맵을 업로드·삭제한다. 별도 관리자 inject/upload/find 명령을 두지 않는다. 기존 배포 대상·트리거와 Cloudflare의 최신 main 확인을 유지한다.
- apps/admin/turbo.json은 상위 env·의존성·출력을 상속하고 build의 cache만 끈다. SENTRY_AUTH_TOKEN은 passThroughEnv로 SDK 빌드 플러그인에 전달하며 캐시 키·공개 번들·runtime에는 넣지 않는다. 업로드 실패는 공식 errorHandler에서 오류를 다시 던져 빌드·배포를 중단한다. 재시도는 같은 SHA의 새 빌드·업로드로 처리한다.
- Vercel 고정 runtime 설정은 Doppler yapp-plus-admin/prd의 Production sync로 제공한다. DSN·활성화·환경은 자동 동기화하고 SHA별 SENTRY_RELEASE만 deploy --env로 전달한다. 이 config에는 업로드 토큰을 등록하지 않는다.
- Cloudflare는 네이티브 Doppler sync가 없어 기존 wrangler deploy --var 전달을 유지한다. 공유 yapp-plus dev/prd의 빌드 설정과 업로드 토큰은 기존 Doppler 실행 경로를 사용한다. 회원 웹의 캐시 밖 CLI 업로드는 이번 관리자 단계에서 바꾸지 않는다.
- Preview는 공개 활성화 값보다 비활성화를 우선하며 서버도 VERCEL_ENV=preview이면 초기화하지 않는다. 실제 서버 오류를 두 런타임에서 수신해 원본 코드와 환경·release를 검증한 뒤 임시 시험 route를 제거한다.

## 모바일 SDK 준비의 구현 경계

- 기준은 머지된 main 3a34573a다. @sentry/react-native 8.28.1은 Expo 58이 지정한 ~8.28.1 범위로 고정하며 최신 후보 8.38.0 때문에 Expo 검사를 제외하지 않는다. 모바일 SDK의 전이 JS SDK 10.75.2와 웹·관리자 JS SDK 11.23.0은 앱별 경계에서 사용하고 직접 강제로 정렬하지 않는다.
- 공식 @sentry/react-native/expo plugin에 조직·프로젝트만 전달하고 authToken·DSN·진단 SHA를 네이티브 설정에 넣지 않는다. SDK의 @sentry/cli 3.8.0 설치만 허용하고 사용하지 않는 전이 bundler plugin의 CLI 2.58.6 설치 스크립트는 차단한다.
- Metro는 저장소 lint와 Metro의 ESM 지원에 맞춰 metro.config.mjs에서 getSentryExpoConfig를 사용한다. 공개 설정의 variant·버전·fingerprint와 bundle/map debug ID를 검증한다.
- 먼저 준비 설정만 리뷰한다. 실제 Sentry 초기화·정제·WebView·라우터·관측 기능과 업로드 환경 전달은 후속 단계에서 연결한다. 출시용 IPA·OTA를 지금 생성·게시하지 않는다. SDK 제거 시 원래 Expo 기본 Metro·plugin·의존성으로 복구하며 네이티브 결함은 수정 바이너리로 대응한다.

## 회원 웹 SDK 설정 단순화 (2026-12-21)

SDK의 initialScope와 기본 통합을 사용한다. 수집 정책은 dataCollection과 Replay 설정으로 관리한다.
앱에서 이벤트를 순회해 정제하거나 폐기하지 않는다. 오류에는 API 진단과 그룹화 정보를 추가한다.
새 의존성과 공용 계약 변경은 없다. 메모리 transport와 브라우저에서 전송 직전의 필드와 압축 녹화를 확인한다.
민감값 노출이나 수집량 급증 시 이전 초기화 설정으로 복구한다. 기존 전송 자료는 별도로 점검한다.
