# 검증 기록

## 1단계: 2026-12-09

사용자 지시에 따라 작업 issue 없이 진행했다. 기준은 origin/main `2c24c3cc`이며 브랜치는
`DongjaJ/sentry-discord`다. Sentry 무료 웹훅 사용은 사용자 확인으로 기록했고, Business 체험판이
활성화된 상태의 조회를 무료 단독 상태 실측으로 간주하지 않는다.

- 새로 실행: 관련 oxfmt, oxlint, TypeScript 검사, Vitest 3개, Wrangler 4.169.1 배포 없는 빌드 통과.
- 새로 실행: 로컬 Wrangler에서 GET /health 200·commit null, POST /health 405·Allow GET,
  GET /webhooks/sentry 404를 확인하고 서버를 종료했다.
- Turbo dry-run에서 앱의 build·lint·typecheck·test 연결을 확인했다. 작업 결과 캐시는 재사용하지 않았다.
- 포맷 최초 검사에서 세 파일이 실패했고 수정 후 통과했다. 전체 check·build는 실행하지 않았다.
- Sentry 수신·서명, Queue, Discord, 외부 배포·secret·실제 전송과 복구는 후속 단계에서 검증한다.
- `DEPLOY_COMMIT` 제공 시 health에서 반환하며 실제 배포 SHA 연결은 후속 단계다.
- 이번 단계는 사용자 리뷰를 기다린다. 다음 단계는 아직 구현하지 않았다.

## 1단계 리뷰 반영: Hono

사용자 요청에 따라 Hono 4.13.24를 앱 전용 고정 의존성으로 추가하고 health 경로를 구성했다.
기존 200·405·404 계약과 HEAD의 405를 유지한다. Hono 도입 전 Worker 기본 API의 dry-run
번들은 0.46 KiB였으며 도입 후 63.24 KiB(gzip 16.04 KiB)다.

관련 포맷·린트·타입 검사, Vitest 4개와 Wrangler dry-run 빌드를 새로 실행해 통과했다.
로컬 Wrangler에서 200·405·404를 확인하고 서버를 종료했다. 최초 린트의 미들웨어 반환 경고는
수정 후 통과했다. Turbo 작업 결과 캐시 재사용은 없다. 전체 검사·실제 배포는 실행하지 않았다.

## 의존성 정리

사용자 요청으로 Wrangler 4.169.1을 workspace catalog와 앱 devDependencies에 등록했다.
Hono는 앱에 4.13.24로 직접 고정했다. esbuild는 기존 workspace 허용 설정을 사용하고
workerd 1.20261127.1만 설치 스크립트를 명시적으로 허용했다. 명령별 allow-build는 제거했다.

새로 실행한 타입 검사·테스트 4개·린트·포맷·Wrangler dry-run 빌드와 esbuild/workerd
설치 스크립트 재실행이 통과했다. Turbo 작업 결과 캐시 재사용은 없다. 전체 검사·배포는 미실행이다.
Wrangler 전이 의존성으로 lockfile 변경량이 크게 증가해 PR 800줄 제한을 초과하며,
사용자는 변경량을 보고받은 뒤에도 Wrangler 이동을 명시적으로 요청했다.
