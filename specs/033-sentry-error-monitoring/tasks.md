# 작업 목록: 개발·운영 Sentry 오류 추적

입력: [명세](spec.md), [계획](plan.md), [조사](research.md), [계약](contracts/monitoring.md).
테스트는 명세의 성공 기준을 위해 포함한다. [P]는 독립 파일 작업 표시이며 리뷰 단계를 건너뛰지 않는다.

## 1단계 — 연결과 문서 준비

- [x] T001 조직·CLI·세 프로젝트의 준비 상태를 specs/033-sentry-error-monitoring/research.md에 기록한다.
- [x] T002 환경·수집·제외 요구사항을 specs/033-sentry-error-monitoring/spec.md에 작성한다.
- [x] T003 설계·설정 계약·검증·복구를 specs/033-sentry-error-monitoring/plan.md와 contracts/monitoring.md, quickstart.md에 작성한다.
- [x] T004 문서 리뷰와 브랜치 동기화 승인·최신 기준 재확인을 specs/033-sentry-error-monitoring/validation.md에 기록한다.

**리뷰 지점**: 문서 단계 검토 전에는 다음 단계 제품 코드를 구현하지 않는다.

## 2단계 — 구현 공통 준비

- [x] T005 구현 시점 SDK·peer·설치 정책과 최소 버전을 pnpm-workspace.yaml, pnpm-lock.yaml에 반영하고 실제 PR 줄 수를 확인한다.
- [ ] T006 수집 대상·disabled 설정과 토큰 격리 규칙을 specs/033-sentry-error-monitoring/contracts/monitoring.md 기준으로 각 배포 입력에 적용한다.

웹 SDK 11.23.0의 설치·타입·빌드 검증은 완료했다. T005는 이후 앱별 의존성 확인도 포함하므로 미완료로 유지한다.
관리자 두 SDK 11.23.0의 설치·제품 연결·Node/Worker 검증을 완료했다. 모바일은 Expo 58 권장 범위의 SDK 8.28.1 설치·Expo/Metro 설정을 T042에서 검증했고 수집 초기화·배포 연결은 후속 작업이다.
각 앱에 필요한 의존성만 해당 단계에서 설치한다. 공용 관측 패키지·빈 앱 모듈을 미리 만들지 않는다.

## 3단계 — US1 회원 웹 (MVP)

**독립 검증**: 개발 웹에서 실제 오류 한 건과 원본 스택·환경을 확인하고 기존 인증 복구를 확인한다.

- [x] T007 [US1] apps/web/src/app/monitoring/monitoring.test.ts에 설정·4xx/5xx·취소·중복·민감정보 제거 사례를 작성한다.
- [x] T008 [US1] apps/web/src/app/monitoring/index.ts와 apps/web/stackflow/src/main.tsx에 조기 초기화·정제·앱 내부 보고 진입점을 구현한다.
- [x] T009 [US1] apps/web/src/app/providers.tsx의 Query/Mutation과 app-error-boundary.tsx, shared/ui/error-boundary-policy.tsx의 기존 경계에 보고 정책을 연결한다.
- [x] T010 [US1] apps/web/src/app/providers.test.ts와 app-error-boundary.test.tsx, shared/ui/local-error-boundary.test.tsx에서 인증 복구·재전파·중복 방지를 검증한다.
- [x] T011 [US1] apps/web/vite.config.ts와 turbo.json에 hidden 소스맵 생성·환경별 캐시 입력을 연결하고 배포 단계의 CLI로 debug ID를 주입한다.
- [x] T012 [US1] .github/workflows/ci.yml과 .github/actions/vercel-deploy/action.yml에 웹 업로드→map 제거→게시를 연결하고 PR Preview 배포 workflow·전용 action을 제거한다.
- [x] T013 [US1] 기존 GitHub Actions의 업로드 실패 시 게시 차단과 Preview 설정 불필요를 격리된 셸 검증으로 확인한다. 별도 배포 스크립트·테스트 파일은 신설하지 않는다.
- [ ] T014 [US1] 개발 웹 실제 오류·필터·소스맵 검증과 변경량·남은 운영 검증을 specs/033-sentry-error-monitoring/validation.md에 제출한다.

