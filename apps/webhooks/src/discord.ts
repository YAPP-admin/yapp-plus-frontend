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
    ...(message.screen
      ? [{ name: '화면', value: truncate(message.screen, 80), inline: true }]
      : []),
    ...(message.endpoint || message.method || message.status
      ? [
          {
            name: 'API',
            value: truncate(
              [message.method, message.endpoint, message.status].filter(Boolean).join(' '),
              320,
            ),
            inline: false,
          },
        ]
      : []),
    ...(message.errorType
      ? [{ name: '오류 종류', value: truncate(message.errorType, 80), inline: true }]
      : []),
    ...(message.location
      ? [{ name: '코드 위치', value: truncate(message.location, 140), inline: true }]
      : []),
    ...(message.release
      ? [{ name: 'Release', value: truncate(message.release, 1024), inline: false }]
      : []),
  ];
  return {
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title: truncate(message.title, 256),
        url: message.url,
        fields,
        ...(message.occurredAt && Number.isFinite(Date.parse(message.occurredAt))
          ? { timestamp: new Date(message.occurredAt).toISOString() }
          : {}),
      },
    ],
  } satisfies RESTPostAPIWebhookWithTokenJSONBody;
}
