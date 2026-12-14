# 모임 개발 UI 구현 계획

**기준**: `ca79c113` · 2026-12-14 · [명세](spec.md) · [YAP-113](https://linear.app/yappplus/issue/YAP-113)
**현재 브랜치**: `DongjaJ/yap-113-ui` (유지)

## 요약과 기술 맥락

이번 YAP-113은 요구사항·근거·데이터·UI 계약·검증 안내를 한국어 문서로 작성한다.
후속 작업은 기존 회원 웹의 React·TypeScript·Vite·Stackflow, SEED·vanilla-extract·Vitest를 사용한다.
Node 24.20.0·pnpm 12.3.4 고정을 유지하며 새 패키지·API·브리지·영속 저장을 추가하지 않는다.
운영 웹과 모바일 WebView의 모임 준비 안내를 보존하고 개발 구현만 검수한다.
성능 수치·사용률 목표는 새로 만들지 않는다. 개발 코드의 운영 번들 제외는 격리 수용 기준이다.

## 헌법 점검

[헌법](../../.specify/memory/constitution.md), [루트 지침](../../AGENTS.md),
[프론트엔드 가이드](../../docs/frontend-development.md), [웹 지침](../../apps/web/AGENTS.md),
[웹 가이드](../../docs/web-development.md)를 기준 commit에서 확인했다.

| 항목               | 적용 판단·근거                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| 제품·최소 범위     | 적용. YAP-113은 문서만 변경하며 제품 목적은 mission, 정책은 R1~R12에 연결한다.                   |
| 앱·공용 계약 경계  | 적용. 후속 페이지→feature 공개 진입점, 로컬 props/callback 계약. API/브리지/생성 코드 변경 없음. |
| 도구·의존성        | 적용. 고정 Node/pnpm·기존 포맷 도구 사용. 새 의존성·공급망 예외 없음.                            |
| 검증               | 적용. 이번 문서는 링크·추적·의존 관계·포맷 검증. 제품 테스트·타입·UI 검수는 해당 없음.           |
| 검토·복구          | 적용. 한 이슈 한 PR, 실제 base 변경량 점검·단계 리뷰·개발 경계 제거 복구.                        |
| 후속 웹 UI         | 확인 필요. 구현 시작 전 modern-web-guidance@1.0.0 검색·조회와 기존 SEED 공개 컴포넌트 확인.      |
| 운영 공개·API 정책 | 범위 밖. 미확정 정책을 확정하기 전 연결·공개 완료로 표시하지 않는다.                             |

연구 전후 설계 점검에 위반은 없다. 실제 코드 준수·화면 검수는 각 구현 이슈에서 확인한다.

## 산출물과 직접 의존 관계

이 디렉터리의 spec·research·data-model·contracts/ui·quickstart·checklists/requirements·validation이
문서 산출물이다. `.specify/feature.json`은 후속 명령의 기능 위치를 기록하는 기존 gitignore 대상 도구 상태다.
작업 상태는 기존 Linear를 사용한다. 27개 이슈를 중복 생성하거나 별도 구현 작업 목록으로 재분해하지 않는다.

아래 선행·후행은 **직접 의존**이며 후행은 해당 계약의 직접 소비자다. 숫자는 YAP 번호다.
페이지·feature 경로는 `apps/web/src/`, development는 `apps/web/stackflow/src/` 기준이다.
YAP-114 이후 각 제공 계약 C번호의 입력·출력·Figma·수용 기준은 [UI 계약](contracts/ui.md)에 있다.

| 계획 | 이슈                                                                                 | 소유 영역·제공 계약                                        | 선행                                                                      | 후행                              |
| ---- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------- |
| 01   | [YAP-113 모임 UI 요구사항·계약 명세](https://linear.app/yappplus/issue/YAP-113)      | 새 모임 명세·계약·검증 안내                                | 없음                                                                      | 114                               |
| 02   | [YAP-114 모임 개발용 진입·검수 기반](https://linear.app/yappplus/issue/YAP-114)      | development의 검수 진입·공급부, 개발 메뉴·최소 등록 · C114 | 113                                                                       | 115, 116, 117, 119, 125, 127, 128 |
| 03   | [YAP-115 모임 목록과 유형 필터](https://linear.app/yappplus/issue/YAP-115)           | pages/moim-list 표시·필터 · C115                           | 114                                                                       | 129, 137, 138                     |
| 04   | [YAP-116 소모임 정보와 참여자 화면](https://linear.app/yappplus/issue/YAP-116)       | pages/study-detail 정보·참여자 · C116                      | 114                                                                       | 118, 137                          |
| 05   | [YAP-117 인증·기록 게시물과 사진 상세](https://linear.app/yappplus/issue/YAP-117)    | features/moim-post 표시·사진 · C117                        | 114                                                                       | 118, 121, 134                     |
| 06   | [YAP-118 소모임 주차별 활동 기록](https://linear.app/yappplus/issue/YAP-118)         | pages/study-detail 활동 기록 · C118                        | 116, 117                                                                  | 120, 137                          |
| 07   | [YAP-119 인증·번개 기록의 사진·본문 입력](https://linear.app/yappplus/issue/YAP-119) | features/moim-post-editor 사진·본문·파일 · C119            | 114                                                                       | 120, 135                          |
| 08   | [YAP-120 소모임 인증 등록과 주차 선택](https://linear.app/yappplus/issue/YAP-120)    | pages/study-cert-compose와 개발 등록 조합 · C120           | 118, 119                                                                  | 123, 124, 137                     |
| 09   | [YAP-121 게시물 좋아요와 댓글 작성](https://linear.app/yappplus/issue/YAP-121)       | features/moim-post 반응·댓글 작성 · C121                   | 117                                                                       | 122, 137, 138                     |
| 10   | [YAP-122 내 댓글 수정과 삭제](https://linear.app/yappplus/issue/YAP-122)             | features/moim-post 댓글 관리 · C122                        | 121                                                                       | 137, 138                          |
| 11   | [YAP-123 내 활동 인증 수정](https://linear.app/yappplus/issue/YAP-123)               | pages/study-cert-edit와 하위 공통 편집 · C123              | 120                                                                       | 136, 137                          |
| 12   | [YAP-124 내 활동 인증 삭제](https://linear.app/yappplus/issue/YAP-124)               | 인증 목록/상세 삭제 조합·moim-post 삭제 확인 · C124        | 120                                                                       | 136, 137                          |
| 13   | [YAP-125 번개 상세와 참여자 정보](https://linear.app/yappplus/issue/YAP-125)         | pages/flash-detail 정보·참여자 · C125                      | 114                                                                       | 126, 129, 132, 134, 138           |
| 14   | [YAP-126 번개 참여와 취소](https://linear.app/yappplus/issue/YAP-126)                | pages/flash-detail 참여·취소 모듈 · C126                   | 125                                                                       | 132, 138                          |
| 15   | [YAP-127 번개 생성 기본 정보 입력](https://linear.app/yappplus/issue/YAP-127)        | features/flash-form 기본 정보 · C127                       | 114                                                                       | 129, 138                          |
| 16   | [YAP-128 번개 일정과 모집 조건 입력](https://linear.app/yappplus/issue/YAP-128)      | features/flash-form 일정·모집 조건 · C128                  | 114                                                                       | 129, 133, 138                     |
| 17   | [YAP-129 번개 생성 완료와 목록 반영](https://linear.app/yappplus/issue/YAP-129)      | pages/flash-create와 개발 생성 조합 · C129                 | 115, 125, 127, 128                                                        | 130, 131, 138                     |
| 18   | [YAP-130 내 번개 수정](https://linear.app/yappplus/issue/YAP-130)                    | pages/flash-edit와 개발 수정 조합 · C130                   | 129                                                                       | 138                               |
| 19   | [YAP-131 내 번개 삭제](https://linear.app/yappplus/issue/YAP-131)                    | pages/flash-detail 번개 삭제 모듈 · C131                   | 129                                                                       | 138                               |
| 20   | [YAP-132 방장의 수동 모집 마감](https://linear.app/yappplus/issue/YAP-132)           | pages/flash-detail 수동 마감 모듈 · C132                   | 125, 126                                                                  | 133, 138                          |
| 21   | [YAP-133 방장의 추가 모집](https://linear.app/yappplus/issue/YAP-133)                | pages/flash-detail 추가 모집 조합 · C133                   | 128, 132                                                                  | 138                               |
| 22   | [YAP-134 지난 번개와 기록 목록](https://linear.app/yappplus/issue/YAP-134)           | pages/flash-detail 지난 상태·기록 목록 · C134              | 117, 125                                                                  | 135, 138                          |
| 23   | [YAP-135 번개 기록 작성과 등록](https://linear.app/yappplus/issue/YAP-135)           | pages/flash-memory-compose와 개발 등록 조합 · C135         | 119, 134                                                                  | 136, 138                          |
| 24   | [YAP-136 내 번개 기록 수정과 삭제](https://linear.app/yappplus/issue/YAP-136)        | pages/flash-memory-edit와 기록 관리 조합 · C136            | 123, 124, 135                                                             | 138                               |
| 25   | [YAP-137 소모임 전체 탐색 연결](https://linear.app/yappplus/issue/YAP-137)           | development 소모임 Activity·typed params/route · C137      | 115, 116, 118, 120, 121, 122, 123, 124                                    | 139                               |
| 26   | [YAP-138 번개 전체 탐색 연결](https://linear.app/yappplus/issue/YAP-138)             | development 번개 Activity·typed params/route · C138        | 115, 121, 122, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135, 136 | 139                               |
| 27   | [YAP-139 모임 전체 흐름과 운영 격리 검증](https://linear.app/yappplus/issue/YAP-139) | 통합·격리 검증과 명세의 검증 기록 · C139                   | 137, 138                                                                  | 없음                              |

## 착수·공유 파일·리뷰 순서

1. YAP-113 문서·정책/화면 계약을 리뷰받고 선행 PR 병합 후 YAP-114를 시작한다.
2. YAP-114에서 DEV 경계·최소 fixture·예시 선택·초기화·운영 fallback과 번들 제외를 먼저 검증한다.
   후속 화면 소유 파일·미사용 모델을 선제 생성하지 않는다. 실제 모델은 각 소유 기능에서 확장한다.
3. 이후 03·04·05·07·13·15·16은 직접 선행을 충족하므로 독립 진행 가능하다. 같은 파일을 동시에 수정하지 않는다.
   정보/활동·반응/관리·기본/일정처럼 같은 슬라이스 작업은 모듈·테스트 파일 소유를 분리한다.
4. `stack.tsx`·`account-boundary.tsx`·개발 메뉴와 공용 `index.ts` 변경은 순차 병합한다.
   25·26의 전역 등록은 25 이후 26 순서로 병합하되 이를 별도 기능 선행 의존으로 추가하지 않는다.
5. 각 이슈에서 인접 테스트·재사용 UI Storybook·화면 근거를 완료한다. 25·26은 탐색·상위 상태 연결,
   27은 완성된 흐름의 통합·운영 격리 검증만 담당한다. 기능 누락은 원래 소유 이슈에서 수정한다.

각 이슈는 하나의 리뷰 가능한 PR이다. 목표 300~600줄, 650줄부터 분리를 검토하며 전체 800줄 미만을
유지한다. 실제 base의 merge-base 대비 추가+삭제에 문서·테스트·생성 파일·lockfile·untracked를 모두 포함한다.
이슈 범위를 나누어야 하면 변경량·원인·독립 검토 경계를 사용자에게 제시한 뒤 조정한다.
단계 완료 시 변경·검증·미검증·위험을 제출하고 리뷰 반영 및 다음 단계 진행 확인 후 구현한다.
commit·push·PR 생성·Linear 변경은 별도 승인 범위를 따른다.

## 복구와 후속 연결

문서 작업 복구는 이번 기능 문서와 새 Spec Kit 기능 포인터만 되돌린다. 기존 명세·사용자 변경은 보존한다.
UI 복구는 해당 개발용 메뉴·Activity 등록·import·구현·fixture를 제거하고 운영 준비 안내와 기존 탭/URL 동작을
유지하는 방식이다. 데이터 저장·API·브리지 변경이 없으므로 데이터 마이그레이션은 없다.
API 연결·운영 공개 전에는 research의 미확정 정책을 기획·서버 계약에서 확정하고 별도 명세·복구 계획을 리뷰한다.
