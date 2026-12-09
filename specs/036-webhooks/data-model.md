# 데이터 모델

## SentryAlertMessageV1

Sentry 공식 타입이 아닌 앱 내부 큐 계약이다. `version: 1`, 추적 ID, 프로젝트, 환경,
이벤트·이슈 식별자, 제목, 알림 규칙, Sentry 화면 링크와 선택적 release·발생 시각을 포함한다.
consumer도 구조와 버전을 검증한다. 원본 payload, 사용자 정보, 인증 정보와 Discord URL은 보관하지 않는다.

## 처리 상태

수신 → 서명·내용 검증 → 큐 저장 → Discord 전송 → 일시 오류는 최대 3회 재시도 → 성공 또는 실패 기록 후 완료.
실패한 알림은 유실될 수 있으며 Queue 중복 전달은 가능하다.
