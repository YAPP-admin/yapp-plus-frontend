# Linear 알림 구현 계획

기준: `0c3f5683` · 2026-12-09 · [명세](spec.md)
브랜치: `DongjaJ/linear-discord-webhook-setup` (변경하지 않음)

## 요약·기술 맥락

기존 Hono Worker·Queue에 Linear 수신과 전용 Discord 목적지를 추가한다.
Node 24.20.0, pnpm 12.3.4, TypeScript, Zod, Vitest, Wrangler와 @linear/sdk 104.1.0을 사용한다.
공식 타입·parseData를 사용하되 표시할 필드는 런타임 검증한다. 추가 DB·builder는 없다.
큐 저장 후 200을 반환하고 Linear의 5초 응답 제한 안에서 처리한다.

## 헌법 점검

AGENTS.md와 헌법을 위 기준 commit에서 확인했다. 앱 내부 변경·한국어 문서·공식 계약·고정 도구·
근접 테스트·단계 리뷰를 적용한다. UI·모바일 검증은 해당 없음이다. 이슈는 사용자 요청으로 생략한다.
연구 전후 점검 결과 설계 위반은 없다. 실제 운영 연결과 secret 동기화는 후속 검증 사항이다.

## 구성·단계

1. 이 디렉터리에 계약·데이터·검증 절차를 기록하고 SDK 의존성을 고정한다.
2. apps/webhooks/src에 Linear 정규화·수신·표시를 추가하고 consumer·index를 연결한다.
   테스트·타입·린트·dry-run·로컬 Worker 실행 결과를 제출해 리뷰받는다.
3. 리뷰 후 CI와 운영 문서를 수정하고 YAPP+ 팀과 Discord 채널을 연결해 실측한다.

기존 Sentry 큐 형식과 진단 정보를 유지한다. PR은 실제 base 대비 800줄 미만이며 650줄부터
독립 검토 단위 분리를 검토한다. 다른 앱·기존 Sentry 구현을 불필요하게 바꾸지 않는다.

## 배포·복구

후속 CI는 기존 Sentry secret과 Linear의 서명 secret·Discord URL을 전달한다. Linear 두 값은
함께 없으면 미설정, 하나만 있으면 배포 실패다. 검증된 main만 배포하고 health SHA를 확인한다.
운영 장애는 Linear webhook을 끄고 잔여 Linear 메시지를 처리한 뒤 이전 Worker로 복구한다.
secret 복구는 별도다. Queue 중복·최종 실패 유실은 기존 정책을 따른다.
