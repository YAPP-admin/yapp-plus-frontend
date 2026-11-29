# 작업 목록: 검증 실행 시점 개선

**입력**: [명세](spec.md), [계획](plan.md), [계약](contracts/validation.md)
모든 번호 단계는 사용자 리뷰 단위다. 이슈 생성·Git 작업 승인은 단계 승인과 별개다.

## 0단계 — 준비

- [x] T001 `specs/028-validation-workflow/spec.md`와 설계 문서에 합의한 정책·복구·수용 기준 기록
- [x] T002 `specs/028-validation-workflow/issue-draft.md`에 템플릿 기반 이슈 초안 작성
- [x] T003 `specs/028-validation-workflow/validation.md`에 사용자 0단계 리뷰와 이슈 연결 결과 기록

## 1단계 — US1 로컬 검사 (P1)

목표: push 전 전체 테스트를 없애고 필요한 타입 검사를 유지한다.
독립 검증: pre-push에서 테스트만 제거되고 기존 타입 검사와 다른 훅이 유지되는지 확인한다.

- [x] T004 [US1] 사용자 리뷰에 따라 영향 범위 판정 스크립트·테스트 제거
- [x] T005 [US1] 별도 TypeScript·ESM 설정 제거, root package.json 원복
- [x] T006 [US1] `lefthook.yml`에서 테스트 제거, 기존 전체 타입 검사 유지
- [x] T007 [US1] `AGENTS.md`, `apps/web/AGENTS.md`, `docs/frontend-development.md`, `docs/web-development.md`의 검증 시점을 정리하고 다른 현행 앱 가이드의 충돌 문구 확인
- [x] T008 [US1] `specs/028-validation-workflow/validation.md`에 관련 검사·실제 diff 크기·복구와 1단계 리뷰 결과 기록

## 2단계 — US2 모바일 영향 판정 (P2)

선행 조건: 1단계 리뷰 완료. 목표: 무관 변경만 생략하고 기존 필수 gate를 유지한다.
독립 검증: Turbo 모바일 영향 결과와 최종 gate 연결, 실제 PR 필수 검사·Summary를 확인한다.

- [x] T009 [US2] 사용자 요청에 따라 별도 판정 테스트·테스트용 설정을 추가하지 않고 workflow 문법·조건 연결만 확인
- [x] T010 [US2] `.github/workflows/ci.yml`에 Turbo --affected 모바일 필터·비교 실패 시 실행·Summary 추가
- [x] T011 [US2] 기존 최종 gate에 정상 생략 허용과 판정 실패·출력 누락 차단 추가
- [x] T012 [US2] Doctor·두 OS job에 영향 판정 조건 연결, 기존 권한·검사 이름 보존
- [ ] T013 [US2] `specs/028-validation-workflow/validation.md`에 자동 검사와 승인된 PR CI의 실행·생략 근거 및 2단계 리뷰 기록

## 마무리와 의존성

- [ ] T014 `specs/028-validation-workflow/quickstart.md`와 실제 명령·결과를 대조하고 후속 UI 검증 정책으로 전달

T001~~T003 → T004~~T008 → T009~T013 → T014 순서다. 제품 변경은 0단계 리뷰와 이슈 연결 후 시작한다.
US1을 최소 전달 단위로 삼고 US2를 별도로 검토한다. 2단계는 사용자 요청에 따라 별도 테스트 코드를 추가하지 않고 실제 PR CI 결과로 실행·생략을 확인한다.
동일 단계에서 US1의 테스트 검토와 문구 검토, US2의 경로·gate 테스트 검토는 독립적으로 가능하지만
단계를 병렬 구현하지 않는다. 다음 단계 구현을 자동으로 시작하지 않는다.
