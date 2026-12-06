# iOS 출시 버전과 OTA

관련 이슈: #669. 사용자 리뷰로 IPA 대상 등록·조회·별도 릴리스 PR 강제를 제거했다.
PostHog·Expo·Sentry는 준비 완료 후 운영 1.0.12로 함께 출시한다.

## 정책

- 기능별 PR은 800줄 미만으로 검토하고 main에 모은다. native 변경만으로 version 증가를 강제하지 않는다.
- PR CI는 실제 base/head의 Expo fingerprint·nativeBuildDigest, Linux/macOS 일치, 버전 형식·역행을 검사한다. native 변경은 needsBuild로 표시한다. 이 출력은 소스 비교이며 실제 설치본 조회가 아니다.
- OTA 호환성은 기존 fingerprint runtime 정책으로 구분한다. 새 runtime의 OTA는 미리 게시할 수 있으며 다른 runtime의 기존 설치본에는 전달되지 않는다. 새 네이티브 기능은 새 IPA 설치가 필요하다.
- 별도 IPA 기록 생성·제출 기록 조회·repository variables·대상 승인 단계는 추가하지 않는다. 자동 OTA는 기존 main CI 성공·모바일 영향·최신 main 조건을 유지한다. 수동 Dev OTA도 기존 게시 흐름을 사용한다.
- version은 출시용 사용자 표시 버전이다. 출시 준비를 마치는 기능 PR에서 1.0.12와 변경 내용을 확정할 수 있다. 별도 릴리스 PR·Changesets·release-please는 필수가 아니며 이번에 도입하지 않는다.
- ios.buildNumber는 기존 EAS remote·autoIncrement를 유지한다. 같은 1.0.12의 시험 IPA를 여러 번 만들 수 있다. version 확정 전의 준비 빌드를 최종 출시 바이너리로 간주하지 않는다.
- Dev·운영은 공통 version을 사용하고 Bundle ID·프로필·빌드 번호·OTA 채널·환경은 분리한다. 최종 검증에는 해당 출시 커밋·프로필의 IPA를 사용한다.
- 수동 build·Dev update는 실행 시점 main을 사용하며 운영자가 해당 SHA의 CI 성공 여부를 확인한다. workflow에 별도 CI 조회·차단 로직은 추가하지 않는다. 빌드·제출은 수동이며 제출할 build 실행 ID·회차·프로필·checksum의 기존 검사를 유지한다. 제출 성공과 TestFlight 설치·실기기 검증은 구분한다.

```mermaid
flowchart TD
  A[기능 PR과 출시 버전 확정] --> B[main CI 성공]
  B --> C[모바일 영향이 있으면 기존 자동 OTA]
  C --> D[같은 runtime 설치본만 수신]
  B --> E[필요할 때 프로필별 수동 IPA 빌드·선택 IPA 제출]
  E --> F[TestFlight 설치·실기기 검증]
```

## 적용·복구·검증

- 이 선행 수정은 main의 version 1.0.11과 fingerprint 설정을 유지한다. 기존 준비 브랜치의 1.0.12 변경은 최종 출시 범위에 맞춰 후속 리뷰에서 정리하며 승인 없이 커밋 이력을 재작성하지 않는다.
- PR CI는 base의 정책을 사용하므로 선행 수정이 main에 반영되기 전에는 같은 version의 native 변경 검사가 계속 실패할 수 있다.
- PostHog는 운영 WebView 행동 분석·녹화를, Sentry는 네이티브 오류·크래시·소스맵/dSYM 전달을 담당한다. Expo·Sentry 모바일 준비는 각 기능 단계에서 확인한다. 이 정책 변경만으로 SDK 초기화·출시 준비가 완료되는 것은 아니다.
- OTA 결함은 같은 runtime의 검증된 이전 업데이트로 복구한다. native 결함은 수정 바이너리로 복구하며 이미 출시한 운영 앱의 다음 출시는 다음 사용자 표시 버전으로 준비한다. 자동 게시 중단이 필요하면 기존 CI OTA 호출을 비활성화한다.
- 같은 version의 native 변경이 needsBuild=true인지, 버전 형식·역행·불완전 hash를 거부하는지 검사한다. 실제 IPA·OTA 수신 검증은 로컬 테스트로 대체하지 않는다.

## 공식 레퍼런스

[Expo runtime 호환성](https://docs.expo.dev/eas-update/runtime-versions/)과 [Expo 앱 버전](https://docs.expo.dev/build-reference/app-versions/)을 따른다. 버전 증가 강제·IPA 존재 확인은 별도 프로젝트 규칙이며 Expo fingerprint의 수신 호환성 검사와 구분한다.
