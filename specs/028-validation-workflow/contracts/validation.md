# 내부 검증 실행 계약

## 로컬

- root `check`, `test`, `build`, `typecheck` 명령은 기존 그대로 유지한다.
- pre-push에서 전체 테스트만 제거하고 `mise exec -- node --run typecheck`를 실행한다.
- 변경 영향 범위 판정, 별도 스크립트·테스트·TypeScript 설정은 추가하지 않는다.
- pre-commit·commit-msg와 타입 검사 실패 시 push 차단 동작은 유지한다.
- 작업 중 관련 검사, 단계 리뷰 전 관련 타입 검사·사용자 흐름 확인, CI 전체 검사를 구분한다.

## CI

- PR 비교는 base SHA와 합성 merge SHA, main push 비교는 before와 현재 SHA를 사용한다.
- `turbo ls --affected --filter=@yapp-plus/mobile --output=json`으로 모바일 앱과 공용 의존성의 영향 여부를 판정한다.
- 비교 입력은 `TURBO_SCM_BASE`·`TURBO_SCM_HEAD`로 전달하고 전체 Git 이력을 checkout한다.
- 도구체인·공통 설정은 기존 Turbo globalDependencies를 사용하고 CI workflow 경로도 포함한다.
- 직접 작성한 경로 허용 목록·파일 형식 판정은 사용하지 않는다. 비교 기준 부재는 Turbo의 보수적 판정을 따르고 명령 실패·출력 오류는 판정 job 실패로 처리한다.
- 판정 job 실패 시 Doctor와 두 네이티브 검사를 보수적으로 실행하고 최종 gate도 실패한다.
- `Verify`와 `Mobile native compatibility` 이름을 유지한다. 최종 gate는 항상 결과를 평가한다.
- 정상 생략은 판정 job 성공·명시적 실행 불필요 출력·두 OS 모두 skipped인 경우뿐이다.
- 출력 누락·판정 취소는 실패다. 실행 대상이면 양쪽 성공·비어 있지 않은 동일 지문이 필수다.
- main은 기존대로 네이티브 비교 job 없이 전체 Verify를 수행하고 Doctor만 영향 판정을 적용한다.
- 새 권한·비밀·배포 동작은 추가하지 않는다.
