// 정규화한 Sentry 알림을 Discord webhook 메시지로 변환합니다.
import type { RESTPostAPIWebhookWithTokenJSONBody } from 'discord-api-types/v10';

import type { SentryAlertMessageV1 } from './message';

const truncate = (value: string, maximum: number) =>
  value.length > maximum ? `${value.slice(0, maximum - 1)}…` : value;

// Discord embed 제한을 지키고 외부 문자열이 멘션을 발생시키지 않게 합니다.
export function toDiscordMessage(message: SentryAlertMessageV1) {
  const fields = [
    { name: '프로젝트', value: truncate(message.project, 1024), inline: true },
    { name: '환경', value: truncate(message.environment, 1024), inline: true },
    { name: '알림 규칙', value: truncate(message.rule, 1024), inline: false },
    ...(message.release
      ? [{ name: 'Release', value: truncate(message.release, 1024), inline: false }]
      : []),
    ...(message.occurredAt
      ? [{ name: '발생 시각', value: truncate(message.occurredAt, 1024), inline: false }]
      : []),
  ];
  return {
    allowed_mentions: { parse: [] },
    embeds: [{ title: truncate(message.title, 256), url: message.url, fields }],
  } satisfies RESTPostAPIWebhookWithTokenJSONBody;
}
