# iOS 시작 화면과 탭 확인

Maestro Flow는 Dev 앱의 화면과 오류 문구를 확인한다. 실행 시간은 성능 수치가 아니며 이 Flow는
계측 기록 수집, 통계 생성, 캐시 초기화·적중 확인 또는 네트워크 전송량 측정을 하지 않는다.
Debug 시뮬레이터 결과는 실기기 기준값으로 사용하지 않는다.

## 준비

- iOS 전용 테스트 Simulator와 `org.yapp.yappplus.dev` 개발 빌드를 준비한다. 사용할 기기와 앱을 확인하고
  다른 작업에서 사용 중인 Simulator나 Metro 서버를 조작하지 않는다. 테스트 기기를 켜고 잠금 화면을
  해제한 뒤 실행한다.
- [개발용 시작 계측 기록](../README.md#개발용-시작-계측-기록)의 Dev 환경과 Metro를 준비한다.
  테스트할 앱이 실제로 연결되는 Metro 주소와 서버를 실행한 작업 공간을 확인한다. 앱의 웹과 API가
  모두 의도한 개발 환경인지 기존 설정에서 확인하고, 하나라도 확인되지 않거나 운영 환경이면 중단한다.
  설정값과 인증 정보는 출력하거나 Flow 인자에 넣지 않는다. 해당 안내의 Metro 시작 명령에는
  `--port 8246`을 추가하거나, 아래 `METRO_URL`을 실제 서버 포트에 맞춘다.
- Maestro CLI를 준비하고 저장소 루트에서 실행한다. 문법 검사는 Maestro 2.14.0을 사용했다. 아래 예시에서 `DEVICE_UDID`와 `METRO_URL`은
  해당 테스트 기기의 UDID와 확인한 Metro 주소로 바꾼다. 기기는 직접 지정한다.
- `login-ready.yml`은 로그인되지 않은 별도 테스트 앱에서 사용한다. `home-ready.yml`과
  `tab-navigation.yml`은 사용자가 직접 테스트 계정으로 로그인한 앱이 필요하다. 자동화는 계정 입력,
  로그아웃, 앱 데이터·Keychain·웹 캐시 삭제를 하지 않는다.

## 실행

`stopApp`은 프로세스를 종료하므로 실행 전 해당 기기를 다른 사람이 사용 중이 아닌지 확인한다.
아래 명령은 Dev 클라이언트를 지정한 Metro에 연결하고 비로그인 화면을 확인한다. 새 기기에서 최초
연결할 때 iOS의 앱 열기 확인이나 Expo 개발 메뉴가 나타나면 전용 기기에서 직접 확인·닫기를 마친 뒤
다시 실행한다. 이 최초 준비가 되지 않으면 Flow는 실패할 수 있다.

```sh
(
set -eu
export DEVICE_UDID='<테스트 시뮬레이터 UDID>'
export METRO_URL='http://localhost:8246'
export METRO_LAUNCH_URL="$(mise exec -- node -e 'console.log("org.yapp.yappplus.dev://expo-development-client/?url=" + encodeURIComponent(process.argv[1]) + "&disableOnboarding=1&disableFab=1")' "$METRO_URL")"
test -n "$METRO_LAUNCH_URL"
mkdir -p .context/tmp
  umask 077
  output=$(mktemp -d "$PWD/.context/tmp/maestro.XXXXXX")
  trap 'rm -rf "$output"' EXIT
  maestro --device "$DEVICE_UDID" test --debug-output "$output" --test-output-dir "$output" \
    -e "METRO_LAUNCH_URL=$METRO_LAUNCH_URL" apps/mobile/.maestro/login-ready.yml > "$output/console.log" 2>&1
)
```

로그인된 별도 앱에서는 마지막 Flow 경로를 `apps/mobile/.maestro/home-ready.yml`로 바꾼다. 홈이
표시된 뒤 같은 명령에서 Flow 경로만 `apps/mobile/.maestro/tab-navigation.yml`로 바꾸면 탭을 확인한다.
탭 Flow는 현재 열린 홈에서 시작하며 앱을 재실행하지 않는다. 각 명령의 종료 코드가 0이면 통과다.

Maestro 진단 결과에는 화면과 개인 데이터가 포함될 수 있다. 예시는 임시 디렉터리에 출력하고 성공·실패 시
삭제한다. 강제 종료처럼 정리 명령이 실행되지 않은 경우 남은 임시 디렉터리를 직접 확인해 삭제한다.
출력 원문과 스크린샷은 저장소나 PR에 첨부하지 않는다. 이 예시는 실패해도 산출물을 삭제하므로
종료 코드만 남는다. 실패 원문이 필요하면 별도의 비공개 위치에서 안전하게 재실행하고, 확인 후 삭제한다.
