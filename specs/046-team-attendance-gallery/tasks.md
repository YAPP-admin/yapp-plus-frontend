# 팀 세션 인증 모아보기 작업 목록

## 준비

- [x] T001 메인 담당이 기존 브랜치에 최신 메인을 반영하고 `pnpm-lock.yaml` 기준 설치와 공용 정책 갱신을 확인한다.
- [x] T002 메인 담당이 `specs/046-team-attendance-gallery/spec.md`와 설계, 검증 시나리오를 작성하고 Terra와 Sol의 검토를 반영한다.

## 선행 계약과 공통 기반

- [x] T003 [YAP-235](https://linear.app/yappplus/issue/YAP-235) 개발 명세를 고정하고 `packages/api/src/generated/sdk.gen.ts`의 요청 경로와 예비 생성 결과를 대조한다.
- [x] T004 메인 담당이 변경량 제한 해결 후 `packages/api/src/generated/`를 동일 명세로 두 번 생성하고 기존 호출부를 경로별로 복구한다. Sol이 이름이 겹치는 Query·무효화 키·MSW·Faker와 타입 검사 결과를 독립 검토한다.
- [x] T005 메인 담당이 `apps/web/src/features/team-attendance/`에서 이번 주 현황의 정상 부재와 이미지 만료를 처리하고 관련 단위 테스트를 작성한다.
- [x] T006 메인 담당이 `apps/web/stackflow/src/stack.tsx`와 Activity 등록부에 보호된 두 경로와 부모 이력을 연결한다. 직접 진입·뒤로가기와 계정 변경을 검증한다. 초기 빌드 차단 플래그는 이후 사용자 지시에 따라 제거하며, 기존 사진 공개 전 전체 공지 원칙은 유지한다.
- [x] T007 메인 담당이 `apps/web/src/app/monitoring/`과 `apps/web/src/shared/lib/analytics/privacy.ts`에서 팀 사진 경로·서명·사용자 정보 비수집을 검사하고 필요한 보호를 보완한다.

## US1. 홈에서 진입

- [x] T008 [P] [US1] Terra A가 `apps/web/src/pages/home/ui/`에서 뒤풀이와 함께 동작하는 배너, 대상 없음·권한 없음·조회 실패, 기존 출석 카드 보존을 테스트하고 구현한다.
- [x] T009 [US1] Terra A가 `apps/web/src/pages/team-attendance-upload/ui/`에 승인 후 열람 대상 안내를 추가하고 기존 제출 흐름을 검증한다.

## US2. 인증 현황과 목록

- [x] T010 [P] [US2] Terra B가 `apps/web/src/pages/team-attendance-gallery/`에서 현재 기수와 목록을 조회하고 승인 수·진행률·팀별 상태를 검증한다.
- [x] T011 [US2] 같은 페이지에서 세션별 3열, 빈 세션, 제목 이동과 사진 선택을 구현하고 현황이 없어도 이전 목록을 읽을 수 있는지 확인한다.

## US3. 상세 피드

- [x] T012 [P] [US3] Terra A가 `apps/web/src/pages/team-attendance-feed/`에서 업로드순 카드, 탈퇴 업로더, 인원과 사진 선택 위치를 검증하고 구현한다.
- [x] T013 [US3] 같은 페이지에서 공용 뷰어와 복귀 이력을 연결하고 사진 만료·삭제·갱신 실패를 검증한다.

## 통합과 검토

- [x] T014 Sol이 각 구현 단위의 정책·타입, 실패·회귀, 최종 변경과 테스트를 세 차례 검토한다. 담당 Terra는 지적 사항별 수정 또는 유지 근거와 재검증 결과를 회신한다.
- [x] T015 메인 담당이 [검증 절차](quickstart.md)에 따라 자동 검사와 화면 비교를 수행하고 [검증 기록](validation.md)에 새 실행, 캐시, 미실행·실기기 QA를 기록한다.

## 의존성과 분리

T001~~T004를 순서대로 완료한다. 이후 공통 계약을 고정하고 T005~~T007과 화면별 구현을 조율한다.
홈과 목록은 서로 다른 페이지에서 병렬 작업한다. 첫 화면을 마친 Terra가 피드를 맡으며 메인 담당만 공통 등록부를 수정한다.
T014는 각 단위에서 반복하고 T015는 통합 후 수행한다. 사용자 승인으로 화면 작업은 Linear 없이 이 문서에서 관리한다.
