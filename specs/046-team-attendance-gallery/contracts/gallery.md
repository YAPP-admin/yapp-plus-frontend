# 팀 세션 인증 조회 계약

개발 OpenAPI `.context/tmp/gallery-contract/openapi.json`, HOME-03 및 사용자가 승인한 [정책 변경안](https://github.com/YAPP-admin/yapp-plus-policy/pull/9)을 따른다. 이 결정은 기존 HOME-03의 검토 중 카드와 다르며 전체 공지 전 운영 노출을 차단한다. SDK 갱신은 YAP-235에 의존한다.

- 세 요청에는 회원 인증을 적용하고 가입 승인된 현재 활동 기수 `PLAYER`·`STAFF`만 허용한다. 서버가 권한을 판정한다.
- `GET /api/sessions/current-week/team-attendance-photos`: KST 일~토에 시작한 TEAM 세션 중 진행 중 우선, 없으면 가장 최근 종료 세션을 선택한다. 삭제되지 않은 팀을 ID 오름차순으로 표시한다. 응답은 `no-store`다. 해당 세션이 없는 `404 TEAM_PHOTO_NOT_FOUND`는 홈 배너를 숨긴다.
- `GET /api/generations/{generationId}/team-attendance-photos`: 현재 기수의 시작한 TEAM 세션을 시작 최신순으로, 최종 승인 사진을 승인 최신순으로 반환한다. 승인 사진이 없어도 세션과 빈 `photos`를 반환한다. 응답은 `no-store`.
- `GET /api/sessions/{sessionId}/team-attendance-photos/feed`: 이미 시작한 세션의 승인 사진을 업로드 시각·사진 ID 내림차순으로 반환한다. 사진이 없으면 `items`는 빈 배열이다. 응답은 `no-store`.
- 401은 인증 흐름, 403은 권한 없음으로 처리한다. 이번 주의 409·503, 목록의 400·503, 상세의 400·404·409·503은 빈 결과로 바꾸지 않고 오류와 재시도를 제공한다. 홈의 일반 오류는 배너만 숨긴다. 인증 오류는 기존 복구 경계로 전달한다. 목록과 피드에 페이지네이션은 없다.

## 화면 전환

- 목록 진입 시 `GET /api/generations/current/sessions`의 `generationId`를 사용한다. 직접 피드에 진입하면 `sessionId`로 조회하며 홈과 목록을 부모 이력으로 구성한다. ID는 양의 안전한 정수만 허용한다.
- 홈에서 현재 선택 세션이 이번 주 토요일의 TEAM이고 시작된 경우에만 현황을 조회하며, 기존 뒤풀이 다음과 현 카드 앞에 배너를 둔다. 활동 운영진의 NOT_ELIGIBLE 상태는 조회를 막지 않는다. 배너에서 `/team-attendance/proofs`로 이동한다.
- 모아보기의 이번 주 현황은 current-week에서 시작한 이번 주 토요일 팀 세션을 확인한 뒤 조회하며 서버 제목·승인 팀 수·전체 팀 수와 완료·미완료 팀을 표시한다. 0팀도 유효하며 현황이 404여도 기수별 목록은 유지한다.
- 기수별 목록은 서버 세션 제목과 승인순 사진을 세션별 3열로 표시한다. 세션 제목은 앵커 없이 피드 처음으로 이동한다. 사진 선택 시 `/team-attendance/proofs/:sessionId`의 해당 `photoId` 앵커로 이동한다.
- 상세는 서버 제목과 업로드순 피드를 표시한다. 사진을 선택하면 뷰어를 열고 닫을 때 해당 사진으로 돌아온다. 대상 사진이 없으면 상세 목록을 표시한다.
- 승인 사진만 표시하고 검토 중 카드는 표시하지 않는다. 빈 세션과 빈 목록은 오류와 구분한다.
