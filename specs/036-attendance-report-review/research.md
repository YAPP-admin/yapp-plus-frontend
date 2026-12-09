# 조사와 설계 결정

## 기존 구현과 디자인

- `useAttendanceReport`는 이번 주 세션·보고를 조회하고 `reportId`로 생성·수정을 구분한다.
  기존 응답은 `types`, `reason`, `submittedAt`을 제공하므로 새 조회 API가 필요하지 않다.
- 기존 Activity는 `type`·`reason` 단계 이력을 갖고 있다. 조회를 초기 `entry`로 두고 B만 편집 진입 시 `type` 이력을 추가한다.
- [지각 예시](https://www.figma.com/design/LUFGoDnVmwJT43QhecBI8x/YAPP-?node-id=2398-12261),
  [조퇴 예시](https://www.figma.com/design/LUFGoDnVmwJT43QhecBI8x/YAPP-?node-id=2533-11901),
  [결석 예시](https://www.figma.com/design/LUFGoDnVmwJT43QhecBI8x/YAPP-?node-id=2412-14026)는
  동일 조회 카드의 내용 예시다. 잘못된 결석 복수 조합은 실제 유형 계약을 따른다.
- 기존 분석은 운영 WebView만 초기화하고 회원 ID를 식별하며 `advanced_disable_feature_flags`로 Flag를 끈다.
  Feature Flag를 사용하도록 바꾸되 노코드 웹 실험과 녹화 마스킹은 유지한다.

## 결정과 이유

| 결정                                       | 이유                                        | 대안                                                        |
| ------------------------------------------ | ------------------------------------------- | ----------------------------------------------------------- |
| 회원별 50:50, 8주 고정                     | 사용자가 선택한 실험 조건과 경험 일관성     | 조회마다 임의 배정은 같은 회원의 화면이 바뀐다.             |
| Flag 미준비 시 즉시 기존 화면 복구         | 분석 장애가 보고를 막지 않는다.             | 대기나 강제 새 화면은 업무를 지연시킨다.                    |
| 활성·전면·viewport 내용 노출과 명시적 닫기 | 표시된 내용과 사용자의 행동을 구분한다.     | 홈 클릭·시간 추정만으로 읽었다고 볼 수 없다.                |
| 회원 단위 통계·반복 진입 식별              | 같은 회원의 여러 진입은 독립 표본이 아니다. | 전체 진입을 독립 표본으로 취급하면 불확실성을 과소평가한다. |
| 행동 지표와 앱 밖 동일 질문                | 닫기만으로 이해·목적 달성을 증명할 수 없다. | 재제출만을 편의성의 직접 지표로 삼지 않는다.                |

## 확인과 제약

- `modern-web-guidance@1.0.0`의 `dialog`, `accessibility`를 조회했다. 기존 SEED 시트의 접근성 계약과
  `.mwgrc` 지원 범위가 우선이며 제목 연결·포커스 복귀·키보드와 터치 검증에 반영한다.
- PostHog 공식 [실험 구성](https://posthog.com/docs/experiments/creating-an-experiment)과
  [Flag 로딩](https://posthog.com/docs/feature-flags/adding-feature-flag-code)을 참고했다.
  운영 연결은 `INVALID_API_KEY`로 실험 설정·이벤트·공유 지표를 확인하지 못했다.
- 사용자의 후속 결정에 따라 실험 중 계정 전환은 고려하지 않고 SDK Flag 캐시와 기본 노출을 사용한다.
  실제 SDK의 식별 후 Flag 로딩·기본 노출이 실험의 variant에 연결되는지
  설치된 고정 버전 및 운영 테스트로 검증하기 전에는 실험을 시작하지 않는다.
- 실험 결과의 반복 진입 분모와 회원 단위 추정은 PostHog 기본 화면이 그대로 지원하는지 미확인이다.
  미지원이면 동일 정의의 회원 군집 분석을 별도로 수행하고 실험 UI의 사용자 전환율과 혼동하지 않는다.
