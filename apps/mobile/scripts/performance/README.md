# 시작 진단 결과 집계

비식별 실행 기록의 JSONL 파일을 준비한 뒤 저장소 루트에서 단일 묶음을 집계한다.
시나리오는 `login-ready`, `login-relaunch`, `home-ready`, `home-relaunch` 중 하나다.

```sh
mise exec -- node apps/mobile/scripts/performance/summarize.ts home-relaunch .context/tmp/results.jsonl
```

각 줄에는 `sequence`, `screen`, `measurementStatus`, `measurement`가 필요하다. `received`는 유효한
계측 결과가 필요하며 `missing`과 `invalid`는 `measurement`가 `null`이어야 한다. 중복 번호나 잘못된
기록은 전체 집계를 중단한다. 허용되지 않은 입력 필드는 출력하지 않는다. 이 명령은 기록 수집과 화면
확인, 캐시 상태 검증 또는 변경 전후 비교를 수행하지 않는다. 실행별 인증 정보와 네트워크 원문은 넣지 않는다.
