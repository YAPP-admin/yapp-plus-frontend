# 작업 목록: 외부 웹훅 알림 중계

## 1단계: 명세와 앱 기반

- [x] T001 `specs/036-webhooks/spec.md`에 요구사항과 성공 기준을 작성한다.
- [x] T002 `specs/036-webhooks/plan.md`와 관련 계약·조사·검증 문서를 작성한다.
- [x] T003 `apps/webhooks/package.json`, `apps/webhooks/tsconfig.json`, `apps/webhooks/wrangler.jsonc`에 독립 앱과 고정 도구 설정을 작성한다.
- [x] T004 `apps/webhooks/src/index.ts`에 health·404·405와 배포 commit 계약을 구현한다.
- [x] T005 `apps/webhooks/src/index.test.ts`에서 health·경로·메서드를 확인한다.
- [x] T006 `apps/webhooks/README.md`에 로컬 실행·검증 및 후속 범위를 기록한다.
- [x] T007 1단계 관련 포맷·린트·타입·테스트·빌드와 로컬 요청을 검증한다.
- [x] T008 변경량과 검증 결과를 제출하고 사용자 리뷰 및 다음 단계 확인을 받는다.

## 2단계: Sentry 수신과 변환 (US1)

- [x] T009 [US1] `apps/webhooks/src/sentry.ts`에서 원본 본문 서명과 입력을 검증한다.
- [x] T010 [US1] `apps/webhooks/src/message.ts`에 버전 있는 큐 계약과 환경별 변환을 추가한다.
- [x] T011 [US1] `apps/webhooks/src/discord.ts`에 안전한 Discord embed 변환을 추가한다.
- [x] T012 [US1] `apps/webhooks/src/*.test.ts`에서 서명·입력·환경·변환을 검증한다.
- [x] T013 [US1] 결과를 리뷰받고 다음 단계 확인을 받는다.

## 3단계: 전송과 재시도 (US2)

- [x] T014 [US2] `apps/webhooks/src/consumer.ts`에 전송·일시 오류 재시도와 실패 기록을 추가한다.
- [x] T015 [US2] 사용자 선택에 따라 `apps/webhooks/wrangler.jsonc`에서 기본 3회 재시도를 사용하고 실패 큐·재전송은 제외한다.
- [x] T016 [US2] `apps/webhooks/src/*.test.ts`에서 전송·일시 오류 재시도와 실패 기록을 검증한다.
- [x] T017 [US2] 결과를 리뷰받고 다음 단계 확인을 받는다.

## 4단계: 배포와 연동 (US3)

- [ ] T018 [US3] `.github/workflows/ci.yml`에 검증된 main의 독립 배포를 연결한다.
- [ ] T019 [US3] `apps/webhooks/README.md`에 비밀값·연동·관측·롤백을 기록한다.
- [ ] T020 [US3] `specs/036-webhooks/validation.md`에 실제 채널·알림·배포·복구 결과를 기록한다.
- [ ] T021 [US3] 전체 결과와 미검증 위험을 제출한다.

단계는 순서대로 진행한다. 각 단계 종료 후 사용자 리뷰가 다음 단계의 선행 조건이다.
