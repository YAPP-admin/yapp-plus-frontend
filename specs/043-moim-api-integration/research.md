# 조사 기록과 착수 조건

2026-12-21 · [제품 맥락](../../docs/mission.md) · [연동 명세](spec.md)

## 어떤 계약을 사용할 것인가

기준은 프런트엔드 `origin/main`의 `bcf64911`과 [개발 OpenAPI](https://vko4mtd7l4.execute-api.ap-northeast-2.amazonaws.com/v3/api-docs)다.
수집한 문서의 SHA-256은 `0aaa17985ded367dd7b8e368046b4d14cfd15695b49c102556370b866d748cae`다.
[환경 대응표](../032-environment-delivery/doppler-setup.md)에서 개발과 운영 주소를 구분했다.
[API 패키지 안내](../../packages/api/README.md)의 최초 생성 예시는 운영 주소이므로 이 작업의 입력으로 쓰지 않는다.

- 기존 생성 SDK의 HTTP 메서드와 경로 107쌍을 비교했다. 개발 명세는 98개 경로, 122개 작업과 186개 스키마다.
- 삭제된 작업은 없다. [회원 13개](contracts/member.md)와 [어드민 2개](contracts/admin.md)가 추가됐다. 소모임 스키마 24개와 `ErrorResponse` 오류 코드 19개가 늘었다.
- 기존 함수 중 이름이 바뀔 것으로 예상되는 18개는 [C2 대응표](contracts/refresh.md)에서 확인한다. 이는 생성 전 비교 결과다. C2에서 같은 입력으로 실제 생성 결과를 검증한다.

[백엔드 dev 문서](https://github.com/YAPP-admin/yapp-plus-backend/blob/4251cdb257b29f572e783507efdbbc6acba4e298/APIDOC.md)에는
어드민 목록·생성·멤버 추가, 인증 현황의 참여 대상, 뒤풀이 목록의 `response`, 홈의 `attendanceDisplayStatus`가 있다.
[최근 개발 배포](https://github.com/YAPP-admin/yapp-plus-backend/actions/runs/50099811822)는 `migrate-dev`에서 실패해 `deploy-development`가 실행되지 않았다.
[이전 성공 기록](https://github.com/YAPP-admin/yapp-plus-backend/actions/runs/50086387970)과 별개로 소비 가능 여부는 실제 명세에서 확인한다.
코드 병합이나 이슈 완료만으로 수기 요청을 추가하지 않는다. D1은 배포 후, D5는 신규 등록 계약 제공 후 착수한다.

## 기존 화면을 어떻게 재사용할 것인가

- [검수 공급부](../../apps/web/stackflow/src/development/community-moim.tsx)는 기본 시나리오로 목록을 만든다. 실연동은 공급부만 교체하고 목록·상세·편집 UI의 표시 책임을 유지한다.
- [검수 탐색](../../apps/web/stackflow/src/development/study-navigation.tsx)은 패널과 커뮤니티의 예시를 분리하지만 [인증 경계](../../apps/web/stackflow/src/account-boundary.tsx)는 로컬 개발의 Preview Activity를 공개한다. 출처 매개변수를 인증 근거로 쓰지 않는다. 실제 화면은 보호된 별도 Activity로 등록한다.
- [댓글 입력](../../apps/web/src/features/moim-post/ui/post-comment-input.tsx)은 현재 제출 직후 입력을 비운다. W7에서 성공 시점까지 입력을 유지하도록 바꾸고 패널 회귀도 확인한다.
- [편집기](../../apps/web/src/features/moim-post-editor/index.tsx)의 기존 사진은 표시 주소 중심이다. W10·W11에서 상위 편집 상태가 사진 참조와 파일을 소유한다. 사진 주소에서 참조를 역산하지 않는다.

## 정책과 계약이 확정되기 전의 처리

[공용 정책 main](https://github.com/YAPP-admin/yapp-plus-policy/tree/96f7493a983cb276987106d34b5ffc80da568be6)의 COM-03·MEM-04·MEM-05·ADM-01과
[검토 중인 변경안](https://github.com/YAPP-admin/yapp-plus-policy/pull/5)을 대조했다.
정책 원문이 우선이다. 아래 조건은 C2 생성에 영향을 주지 않는다. 해당 동작을 구현하기 전 최신 정책과 배포 명세를 다시 대조하고 차이가 남으면 사용자에게 확인한다.

| 이슈     | 확인할 차이                                                                          | 미확정 시 처리                                                                                                                                                                 |
| -------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| W1~W8    | MEM-05의 참여 대상과 서버가 비멤버에게도 허용하는 조회·반응 범위                     | 개발 앱의 W1~W4와 W6 댓글 목록은 승인·미탈퇴 비멤버도 열람하고 W7 댓글을 작성한다. W8은 아래 본인 댓글 관리 기준을 적용한다.                                                   |
| W1~W11   | COM-03과 배포 계약의 종료 후 읽기 전용 처리, 변경안의 종료 후 비노출                 | W1~W4와 W6 댓글 목록은 종료 후에도 서버가 허용한 정보를 읽기 전용으로 표시한다. W7은 제출 시 409를 받으면 초안을 보존하고 읽기 전용으로 전환한다. W8도 읽기 전용이다.          |
| W1~W3    | 썸네일과 미리보기의 참조를 읽기 주소로 바꾸는 계약이 없다.                           | W1·W2는 절대 HTTPS URL만 표시하고 실패 시 기본 이미지를 쓴다. W3는 전체 사진 수를 표시한다. 목록용 읽기 URL은 [YAP-252](https://linear.app/yappplus/issue/YAP-252)에서 다룬다. |
| W9       | 현재 참여자·작성자와 활동 중 여부                                                    | 아래 W9 삭제 기준을 적용한다.                                                                                                                                                  |
| W10~W11  | 작성자·참여 여부와 관리 가능 상태, 수정 시 주차 변경의 허용 범위                     | 권한 확인 전 관리 동작을 열지 않는다. 주차 변경이 확정될 때까지 기존 주차를 보존한다.                                                                                          |
| A1·A2·D2 | ADM-01의 선택 기수와 기수 제약이 없는 현황 조회, 대상 미설정 모임의 집계             | 허용된 기수 범위와 직접 진입 조건 확인 전 실데이터 노출을 보류한다.                                                                                                            |
| D3·D4    | COM-03과 변경안의 생성 인원 차이, 모임장 예외, 유예회원 선택, 모집 이후 추가         | 대상과 인원 검증 정책, 썸네일 제공 방법 확정 후 연결한다.                                                                                                                      |
| D5·D6    | [YAP-198](https://linear.app/yappplus/issue/YAP-198)의 등록 초안은 개발 명세에 없다. | 신규 등록용 사진과 글 계약을 기다린다. 수정용 예약에 임시 글 ID를 넘기지 않는다.                                                                                               |

## W8 본인 댓글 관리 기준

[COM-03·MEM-05](https://github.com/YAPP-admin/yapp-plus-policy/tree/96f7493a983cb276987106d34b5ffc80da568be6)와
개발 OpenAPI를 대조하고 [YAP-229](https://linear.app/yappplus/issue/YAP-229) 구현 범위를 확인했다.
승인·미탈퇴 비멤버도 본인이 작성한 댓글을 관리한다. 종료 후에도 기존 목록과 본인 댓글의 수정·삭제
버튼을 유지하고, 서버가 허용한 동작만 활성화한다. 인증 글 작성 권한인 `canWrite`는 사용하지 않는다.

## W9 인증 글 삭제 기준

[COM-03·MEM-05](https://github.com/YAPP-admin/yapp-plus-policy/tree/96f7493a983cb276987106d34b5ffc80da568be6)와
[YAP-205의 참여 제외 결정](https://linear.app/yappplus/issue/YAP-205), 개발 OpenAPI의 삭제 조건을 확인했다.
목록과 상세에서 로그인한 회원 ID가 글의 `authorId`와 일치하고 같은 모임 활동 응답의 `canWrite`가
참일 때만 삭제를 허용한다. 이 값은 활동 중인 현재 참여자에게만 참이다. 종료 후에는 읽기 전용이다.
삭제 후 주차 완료 여부는 활동 첫 페이지의 `weeks[].completed`로 갱신한다.
