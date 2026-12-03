# 1b-1단계: 모바일 수동 빌드·제출

## 최종 흐름

- build는 수동 실행 시점 main의 github.sha를 사용한다. SHA 입력·main 포함 검사·CI 재조회는 없다.
- 빌드 도구와 Firebase 필수 설정 검사는 기존대로 유지한다.
- IPA와 app.ipa.sha256을 실행 회차별 artifact로 함께 저장한다. 별도 source.json은 만들지 않는다.
- submit은 입력한 실행 ID·회차가 같은 저장소·main·모바일 수동 workflow의 성공한 실행인지 확인한다.
- 해당 실행의 head_sha로 제출 설정을 가져오고 선택한 회차의 IPA를 다운로드한다.
- IPA는 기존 checksum 파일로 한 번만 검사한다. 별도 메타데이터 checksum 비교는 없다.
- 결과에 실제 IPA 소스·빌드 실행·회차를 기록한다. Apple 처리·설치 가능 상태는 별도 확인한다.

## 전제와 제한

빌드 실행의 SHA가 IPA 소스와 같다는 전제다. 임의 SHA 입력 기능은 도입하지 않는다.
기존 main 빌드 artifact도 같은 이름·checksum 형식이면 사용할 수 있다. artifact가 없거나 만료되면
제출을 중단한다. PR 필수 CI를 배포 workflow에서 재검사하지 않으며 현재 main 보호 규칙은 미설정이다.
사용자 확인에 따라 [호환되는 운영 OTA는 자동 게시](ota-policy.md)한다.
호환성 검증 구현·활성화는 후속 리뷰 단위로 진행한다. 실제 운영 배포는 하지 않았다.

## 검증

사용자 리뷰로 출처 메타데이터 구현과 중복 검사를 제거했다. 이전 메타데이터 fixture 결과는
현재 코드의 검증 근거로 사용하지 않는다. 실제 네이티브 빌드·TestFlight 제출·실기기 확인은 미실행이다.

최종 workflow의 shell을 임시 fixture로 확인했다. build의 CI 조회 없음, submit의 빌드 SHA 사용과
실패 실행 거부, 단일 checksum의 정상/변조 파일 처리가 통과했다. actionlint·ShellCheck도 통과했다.
`node --run check` 통과: lint 7개·typecheck 7개·test 5개 모두 새 실행, 캐시 재사용 없음.
앱 설정·의존성 변경이 없어 build와 expo:doctor는 재실행하지 않았다.
