# 검증 기록

## 문서 단계 — 2026-12-03

- 기준 원격: origin/main 51201f3d. 작업 브랜치는 69커밋 뒤이며 동기화하지 않았다.
- 이슈 #720과 사용자 지시를 기준으로 development·production, PR Preview 제외를 대조했다.
- 조직·CLI·프로젝트 3개 준비는 이전 단계에서 완료되었으며 앱 수집은 미구현이다.
- Spec Kit spec/plan/tasks 템플릿과 setup-plan.sh·setup-tasks.sh를 사용했다.
- .specify/extensions.yml이 없어 전후 hook은 해당 없음이다. 브랜치 생성·전환·이름 변경은 하지 않았다.
- setup-plan.sh 출력의 BRANCH는 기능 식별값이며 실제 Git 브랜치는 DongjaJ/sentry다.
- 문서 링크·placeholder 검사 통과. T001~T034의 연속성·중복 없음 확인 통과.
- oxfmt --check: 새 실행 통과. git diff --check: 추적 파일 통과. 신규 파일은 별도 공백 검사한다.
- origin/main에 같은 기능 디렉터리가 없음을 확인했다. 당시 신규 문서는 추가 542줄·삭제 0줄이었다. 이후 변경량은 아래 최신 기록을 따른다.

## 문서 단계 당시 미실행과 남은 위험

- 앱 테스트·typecheck·check/build·Expo Doctor: 문서만 변경했으므로 이번 단계에서 실행하지 않는다.
- SDK 설치·Doppler·runtime 설정·소스맵 업로드·실제 앱 오류·실기기·배포·rollback은 미실행이다.
- 관리자 Nitro/Workers 어댑터는 소스 기반 설계이며 실제 SDK 결합·CSRF·scope 격리는 구현 단계 gate다.
- 브랜치 동기화 후 제품 지침·모바일 버전·배포 입력을 재확인해야 한다.
- 변경량은 새 문서만의 origin/main 대비 예정 변경과 현재 stale 브랜치 전체 diff를 구분한다.

## 단계별 실행 기록 양식

각 앱 단계는 검사 명령·성공/실패·새 실행/캐시·미실행 이유·실제 base·추가/삭제 줄 수를 남긴다.
실제 오류는 프로젝트·환경·release·정제된 title·issue URL·원본 스택 확인 결과만 기록한다.
토큰·DSN 실제 값·원시 이벤트·사용자 데이터는 남기지 않는다.

## 회원 웹 준비 — 2026-12-05

- 사용자 승인으로 origin/main c9800764까지 fast-forward했다. 브랜치 이름은 유지했다.
- 문서 체크리스트 14개가 모두 완료 상태임을 확인하고 구현 전 지침과 기존 오류 경계를 읽었다.
- @sentry/react 11.23.0을 catalog에 고정하고 웹 dependency·lockfile만 갱신했다.
- pnpm 공급망 정책·24시간 release age를 유지했고 frozen-lockfile 설치가 통과했다.
- 웹 typecheck·build는 모두 새 실행으로 통과했다. Turbo 캐시를 사용하지 않았다.
- 빌드의 500 kB 초과 chunk 경고는 남아 있다. 런타임 import가 없어 이번 SDK가 번들에 연결되지는 않았다.
- SDK init·captureException·flush 등 실제 API import를 확인했다. 이벤트 수집은 시작하지 않았다.
- Modern Web Guidance 1.0.0에서 오류 보고·미처리 예외를 검색했으나 맞는 가이드는 없어 적용하지 않았다.
- 전체 check/build·Expo Doctor·실제 오류 전송·Doppler 변경·배포는 이번 준비 변경에서 미실행이다.
- 문서·의존성 준비를 첫 PR로 분리하고 이후 수집 로직과 배포 연동을 각각 별도 PR로 진행한다.

## 문서 커밋 준비 — 2026-12-05

- 의존성만 포함한 선행 커밋: 7f7497ee (`chore(web): Sentry SDK 의존성 추가`), 3개 파일 +93/-0줄.
- 이번 문서 커밋은 specs/033-sentry-error-monitoring의 9개 파일만 포함한다.
- 과거 문서 단계의 미실행 기록과 현재 SDK 설치·검증 완료 상태를 구분했다.
- 개발·운영 환경, PR Preview 제외, 리뷰·PR 분리, 원본 코드 복원과 배포 차단 요구를 재확인했다.
- 문서 포맷·상대 링크·placeholder·작업 ID 연속성·공백 검사 새 실행 통과. 문서 +580/-0줄, origin/main 대비 준비 PR 합계 +673/-0줄.
- 런타임 오류 수집·개인정보 필터 구현·Doppler 연결·소스맵 업로드·실제 배포는 아직 시작하지 않았다.
- 전체 check/build와 Expo Doctor는 이 문서 변경에서 실행하지 않는다. 웹 타입·빌드의 새 실행 결과는 위 준비 기록을 따른다.
