# 개발 앱의 소모임 API

[화면 모델](../data-model.md) · [캐시](cache.md) · [정책 및 착수 조건](../research.md)

## 진입과 인증

개발 빌드에서만 커뮤니티의 모임 본문과 실연동 경로를 등록한다. [기존 검수 설정](../../../apps/web/moim-preview-config.ts)의 운영 차단을 유지한다.
`/dev/moim` 및 하위 예시 경로는 검수용으로 남긴다. 기존 예시 URL에 `source=community`가 있어도 실제 요청을 시작하지 않는다.

실제 상세는 Stackflow에 별도 보호 Activity로 등록한다. `defaultHistory`는 커뮤니티 모임 탭 → 모임 상세 → 글 상세 순서로 필요한 부모만 복원한다.
글 편집은 글 상세로, 등록은 모임 활동 탭으로 복귀한다. 성공적으로 삭제한 상세는 다시 열지 않는다.
[뒤풀이 접근 처리](../../../apps/web/src/pages/dining/model/dining-query.ts)를 참고해 실제 요청은 인증된 개발 앱의 `SIGNED_IN` 상태에서만 시작한다.
일반 브라우저 테스트에는 명시적인 개발용 MSW를 사용한다. 인증 확인 중이거나 거부된 경우 조회 컴포넌트를 마운트하지 않는다.

## 배포된 회원 작업 15개

메서드와 경로를 생성 함수 선택 기준으로 사용한다. 아래 경로는 앱의 base URL 기준이다.

| 이슈 | 요청                                                                     | 성공 결과와 소비처                                                      |
| ---- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| W1   | GET /api/gatherings                                                      | 200 GatheringListResponse · 모임 탭의 ALL·GATHERING 목록, 필터별 cursor |
| W2   | GET /api/gatherings/{gatheringId}/participants                           | 200 GatheringParticipantsResponse · 상세 헤더와 참여자 탭               |
| W3   | GET /api/gatherings/{gatheringId}/activity                               | 200 GatheringActivityResponse · 주차 요약, canWrite, 글 목록과 cursor   |
| W4   | GET /api/gatherings/{gatheringId}/posts/{postId}                         | 200 GatheringActivityPostDetailResponse · 본문, 사진, 집계              |
| W5   | PUT /api/gatherings/{gatheringId}/posts/{postId}/likes/me                | 200 GatheringPostLikeResponse · 좋아요 추가                             |
| W5   | DELETE /api/gatherings/{gatheringId}/posts/{postId}/likes/me             | 200 GatheringPostLikeResponse · 좋아요 해제                             |
| W6   | GET /api/gatherings/{gatheringId}/posts/{postId}/comments                | 200 GatheringCommentPageResponse · 최신순 댓글, cursor                  |
| W7   | POST /api/gatherings/{gatheringId}/posts/{postId}/comments               | 201 GatheringCommentCreateResponse · 새 댓글과 commentCount             |
| W8   | PATCH /api/gatherings/{gatheringId}/posts/{postId}/comments/{commentId}  | 200 GatheringCommentEditResponse · 수정된 본문과 시각                   |
| W8   | DELETE /api/gatherings/{gatheringId}/posts/{postId}/comments/{commentId} | 204 · 댓글 삭제                                                         |
| W9   | DELETE /api/gatherings/{gatheringId}/posts/{postId}                      | 204 · 인증 삭제                                                         |
| W10  | POST /api/gatherings/{gatheringId}/posts/{postId}/photo-uploads          | 201 GatheringPhotoReservationResponse · 수정용 사진 한 장 예약          |
| W11  | PUT /api/gatherings/{gatheringId}/posts/{postId}                         | 204 · 인증 수정                                                         |
| D5   | POST /api/gatherings/{gatheringId}/post-photo-uploads                    | 201 GatheringPhotoReservationResponse · 신규 사진 예약                  |
| D6   | POST /api/gatherings/{gatheringId}/posts                                 | 201 GatheringActivityPostDetailResponse · 신규 글 등록                  |

