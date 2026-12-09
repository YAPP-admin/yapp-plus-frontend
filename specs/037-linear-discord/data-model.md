# 데이터 모델

외부 Issue·Comment 계약은 `@linear/sdk/webhooks`의 LinearWebhookEventTypeMap이다.
큐에는 source=linear, version=1, traceId와 종류·제목·원문 URL·선택 시각·작성자·미리보기·필드를 둔다.
필드는 변경 항목 또는 생성 시 상태·담당자·우선순위다. 구조화된 UUID·이메일·원본 객체는 저장하지
않는다. 설명·댓글 미리보기의 텍스트는 길이만 제한하며 이메일과 이미지 링크가 포함될 수 있다.
수신 → 서명·필드 검증 → 정규화 → 큐 저장 → 전송 → 완료 또는 기존 정책의 재시도 순이다.
SentryAlertMessageV1은 변경 없이 함께 읽고 출처별 목적지와 formatter를 선택한다.
