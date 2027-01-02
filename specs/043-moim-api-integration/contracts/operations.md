# 개발 서버 소모임 작업과 소비 화면

2026-12-21 · [계획](../plan.md) · [데이터 모델](../data-model.md) · [검증](../quickstart.md)

## 개발 OpenAPI에서 확인한 15개 작업

회원 13개는 `userBearerAuth`, 어드민 2개는 `staffBearerAuth`를 사용한다.
선행 번호는 같은 YAPP+ 팀의 이슈 번호다. 선행 결과와 각 행의 조건을 모두 확인한다.
경로와 응답은 배포된 명세 기준이며 [도메인 설계](https://linear.app/yappplus/issue/YAP-193)만으로 접근 권한을 추론하지 않는다.

| 요청                                                                        | 성공 응답                                       | 소비 화면·담당                                                      | 선행 및 확인 조건                                         |
| --------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------- |
| `GET /api/gatherings`                                                       | 200 `GatheringListResponse`                     | [YAP-222](https://linear.app/yappplus/issue/YAP-222) 모임 탭        | 221 · 개발 앱에서 비멤버 목록 조회 승인. 이미지 대체 처리 |
| `GET /api/gatherings/{gatheringId}/participants`                            | 200 `GatheringParticipantsResponse`             | [YAP-223](https://linear.app/yappplus/issue/YAP-223) 상세·참여자    | 222 · 비멤버·종료 모임 상세 접근 확인                     |
| `GET /api/gatherings/{gatheringId}/activity`                                | 200 `GatheringActivityResponse`                 | [YAP-224](https://linear.app/yappplus/issue/YAP-224) 활동 탭        | 223 · 비멤버·종료 후 열람 및 사진 미리보기 참조 해석 확인 |
| `GET /api/gatherings/{gatheringId}/posts/{postId}`                          | 200 `GatheringActivityPostDetailResponse`       | [YAP-225](https://linear.app/yappplus/issue/YAP-225) 인증 글 상세   | 224 · 비멤버와 종료 후 열람 범위 확인                     |
| `PUT /api/gatherings/{gatheringId}/posts/{postId}/likes/me`                 | 200 `GatheringPostLikeResponse`                 | [YAP-226](https://linear.app/yappplus/issue/YAP-226) 좋아요         | 225 · 비멤버 반응 및 종료 판정 확인                       |
| `DELETE /api/gatherings/{gatheringId}/posts/{postId}/likes/me`              | 200 `GatheringPostLikeResponse`                 | [YAP-226](https://linear.app/yappplus/issue/YAP-226) 좋아요 취소    | 225 · 추가와 같은 접근 조건 확인                          |
| `GET /api/gatherings/{gatheringId}/posts/{postId}/comments`                 | 200 `GatheringCommentPageResponse`              | [YAP-227](https://linear.app/yappplus/issue/YAP-227) 댓글 목록      | 225 · 비멤버·종료 후 댓글 열람 확인                       |
| `POST /api/gatherings/{gatheringId}/posts/{postId}/comments`                | 201 `GatheringCommentCreateResponse`            | [YAP-228](https://linear.app/yappplus/issue/YAP-228) 댓글 등록      | 227 · 비멤버 작성 및 종료 판정 확인                       |
| `PATCH /api/gatherings/{gatheringId}/posts/{postId}/comments/{commentId}`   | 200 `GatheringCommentEditResponse`              | [YAP-229](https://linear.app/yappplus/issue/YAP-229) 댓글 수정      | 227 · 종료 제한과 `canEdit` 확인                          |
| `DELETE /api/gatherings/{gatheringId}/posts/{postId}/comments/{commentId}`  | 204 본문 없음                                   | [YAP-229](https://linear.app/yappplus/issue/YAP-229) 댓글 삭제      | 227 · 종료 제한과 `canDelete` 확인                        |
| `DELETE /api/gatherings/{gatheringId}/posts/{postId}`                       | 204 본문 없음                                   | [YAP-230](https://linear.app/yappplus/issue/YAP-230) 인증 글 삭제   | 225 · 현재 참여·작성자·활동 상태 판정 확인                |
| `POST /api/gatherings/{gatheringId}/posts/{postId}/photo-uploads`           | 201 `GatheringPhotoReservationResponse`         | [YAP-231](https://linear.app/yappplus/issue/YAP-231) 수정 사진 예약 | 225 · 수정 권한과 서명 업로드 허용 범위 확인              |
| `PUT /api/gatherings/{gatheringId}/posts/{postId}`                          | 204 본문 없음                                   | [YAP-232](https://linear.app/yappplus/issue/YAP-232) 인증 글 수정   | 231 · 현재 참여 중인 작성자, 현재·지난 주차 허용          |
| `GET /api/admin/gatherings/{gatheringId}/certification-status`              | 200 `AdminGatheringCertificationResponse`       | [YAP-233](https://linear.app/yappplus/issue/YAP-233) 인증 현황      | 221 · ADM-01의 선택 기수와 Staff 접근 범위 확인           |
| `GET /api/admin/gatherings/{gatheringId}/certification-status/{weekNumber}` | 200 `AdminGatheringCertificationDetailResponse` | [YAP-234](https://linear.app/yappplus/issue/YAP-234) 주차 상세      | 233 · 현황과 동일한 접근 조건 확인                        |

## 2026-12-24 추가 배포된 회원 작업

- [YAP-239](https://linear.app/yappplus/issue/YAP-239) · `POST /api/gatherings/{gatheringId}/post-photo-uploads` · 201 `GatheringPhotoReservationResponse`
- [YAP-240](https://linear.app/yappplus/issue/YAP-240) · `POST /api/gatherings/{gatheringId}/posts` · 201 `GatheringActivityPostDetailResponse`

## 별도 갱신

아래는 개발 서버의 해당 명세에서 확인되지 않은 기능이다. 백엔드 작업이 완료돼도 배포와 OpenAPI 제공을 확인하기 전에는 호출하지 않는다.

| 담당                                                 | 소비 화면·결과      | 선행 및 확인 조건                                                                                                   |
| ---------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| [YAP-235](https://linear.app/yappplus/issue/YAP-235) | 추가 계약 갱신      | 221 · 개발 배포 후 관리자 모임 목록·생성·멤버 추가 및 현황 대상 정보 확인. 함께 변경되는 홈·뒤풀이 계약도 별도 대조 |
| [YAP-236](https://linear.app/yappplus/issue/YAP-236) | 관리자 목록·탭 집계 | 233, 235 · `GET /api/admin/gatherings` 제공, 기수와 대상 미설정 모임 집계 확인                                      |
| [YAP-237](https://linear.app/yappplus/issue/YAP-237) | 관리자 모임 생성    | 236 · `POST /api/admin/gatherings` 제공, 최소 인원·모임장 예외·유예회원과 이미지 제공 방법 확인                     |
| [YAP-238](https://linear.app/yappplus/issue/YAP-238) | 관리자 멤버 추가    | 236 · `PUT /api/admin/gatherings/{gatheringId}/members/{userId}` 제공, 회원 분류와 단계별 허용 조건 확인            |

번개 생성 이외의 변경·기록 API와 운영 공개는 제외한다. 신규 글의 업로드·등록 주소를 클라이언트가 임의로 만들지 않는다.

번개 조회 계약과 소비 화면은 [개발 앱 번개 조회](../spec.md#후속-범위--개발-앱-번개-조회)를 참고한다.

[개발 앱 번개 생성](../spec.md#후속-범위--개발-앱-번개-생성)은 `POST /api/impromptus/thumbnail-images/presign`(200) → 서명 헤더로 파일 PUT → `reference`를 `thumbnailReference`에 담아 `POST /api/impromptus`(201) 순으로 진행한다. 반환된 `id`로 작성 화면을 상세로 교체한다.