## 쓰기 계약

- **W5~W8** 좋아요는 응답의 `likedByMe`와 `likeCount`를 함께 적용한다. 댓글 생성·수정은 `GatheringCommentCreateRequest`·`GatheringCommentEditRequest`의 body로 일반 텍스트를 보낸다. 빈 입력은 막고 화면에 보이는 글자 기준 최대 200자다. 수정 전의 작성 시각과 순서를 유지한다.
- **W8** 현재 회원 ID와 작성자 ID가 일치하면 수정·삭제 버튼을 모두 표시하고 `canEdit`·`canDelete`로 각각 활성화한다. 수정 초안은 등록 초안과 분리한다. 삭제 204에는 응답 본문이 없고 재삭제도 같은 결과이므로 집계를 직접 차감하지 않는다.
- **W9** 권한이 확인된 본인 글만 삭제 확인을 제공한다. 204 응답에는 JSON 파싱을 하지 않는다. 마지막 글을 삭제했는지 화면에서 판정하지 않는다.
- **W10** `GatheringPhotoReservationRequest`는 JPEG·PNG의 contentType, sizeBytes(1~10,485,760), 파일 SHA-256의 표준 Base64인 checksumSha256을 보낸다. 업로드 주소와 헤더를 검증한 뒤 앱 인증 훅이 없는 별도 Ky 요청으로 원본 파일을 PUT한다. 서명된 헤더를 지키고 자동 재전송하지 않는다. uploadExpiresAt과 reservationExpiresAt을 구분한다.
- **W11** `GatheringPostEditRequest`에 weekNumber, body, photoReferences를 모두 포함한다. 기존 주차를 기본 선택하고 활동 첫 페이지의 `weeks`에서 현재·지난 주차로 변경할 수 있다. 완료한 주차도 포함한다. 본문을 지우면 null로 보낸다. 본문은 확장 자소 클러스터 기준 최대 500자, 사진은 1~10장이다. 미완료 업로드가 있으면 저장하지 않는다.
- **D5** W10과 파일 조건 및 전송 절차를 공유한다. 신규 예약에는 모임 ID만 전달한다. 작성 세션에서 성공분을 보존하고 실패하거나 만료된 파일만 다시 전송한다.
- **D6** 보호 경로 `/gatherings/:gatheringId/posts/new`에서 활동 첫 페이지를 다시 읽는다. `canWrite`가 참이면 최대 주차를 기본으로 하고 완료된 주차도 포함한다. 공개 확인 후 사진을 전송하고 W11과 같은 요청 스키마에 신규 참조만 담아 등록한다.
- 등록 결과가 불명확하면 초안을 보존하고 목록을 재조회한다. 같은 주차에 여러 글이 가능하므로 주차나 본문 일치로 성공을 추정하거나 자동 재제출하지 않는다.

## 실패 처리

`ApiError.status`와 생성 오류 스키마를 사용한다. 401은 기존 인증 복구, 403은 권한 재확인, 404는 대상 없음과 상위 복귀를 적용한다.
W7 댓글 등록의 404는 화면을 유지하고 안내한다. 등록 실패 시 초안을 보존하며, 403 또는 409에서는 추가 등록을 제한한다.
W8 수정·삭제 실패 시 오류 종류와 관계없이 해당 작업의 실패를 스낵바로 안내하고 수정 초안은 보존한다.
409는 오류 코드로 활동 전·종료·주차 충돌을 구분해 관련 데이터를 다시 읽는다. 400·415는 해당 입력을 확인하고 503·통신 오류는 재시도를 제공한다.
저장 결과를 알 수 없을 때는 조회부터 한다. 서명 URL, 파일, 댓글·본문과 인증 정보는 로그나 분석 이벤트에 담지 않는다.