**리뷰 지점**: 웹 수집 로직(T007부터 T010)은 `DongjaJ/sentry-web`에서 먼저 리뷰한다. 소스맵·배포(T011부터 T014)는 후속 PR로 분리하며 개발 로컬 수신만으로 완료 표시하지 않는다. 검증용 오류 trigger는 제거했다.

## 4단계 — US2 관리자

**독립 검증**: 두 preset의 브라우저·SSR·서버 함수 오류, CSRF·병렬 scope 격리를 확인한다.

- [x] T015 [US2] apps/admin/package.json과 pnpm-lock.yaml에서 Start 최소 호환 업그레이드를 적용한다.
- [x] T016 [US2] apps/admin/src/monitoring/server-cloudflare.ts에서 Nitro runtime env/context 보존과 Worker SDK 결합을 작은 검증으로 확인한다.
- [x] T017 [US2] apps/admin/vite.config.ts와 src/monitoring/server-node.ts에 빌드 상수 기반 dynamic import로 Node/Worker를 분리하고 Node import가 Worker에 남지 않는지 실제 workerd로 확인한다.
- [x] T018 [US2] apps/admin/src/client.tsx, src/server.ts, src/start.ts에 초기화·SSR/server function capture를 연결하며 opts·CSRF 기본 보호를 보존한다.
- [x] T019 [US2] apps/admin/src/monitoring/browser.test.ts·server-options.test.ts와 src/query-client.ts에 분류·정제·요청 격리·중복 보고를 적용하고 테스트한다.
- [x] T020 [US2] apps/admin/vite.config.ts와 .github/workflows/ci.yml에 개발 서버 runtime 배포 인자와 최종 브라우저·서버 소스맵 업로드를 연결한다.
- [x] T021 [US2] .github/actions/vercel-deploy/action.yml과 .github/workflows/deploy-manual.yml에 운영 서버 runtime 설정·업로드·비밀 격리를 연결한다.
- [x] T022 [US2] 두 preset 새 빌드·workerd·CSRF·실제 오류와 PR 변경량을 specs/033-sentry-error-monitoring/validation.md에 제출한다.

**리뷰 지점**: T015는 `DongjaJ/sentry-admin`에서 먼저 리뷰한다. Start 업그레이드와 두 SDK 설치를 합치면 lockfile만 803줄이므로 SDK 설치·연결은 후속 PR로 분리한다. Cloudflare 어댑터 gate 실패 시 완료로 표시하지 않는다. 플랫폼 변경은 별도 리뷰한다.

SDK 설치·Cloudflare 어댑터 gate는 `DongjaJ/sentry-admin-sdk`에서 별도 리뷰한다. T016의 실제 모듈을 임시 Start 진입점에 연결해 workerd에서 검증했다. 제품 진입점의 상시 연결·Node/Worker 분리·개인정보 정제·활성 수집 설정은 T017 이후 작업으로 남긴다.

`DongjaJ/sentry-admin-monitoring`에서는 T017과 T018/T019의 서버 부분을 리뷰한다. 공식 Node 플러그인·instrument.server.ts, 제품 server.ts/start.ts와 CSRF·서버 정제를 연결했다. 당시 남긴 브라우저 초기화·Query 연결은 후속 브라우저 브랜치에서 구현한다. 실제 프로젝트 수신·배포 설정과 서버 profiling 검증도 별도로 남긴다.

`DongjaJ/sentry-admin-browser`에서는 T018/T019의 브라우저 연결을 마무리한다. 공통 정책·span/로그 정제는 앱 내부에서 공유하고 React root·API interceptor·Query/Mutation의 기존 처리를 유지한다. 실제 Sentry 수신·Replay 녹화·profiling과 지원 브라우저 검증은 T038로 남긴다.

## 5단계 — US3 모바일

**독립 검증**: 개발·운영 새 iOS 설치본에서 JS·native·WebView 오류와 OTA 원본 스택을 확인한다.

