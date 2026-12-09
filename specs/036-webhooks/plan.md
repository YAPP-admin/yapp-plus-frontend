# 구현 계획: 외부 웹훅 알림 중계

기준: origin/main `2c24c3ccddafdfb83abf343095012327d04a1085` · 실제 브랜치: `DongjaJ/sentry-discord` · 이슈 없이 진행

## 요약

독립 Cloudflare Worker `@yapp-plus/webhooks`가 Sentry의 검증된 알림을 Queue에 보관하고
Discord 개발·운영 채널로 전달한다. 첫 단계는 명세와 실행 기반 및 `/health`만 구현한다.
Linear 연동은 제외한다. 각 단계가 끝나면 검증 결과를 제출하고 다음 단계 진행 확인을 받는다.

## 기술 맥락과 헌법 점검

- Node 24.20.0, pnpm 12.3.4, TypeScript, Workers, Hono 4.13.24, Wrangler 4.169.1, Zod, Vitest를 사용한다.
- 원본 본문을 Web Crypto HMAC-SHA256으로 검증하고 저장 성공 후 202를 반환한다.
- Queue consumer가 Discord 전송을 수행하며 실패 보관과 수동 복구를 제공한다.
- AGENTS.md 원문과 헌법의 제품 맥락·앱 경계·도구 고정·근접 검증·배포 및 복구 원칙을 적용한다.
- 사용자 확인으로 무료 웹훅 사용을 전제한다. Business 체험판 중 화면 조회를 무료 단독 실측으로 주장하지 않는다.
- 보안·배포와 외부 계약은 후속 단계에서 적용 전 검증하고, 실제 전송·무료 기능·복구는 미검증 상태로 유지한다.

## 구조와 배포

앱은 `apps/webhooks`에 독립 패키지로 두고 다른 앱의 내부 코드를 참조하지 않는다. 검증된
main의 관련 변경만 기존 CI의 별도 job에서 배포한다. secret은 Doppler에서 Worker secrets로만
전달하며 소스·캐시·로그에 남기지 않는다. `/health`는 배포 SHA를 확인하는 수단이다.

## 단계와 롤백

1. 이 문서들과 앱 기반·health·검증을 작성한다.
2. Sentry 수신·서명 검증과 메시지 변환을 추가한다.
3. Queue 전송·재시도·실패 보관·복구를 추가한다.
4. CI 배포, 외부 연동과 실제 검증을 수행한다.

각 단계는 이전 단계 리뷰 후 진행한다. 실제 배포 문제는 이전 Worker 버전으로 롤백하고
secret은 별도로 복구한다. Sentry 규칙을 비활성화하면 수신을 중단할 수 있다.

## 검증

각 단계에서 변경 범위의 포맷·린트·테스트·타입과 대표 실행 흐름을 확인한다. CI가 전체 검사와
빌드를 담당한다. 실제 Sentry 요청 1초 응답·Discord 수신·Queue 복구는 마지막 단계에서 확인한다.
기존 800줄 미만 PR 제한은 테스트·문서·lockfile을 포함하며 650줄부터 분리를 검토한다.
