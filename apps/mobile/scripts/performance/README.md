# 시작 진단 결과 집계

비식별 실행 기록의 JSONL 파일을 준비한 뒤 저장소 루트에서 단일 묶음을 집계한다.
시나리오는 `login-ready`, `login-relaunch`, `home-ready`, `home-relaunch` 중 하나다.

```sh
mise exec -- node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON apps/mobile/scripts/performance/summarize.ts home-relaunch .context/tmp/results.jsonl
```

각 줄에는 `sequence`, `screen`, `measurementStatus`, `measurement`가 필요하다. `received`는 유효한
계측 결과가 필요하며 `missing`과 `invalid`는 `measurement`가 `null`이어야 한다. 중복 번호나 잘못된
기록은 전체 집계를 중단한다. 허용되지 않은 입력 필드는 출력하지 않는다. 이 명령은 기록 수집과 화면
확인, 캐시 상태 검증 또는 변경 전후 비교를 수행하지 않는다. 실행별 인증 정보와 네트워크 원문은 넣지 않는다.

## 단일 실행 수집

[Maestro 실행 준비](../../.maestro/README.md)를 먼저 완료한다. 별도 테스트용 iOS Simulator에서 앱 잠금을
해제하고 최초 연결 안내를 처리한다. 다른 도구나 사용자가 같은 기기를 사용 중이면 실행하지 않는다.
홈 시나리오는 사용자가 직접 로그인한 세션이 필요하다. Dev Metro를
실행할 때 `EXPO_PUBLIC_PERF_TEST=true`를 명시한다. Metro 주소·포트와 웹 배포는 실행 전에 확인한다.

저장소 루트에서 Maestro CLI와 Doppler에 접근할 수 있는 상태로 다음 명령을 실행한다.
`DEVICE_UDID`는 선택한 테스트 Simulator의 UDID이고, 포트는 실제 Metro 포트로 지정한다.

```sh
mise exec -- node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON apps/mobile/scripts/performance/collect-once.ts \
  --device "$DEVICE_UDID" --scenario home-ready --metro-port 8246
```

시나리오는 `login-ready` 또는 `home-ready`다. 실행 전 Doppler `yapp-plus/dev`의 API·웹 설정을 사용해
설치된 Dev 앱과 현재 작업 공간의 Metro 설정을 확인한다. 값은 출력하지 않는다. Metro의 진단 옵션이 켜졌는지는
별도로 확인해야 하며, 새 계측 파일이 없으면 누락으로 기록한다. API가 Doppler의 dev 설정과 일치하고 알려진
운영 주소가 아닌지만 확인하므로, 해당 주소가 실제 개발 API인지는 별도로 확인한다.

앱을 종료한 뒤 앱 캐시의 전용 `yapp-startup-measurement.json`만 제거하고 Flow를 한 번 실행한다.
로그인 상태와 웹 캐시는 삭제하지 않는다. 시도 결과는 새 `.context/tmp/performance/trial-*` 디렉터리의
`results.jsonl`에 한 줄로 저장하고 `metadata.json`에는 시나리오만 기록한다. 화면 실패와 계측 누락·무효도
기록한다. 화면 실패 단계는 Maestro 2.14의 명령 기록에서 명확하게 확인된 경우에만 기록하고,
자료가 없거나 모호하면 `unknown`으로 둔다. 파일 수신 여부와 필수 계측에 문제가 있으면 종료 코드는
0이 아니다. 실행 전 환경 확인이나 파일 정리 실패는 해당 단계의 고정 안내를 표시하고 시도 결과를 만들지 않는다. 사용자가 지정한 경로의 기존 결과를 덮어쓰지 않는다.

동일 기기에서 수집기가 동시에 실행되지 않도록 앱 캐시에 전용 잠금 디렉터리를 만든다. 강제 종료로 잠금이
남으면 다른 수집기가 실행 중이 아닌지 확인한 뒤 해당 앱 컨테이너의
`Library/Caches/yapp-startup-collector.lock` 빈 디렉터리만 삭제한다. 인증과 웹 데이터는 건드리지 않는다.
결과에는 기기·앱·웹 릴리즈·네트워크와 캐시 조건을 자동으로 확정하지 않으므로 비교 조건을 별도로 기록한다.

위 표준 명령은 Node의 모듈 형식 안내만 숨긴다. 옵션 없이 직접 실행하면 로컬 파일 경로가 경고에 표시될
수 있으므로 원본 stderr를 공유하지 않는다. 강제 종료 후에는 `.context/tmp/maestro-trial-*`에 화면 진단
자료가 남을 수 있다. 다른 실행에 속하지 않는 잔여 자료를 확인해 안전하게 삭제한다.
