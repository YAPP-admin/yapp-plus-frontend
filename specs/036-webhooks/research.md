# 조사 및 결정

- Sentry Internal Integration은 원본 본문과 Client Secret으로 HMAC-SHA256 서명을 검증하고 1초 내 응답을 요구한다. [공식 문서](https://docs.sentry.io/integrations/integration-platform/webhooks/)
- 큐에 저장한 다음 비동기 전송한다. Queue는 중복 가능성이 있으며 무료 보관은 24시간, 일일 10,000 operations다. [요금](https://developers.cloudflare.com/queues/platform/pricing/), [전달 보장](https://developers.cloudflare.com/queues/reference/delivery-guarantees/)
- 무료 웹훅 사용은 사용자가 확인했다. 현재 조직의 Business 체험판이 활성화돼 있으므로 무료 단독 상태의 실측은 아니다.
- Discord는 `wait=true`와 멘션 제한을 사용한다. [공식 계약](https://docs.discord.com/developers/resources/webhook#execute-webhook)
- 요청 1 MiB·메시지 8 KiB는 임의 수치이므로 적용하지 않는다. Queue의 실제 제한은 128 KB다. [제한](https://developers.cloudflare.com/queues/platform/limits/)
- 사용자 선택으로 일시 오류는 Cloudflare 기본값인 최대 3회 재시도한다. 실패 큐가 없어 최종 실패는 유실될 수 있다.

- 사용자 리뷰에 따라 HTTP 경로와 미들웨어에 Hono 4.13.24를 사용한다. Worker 런타임을 유지하며 별도 서버 프로세스는 추가하지 않는다. [공식 안내](https://hono.dev/docs/getting-started/cloudflare-workers)

- Sentry의 원본 본문 서명은 [공식 웹훅 계약](https://docs.sentry.io/integrations/integration-platform/webhooks/), 요청 경로는 [Hono 안내](https://hono.dev/docs/guides/middleware), 외부 입력은 [Zod 검증](https://zod.dev/basics)을 따른다.
- Discord 웹훅 요청 형식은 `discord-api-types/v10`의 타입으로 컴파일 시 검사한다. 길이 제한은 별도로 적용한다. [Discord API 타입](https://discord.js.org/docs/packages/discord-api-types/main/RESTPostAPIWebhookWithTokenJSONBody%3AInterface)