- [x] T023 [US3] apps/mobile/src/monitoring/monitoring.test.ts에 variant·debug 비활성화·정제·예상 실패 제외를 검증한다.
- [x] T024 [US3] apps/mobile/src/monitoring/index.ts와 app/_layout.tsx에 조기 초기화·루트 wrapper·update 태그를 연결한다.
- [x] T025 [US3] apps/mobile/app/index.tsx의 공개 WebView callback에 생명주기 장애 보고·Replay 마스킹을 연결하고 웹 예외를 중복 전송하지 않는다. 브리지 공개 계약·원문 메시지는 변경하지 않는다.
- [x] T026 [US3] T042의 SDK·Expo/Metro 준비를 기반으로 apps/mobile/app.config.ts와 eas.json의 실행·배포 설정을 마무리하고 공동 출시 버전 1.0.12·fingerprint 정책을 유지한다.
- [ ] T027 [US3] .github/templates/mobile-dev.env.tmpl과 .github/workflows/mobile-manual.yml에 두 IPA의 공개 입력·업로드 비밀을 분리하고 JS map·dSYM 업로드 실패를 빌드 실패로 처리한다.
- [x] T028 [US3] .github/workflows/mobile-dev-update.yml과 mobile-delivery.yml에 동일 환경 export→업로드→skip-bundler 게시를 적용한다.
- [x] T029 [US3] apps/mobile/scripts/sentry-delivery.test.ts에 variant 혼용·설정 누락·업로드 실패 시 게시 미호출을 검증한다.
- [x] T030 [US3] apps/mobile/scripts/native-snapshot.ts로 SDK 추가 전후와 JS/SHA만 바꾼 지문을 비교하고 검증 결과를 specs/033-sentry-error-monitoring/validation.md에 남긴다.
- [ ] T031 [US3] Expo Doctor·두 새 IPA·실기기 오류·OTA 격리·심볼 검증과 변경량을 specs/033-sentry-error-monitoring/validation.md에 제출한다.

**리뷰 지점**: 실기기·업로드 미검증 항목을 완료로 표시하지 않는다. 새 바이너리 제출은 별도 승인 대상이다.

## 6단계 — 운영 확인과 정리

- [ ] T032 검증된 main의 앱별 운영 적용·실제 원본 스택과 오류 URL을 specs/033-sentry-error-monitoring/validation.md에 기록한다.
- [ ] T033 임시 trigger 제거·재시도·rollback·설정 안내를 apps/mobile/README.md와 specs/033-sentry-error-monitoring/quickstart.md에 갱신한다.
- [ ] T034 전체 check/build·새 실행/캐시·미실행 결과와 이슈 완료 조건을 specs/033-sentry-error-monitoring/validation.md에 대조한다.

## 의존성과 실행 전략

`T001`부터 `T004` → 해당 앱의 `T005`와 `T006` → US1(T035/T036 → T011부터 T014와 T037) → 리뷰 → US2(T038 포함) → 리뷰 → US3(T039 포함) → T040 운영 확인.
MVP는 US1이며 관리자·모바일 파일을 미리 수정하지 않는다. 각 단계 내 테스트 fixture와 문서 보완은
서로 독립적으로 준비할 수 있다. 예: US1 분류 테스트와 웹 배포 순서 시험 입력, US2 CSRF 사례와
Worker 병렬 scope 사례, US3 정제 fixture와 배포 실패 fixture. 구현은 계약 확정 후 순차 결합한다.

## 수집 범위 확대 — 2026-12-05 리뷰 반영

T007부터 T010의 완료 표시는 이전 오류 전용 구현에 한한다. 아래 보완과 새 검증 전에는 확대 명세 충족으로 보고하지 않는다.

