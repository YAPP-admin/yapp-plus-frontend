# 팀 세션 인증 데이터 모델

- 이번 주 현황은 `sessionId`, `sessionName`, `approvedTeamCount`, `totalTeamCount`, `teams[]`로 구성한다. 팀은 `teamId`, `teamName`, `approved`, `uploaderPosition`을 가진다. `uploaderPosition`은 미승인 또는 직군이 없으면 null이다.
- 기수별 목록의 `sessions[]`의 각 항목은 `sessionId`, 서버 `title`, `startsAt`, `photos[]`를 가진다. 사진은 `photoId`, `teamId`, `teamName`, null을 허용하는 필수 필드 `approvedAt`, `imageUrl`, `imageUrlExpiresAt`을 가진다.
- 세션 피드는 `sessionId`, 서버 `sessionTitle`, `items[]`로 구성한다. 사진은 `photoId`, `teamId`, `teamName`, null을 허용하는 필수 필드 `uploader`, `uploadedAt`, KST 표시값 `uploadedTime`, `attendedCount`, `teamMemberCount`, null을 허용하는 필수 필드 `imageUrl`, `imageUrlExpiresAt`을 가진다. 탈퇴 업로더는 null이며 업로더가 있으면 `userId`는 값이 있어야 하고 `name`·`position`은 null일 수 있다.
- 참석 인원은 제출 당시 팀 명단에 운영진 정정을 반영한 서버 값이고 전체 인원은 제출 당시 팀 명단이다. 화면에서 출결을 재계산하지 않는다.
- 이미지 URL은 최대 5분 유효하며 사진은 6개월 보관한다. 보관 만료 또는 객체 삭제 시 URL은 null이다. null 이미지는 썸네일과 뷰어 대상에서 제외하고 서버 현황 수치는 바꾸지 않는다. 이미지 로드가 실패하거나 화면에 복귀하면 조회를 갱신해 새 URL을 사용하며 URL을 영구 저장하지 않는다. 이미 표시 중인 이미지는 만료 시각에 자동으로 제거하지 않는다.
- 세션과 사진 식별자는 서버 ID를 유지한다. 모아보기의 승인순과 피드의 업로드순이 다르므로 배열 인덱스 대신 `photoId`로 대상을 찾는다.
