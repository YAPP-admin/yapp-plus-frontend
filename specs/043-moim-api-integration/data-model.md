# 화면 데이터와 상태 수명

[회원 계약](contracts/member.md) · [어드민 계약](contracts/admin.md) · [캐시 변경표](contracts/cache.md)

## 조회 결과를 화면에 전달하는 기준

`@yapp-plus/api/generated`의 생성 타입과 성공 응답 검증을 사용한다. 같은 모양의 DTO를 별도로 만들지 않는다.
표시 형식과 입력 상태가 다른 부분만 해당 페이지에서 변환한다.

| 입력                                      | 화면에서 사용하는 값                                                                              | 경계 조건                                                                                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| GatheringCardResponse                     | type과 id로 항목 구분, title·subtitle, participantCount·capacity, recruitmentClosesAt의 한국 시각 | GATHERING만 소모임에 대응한다. 기수 필드는 없으므로 배지를 생략한다. CLOSED는 모집 마감이다.                                                 |
| GatheringParticipantsResponse             | 제목·부제·인원과 participants 원래 순서                                                           | 상세에 없는 모집 상태와 문의 정보는 단독 진입에서 추정하지 않는다.                                                                           |
| GatheringParticipantResponse              | LEADER 표시, name, generationNumber, position                                                     | 기수·직군 null은 해당 부분을 생략한다. 동명이인을 합치거나 이름을 권한 판정에 쓰지 않는다.                                                   |
| GatheringActivityWeekResponse             | week와 completed로 주차와 완료 여부 표시                                                          | 같은 주차가 각 페이지에 반복된다. 최신 조회 묶음의 첫 페이지 요약을 한 번만 사용한다. `canWrite`가 참일 때만 최대 주차를 이번 주로 표시한다. |
| GatheringActivityPostResponse             | id·week, 실제 작성 시각, 선택 본문, 전체 사진 수와 반응 집계                                      | `photoPreviewUrls`의 앞 두 장을 표시하고 남은 장수는 `photoCount`로 계산한다. 저장 참조는 표시하지 않는다.                                   |
| GatheringActivityPostDetailResponse       | 작성자·본문·사진·반응, 글 번호와 선택 주차                                                        | 탈퇴 작성자 ID와 본문은 null일 수 있다. 작성자 사진이 없으면 기본 프로필을 사용한다.                                                         |
| GatheringCommentResponse                  | 댓글 ID, 작성자 표시, 본문, 최초 시각, 수정 표시와 관리 메뉴                                      | canEdit·canDelete를 각각 사용한다. 작성자 ID가 null이어도 글은 유지한다.                                                                     |
| AdminGatheringCertificationResponse       | completedWeekCount, countedWeekCount, currentWeekStatus, weeks                                    | 완료 수와 분모를 다시 계산하지 않는다. 이번 주 진행 중과 미인증을 구분한다.                                                                  |
| AdminGatheringCertificationDetailResponse | weekNumber, startsAt·endsAt, status, representativePost                                           | 대표 글이 null이면 주차 정보만 표시한다. 최근 댓글 길이를 전체 수로 쓰지 않는다.                                                             |

## 탐색과 입력 상태

- 인증 글 상세 경로의 ID는 생성 API 계약의 문자열로 전달하고 잘못된 값은 서버 오류로 처리한다. 다른 경로의 ID는 양의 안전한 정수인지 요청 전에 확인한다. 가상 ID는 검수 패널에만 존재한다.
- 목록·활동·댓글의 정렬과 다음 커서는 서버가 결정한다. 페이지 경계에서 이미 표시한 같은 ID의 글을 두 번 추가하지 않는다.
- 댓글 초안은 계정·모임·글·수정 대상별로 분리한다. 전송 중에는 중복 제출을 막고 저장 성공 시 해당 초안만 비운다. 실패하면 편집을 재개한다.
- 인증 편집 시 기존 사진은 같은 인덱스의 `photoUrls`와 `photoReferences`로 연결한다. 대응이 깨지면 저장을 보류하고 상세를 다시 읽는다.
- 새 사진은 선택한 파일 → 예약 → 전송 완료 → 최종 저장 순으로 처리한다. 업로드 완료 순서와 관계없이 사용자가 정한 최종 순서를 유지한다. 첫 참조가 대표 사진이다.
- 읽기 URL 만료는 표시 주소만 다시 받는다. 저장용 참조가 만료되면 해당 파일만 다시 예약한다. 초안과 업로드 정보는 계정 전환·편집 종료 시 버린다.
- 활동 중·종료 여부와 주차별 결과는 서버에 맡긴다. `canWrite=false`는 비멤버와 활동 종료를 구분하지 못한다. 상세 권한을 유추하지 않는다.
