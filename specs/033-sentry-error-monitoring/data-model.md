# 진단 데이터 모델

새 영속 저장소와 제품 DTO는 추가하지 않는다. Sentry 이벤트를 구성하는 앱 내부 모델만 정의한다.

| 개념         | 값과 검증                              | 관계                                     |
| ------------ | -------------------------------------- | ---------------------------------------- |
| 앱           | admin / web / mobile                   | 대응하는 프로젝트 DSN 한 개              |
| 환경         | development / production               | Preview는 값 자체를 보내지 않고 disabled |
| 실행 영역    | browser / server / native              | web과 native 재전송 금지                 |
| 배포         | 앱명·SHA 또는 SDK release/dist         | 같은 번들·소스맵·심볼과 일치             |
| 화면         | 정규화한 경로 template                 | ID·query·hash·입력값 제거                |
| 실패         | Error·검증된 HTTP 상태·정적 오류 코드  | 원본 body와 변수 제외                    |
| iOS 설치·OTA | variant·앱 버전·빌드·runtime·update ID | embedded launch도 구분                   |

보고 수명: 후보 오류 → 수집 가능 환경 확인 → 예상된 오류 제외 → 객체 중복 확인 → 정제 → 비동기 전송.
전송 실패는 제품 오류로 다시 보고하거나 제품 상태를 실패로 변경하지 않는다.
서버 scope는 요청 단위이며 사용자 식별값을 전역 scope에 보관하지 않는다.
동일 Error의 재전파만 중복 제거하고 별도 오류 객체·요청을 문자열로 합치지 않는다.
