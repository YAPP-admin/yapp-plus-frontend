# Linear 알림 작업 목록

## 준비·기반

- [x] T001 `specs/037-linear-discord/`에 승인 명세·계약·연구·검증 절차를 작성한다.
- [x] T002 `pnpm-workspace.yaml`, `apps/webhooks/package.json`, lockfile에 SDK를 고정한다.

## 1단계: US1 수신과 전송

목표: 로컬에서 대상 이벤트·표시 제한·전송과 기존 Sentry 호환성을 독립 검증한다.

- [x] T003 [US1] `apps/webhooks/src/linear.test.ts`에 SDK 연결·정규화·실패·표시 제한 테스트를 작성한다.
- [x] T004 [US1] `apps/webhooks/src/linear.ts`와 `linear-message.ts`에 수신·최소 큐 계약을 구현한다.
- [x] T005 [US1] `apps/webhooks/src/index.ts`, `consumer.ts`, `discord.ts`에 라우팅·전송을 연결한다.
- [x] T006 [US1] `apps/webhooks/src/consumer.test.ts`에서 출처 분리·Sentry 호환·재시도를 검증한다.
- [ ] T007 [US1] `specs/037-linear-discord/validation.md`에 로컬 검증·변경량을 기록하고 리뷰받는다.

## 2단계: US2 운영 연결 (1단계 리뷰 후)

- [ ] T008 [US2] `.github/workflows/ci.yml`에 Linear secret 쌍의 전달·누락 검증을 추가한다.
- [ ] T009 [US2] `apps/webhooks/README.md`에 YAPP+ 설정·배포·중단·복구 절차를 추가한다.
- [ ] T010 [US2] `specs/037-linear-discord/validation.md`에 실제 배포·채널 수신·제외 조건을 기록한다.

## 의존성과 실행 전략

T001 → T002 → T003 → T004 → T005 → T006 → T007의 리뷰 → T008~T010 순서다.
연구는 독립 조회로 병렬 진행할 수 있고, 구현은 작은 변경으로 순차 진행한다.
추가 CI·운영 작업을 시작하기 전에 1단계 리뷰와 다음 단계 진행 확인을 받는다.
