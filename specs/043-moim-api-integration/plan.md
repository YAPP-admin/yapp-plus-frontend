# 소모임 API 연동 계획

2026-12-21 · `DongjaJ/api-v8` · [YAP-220](https://linear.app/yappplus/issue/YAP-220) · [요구사항](spec.md) · [검증](quickstart.md)

## 요약

C1은 설계와 연동 이슈를 연결하고 C2는 배포된 명세와 기존 호출부를 맞춘다.
C1 리뷰 후 진행 확인을 받아 C2를 시작한다. 두 단계에서 신규 화면을 열거나 서버 데이터를 변경하지 않는다.
이후 회원 웹은 W1, 어드민은 A1부터 각각 시작할 수 있다. [정책·계약 조건](research.md)은 해당 동작에 별도로 적용한다.

## 기술 맥락

- Node.js 24.20.0과 pnpm 12.3.4, Hey API 0.99.0의 Ky·Zod·TanStack Query·MSW·Faker 구성을 유지한다.
- 회원 웹은 React·Stackflow·SEED, 어드민은 TanStack Router·Query와 기존 Staff 인증을 사용한다. 새 의존성이나 브리지 변경은 없다.
- 실제 데이터는 서버와 계정 범위의 Query 캐시가 관리한다. 검수 패널의 가상 상태는 독립적인 메모리에 둔다. 영구 저장소나 데이터 이관은 추가하지 않는다.
- 기존 화면별 UI를 재사용하고 조회 공급부에서 [표시 모델](data-model.md)로 변환한다. 페이지 간 직접 import와 생성 SDK를 다시 감싸는 범용 계층은 추가하지 않는다.

## 헌법 점검

기준은 `origin/main` `bcf64911`의 [저장소 지침](../../AGENTS.md), [웹 지침](../../apps/web/AGENTS.md) 및 [헌법](../../.specify/memory/constitution.md)이다.
설계 전후 다음 항목을 대조했다. 실제 구현 검증은 각 이슈가 담당한다.

| 원칙         | 판단과 근거                                                                                                                                                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 제품과 범위  | 적용. [제품 맥락](../../docs/mission.md)과 개발 검수 범위를 유지한다. 정책 불일치는 조사 기록에 분리했다.                                                                                                                                 |
| 앱·공용 계약 | 적용. 공용 패키지만 코드를 생성한다. 두 앱은 공개 진입점을 사용한다. 운영 공개와 서버 수정은 제외한다.                                                                                                                                    |
| 도구         | 적용. 고정 버전을 유지한다. 제품 코드 수정 전 [공통](../../docs/frontend-development.md)·[회원 웹](../../docs/web-development.md)·[어드민](../../docs/admin-development.md) 가이드와 modern-web-guidance@1.0.0의 검색·조회 절차를 따른다. |
| 검증         | 문서와 계약 대응을 C1에서 검사한다. 생성 재현성과 기존 요청은 C2, 화면별 사례와 접근성은 각 소비 이슈에서 확인한다.                                                                                                                       |
| 변경·복구    | 이슈마다 실제 base 대비 추가·삭제 합계 650줄부터 분리를 검토하고 800줄 미만을 지킨다. 다음 구현은 직전 단계 검토와 진행 확인 후 시작한다.                                                                                                 |

## 구성과 진행 순서

[조사 기록](research.md)에서 배포 기준을 확인한 뒤 [기존 API](contracts/refresh.md), [회원](contracts/member.md), [어드민](contracts/admin.md), [변경 후 갱신](contracts/cache.md)을 해당 이슈와 함께 읽는다.
[요구사항 체크리스트](checklists/requirements.md)는 C1 설계 검토용이다.

| 단계 | Linear                                               | 독립 변경 단위                                     | 선행  |
| ---- | ---------------------------------------------------- | -------------------------------------------------- | ----- |
| C1   | [YAP-220](https://linear.app/yappplus/issue/YAP-220) | 소모임 API 연동 요구사항과 데이터 계약을 정리한다  | 없음  |
| C2   | [YAP-221](https://linear.app/yappplus/issue/YAP-221) | 개발 서버의 소모임 OpenAPI 계약을 갱신한다         | C1    |
| W1   | [YAP-222](https://linear.app/yappplus/issue/YAP-222) | 커뮤니티 모임 목록과 필터를 실제 API에 연결한다    | C2    |
| W2   | [YAP-223](https://linear.app/yappplus/issue/YAP-223) | 소모임 정보와 참여자 목록을 연결한다               | W1    |
| W3   | [YAP-224](https://linear.app/yappplus/issue/YAP-224) | 소모임 주차별 활동 기록과 인증 글 목록을 연결한다  | W2    |
| W4   | [YAP-225](https://linear.app/yappplus/issue/YAP-225) | 소모임 인증 글 상세와 사진 조회를 연결한다         | W3    |
| W5   | [YAP-226](https://linear.app/yappplus/issue/YAP-226) | 소모임 인증 글의 좋아요와 취소를 연결한다          | W4    |
| W6   | [YAP-227](https://linear.app/yappplus/issue/YAP-227) | 소모임 인증 글의 댓글 목록을 연결한다              | W4    |
| W7   | [YAP-228](https://linear.app/yappplus/issue/YAP-228) | 소모임 인증 글에 댓글을 작성할 수 있도록 한다      | W6    |
| W8   | [YAP-229](https://linear.app/yappplus/issue/YAP-229) | 소모임 인증 글의 본인 댓글 수정과 삭제를 연결한다  | W6    |
| W9   | [YAP-230](https://linear.app/yappplus/issue/YAP-230) | 소모임 인증 글 삭제를 실제 API에 연결한다          | W4    |
| W10  | [YAP-231](https://linear.app/yappplus/issue/YAP-231) | 소모임 인증 글 수정용 사진 업로드를 연결한다       | W4    |
| W11  | [YAP-232](https://linear.app/yappplus/issue/YAP-232) | 소모임 인증 글의 본문과 사진 수정을 연결한다       | W10   |
| A1   | [YAP-233](https://linear.app/yappplus/issue/YAP-233) | 어드민에서 소모임별 주차 인증 현황을 조회한다      | C2    |
| A2   | [YAP-234](https://linear.app/yappplus/issue/YAP-234) | 어드민에서 소모임의 지정 주차 인증 상세를 조회한다 | A1    |
| D1   | [YAP-235](https://linear.app/yappplus/issue/YAP-235) | 추가 배포된 소모임·출결·뒤풀이 API 계약을 갱신한다 | C2    |
| D2   | [YAP-236](https://linear.app/yappplus/issue/YAP-236) | 어드민 소모임 목록과 상태별 집계를 연결한다        | D1·A1 |
| D3   | [YAP-237](https://linear.app/yappplus/issue/YAP-237) | 어드민에서 참여 대상을 지정해 소모임을 생성한다    | D2    |
| D4   | [YAP-238](https://linear.app/yappplus/issue/YAP-238) | 어드민에서 소모임 멤버를 추가한다                  | D2    |
| D5   | [YAP-239](https://linear.app/yappplus/issue/YAP-239) | 소모임 신규 인증 글의 사진 업로드 계약을 연결한다  | C2    |
| D6   | [YAP-240](https://linear.app/yappplus/issue/YAP-240) | 소모임 활동 인증 등록과 주차 선택을 연결한다       | D5·W3 |

- **공용** `packages/api`의 생성 입력은 개발 명세 하나로 고정한다. C2는 기존 요청 보존에 집중한다.
- **회원** `apps/web/stackflow`에서 인증과 이동을 조합하고 페이지와 기능 모듈은 표시와 입력을 담당한다. W4 이후 반응, 댓글, 삭제, 사진 편집은 서로 독립적으로 진행할 수 있다.
- **어드민** `apps/admin`의 상세·주차 경로를 먼저 개발 검증한다. 목록 연동 D2에서 실제 목록과 연결한다. 생성 파일은 도구로만 갱신한다.
- **후속 연동** D5·D6은 2026-12-24 개발 계약을 기준으로 SDK 호환 변경, 활동 사진 미리보기, 신규 사진 전송, 등록 순서로 검토한다. 홈 출결은 [YAP-172](https://linear.app/yappplus/issue/YAP-172), 뒤풀이 참석 응답은 [YAP-157](https://linear.app/yappplus/issue/YAP-157)에서 소비한다.
- **관련 검증** [YAP-139](https://linear.app/yappplus/issue/YAP-139)의 가상 검수 범위를 유지한다. [탐색](https://linear.app/yappplus/issue/YAP-162)·[인증](https://linear.app/yappplus/issue/YAP-163)·[반응](https://linear.app/yappplus/issue/YAP-166) 분석 작업은 별도로 관리한다.

## 크기 예외와 복구

C2에서 생성 결과만 분리하면 기존 이름이 다른 요청을 가리킬 수 있다. 사용자 승인에 따라 이 한 건의 생성물과 필수 호환 변경만 800줄 제한 예외로 취급한다.
생성물과 수기 코드의 실제 변경량을 각각 제시한다. D5는 별도 승인을 받은 SDK 재생성과 필수 호환 변경에만 800줄 예외를 적용한다. 화면과 업로드 변경은 각각 800줄 미만으로 관리한다.

회귀가 발견되면 해당 화면 변경을 되돌린다. 계약 자체에 문제가 있으면 생성물과 연결된 호출부를 같은 이전 호환 버전으로 함께 복구한다.
삭제나 등록 등 서버에서 완료된 작업은 화면 복구로 취소되지 않는다. 재전송 전에 조회 결과를 확인한다.
운영 배포는 별도 범위이며 운영 서버와 호환성이 확인될 때까지 새 계약의 공개를 보류한다.
