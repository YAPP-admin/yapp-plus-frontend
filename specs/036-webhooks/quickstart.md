# 검증 안내

## 1단계

`pnpm --filter @yapp-plus/webhooks`로 lint·typecheck·test·build를 각각 실행한다.
`pnpm --filter @yapp-plus/webhooks dev`로 로컬 Worker를 시작해 `/health`, 미지원 메서드와
경로를 확인하고 종료한다. 실제 비밀값·배포는 필요하지 않다.

## 후속 단계

서명 변조·지원 범위·큐 저장 실패, Discord 요청 제한·서버 오류·전송 실패 기록를 테스트한다.
실제 연결 시 Sentry에서 두 환경의 시험 알림을 보내 각 채널과 1초 응답·큐 처리를 확인한다.
