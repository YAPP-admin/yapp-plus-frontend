# 조사와 결정

- 기준 commit: `cc931ca06049a40b8db857347e714193fbfa5693`. 작업 트리는 시작 시 깨끗했다.
- 기존 pre-push는 전체 타입 검사·테스트, CI는 전체 포맷·린트·타입 검사·테스트·빌드를 실행한다.
- CI는 모든 PR에서 Linux·macOS 각각 base·candidate 의존성을 설치하고 네이티브 지문을 비교한다.
- 최근 조회한 성공 실행 45159965068의 Test는 53초, Verify는 약 92초다. 캐시·환경에 따른 한 사례이며 로컬 성능 측정은 아니다.
- 사용자 리뷰에 따라 pre-push는 기존 전체 타입 검사만 유지한다. 로컬 영향 범위 판정 도구는 도입하지 않는다.
- 사용자 리뷰에 따라 모바일 영향 여부는 기존 Turbo의 `ls --affected`와 모바일 필터로 판정한다. 직접 작성한 경로 판정은 제거한다.
- 필수 workflow 자체를 경로 필터로 생략하지 않고 최종 gate는 실행한다.
- 전체 CI를 affected 검사로 줄이거나 네이티브 정책·캐시 구조를 바꾸는 것은 범위 밖이다.

## 근거

- [Turbo run 공식 문서](https://turborepo.dev/docs/reference/run): affected와 비교 이력.
- [GitHub 필수 검사 문서](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks): 생략된 workflow와 최종 검사.
- 저장소 `lefthook.yml`, `turbo.json`, `.github/workflows/ci.yml`, `.github/workflows/mobile-native-check.yml`.
