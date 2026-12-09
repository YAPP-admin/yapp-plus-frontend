# 웹훅 중계 앱

`@yapp-plus/webhooks`는 외부 웹훅을 독립적으로 수신할 Cloudflare Worker다. 현재 단계에서는
Hono로 HTTP 경로를 구성하며 `GET /health`만 제공한다. Sentry 수신·Queue·Discord 전송과 배포는 후속 리뷰 단계에서 추가한다.

## 로컬 실행과 검사

루트에서 `pnpm --filter @yapp-plus/webhooks dev`로 실행한다. `/health`의 `commit`은 배포 시
`DEPLOY_COMMIT`을 제공하지 않으면 `null`이다. 응답은 의존 서비스의 정상 동작을 보장하지 않는다.
실제 비밀값은 필요하지 않다.

`pnpm --filter @yapp-plus/webhooks lint`, `typecheck`, `test`, `build`로 각각 검사한다.
`build`는 Wrangler의 배포 없는 번들 검증이다. 생성 타입과 로컬 상태는 `.wrangler`에 보관한다.
