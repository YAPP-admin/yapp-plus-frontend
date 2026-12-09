# 웹훅 중계 앱

`@yapp-plus/webhooks`는 외부 웹훅을 독립적으로 수신할 Cloudflare Worker다. 현재 단계에서는
Hono로 HTTP 경로를 구성한다. `GET /health`와 Sentry 서명 검증·큐 저장 경로를 제공한다.
Queue binding·Discord 실제 전송과 배포는 후속 리뷰 단계에서 추가한다. Queue가 없는 동안에는
검증된 Sentry 알림에 성공을 반환하지 않는다.

## 로컬 실행과 검사

루트에서 `pnpm --filter @yapp-plus/webhooks dev`로 실행한다. `/health`의 `commit`은 배포 시
`DEPLOY_COMMIT`을 제공하지 않으면 `null`이다. 응답은 의존 서비스의 정상 동작을 보장하지 않는다.
실제 비밀값은 필요하지 않다.

`pnpm --filter @yapp-plus/webhooks lint`, `typecheck`, `test`, `build`로 각각 검사한다.
`build`는 Wrangler의 배포 없는 번들 검증이다. 생성 타입과 로컬 상태는 `.wrangler`에 보관한다.

## 비밀값 관리 계획

이 Worker는 운영·개발 알림을 모두 중계하는 운영 서비스이므로 Doppler `yapp-plus/prd`에
Sentry Client Secret과 개발·운영 Discord webhook URL을 둔다. 실제 실행 시에는 Cloudflare
Worker secrets로 전달한다. `ALERT_QUEUE`는 문자열 환경 변수가 아닌 Queue binding이다.
로컬에서는 gitignored `.dev.vars`에 가짜 값을 사용한다. 아직 실제 값을 등록하거나 동기화하지 않았다.
