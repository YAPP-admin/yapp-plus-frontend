# 웹훅 계약

## HTTP

- `GET /health`: `200` JSON `{ "status": "ok", "commit": "..." }`. 환경 변수 `DEPLOY_COMMIT`이 없는 로컬 실행은 `commit: null`이다. 의존 서비스 정상 여부는 확인하지 않는다.
- `/health`의 다른 메서드: `405`, `Allow: GET`.
- `POST /webhooks/sentry`: Sentry Issue Alert를 검증하고 큐에 저장한다. 다른 메서드는 `405`, `Allow: POST`다.
- 그 외 경로는 `404`다.
- Sentry 수신: 원본 바이트 서명 확인 후 JSON·대상 검증; 성공 저장은 `202`, 무관한 유효 요청은 `204`, 잘못된 서명은 `401`, 잘못된 본문은 `400`, Content-Type은 `415`, 저장·설정 실패는 `500`.

## 큐·전송

Sentry의 숫자 프로젝트 ID를 현재 조직의 웹·관리자·모바일 slug에 대응하고 환경은 event tags에서 읽는다. 실제 Sentry payload는 아직 검증하지 않았다. `SentryAlertMessageV1`만 큐에 저장한다. development는 `sentry-frontend-dev`, production은
`sentry-frontend-prod`로 전송한다. 환경을 추정하거나 다른 환경으로 대체하지 않는다.
Discord 전송의 `429`, timeout·네트워크 오류와 5xx는 최초 시도 후 최대 3회 재시도한다.
`429`는 Discord 대기 시간을 따르고 나머지는 30·60·120초 간격으로 재시도한다. 24시간을 넘는
대기 시간은 실패로 기록한다. 일반 4xx·잘못된 설정과 최종 실패는 민감값 없이 기록하고 확인
처리한다. 실패 큐는 없으며 Queue 중복 전달과 최종 실패의 유실 가능성을 허용한다.
