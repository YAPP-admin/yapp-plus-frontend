# 검증 절차

1. 고정 버전으로 `pnpm install --frozen-lockfile`을 실행한다.
2. 변경 전후 각각 `pnpm --filter @yapp-plus/web exec vitest run --no-cache`와 같은 방식의
   관리자 검사를 순차로 세 번 실행한다. 웹은 기본값과 `--maxWorkers=2`, `--maxWorkers=4`도 비교한다.
3. `--sequence.shuffle --sequence.seed=51`로 순서를 바꾸고 테스트 이름과 실패 여부를 대조한다.
4. 번들 요약 단위 테스트와 `actionlint .github/workflows/ci.yml`을 실행한다.
   모의 응답으로 최초 게시, 갱신, 오래된 실행과 외부 기여 제외를 확인한다.
5. 실제 CI에서는 캐시 재사용과 새 실행을 분리하고 내부 변경 요청의 댓글과 상세 보고서를 비교한다.
