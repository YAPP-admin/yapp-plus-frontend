# 작업 목록: 회원 앱 PostHog

관련 이슈: [#669](https://github.com/YAPP-admin/yapp-plus-frontend/issues/669). 입력은 [계획](plan.md)·[명세](spec.md)·[계약](contracts/events.md)이다.
체크는 실제 완료만 표시한다. 각 리뷰 단위 이후 사용자 확인을 받고 다음 단위로 진행한다.

## 검증 방식 변경

사용자 결정에 따라 PostHog 모니터링 전용 테스트 중 앱이 소유한 마스킹 함수의 회귀 테스트만 저장소에 추가한다. 이벤트·SDK·rrweb 동작은 임시 브라우저 검증과 실환경 수신·마스킹 확인으로 검증한다. 기존 제품 동작·인증·브리지 계약의 테스트는 유지한다. 과거 테스트 실행 기록은 당시 결과이며 현재 테스트 파일의 존재를 의미하지 않는다.

## 녹화 화면 재현 개선 — [YAP-168](https://linear.app/yappplus/issue/YAP-168)

- [x] T047 이슈를 등록하고 명세·계획·검증 기준과 마스킹 함수 테스트 예외를 반영한다.
- [ ] T048 스타일시트·인라인 스타일·상태·SVG·차단 영역의 속성 처리를 개선하고 마스킹 함수의 회귀 테스트를 추가한다.
- [ ] T049 로그인·하단 메뉴·게시판·출석·설정 등 기존 고정 문구를 공개 표시 방식으로 이전하고 텍스트 마스킹 함수의 회귀 테스트를 추가한다.
- [ ] T050 [검증 절차](quickstart.md)에 따라 Chrome과 WebKit의 초기 녹화·동적 전환을 확인하고 [결과](validation.md)를 기록한다.
- [ ] T051 배포 후 운영 WebView의 새 녹화와 수신 데이터에서 SC-003·SC-007을 확인한다. 기존 T026의 환경별 검증과 구분해 기록한다.

### 사전보고 후속 작업 (YAP-159)

[YAP-159](https://linear.app/yappplus/issue/YAP-159)의 완료 조건에 따라 기존 사전보고 흐름 테스트에서 계측도 함께 검증한다.

- [x] T047 [US1] 시트의 조회·폼 진입·유형 완료를 구분하고 작성 중 이탈에 출결 대상 세션을 포함한다. [검증 안내](quickstart.md)에 따라 순서·중복·허용 속성·분석 실패 시 제품 동작을 검증한다.
- [x] T048 [US1] 신규·수정별 30분 전환 쿼리를 검증하고 대시보드에 두 결과를 추가한다. [쿼리와 인사이트](contracts/attendance-report-conversion.md)를 기록한다.
- [ ] T049 [US1] 운영 WebView 배포 후 실제 속성·수신 순서와 신규·수정별 집계 결과를 대조한다.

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

## US4 — Sentry 작업으로 이관

사용자 결정으로 T027의 PostHog 네이티브 의존성을 제거하고 T028~T032의 초기화·식별·맵·심볼·테스트·실기기 검증은 이 작업에서 취소한다. 네이티브 오류·크래시 수집은 별도 033-sentry-error-monitoring 작업의 책임이며 완료로 간주하지 않는다. PostHog는 운영 WebView 행동 분석·녹화만 담당한다.

## 사용자 추가 요청 — Expo SDK 58 호환 업데이트

다른 세션의 변경과 같은 운영 바이너리에 포함하며 목표 앱 버전은 통일한다. SDK 58을 유지하고 별도 Firebase·React·공용 라이브러리 업그레이드는 포함하지 않는다. 각 PR은 800줄 미만으로 나눈다.

- [x] T039 현재 PostHog 의존성 단계에서 file-system·location·router·doctor를 갱신하고 변경 모듈의 낡은 검사 제외 항목을 제거한다. 모바일 타입·doctor·기존 테스트와 새 fingerprint를 확인한다.
- [x] T040 Expo 내부 CLI·Metro 설정·Babel preset과 minimumReleaseAgeExclude에 있던 패키지를 허용 범위에서 갱신한다. 복원 후 doctor·타입·기존 339개 테스트와 최신 main 정책의 로컬 비교를 통과했다. #725는 병합됐으며 실제 PR CI 전 스택 base 동기화 상태를 확인한다.
- [x] T041 별도 DongjaJ/expo-58-core에서 expo 58.1.1·expo-modules-core 58.2.1을 적용하고 Expo 본체 검사 예외를 제거했다. Doctor·타입·339개 테스트·최신 main 정책의 로컬 native 비교를 통과했다. 실제 IPA 검증은 T042에 남긴다.
- [ ] T042 공동 릴리스 버전 1.0.12에 다른 세션의 변경 포함 여부와 검증된 최종 main SHA를 확인하고 새 바이너리를 함께 출시한다. 중간 PR별로 출시 버전을 추가 증가시키지 않는다.

- [x] T043 공동 출시 정책을 단순화했다. 기존 fingerprint·자동 OTA·수동 IPA 제출을 유지하고 별도 기록·대상 등록·릴리스 PR은 강제하지 않는다.
- [x] T044 선행 PR #725의 main 85f32f64 병합을 확인했다. 같은 version의 native 변경은 needsBuild=true로 판정하고 버전 형식·역행 검사는 유지한다. PR CI는 base 정책을 사용한다.
- [x] T045 사용자 리뷰로 IPA 메타데이터·바이너리 존재 조회·대상 등록·수동 실행 CI 조회 구현을 취소했다. 기존 Expo fingerprint 수신 호환성을 사용한다.
- [ ] T046 PostHog·Expo·Sentry 준비를 모으고 마지막 기능 PR에서 1.0.12를 확정해 프로필별 IPA로 통합 검증한다. 별도 릴리스 PR은 필수가 아니다.
