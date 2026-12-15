# 푸시 분석 계약

[회원 앱 이벤트 계약](../../031-member-posthog/contracts/events.md)의 푸시 속성을 확장한다. 기존 destination과 eventId는 유지한다.
NotificationOpen.analytics는 선택적이다. 모바일과 웹은 아래 문자열만 허용하고 각 필드의 자료형 오류를 격리한다. 알림 유형과 ID는 발송 측 문자열을 그대로 쓴다.

| FCM data 및 브리지 | PostHog           |
| ------------------ | ----------------- |
| source             | notification_type |
| settlementKind     | settlement_kind   |
| reminderKind       | reminder_kind     |
| postId             | notice_id         |
| settlementId       | settlement_id     |
| sessionId          | session_id        |

- notification_opened는 인증·탐색 준비 후, notification_destination_viewed는 화면이 활성화되고 전면에 성공 데이터가 표시된 뒤 요청당 한 번씩 기록한다. 두 이벤트의 channel은 push다.
- 도달 이벤트에는 실제 destination을 notice_detail 또는 alerts로 추가한다. 정산 푸시가 알림함에 도착하면 alerts다. source가 없으면 유형을 추정하지 않는다.
- 운영 WebView에서만 전송한다. 제목, 본문, 토큰, 발송·처리 식별자 및 원본 메시지는 제외한다. 기존 in_app 이벤트는 유지한다.
- markNotificationAnalytics는 현재 eventId에 한해 analyticsStage를 opened에서 viewed까지 갱신한다. 이 단계는 전송 시도를 뜻하며 분석 속성에 포함하지 않는다. 미지원·호출 실패 시 같은 웹 인스턴스에서만 중복을 방지한다.
- POST의 notice_read_confirmed와 SETTLEMENT의 settlement_marked_paid를 비교한다. 정산은 CREATED와 REMINDER를 나눈다. 새 종류의 전환 정의는 별도로 정한다.
