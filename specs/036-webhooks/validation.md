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

## 2단계: Sentry 수신과 메시지 변환

1단계 커밋 `4a7960a4` 이후 Sentry 원본 바이트의 HMAC-SHA256 검증, 입력 검사, 환경·프로젝트
매핑, 버전 있는 메시지와 Discord embed 변환을 추가했다. 공식 Sentry 예시의 숫자 프로젝트 ID에
맞춰 조직의 세 프로젝트 ID를 읽기 전용 조회해 적용했다. 사용자 정보·원문은 큐에 담지 않는다.

- 새로 실행: 관련 포맷·린트·타입 검사, Vitest 14개, Wrangler dry-run 빌드 통과.
- 새로 실행: 서명 변조·미지원 환경·전송 전 큐 대기·실패, 세 프로젝트·환경, 1 MiB 초과
  본문과 Discord 길이·멘션을 검증했다.
- 새로 실행: 로컬 Wrangler에서 서명된 시험 요청을 보내 Queue 미연결 시 500을 확인했다.
- 최초 린트의 mock 타입·async 지적은 수정했고 이후 통과했다. Turbo 결과 캐시 재사용은 없다.
- 실제 Sentry payload, 이벤트의 모든 필드 변형, 1초 응답, Queue 연결·Discord 실제 전송,
  배포·재시도·복구는 미검증이다. Queue binding이 없으면 정상 요청도 성공 처리하지 않는다.
- 검토 후 다음 단계에서 Queue consumer와 실제 binding을 추가한다.

### 2단계 리뷰 반영

사용자 요청으로 Sentry 수신을 서명 검증, 알림 판별·정규화, 큐 저장 단계로 분리하고 URL 검증을
Zod 스키마로 명시했다. 잘못 작성된 일본어 주석을 한국어로 수정하고 변경 코드의 주석을 확인했다.
Sentry 서명 계약과 Hono 경로·Zod 검증은 공식 문서를 기준으로 검토했다. payload의 프로젝트 ID와
환경 tag 매핑은 조직 조회와 공식 예시를 근거로 한 구현이며 실제 수신 검증은 남아 있다.

관련 포맷·린트·타입 검사, Vitest 14개, Wrangler dry-run을 새로 실행해 통과했다. Turbo 작업
결과 캐시 재사용은 없다. 실제 Sentry 전달·Queue 연결·Discord 전송·전체 검사는 실행하지 않았다.
