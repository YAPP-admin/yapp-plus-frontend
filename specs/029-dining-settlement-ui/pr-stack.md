# 정산 기능 Draft PR 검토 순서

아래는 기존 구현의 PR 분리 기록이다. 현재 연결 작업의 단계·검증은 [계획](plan.md)과
[작업 목록의 R 작업](tasks.md)을 따르며 이 문서의 검사 결과를 새 실행 결과로 재사용하지 않는다.

각 PR은 앞 PR을 base로 하는 스택이다. 1번부터 검토·병합하고, 다음 PR의 base·diff·CI를 다시 확인한다.
전체 목록을 한꺼번에 병합하거나 중간 모바일 상태를 배포하지 않는다.

| 순서 | PR                                                                | 범위                                 |
| ---- | ----------------------------------------------------------------- | ------------------------------------ |
| 1    | [#674](https://github.com/YAPP-admin/yapp-plus-frontend/pull/674) | 검증 시점과 모바일 CI 영향 범위 정리 |
| 2    | [#675](https://github.com/YAPP-admin/yapp-plus-frontend/pull/675) | 기능 범위와 API 계약 정의            |
| 3    | [#676](https://github.com/YAPP-admin/yapp-plus-frontend/pull/676) | 단계별 검수와 남은 작업 정리         |
| 4    | [#677](https://github.com/YAPP-admin/yapp-plus-frontend/pull/677) | 단계별 구현 검증 기록                |
| 5    | [#678](https://github.com/YAPP-admin/yapp-plus-frontend/pull/678) | 다중 사진 선택과 클립보드 복사 연결  |
| 6    | [#679](https://github.com/YAPP-admin/yapp-plus-frontend/pull/679) | 앱 설정 열기 실패 처리 단순화        |
| 7    | [#680](https://github.com/YAPP-admin/yapp-plus-frontend/pull/680) | 사진 선택과 서명 URL 업로드 공통화   |
| 8    | [#681](https://github.com/YAPP-admin/yapp-plus-frontend/pull/681) | 계산 모델과 개발 API 시나리오 추가   |
| 9    | [#682](https://github.com/YAPP-admin/yapp-plus-frontend/pull/682) | 입력 초안과 저장 Mutation 구성       |
| 10   | [#683](https://github.com/YAPP-admin/yapp-plus-frontend/pull/683) | 정산 명단과 받을 계좌 입력           |
| 11   | [#684](https://github.com/YAPP-admin/yapp-plus-frontend/pull/684) | 증빙 선택과 기존 사진 편집           |
| 12   | [#685](https://github.com/YAPP-admin/yapp-plus-frontend/pull/685) | 금액 입력과 정산 등록 화면           |
| 13   | [#686](https://github.com/YAPP-admin/yapp-plus-frontend/pull/686) | 보낼 돈과 받을 돈 목록 화면          |
| 14   | [#687](https://github.com/YAPP-admin/yapp-plus-frontend/pull/687) | 송금 상세와 완료 되돌리기            |
| 15   | [#688](https://github.com/YAPP-admin/yapp-plus-frontend/pull/688) | 받을 돈 집계와 상태별 명단           |
| 16   | [#689](https://github.com/YAPP-admin/yapp-plus-frontend/pull/689) | 정산 수정과 완료자 잠금              |
| 17   | [#690](https://github.com/YAPP-admin/yapp-plus-frontend/pull/690) | 상세 정산 영역과 참석 확인 연결      |
| 18   | [#691](https://github.com/YAPP-admin/yapp-plus-frontend/pull/691) | 홈과 마이페이지 정산 진입 연결       |
| 19   | [#692](https://github.com/YAPP-admin/yapp-plus-frontend/pull/692) | 개발 탐색과 인증 경계 통합           |

## 검증과 남은 작업

- 각 분리 브랜치의 타입 검사와 변경 파일 포맷·린트·commitlint 통과. 타입 검사에는 Turbo 캐시 재사용이 포함된다.
- 최신 main 통합본 타입 검사: 7개 작업 통과(4개 캐시 재사용, 3개 새 실행).
- 최종 웹 관련 테스트: 253개 중 251개 통과, 시간 초과로 실패한 2개는 단일 워커 재실행에서 통과. 테스트 결과는 캐시를 사용하지 않았다.
- 브리지 132개, 모바일 382개 테스트 통과. 모바일은 최초 Expo mock 실패 수정 후 관련 2개를 재실행한 결과를 포함한다.
- Expo Doctor 20/20 통과. 네이티브 모듈 추가에 맞춰 앱 버전·runtime은 최신 main의 1.0.9에서 1.0.10으로 구분했다.
- 전체 품질·빌드와 각 PR의 CI는 별도 확인 대상이다. 로컬 통합 검증으로 개별 PR CI 성공을 대신하지 않는다.
- 실제 iOS 붙여넣기·사진 선택·VoiceOver와 실제 서버 저장 검수는 미완료다.

백엔드 계약·정책·출시 후속 작업은 [남은 작업](remaining-work.md)에 정리했다.
기존 검수 기록은 [validation.md](validation.md)를 참고한다.

원래 작업 브랜치 `feat/529-dining-attendance`는 보존했다. 최종 스택 브랜치는
`feat/529-settlement-19-navigation`이며, 최신 main의 인증·홈·회식·프로필 동작을 유지하도록 통합했다.
