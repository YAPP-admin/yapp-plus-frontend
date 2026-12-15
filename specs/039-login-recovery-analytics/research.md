# 조사

- 기존 복구 퍼널은 운영 환경에서 login_failed 이후 10분 내 login_completed를 같은 사용자 기준으로 집계한다. 수단 변경도 포함한다.
- Apple·Google 직접 로그인은 `throwOnError: false`와 `responseStyle: 'fields'`를 사용한다. 생성 클라이언트가 통신 예외를 잡아 `response` 없이 `error`를 반환하면 TIMEOUT 또는 NETWORK로 분류한다. HTTP 오류에는 응답이 있어 기존 SERVER 분류를 유지한다.
- 클라이언트 밖으로 전파된 예외는 기존 인증 예외 처리에 맡긴다. 회귀 테스트는 `fetch`에서 통신 실패와 시간 초과를 재현해 실제 클라이언트의 결과 변환을 거친다.
- 웹의 normalizeAuthResult는 잘못된 응답을 ERROR로 합성한다. 원본 응답의 schema 검증 성공 여부를 별도로 보존해야 실제 브리지 오류만 상세 속성에 포함할 수 있다.
- 기존 공급자 SDK 오류는 SERVER로 분류되므로 이 값이 반드시 백엔드 오류만 의미하지는 않는다.
