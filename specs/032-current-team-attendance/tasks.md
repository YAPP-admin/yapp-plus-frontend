# 작업 목록: 현재 홈 팀 출석 처리

계획 단계의 완료 표시는 문서 산출물만 의미하며 제품 구현 완료를 뜻하지 않는다.
2026-11-29 사용자가 문서 커밋과 다음 구현 단계를 승인했다.

## 준비

- [x] T001 `specs/032-current-team-attendance/spec.md`에 확정한 사용자 요구사항을 정리한다.
- [x] T002 `specs/032-current-team-attendance/plan.md`와 계약·데이터 모델·검증 안내를 작성한다.
- [x] T003 `specs/032-current-team-attendance/spec.md`에 확인된 기준 이슈를 기록하고 초안을 정식 위치로 옮긴다.
- [x] T004 `specs/027-member-team-attendance/spec.md`와 `specs/030-team-attendance-results/spec.md`에 대체 정책의 후속 명세 링크를 추가하고 문서 리뷰를 받는다.

## 공통 기반

- [x] T005 `packages/api/src/generated/`를 고정 OpenAPI 입력으로 재생성하고 생성 diff·변경량을 확인한다.
- [x] T006 `packages/api/src/mocks/fixtures.ts` 및 회원 웹 fixture에 새 enum·boolean을 반영한다.
- [x] T007 `apps/web/src/features/team-attendance/model/current-week-query.ts`로 공유 조회·검증을 옮기고 공개 `index.ts`와 기존 홈 소비자를 갱신한다.

공통 기반은 구현·검증 후 별도 리뷰한다. 문서 포함 변경량이 분리 검토 기준에 도달했으므로 UI·결과 단순화는 후속 PR로 진행한다.

## US1 — 세션 유형과 개인 상태

목표: 세션 없음·REGULAR·TEAM을 먼저 나누고 서버의 개인 상태를 표시한다.
독립 검증: 홈 응답 조합과 팀 사진 호출 수를 확인한다.

- [ ] T008 [US1] `apps/web/src/pages/home/ui/home-page.test.tsx`에 유형 분기·사진 조회 조건·개인 정정 우선 회귀 사례를 추가한다.
- [ ] T009 [US1] `apps/web/src/pages/home/ui/current-week-card.tsx`의 최상위 유형 분기와 상태 표시·조건부 사진 조회를 갱신한다.
- [x] T010 [US1] `apps/web/src/features/team-attendance/model/current-week-schema.test.ts`의 새 계약·number ID·주간 범위 밖 유효 세션 사례를 공유 경계 테스트로 옮겨 검증한다.

## US2 — 반려와 제출 권한

목표: 본인 선택 반려만 안내하고 서버 허용 값으로 제출·재제출 버튼을 제어한다.
독립 검증: AVAILABLE·REJECTED의 true·false 조합과 종료 후 재업로드 비활성를 확인한다.

- [ ] T011 [US2] `apps/web/src/pages/home/ui/team-attendance-result-sheet.test.tsx`에 고정 문구·권한 조합·종료 후 재업로드 비활성 회귀 사례를 추가한다.
- [ ] T012 [US2] `apps/web/src/pages/home/ui/team-attendance-result-sheet.tsx`의 재업로드·확인 버튼을 서버 권한 모델에 연결한다.

T013·T014는 2026-11-30 사용자 합의로 제외했다. 사진 선택·최종 제출은 기존 서버 오류 처리를 유지하고 추가 권한 조회를 하지 않는다. 종료된 반려에는 새 문의 버튼을 추가하지 않는다.

## US3 — 현재 세션 결과와 표시 이력

목표: 과거 탐색을 제거하고 현재 세션 결과의 자동 1회·수동 재열기를 제공한다.
독립 검증: 과거 API 호출 없음, 새 사진·기존 이력·계정 전환을 확인한다.

- [ ] T015 [P] [US3] `apps/web/src/pages/home/model/team-attendance-result-storage.test.ts`에 이전·충돌·손상·계정 격리 사례를 추가하고 `team-attendance-result-storage.ts`를 v2로 변경한다.
- [ ] T016 [US3] `apps/web/src/pages/home/model/team-attendance-result.ts`와 인접 테스트에서 현재 세션 상태·사진만으로 결과를 변환한다.
- [ ] T017 [US3] `apps/web/src/pages/home/model/use-team-attendance-result.ts`와 인접 테스트에서 기수·내역·후보 탐색을 제거하고 최신 현재 세션·사진만 조합한다.
- [ ] T018 [US3] `apps/web/src/pages/home/ui/team-attendance-result.tsx`와 `current-week-card.tsx`에 공통 결과 모델의 자동 안내·수동 재열기를 연결한다.
- [ ] T019 [US3] `apps/web/src/pages/home/model/team-attendance-result-fixtures.ts`와 결과 미리보기·`home-result.test.tsx`에서 과거 세션 사례를 제거하고 수명·새 사진·이력을 검증한다.

## 최종 검증

- [ ] T020 `.context/`에 핵심 화면 근거를 남기고 `specs/032-current-team-attendance/validation.md`에 키보드·스크린 리더·터치 확인을 기록한다.
- [ ] T021 `specs/032-current-team-attendance/validation.md`에 check·build·전체 diff 크기·새 실행·캐시·실패·미실행을 기록하고 구현 리뷰를 받는다.

## 의존성과 실행 전략

준비·문서 리뷰 → 공통 기반 → US1 → US2 → US3 연결 → 최종 검증 순서다.
US2의 최종 UI 연결은 T016 결과 모델과 함께 완료한다. 최소 검증 단위는 US1의 유형별 홈이며 전체 변경은 세 스토리를 포함한다.
각 스토리 테스트를 먼저 추가하고 대응 실패를 확인한 뒤 수정한다. 같은 실패를 여러 계층에 복제하지 않는다.
병렬 가능 예: US1의 스키마·홈 테스트 검토, US2의 시트 테스트 검토, US3의 T015 이력과 T016 모델 작업은 파일이 분리된다.
현재 작업은 단일 에이전트로 진행하며 병렬 가능 표시는 추가 에이전트 실행 지시가 아니다.
