# 조사와 결정

확인일: 2026-11-28. 기준 commit과 최신 main 차이는 [계획](plan.md)을 따른다.

| 결정                                                        | 근거·대안                                                                                                                                                      |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 웹 SDK와 React Provider, iOS 오류 SDK 분리                  | 주요 UI는 WebView이며 native-only로 DOM 행동을 대체할 수 없다. 양쪽 행동 자동 수집은 중복되므로 제외한다.                                                      |
| 직접 소셜 인증의 서버 결과 3종을 완료로 기록                | native auth가 등록 필요·심사 필요·승인 세션을 구분한다. 등록 토큰과 앱 토큰, 관리자 승인과 세션 복원을 혼동하지 않는다.                                        |
| channel로 알림 경로 구분, eventId는 임시 요청 처리에만 사용 | notificationOpen 공개 계약에는 실제 알림 ID가 없다. native의 전달 ID를 알림 ID로 추측하거나 브리지에 새 ID를 추가하지 않는다.                                  |
| 활성 Activity·탭·visibility·AppState로 노출 계산            | 탭은 마운트와 Query 구독을 유지한다. mount/refetch를 노출로 쓰지 않는다. Modern Web Guidance의 제한된 플랫폼 API·자체 전송기 대신 기존 지원 범위·SDK를 따른다. |
| 입력·텍스트 기본 마스킹, 이미지 전체 차단                   | 텍스트 마스킹만으로 이미지·URL·동적 속성까지 보호되지 않으므로 각각 검증한다.                                                                                  |
| Expo Metro/config plugin으로 소스맵·dSYM 연결               | 실제 배포 번들의 맵·심볼이 필요하며 native 의존성은 새 바이너리가 필요하다. native replay·surveys·별도 react-native-config는 추가하지 않는다.                  |
| report_types·is_edit·원문 코드포인트 길이                   | 최신 main은 복수 유형과 PUT 수정을 지원한다. 유형별 중복 이벤트를 만들지 않는다. 감점 기준과 제출 마감은 달라 is_before_deadline은 생략한다.                   |

## 공식 자료

- [React 가이드](https://posthog.com/docs/libraries/react), [React/Vite 공식 스킬](https://github.com/PostHog/skills/blob/main/skills/posthog/all/skills/integration-react-vite/SKILL.md).
- [녹화 개인정보 보호](https://posthog.com/docs/session-replay/privacy), [JS 설정](https://posthog.com/docs/libraries/js/config).
- [RN 공식 스킬](https://github.com/PostHog/skills/blob/main/skills/posthog/all/skills/error-tracking-react-native/SKILL.md), [오류 설치](https://posthog.com/docs/error-tracking/installation/react-native), [소스맵 업로드](https://posthog.com/docs/error-tracking/upload-source-maps/react-native).

## 의존성

웹은 posthog-js 1.455.4·@posthog/react 1.11.3을 고정한다. React 19.3.0은 양쪽 peer 범위를 충족한다.
iOS 초기 후보는 posthog-react-native 4.87.3·@posthog/react-native-plugin 2.13.3이었으며, 2026-12-07 재조사에서 아래 5.x·3.x 설치 계획으로 갱신했다.
기존 Expo file-system·constants를 재사용하고 필요한 application·device·localization만 추가한다. CLI도 고정한다.
공급망 보호는 유지한다. core-js 3.51.0의 postinstall을 직접 확인했으며 후원 안내만 출력하므로 해당 버전만 명시적으로 차단하고 버전 변경 시 재검토한다.
스킬의 자동 대시보드 생성 등 범위 밖 예시는 실행하지 않는다. 실제 프로젝트·키 설정은 해당 단계에서 수행한다.

## iOS 설치 전 재조사 — 2026-12-07

- 연결된 PostHog 공식 posthog:instrument-error-tracking 스킬과 COMMANDMENTS·React Native 참조를 읽었다. [최신 오류 설치 가이드](https://posthog.com/docs/error-tracking/installation/react-native)는 posthog-react-native@5와 @posthog/react-native-plugin@3을 안내한다. npm 메타데이터와 실제 설치에서 확인한 버전은 5.0.2·3.0.0이다. 저장소의 출시 지연·공급망 정책을 통과했으며 catalog·lockfile에 정확한 버전으로 고정했다.
- 설치 대상은 apps/mobile이다. 기존 expo-file-system·expo-updates·react-native-safe-area-context를 재사용하고 Expo 58 bundledNativeModules의 expo-application ~58.1.2·expo-device ~58.0.5·expo-localization ~58.0.5만 추가한다. bare RN용 device-info·localize·AsyncStorage나 native replay 전용 추가 패키지는 설치하지 않는다.
- plugin 3은 RN 0.75+·iOS 15+·Xcode 26+를 요구한다. 현재 RN 0.88.1과 로컬·수동 빌드 CI Xcode 27.2는 버전 조건을 만족한다. iOS native 라이브러리는 plugin의 기본 CocoaPods+SPM 경로로 해석하며 저장소 전체를 실험적 SPM 방식으로 전환하지 않는다. 실제 CocoaPods·native 빌드 성공은 미검증이다.
- [공식 오류 가이드](https://posthog.com/docs/error-tracking/installation/react-native#filtering-native-events-with-addbeforesend)에 따르면 JS before_send는 이전 실행의 native crash 등 native 이벤트에 적용되지 않는다. T028–T029에서 초기 부팅 전 native addBeforeSend hook과 허용 속성 정책을 Expo 원본 설정/plugin으로 검토한다. 생성 ios 파일은 직접 수정하지 않는다.
- T027은 의존성 준비만 수행하고 SDK 초기화·수집 활성화는 T028 리뷰 단위로 유지한다. 운영 iOS만 수집한다는 사용자 범위가 공식 예제의 여러 플랫폼 초기화보다 우선한다. native 의존성 변경 시 운영 버전 증가와 새 fingerprint runtime의 바이너리가 필요하며 기존 바이너리에 OTA로 적용하지 않는다.
- 웹 실환경 수신·마스킹 T019/T024/T026/T038은 아직 미실행이다. 검증 전 운영 수집은 켜지 않는다. iOS 의존성 단계에는 모바일 doctor·타입·기존 설정 검사와 PR 전체 변경량을 확인하고, 네이티브 빌드·심볼 업로드는 후속 단계에서 구분해 검증한다.
