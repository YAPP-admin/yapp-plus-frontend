# Linear 수신 계약

`POST /webhooks/linear`는 raw body와 linear-signature를 SDK에 전달한다. 서명된 webhookTimestamp는
현재 시각과 60초 이내여야 한다. 지원 이벤트는 Issue create/update/remove, 이슈 Comment create다.
입력 오류 400, 미설정·저장 실패 5xx, 저장 완료·제외 이벤트 200, 다른 메서드 405다.
공식 타입이 있어도 실제 사용 필드를 Zod로 검증한다. 발신 팀 범위는 Linear 설정에서 제한한다.

WEBHOOKS_LINEAR_SIGNING_SECRET과 WEBHOOKS_DISCORD_LINEAR_WEBHOOK_URL을 사용한다.
SDK 검증 오류 원문과 payload는 로그에 남기지 않는다. URL은 HTTPS linear.app 원문 링크만 허용한다.
기존 Sentry HTTP 응답·큐 형식과 재시도 정책은 유지한다.
배포 변수가 WEBHOOKS_LINEAR_ENABLED=false면 기존 secret 존재 여부와 무관하게 503을 반환한다.
