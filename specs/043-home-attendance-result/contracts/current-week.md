# 주간 세션 계약

GET /api/sessions/current-week의 session은 null일 수 있다. YAP-171 적용 후 세션이 있으면
attendanceDisplayStatus 키가 필수이며 값은 [판정 목록](../data-model.md)의 하나다.
출석 대상 외의 null과 필드 누락을 구분한다. 생성 Zod 스키마와 기존 ID·시간 검증을 함께 사용한다.

attendanceStatus는 인증과 심사 상태, canSubmitTeamPhoto는 팀 사진 제출 권한을 결정한다.
판정은 달력과 결과 문구에만 사용한다. 팀 사진 결과 시트나 출석 로그의 상태값을 대체하지 않는다.
