# 웹훅 중계 앱

`@yapp-plus/webhooks`는 외부 웹훅을 독립적으로 수신할 Cloudflare Worker다. 현재 단계에서는
Hono로 HTTP 경로를 구성한다. `GET /health`와 Sentry·Linear 서명 검증·큐 저장 경로를 제공한다.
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
Sentry Client Secret, 개발·운영 Discord webhook URL과 선택적인 Linear secret을 둔다. 실제 실행 시에는 Cloudflare
Worker secrets로 전달한다. `ALERT_QUEUE`는 문자열 환경 변수가 아닌 Queue binding이다.
로컬에서는 gitignored `.dev.vars`에 가짜 값을 사용한다. 아직 실제 값을 등록하거나 동기화하지 않았다.

## 실패 로그 확인

Worker의 Workers Logs를 100% 수집하도록 설정한다. 호출 URL과 헤더가 포함될 수 있는
invocation log는 비활성화하고 애플리케이션 로그만 보관한다. Cloudflare 대시보드의 Workers
Observability에서 `discord_alert_failed`를 검색한다. 실패 사유·HTTP 상태·시도 횟수와 검증된
프로젝트·환경·추적 ID만 남기며 제목, webhook URL과 오류 원문은 기록하지 않는다.
실제 저장·검색과 계정의 무료 사용량은 배포 후 확인해야 한다.

## 운영 준비와 배포

운영 Worker는 `yapp-plus-webhooks`, Queue는 `yapp-plus-webhooks-alerts`다. 최초 배포 전에
Cloudflare 계정에 해당 Queue를 만들고 배포 토큰에 Worker·Queue 설정 권한이 있는지 확인한다.
Doppler `yapp-plus/prd`에는 다음 세 secret을 등록한다. 값은 터미널 출력·저장소·Actions 로그에
남기지 않는다.

- `WEBHOOKS_SENTRY_CLIENT_SECRET`: Sentry Internal Integration의 Client Secret
- `WEBHOOKS_DISCORD_DEV_WEBHOOK_URL`: `sentry-frontend-dev`의 웹훅 URL
- `WEBHOOKS_DISCORD_PRD_WEBHOOK_URL`: `sentry-frontend-prod`의 웹훅 URL

Linear 연동 시 다음 두 값도 함께 등록한다. 둘 다 없으면 Linear 수신을 비활성화하고,
하나만 있으면 배포를 중단한다. 이 값은 채팅이나 로그로 공유하지 않는다.

- `WEBHOOKS_LINEAR_SIGNING_SECRET`: YAPP+ 팀 Linear webhook의 Signing secret
- `WEBHOOKS_DISCORD_LINEAR_WEBHOOK_URL`: 비공개 `linear-yapp-plus` 채널의 webhook URL

검증된 `main` push의 영향받는 변경만 CI가 배포한다. 배포 job은 Doppler에서 해당 값만 읽어
권한 0600의 임시 JSON으로 전달하고 종료 시 삭제한다. `--secrets-file`과 `DEPLOY_COMMIT`을
같은 배포에 전달하며, Actions 요약에 commit·Worker version·주소를 기록하고 `/health`의
commit을 확인한다. secret 누락 시 배포를 실행하지 않는다. `main` 변경이 없는 secret 교체는
자동 배포를 트리거하지 않으므로 아래 절차로 동기화한다.

Cloudflare는 배포 파일에 빠진 기존 secret을 보존한다. 배포 job은 Linear secret의 준비 여부를
`WEBHOOKS_LINEAR_ENABLED` 변수로 명시해 두 값이 없을 때 기존 secret이 남아 있어도 수신을 차단한다.
이 변수는 배포 시 CI가 관리하며 secret이 아니다.

최초 연결 시 Sentry의 Webhook URL을 Worker의 `/webhooks/sentry`로 설정하고, 테스트 알림을
개발·운영 채널 각각에서 검증한다. 신규·재발 및 빈도 규칙, 실제 payload, 1초 응답과 Workers
Logs 저장을 확인하기 전에는 운영 알림이 동작한다고 간주하지 않는다.

### Linear 연결

