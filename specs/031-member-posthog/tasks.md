# 작업 목록: 회원 앱 PostHog

관련 이슈: [#669](https://github.com/YAPP-admin/yapp-plus-frontend/issues/669). 입력은 [계획](plan.md)·[명세](spec.md)·[계약](contracts/events.md)이다.
체크는 실제 완료만 표시한다. 각 리뷰 단위 이후 사용자 확인을 받고 다음 단위로 진행한다.

## 검증 방식 변경

사용자 리뷰에 따라 PostHog 모니터링만을 위한 테스트 코드는 추가하지 않는다. 아래 후속 작업의 테스트 언급 중 모니터링 전용 이벤트·SDK 검증은 실환경 수신·마스킹 확인으로 대체한다. 기존 제품 동작·인증·브리지 계약의 테스트는 유지한다. 과거 테스트 실행 기록은 당시 결과이며 현재 테스트 파일의 존재를 의미하지 않는다.

## 준비 — 계획 1단계

- [x] T001 `specs/031-member-posthog/spec.md`와 설계 산출물을 #669에 연결하고 사용자 결정·구현 범위를 반영한다.
- [x] T002 `specs/031-member-posthog/contracts/events.md`에 원문 40개·대상 32개·보류 8개 및 report_types 배열을 확정한다.
- [x] T003 `specs/031-member-posthog/validation.md`에 품질 게이트·문서 구조·변경량을 기록한다.

## 기반 — 계획 2단계

독립 검증: 설정이 없으면 전송 0건, 개인정보 마스킹, 사용자 전환 분리, 구형 브리지 fallback을 확인한다.
PR 크기에 따라 2a 의존성, 2b 설정·마스킹·Provider, 2c 식별·생명주기로 나누고 각 단위를 리뷰한다. 2a만으로 수집은 켜지지 않는다.

- [x] T004 `apps/web/package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`에 호환성이 확인된 웹 SDK를 catalog로 고정한다.
- T005 취소: 사용자 리뷰에 따라 PostHog 전용 설정 테스트 파일을 제거했다. 환경 차단은 실환경 확인 항목으로 유지한다.
- [x] T006 `apps/web/src/shared/lib/analytics/config.ts`, `apps/web/.env.example`, `turbo.json`에 웹 환경 검증·기본 비활성·캐시 입력을 연결한다.
- [x] T007 `apps/web/src/shared/lib/analytics/privacy.ts`에서 URL query/hash·동적 속성·입력·이미지 차단과 마스킹 설정을 구현한다.
- [x] T008 `apps/web/src/app/analytics.ts`, `apps/web/src/app/providers.tsx`, `apps/web/stackflow/src/main.tsx`에 단일 초기화·Provider·전송 실패 격리를 연결한다. 마스킹 준비 전 자동 수집·녹화를 활성화하지 않는다.
- [x] T009 `apps/web/src/app/analytics-identity.ts`에서 인증 cache에 확정된 결과로 회원 ID 식별·계정 전환·로그아웃·탈퇴 reset을 연결한다. 사용자 결정에 따라 전용 테스트는 추가하지 않으며 실제 수신 검증은 T026에 남긴다.
- [x] T010 `packages/app-bridge/src/index.ts`에 선택적 appLifecycleState를 추가하고 `apps/mobile/src/bridge.ts`에서 AppState 변화를 전달한다.
- [x] T011 `apps/web/src/shared/lib/analytics/foreground.ts`에 React 상태를 사용하지 않는 native 상태·visibility 직접 구독을 연결한다. 화면 활성 여부는 노출 추적 호출부에서 합성한다. 같은 boolean 상태는 중복 알림을 만들지 않으며 구형 native는 visibility로 대체한다. 실기기 전환 검증은 T026에 남긴다.
- [ ] T012 `specs/031-member-posthog/validation.md`에 2a/2b/2c별 check·build, 모바일 변경 시 doctor, 운영 WebView 개인정보 확인 결과를 기록한다.

## US1 — 인증·참여 분석 (계획 3·4단계, P1)

독립 검증: 직접 인증 결과별 1회, 취소·복원·갱신 0회, 실제 서버 제출만 시도로 집계한다. 인증과 출석은 각각 별도 리뷰 단위다.

- [x] T013 [US1] `apps/web/src/features/auth/model/mutations.ts`에 QueryClient별 분석 콜백을 연결한다. 직접 인증 3종만 기록하고 취소·복원·늦은 계정 결과는 제외한다. 기존 인증 테스트를 재실행하며 분석 수신은 T019에서 확인한다.
- [x] T014 [US1] `apps/web/src/pages/signup/ui/signup-page.tsx`와 인접 테스트에 단계 완료·가입 신청을 연결하고 입력 원문을 제외한다.
- [x] T015 [US1] `apps/web/src/pages/login/`, `apps/web/src/pages/login-error/`, `apps/web/src/pages/settings/`의 실제 handler에 실패 안내·문의·로그아웃을 연결하고 탈퇴 완료는 인증 mutation의 reset 전에 기록한다. signup-status에는 문의 버튼이 없어 새 UI를 만들지 않는다.
- [x] T016 [US1] `apps/web/src/pages/home/model/code-attendance.ts`에 출석 요청 시작 횟수·서버 응답 결과를 연결한다. 코드 시트 콘텐츠의 조회가 준비되고 전면에 노출될 때 열기를 1회 기록한다. 기존 제품 테스트만 재실행하며 분석 수신은 실환경에서 확인한다.
- [x] T017 [US1] `apps/web/src/pages/home/ui/home-page.tsx`의 실제 클릭, `model/attendance-report.ts`의 성공, `ui/attendance-report-sheet.tsx`의 명시적 닫기에 사전보고 이벤트를 연결한다. report_types·수정 여부·코드포인트 길이를 변환하며 시작 시점에 알 수 없는 is_edit는 생략한다. 기존 테스트만 재실행한다.
- [x] T018 [US1] `apps/web/src/pages/team-attendance-upload/`와 진입 안내 handler·인접 테스트에 시작·업로드 성공·실패를 연결하고 사진 주소·원문 오류를 제외한다.
- [ ] T019 [US1] `specs/031-member-posthog/validation.md`에 인증 7개·출석 5개·팀 인증 3개 수신 및 중복 제외 증거를 기록한다.

## US2 — 탐색·알림 분석 (계획 5단계, P1)

독립 검증: 홈 전면 복귀 1회, 숨겨진 화면 재조회 0회, 공지 전면 시간, 푸시 재전달과 실제 재클릭 구분을 확인한다.

- [x] T020 [US2] `apps/web/src/pages/notice-detail/`의 기존 handler·인접 테스트에 상세 노출·확인 클릭·링크 클릭·본문 끝과 전면 읽기 시간을 연결한다.
- [x] T021 [US2] `apps/web/src/pages/home/ui/home-page.tsx`와 인접 테스트에 최초·화면 복귀·앱 전면 복귀 노출을 연결한다.
- [x] T022 [US2] `apps/web/src/pages/alerts/ui/alerts-page.tsx`, `apps/web/stackflow/src/notification-navigation.tsx`와 인접 테스트에 in_app/push 구분·요청 중복 처리·ID 생략을 연결한다.
- [x] T023 [US2] `apps/web/src/pages/dining/`, `apps/web/src/pages/attendance/`, `apps/web/src/pages/my/`, `apps/web/src/pages/schedule/`의 활성 화면과 실제 규칙 표시 handler·테스트에 나머지 조회 이벤트를 연결한다.
- [ ] T024 [US2] `specs/031-member-posthog/validation.md`에 공지 3개·홈/알림/기타 조회 6개 수신 결과와 소스 경로를 기록한다.

## US2 확장 — 정산 이벤트 (별도 리뷰 단위)

- [x] T035 정산 생성 시작·목록·현황 노출을 기존 활성 화면에 연결한다. 전체 합계 미확보·분모 0은 속성을 생략한다.
- [x] T036 정산 생성·수정 성공을 use-settlement-submission에 연결한다. 응답 ID를 보존하고 제출 원문 없이 수치와 고정 수정 필드명만 전달한다.
- [x] T037 송금 완료 성공·되돌리기 확인 클릭·계좌 복사 클릭을 기존 handler에 연결한다. 클릭과 성공의 원문 기준을 구분한다.
- [ ] T038 정산 8종 수신·중복 제외·속성 생략·계좌/사진 마스킹을 실환경에서 확인한다. 모니터링 전용 테스트는 추가하지 않는다.

## US3 — 안전한 녹화·환경 분리 (기반의 개인정보 검증, P1)

독립 검증: 가짜 개인정보로 전송 데이터와 녹화를 확인하며 이 결과 전에는 운영 수집을 켜지 않는다.

- [x] T025 [US3] `apps/web/src/shared/lib/analytics/privacy.ts`에서 사용자 이미지와 동적 속성을 기본 차단하고, 검토한 고정 UI 문구·앱 기본 이미지·표현 속성과 허용 목록의 클릭 식별자만 노출한다.
- [ ] T026 [US3] `specs/031-member-posthog/validation.md`에 운영 WebView만 수집·100% 초기 녹화율·실제 개인정보 마스킹·수집 off 결과를 기록한다. 비밀 값은 기록하지 않는다.

## US4 — iOS 오류 추적 (계획 6단계, P2)

독립 검증: 릴리스 오류·native crash를 다음 실행 후 수신하고 OTA 전후 원본 코드 위치를 각각 확인한다.

- [x] T027 [US4] `apps/mobile/package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`에 Expo 호환 SDK·native plugin·필요 모듈만 추가한다.
- [ ] T028 [US4] `apps/mobile/app/_layout.tsx`, `apps/mobile/src/analytics/`에 iOS 전용 오류 수집·회원 식별을 연결한다. native 행동·화면·생명주기 자동 수집·녹화·콘솔 수집은 끈다.
- [ ] T029 [US4] `apps/mobile/app.config.ts`, `apps/mobile/metro.config.js`, `apps/mobile/eas.json`에 공개 환경·fingerprint runtime 호환 새 바이너리·소스맵·dSYM 업로드를 구성한다.
- [ ] T030 [US4] `.github/workflows/mobile-delivery.yml`, `.github/workflows/mobile-manual.yml`과 `apps/mobile/scripts/delivery-policy.test.ts`에 고정 CLI·비밀 업로드 키·실제 배포 산출물 업로드·실패 시 배포 중단을 연결한다.
- [ ] T031 [US4] `apps/mobile/src/analytics/` 인접 테스트에서 iOS/Android 설정·회원 분리·raw 오류 부가 정보 제외·SDK 실패 격리를 확인한다.
- [ ] T032 [US4] `specs/031-member-posthog/validation.md`에 새 릴리스 바이너리·OTA별 오류/크래시·심볼 해석 및 check·build·doctor 결과를 기록한다.

## 사용자 추가 요청 — Expo SDK 58 호환 업데이트

다른 세션의 변경과 같은 운영 바이너리에 포함하며 목표 앱 버전은 통일한다. SDK 58을 유지하고 별도 Firebase·React·공용 라이브러리 업그레이드는 포함하지 않는다. 각 PR은 800줄 미만으로 나눈다.

- [x] T039 현재 PostHog 의존성 단계에서 file-system·location·router·doctor를 갱신하고 변경 모듈의 낡은 검사 제외 항목을 제거한다. 모바일 타입·doctor·기존 테스트와 새 fingerprint를 확인한다.
- [ ] T040 Expo 내부 CLI·Metro 설정·Babel preset의 허용 범위 업데이트를 별도 PR로 검토한다. 격리된 lockfile 사전 계산은 523줄이며 실제 diff·검증을 다시 확인한다.
- [ ] T041 expo 58.1.1과 runtime 의존성을 후속 PR로 적용한다. T040 이후 격리된 lockfile 사전 계산은 368줄이며 실제 diff·검증을 다시 확인한다.
- [ ] T042 공동 릴리스 버전 1.0.12에 다른 세션의 변경 포함 여부와 검증된 최종 main SHA를 확인하고 새 바이너리를 함께 출시한다. 중간 PR별로 출시 버전을 추가 증가시키지 않는다.

## 통합과 운영 — 계획 7단계

- [ ] T033 `specs/031-member-posthog/quickstart.md`의 실환경 시나리오를 실행하고 `validation.md`에 신규 실행·캐시·미실행을 구분한다.
- [ ] T034 `specs/031-member-posthog/validation.md`에 검증된 main SHA·운영 수집 설정·비활성화·호환 OTA·바이너리 복구 절차를 기록한다.

## 의존성과 실행 순서

T001–T003 → 2a(T004) → 2b(T005–T008, T025) → 2c(T009–T012) → US1 인증 → US1 출석 → US2 → 정산 확장(T035–T038) → US4 → 통합 순서다.
US3의 마스킹 구현은 기반 단계에서 수행하고 실제 수신 검증 T026은 각 기능 수신 검증과 함께 확인한다. 개인정보 검증 없이 운영 수집을 시작하지 않는다.
최소 사용 가능한 분석은 기반·US3 검증·US1 인증까지다. 전체 완료 조건은 구현 대상 32개와 iOS 오류 검증이다.

별도 작업자가 있다면 US1의 인증/출석 테스트, US2의 공지/알림 테스트, US3의 이미지/입력 점검, US4의 오류/배포 정책 테스트는 파일 경계를 나눠 병행할 수 있다. 현재는 단계별 리뷰 순서대로 진행하며 자동으로 다른 에이전트를 시작하지 않는다.
