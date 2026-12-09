# 웹훅 중계 앱

`@yapp-plus/webhooks`는 외부 웹훅을 독립적으로 수신할 Cloudflare Worker다. 현재 단계에서는
Hono로 HTTP 경로를 구성한다. `GET /health`와 Sentry 서명 검증·큐 저장 경로를 제공한다.
Queue binding과 Discord 전송·일시 오류 재시도를 구현했다. 실제 Queue 생성·secret 등록·배포는 후속 단계다.
Queue가 없는 동안에는 검증된 Sentry 알림에 성공을 반환하지 않는다.

## 로컬 실행과 검사

루트에서 `pnpm --filter @yapp-plus/webhooks dev`로 실행한다. `/health`의 `commit`은 배포 시
`DEPLOY_COMMIT`을 제공하지 않으면 `null`이다. 응답은 의존 서비스의 정상 동작을 보장하지 않는다.
실제 비밀값은 필요하지 않다.

`pnpm --filter @yapp-plus/webhooks lint`, `typecheck`, `test`, `build`로 각각 검사한다.
`build`는 Wrangler의 배포 없는 번들 검증이다. 생성 타입과 로컬 상태는 `.wrangler`에 보관한다.

## 전송 실패

요청 제한과 일시적 네트워크·서버 오류는 최초 시도 후 최대 3회 재시도한다. Discord의 429는
응답의 `Retry-After` 또는 `retry_after`를 따르고, 그 외 일시 오류는 30·60·120초 후 재시도한다.
24시간을 넘는 대기 요청은 조기 재시도하지 않고 실패로 기록한다. 일반 4xx와 잘못된 설정은
즉시 실패 처리한다. 재시도 소진 시 제목·URL·secret 없이 사유를 기록하고 메시지를 완료한다.
실패 큐는 없으므로 최종 실패한 알림은 유실되며 Queue 중복 전달도 가능하다.

## 비밀값 관리 계획

이 Worker는 운영·개발 알림을 모두 중계하는 운영 서비스이므로 Doppler `yapp-plus/prd`에
Sentry Client Secret과 개발·운영 Discord webhook URL을 둔다. 실제 실행 시에는 Cloudflare
Worker secrets로 전달한다. `ALERT_QUEUE`는 문자열 환경 변수가 아닌 Queue binding이다.
로컬에서는 gitignored `.dev.vars`에 가짜 값을 사용한다. 아직 실제 값을 등록하거나 동기화하지 않았다.

## 실패 로그 확인

Worker의 Workers Logs를 100% 수집하도록 설정한다. 호출 URL과 헤더가 포함될 수 있는
invocation log는 비활성화하고 애플리케이션 로그만 보관한다. Cloudflare 대시보드의 Workers
Observability에서 `discord_alert_failed`를 검색한다. 실패 사유·HTTP 상태·시도 횟수와 검증된
프로젝트·환경·추적 ID만 남기며 제목, webhook URL과 오류 원문은 기록하지 않는다.
실제 저장·검색과 계정의 무료 사용량은 배포 후 확인해야 한다.
