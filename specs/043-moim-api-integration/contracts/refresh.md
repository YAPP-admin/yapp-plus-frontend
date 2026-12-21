# C2 생성 계약 갱신과 기존 호출부

[조사 기준](../research.md) · [검증 순서](../quickstart.md) · [YAP-221](https://linear.app/yappplus/issue/YAP-221)

## 기존 요청 18개의 대응표

첫 네 행은 회원 웹, 나머지는 어드민이다. 왼쪽 두 열은 현재 SDK, 세 번째 열은 개발 명세에서 확인했다.
마지막 열은 예상 이름이다. 재생성 후 경로와 메서드를 기준으로 실제 이름을 확인하고 일괄 문자열 치환을 피한다.

| HTTP 요청                                                                             | 기존 SDK       | 개발 operationId | 예상 SDK        |
| ------------------------------------------------------------------------------------- | -------------- | ---------------- | --------------- |
| POST /api/afterparties/{afterpartyId}/settlements                                     | `create`       | `create_1`       | `create1`       |
| GET /api/afterparties                                                                 | `list5`        | `list_6`         | `list6`         |
| GET /api/afterparties/{afterpartyId}/settlements/{settlementId}/edit                  | `edit`         | `edit_2`         | `edit2`         |
| GET /api/afterparties/{afterpartyId}/settlement-participants                          | `participants` | `participants_1` | `participants1` |
| DELETE /api/admin/generations/{generationId}/teams/{teamId}                           | `delete_`      | `delete_1`       | `delete1`       |
| DELETE /api/admin/generations/{generationId}/sessions/{sessionId}                     | `delete1`      | `delete_2`       | `delete2`       |
| POST /api/admin/notifications                                                         | `create1`      | `create_2`       | `create2`       |
| POST /api/admin/generations/{generationId}/teams                                      | `create2`      | `create_3`       | `create3`       |
| POST /api/admin/generations/{generationId}/sessions                                   | `create3`      | `create_4`       | `create4`       |
| POST /api/admin/generations/{generationId}/posts                                      | `create4`      | `create_5`       | `create5`       |
| POST /api/admin/generations/{generationId}/afterparties                               | `create5`      | `create_6`       | `create6`       |
| DELETE /api/admin/generations/{generationId}/posts/{postId}                           | `delete2`      | `delete_4`       | `delete4`       |
| GET /api/admin/generations                                                            | `list6`        | `list_7`         | `list7`         |
| GET /api/admin/generations/{generationId}/sessions/{sessionId}/team-attendance-photos | `list7`        | `list_8`         | `list8`         |
| GET /api/admin/generations/{generationId}/sessions/{sessionId}/attendance             | `list8`        | `list_9`         | `list9`         |
| GET /api/admin/generations/{generationId}/roster-entries                              | `list9`        | `list_10`        | `list10`        |
| GET /api/admin/generations/{generationId}/members                                     | `list10`       | `list_11`        | `list11`        |
| GET /api/admin/generations/{generationId}/attendance-statistics                       | `list11`       | `list_12`        | `list12`        |

## 소비처 점검

1. 기존 `list5`는 뒤풀이, 새 `list_5`는 모임이다. 홈의 OPEN 요청과 커뮤니티 필터, 마이페이지 정산 목록을 각각 확인한다. 뒤풀이 응답·정산 제출 후의 Infinite Query 키도 같은 경로를 가리켜야 한다.
2. 정산 생성과 수정 정보, 정산 대상은 새 댓글 작성·인증 글 수정·소모임 참여자 함수와 구분한다. 정산 생성의 본문, 수정의 두 경로 ID와 대상 조회 기수 조건을 그대로 보존한다.
3. 어드민 기수 기본 조회와 팀 사진·출석부·명부·회원·통계의 필터, 커서 및 무효화 키를 대조한다. 명부 등록 후 기존 명부가 갱신되는지 확인한다.
4. 생성·삭제 요청은 성공 상태와 필수 헤더까지 검증한다. 특히 알림·공지의 Idempotency-Key와 기수·대상 ID를 유지한다.
5. 생성 SDK의 직접 호출과 Options·Mutation·QueryKey·InfiniteQueryKey, 요청·응답 타입, 스키마, MSW의 pick·handle 함수, Faker factory 및 fixture를 같은 경로에 맞춘다. 테스트가 같은 오연결을 따르지 않도록 실제 요청 URL과 메서드도 확인한다.

생성 설정, Zod의 안전 정수 검증, Ky의 오류 처리, 앱별 base URL과 네이티브 인증 방식은 유지한다.
신규 성공 mock은 소비 화면 이슈가 필요한 사례만 추가한다. C2의 변경량 예외는 생성 결과와 필수 호환 변경에만 적용한다.