1. Discord의 비공개 `linear-yapp-plus` 채널에서 webhook을 만든다. Linear의 YAPP+ 팀
   Settings → API → Webhooks에서 공개 HTTPS 주소 `/webhooks/linear`를 등록하고 `Issue`와
   `Comment`를 선택한다. workspace 관리자 권한이 필요하다.
2. Linear webhook은 secret 동기화와 Worker 배포가 끝날 때까지 비활성화한다. 두 Linear 값을
   Doppler `yapp-plus/prd`에 저장하고 아래 secret 교체 절차로 Cloudflare에도 동기화한다.
   직접 동기화할 때는 `WEBHOOKS_LINEAR_ENABLED`를 `true`로 설정해 함께 배포한다.
3. `/health`에서 검증된 main commit을 확인한 뒤 webhook을 활성화한다. YAPP+ 팀의 시험 이슈
   생성·수정·트리아지 이동·삭제와 댓글 작성을 확인하고 댓글 수정·삭제는 전달되지 않는지 확인한다.
4. 본문 미리보기에는 이메일·이미지 링크가 그대로 표시될 수 있으므로 채널 접근 권한을 확인한다.
   Discord 수신·Workers Logs와 실제 배포를 검증하기 전에는 연동 완료로 간주하지 않는다.

## Secret 교체

1. 배포가 진행 중이지 않은지 확인하고, Actions 요약과 `/health`에서 현재 Worker가 검증된
   `main` commit인지 확인한다. 기존 Worker version과 복구할 secret을 안전한 보관소에서 확인한다.
2. Doppler `yapp-plus/prd`에서 교체할 값을 변경한다. Cloudflare 대시보드의 해당 Worker
   **Settings → Variables and Secrets**에서 같은 키를 Secret으로 변경하고 Deploy한다. 필요한
   Sentry 세 키와 설정된 Linear 두 키를 동기화하며 값은 로그나 저장소에 남기지 않는다.
   Linear 활성화 시 `WEBHOOKS_LINEAR_ENABLED=true`, 비활성화 시 `false`도 함께 배포한다.
3. Cloudflare 배포 이력에 새 version이 생성되었는지 확인하고 `/health`의 commit이 그대로인지
   확인한다. 개발·운영 채널에 각각 테스트 알림을 보내고 전송 결과와 Workers Logs를 확인한다.
4. 실패하면 Doppler와 Cloudflare의 값을 이전 값으로 각각 복구하고 다시 검증한다. 코드 버전
   롤백만으로 secret 복구가 완료되었다고 판단하지 않는다.

이 절차는 Worker 설정을 실제 배포한다. 비밀값 교체와 CI 배포가 동시에 실행되지 않도록
조율하고, 교체 후에는 Doppler를 원본으로 유지한다.

## 중지와 롤백

알림 폭주 시 Sentry 알림 규칙을 비활성화한다. Queue 처리를 일시 중지해야 하면 Cloudflare
대시보드에서 처리를 일시 중지하거나 다음 명령을 실행한다. 원인 해결 후 `resume-delivery`로 재개한다.

```sh
pnpm --filter @yapp-plus/webhooks exec wrangler queues pause-delivery yapp-plus-webhooks-alerts
```

무료 Queue는
24시간 후 메시지를 삭제할 수 있으므로 중지 시간을 확인한다. `purge`는 메시지를 삭제하므로
복구 절차로 사용하지 않는다.

Linear 알림을 중지할 때는 Linear webhook을 비활성화한다. Linear 기능을 제거하는 이전 코드로
롤백하기 전에는 Linear 메시지의 Queue 소비가 끝났는지 확인한다. Queue는 Sentry와 공유하므로
Linear만 멈추기 위해 전체 Queue를 purge하지 않는다. 재개 전 secret 두 값과 활성화 변수를
동기화하고 시험 이벤트로 수신을 확인한다.

배포 장애는 Actions 요약의 Worker version과 commit을 확인한 뒤 `wrangler rollback <version-id>`로
이전 검증 버전에 복구하고 `/health`의 commit을 재확인한다. 로그나 health 검증만 실패한 경우
먼저 Cloudflare 배포 상태를 확인하고 중복 배포하지 않는다. secret 교체는 코드 롤백과 별개다.
