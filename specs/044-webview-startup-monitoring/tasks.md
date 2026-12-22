# YAP-245 작업 목록

[명세](spec.md) · [계획](plan.md) · [검증 명령](quickstart.md)

경로는 저장소 루트 기준이다. `[P]`는 같은 단계에서 서로 다른 파일을 독립적으로 작업할 수 있다는 뜻이다.
각 단계의 검사 결과와 변경량을 제출하고 사용자 검토와 진행 확인 후 다음 단계로 넘어간다.

## 1단계 · 설계

- [x] T001 `specs/044-webview-startup-monitoring/spec.md`에 US1~3과 성공 기준을 정의하고 명세 체크리스트를 점검한다.
- [x] T002 `specs/044-webview-startup-monitoring/plan.md`에 조사, 상태 전이, 공용 계약, 복구와 검증 절차를 연결한다.
- [x] T003 `specs/044-webview-startup-monitoring/tasks.md`까지 문서 검사와 변경량 확인을 마치고 1단계 리뷰를 요청한다.

## 2단계 · 공용 계약

- [x] T004 [P] `packages/app-bridge/tests/startup.test.ts`에서 잘못된 화면, 빈 식별자, 추가 필드와 실패 분류를 검증한다.
- [x] T005 [P] `packages/app-bridge/tests/web-startup.test.ts`에 구 앱, 브라우저, 예외와 늦은 저장소 연결 사례를 추가한다.
- [x] T006 `packages/app-bridge/src/index.ts`에 엄격한 스키마, 추론 타입과 브리지 멤버를 선언한다.
- [x] T007 [P] `packages/app-bridge/src/web-startup.ts`의 지원 검사와 호출 함수를 `packages/app-bridge/src/web.ts`에서 공개한다.
- [x] T008 [P] `apps/mobile/src/bridge.ts`에 초기값과 검증된 수신부를 추가한다. 계측 연결 전에는 식별자를 공개하지 않는다.

공용 테스트와 양쪽 앱 타입 검사를 통과해야 한다. 공개 계약 주석과 기존 인증 호출 조건을 확인한다.

## 3단계 · US1 웹 문서 로딩 시작과 Native 완료 판정 (P1)

- [x] T009 [P] [US1] `apps/mobile/src/monitoring/startup.test.ts`에 시간 계산, 문서 교체, 복구, 이탈, 마감과 중복 신호 사례를 작성한다.
- [x] T010 [P] [US1] `apps/mobile/src/monitoring/monitoring.test.ts`에서 Expo Router 옵션과 비활성·SDK 실패 격리를 검증한다.
- [x] T011 [US1] `apps/mobile/src/monitoring/startup.ts`에 런타임 단위 상태, 시간 검증과 종료 처리를 구현한다.
- [x] T012 [US1] `apps/mobile/src/monitoring/index.ts`에서 TTID를 활성화하고 실제 구간의 비활성 span과 제한된 진단 로그를 연결한다.
- [x] T013 [US1] `apps/mobile/src/bridge.ts`에서 문서 세대, 준비·실패 신호와 기존 AppState 구독을 연결한다.
- [x] T014 [US1] `apps/mobile/app/index.tsx`에서 로드·오류·재시도와 TTFD를 연결하고 `apps/mobile/app/_layout.tsx`의 최초 렌더 순서를 확인한다.

모의 시계와 브리지 입력으로 첫 유효 문서만 한 번 기록되는지, 늦은 신호가 무시되는지 검증한다.

## 4단계 · US2 실제 인증 대기 (P1)

- [x] T015 [P] [US2] `apps/web/src/features/auth/model/native-auth.test.ts`에 SDK 오류, 호출 횟수, 원래 응답과 예외 보존 사례를 추가한다.
- [x] T016 [P] [US2] `apps/web/src/app/monitoring/transport.test.ts`에서 실제 브리지 계측 경로와 전송 속성·시간·민감값 부재를 검증한다.
- [x] T017 [US2] `apps/web/src/shared/lib/monitoring/startup.ts`에 호출 시간 기록을 구현한다. 최초 목적지 상태는 인증 세대를 검증하는 operations.ts에서 관리한다.
- [x] T018 [US2] `apps/web/src/features/auth/model/native-auth.ts`에서 실제 getSession 경계만 감싸고 기존 정규화와 오류를 유지한다.
- [x] T019 [US2] `apps/web/src/features/auth/model/session.tsx`에서 유효성 검사를 통과한 복원 결과를 반영하고 `apps/web/src/features/auth/model/session.test.tsx`로 취소와 수동 복구를 검증한다.

공유 요청 한 건과 실제 재시도 한 건의 시간을 각각 확인한다. SDK 장애로 인증 요청이 늘어나면 실패다.

## 5단계 · US3 홈과 로그인 준비 (P1)

- [x] T020 [P] [US3] `apps/web/src/shared/lib/monitoring/use-screen-ready.test.tsx`에서 프레임 사이 이탈, 지연된 식별자와 중복 렌더링을 검증한다.
- [x] T021 [P] [US3] `apps/web/src/pages/home/ui/home-page.test.tsx`에 빈 홈, 주차 실패와 복구, 공지 지연, 재방문 사례를 추가한다.
- [x] T022 [P] [US3] `apps/web/src/pages/login/ui/login-page.test.tsx`에서 정상 로그인 화면과 복구 오류·인증 진행 상태를 구분한다.
- [x] T023 [US3] `apps/web/src/shared/lib/monitoring/use-screen-ready.ts`에 문서 고정, 전면 구독, 프레임 예약, 취소와 비동기 전송을 구현한다.
- [x] T024 [US3] `apps/web/src/pages/home/ui/current-week-card.tsx`에 핵심 콘텐츠 준비와 최초 조회 실패 처리를 연결한다.
- [x] T025 [US3] `apps/web/src/pages/login/ui/login-page.tsx`에 로그인 버튼과 오류 안내 상태를 연결한다.
- [x] T026 [US3] `apps/web/stackflow/src/activities/activities.tsx`에서 콘텐츠 신호를 연결한다. 같은 레이어의 `startup-screen.tsx`에서 최초 목적지와 활성 탭을 대조하고 `apps/web/stackflow/src/stack.test.tsx`로 자동 전환·푸시·사용자 이탈을 검증한다.

홈과 로그인 중 하나만 완료되어야 한다. 재방문 시 기존 PostHog 노출은 유지한다.

## 6단계 · 실기기 검증과 인계

- [ ] T027 `specs/044-webview-startup-monitoring/quickstart.md`의 구버전 조합과 iOS 실기기 시나리오를 실행한다.
- [ ] T028 `specs/044-webview-startup-monitoring/validation.md`에 영상과 수신값의 차이, 누락, 비용과 검증 한계를 기록한다.
- [ ] T029 `specs/044-webview-startup-monitoring/validation.md`에 운영 적용 릴리즈와 재사용 가능한 조회 조건을 확인해 남기고 YAP-246 인계 여부를 판단한다.

## 의존성과 구현 순서

설계 → 공용 계약 → US1 → US2 → US3 → 실측 순이다. 최초 검증 가능한 범위는 공용 계약과 US1이다.
US1은 T009·T010, US2는 T015·T016, US3는 T020~T022를 각각 병렬로 준비할 수 있다.
단계별 테스트는 해당 구현과 함께 검토하며 승인 전에는 다음 단계에 착수하지 않는다.