- [x] T035 [US1] 웹 monitoring에서 기본 integration·메시지·스택·cause를 복원하고 이벤트 전체 재구성을 민감 필드 정제로 교체한다. 별도 오류·SDK 기본 Dedupe 동작도 계약에 맞게 검증한다.
- [x] T036 [US1] 웹 tracing·Replay·profiling·로그를 개발/운영 1.0 정책으로 연결한다. BrowserSession은 세션 전송 전 IP 제거와 현재 내부 회원 ID(did) 연결 후 복원하고 최초·갱신·로그아웃 세션 envelope를 검증한다. Stackflow 탐색·Replay 마스킹·각 전송 경로의 민감값 제거와 진단 속성/성능 상세값 보존·수집 실패 격리를 시험하며 확대 구현은 별도 리뷰 단위로 분리한다.
- [ ] T037 [US1] 웹 배포 응답의 Document-Policy·Replay 압축 worker의 CSP 요구를 확인하고 녹화 내부 URL·DOM 속성·CSS 배경 이미지의 민감값을 점검하며 실제 지원 브라우저에서 탐색 trace·Replay 수신/마스킹·profile·원본 스택을 검증한다. 소스맵/배포 PR에서 실행한다.
- [ ] T038 [US2] 관리자 단계에서 브라우저 확대 기능·Node/Workers tracing/로그·서버 profiling 지원을 확인하고 요청 격리·CSRF·민감값 제거를 검증한다.
- [ ] T039 [US3] 모바일 단계에서 새 바이너리의 tracing·Replay·Hermes/iOS profiling·로그를 연결하고 WebView 마스킹·중복 수집·실기기 지원을 검증한다.
- [ ] T040 앱별 개발·운영의 설정 100%와 실제 수신, 미지원 사유·성능 영향·사용량을 validation.md에 기록한다. 이론상 설정만으로 검증 완료 처리하지 않는다.

- [x] T041 [US1] 인증 cache의 확정한 계정과 Sentry user.id를 연결하고 계정 전환·로그아웃·탈퇴·재인증 필요·수집 장애 격리와 ID 외 사용자 정보 제외를 검증한다. 실제 플랫폼의 회원별 오류·Replay 연결은 T037에서 확인한다.

## 모바일 SDK 준비 — 2026-12-07

- [x] T042 [US3] Expo 58 권장 @sentry/react-native 8.28.1을 catalog로 설치하고 공식 Expo plugin·metro.config.mjs를 연결한다. 토큰 없는 공개 설정·격리 iOS prebuild·Hermes bundle/map debug ID·SDK/variant/JS/SHA/token의 fingerprint 영향을 확인한다.

이번 리뷰는 T005의 모바일 설치와 T042·T030까지다. SDK 설치·네이티브 설정만으로 오류 수집이 시작되지 않으며 Sentry.init·루트 wrapper·WebView 보고는 T023부터 T025에서 연결한다. IPA/OTA 업로드 입력과 실제 빌드·수신은 T027부터 T031에 남긴다.

## 모바일 수집 연결 — 2026-12-07

T023부터 T025의 JS 수집·환경 매핑·정제·루트 wrap·WebView 보고를 DongjaJ/sentry-mobile-monitoring에서 연결했다. 생성 API interceptor는 원본 오류·결과를 유지하며 nativeSession은 확정한 내부 회원 ID만 동기화한다. Replay·profiling·진단 로그 설정은 연결했으나 native 자체 오류/Replay/profile 실제 수신·마스킹은 T031/T039에 남긴다. SDK 준비 PR base는 main, 이번 수집 PR base는 DongjaJ/sentry-mobile이다.

## 모바일 배포 연결 리뷰

수집 코드는 f7c8a8ac, 문서는 235a9371로 나눠 커밋했다. 사용자 승인으로 이 지점에서
DongjaJ/sentry-mobile-delivery를 생성·전환했으며 base는 DongjaJ/sentry-mobile-monitoring이다.
T026·T028·T029의 기존 설정 재사용·공개 DSN 동기화·IPA 업로드·동일 번들 OTA 게시와 회귀 검사를 연결했다.
T027의 공개 입력·업로드 비밀 분리는 완료했으나 SDK 내부 패치를 제거했으므로 dSYM 업로드 실패의
IPA 빌드 차단은 보장하지 않으며 미완료로 남긴다.
실제 IPA 빌드·서명·제출과 OTA 게시·실기기 수신은 실행하지 않았으므로 T031은 미완료다.
