# 검증 기록

## 0단계 — 문서 작성 (2026-11-24)

- 기준: origin/main `cc931ca06049a40b8db857347e714193fbfa5693`, 실제 브랜치 `DongjaJ/ui` 유지.
- 변경: 명세·계획·조사·모델·계약·작업·검수 절차·품질 점검·이슈 초안. 제품·훅·CI는 미변경.
- 신규 실행: Spec Kit setup-plan·setup-tasks와 check-prerequisites의 문서 인식 통과.
- 확장 훅: `.specify/extensions.yml`이 없어 specify·plan·tasks의 전후 훅 없음.
- 문서 포맷: 저장소 고정 버전 oxfmt 0.66.0으로 정리. 최종 check 결과는 아래에 기록한다.
- 전체 check·앱 테스트·build·expo:doctor·실기기 검증: 문서만 변경한 0단계라 미실행.
- Turbo 캐시 재사용: 없음. 의존성 전체 설치 없이 고정 oxfmt만 pnpm dlx로 실행했다.
- 사용자 승인 후 이슈 [#528](https://github.com/YAPP-admin/yapp-plus-frontend/issues/528) 생성·본문·담당자·열림 상태 확인. commit·push·PR·브랜치 변경 없음.
- 사용자 요청 “커밋하고 다음 작업 진행해”로 0단계 리뷰 완료·1단계 진행 승인. 이슈 연결 완료.
- 0단계 문서 합계가 650줄을 넘으므로 검증 정책 문서와 UI 문서를 별도 PR로 분리하는 경계를 계획한다.
  현재 작업은 800줄 미만이며 문서·테스트·생성물 예외 없이 이후 단계의 실제 base diff를 다시 센다.

## 최종 문서 검사

- 문서 20개, 상대 링크 29개, 작업 ID 53개의 연속성·파일 경로·미해결 표식·공백 검사를 통과했다.
- oxfmt 0.66.0 최종 check 통과. 신규 실행이며 Turbo 캐시를 사용하지 않았다.
- 교차 검토에서 수정 초안의 기존 이미지 URL 보존과 단계별 CTA 연결 순서를 보완했다.

## 1단계 — 사용자 리뷰 반영

- 영향 범위 판정은 요청에 비해 과도하다는 리뷰를 반영해 스크립트·테스트·tsconfig·ESM 설정을 제거했다.
- root package.json은 기존 내용으로 복원했다. 새 의존성이나 실행 명령은 없다.
- pre-push에서 테스트만 제거했다. 기존 전체 타입 검사를 `mise exec -- node --run typecheck`로 실행한다.
- pre-commit·commit-msg와 CI 설정은 변경하지 않았다. 관련 가이드·명세도 단순화한 정책으로 맞췄다.
- 검증: 변경 파일 포맷과 git diff 공백 검사, root package.json 원복 및 훅 diff 확인.
- 전체 테스트·타입 검사·빌드·원격 CI는 재실행하지 않았다. 기존 타입 검사 구현은 변경하지 않았다.
- Turbo 캐시 재사용 없음. 이전에 제거한 스크립트의 테스트 결과는 현재 구현의 검증 근거로 사용하지 않는다.
- 복구: pre-push에 기존 test 명령을 다시 추가하면 된다.
- 사용자 요청 “커밋하고 다음 진행해”로 1단계 리뷰 완료. push·PR 생성은 미진행.
- 예정 base `DongjaJ/ui` 대비 이번 단계 변경은 75줄 추가·58줄 삭제, 총 133줄로 분리 기준 미만이다.

## 2단계 — Turbo 모바일 영향 판정

- 사용자 리뷰를 반영해 직접 작성한 Python 경로 판정을 제거했다.
- 기존 Turbo 2.10.12의 `ls --affected --filter=@yapp-plus/mobile --output=json`을 사용한다.
  PR base·merge SHA와 main push before·현재 SHA를 환경 변수로 전달한다.
- CI workflow 변경도 영향을 주도록 turbo.json의 globalDependencies에 `.github/workflows/**`를 포함했다.
- 판정 실패·출력 오류 시 모바일 검사를 유지하고 PR 최종 gate는 실패한다. 정상 생략만 통과한다.
- 별도 스크립트·테스트 파일·패키지 설정·의존성은 추가하지 않았다.
- 확인: 고정 Turbo의 명령 지원·JSON 출력, actionlint·ShellCheck, 포맷·diff 공백 검사.
- 전체 테스트·빌드·원격 CI는 미실행. Turbo ls는 목록 조회이며 앱 검사를 실행한 결과가 아니다.
- 판정 job은 Turbo 사용을 위해 lifecycle 없이 의존성을 설치한다. 실제 시간 절감은 PR CI에서 확인한다.
- 복구: 이번 ci.yml·turbo.json 변경을 되돌리면 기존 모든 PR의 모바일 검사로 돌아간다.
- 사용자 리뷰 완료·커밋 및 UI 작업 진행 승인. T013의 실제 PR CI 확인은 남아 있으며 push·PR 생성은 미진행.
