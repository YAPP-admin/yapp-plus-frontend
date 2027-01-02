# 단계별 검증 절차

저장소 루트에서 실행한다. C1은 문서 단계이다. C2 명령은 C1 리뷰와 다음 단계 진행 확인 후에만 실행한다.

## C1 문서 검증

```sh
SPECIFY_FEATURE_DIRECTORY=specs/043-moim-api-integration \
  bash .specify/scripts/bash/check-prerequisites.sh --json --require-spec
mise exec -- pnpm dlx oxfmt@0.66.0 --check specs/043-moim-api-integration
```

- 명세와 계획, 조사, 데이터 모델, 계약, 검증 절차가 존재하고 문서 링크가 모두 열리는지 확인한다.
- [계획표](plan.md)의 21개 이슈와 실제 Linear 선행 관계를 대조한다. [체크리스트](checklists/requirements.md)로 요구사항을 검토한다.
- [조사 기준](research.md)의 개발 명세와 기존 SDK를 메서드·경로로 비교한다. 신규 15개가 회원 13개와 어드민 2개에 각각 한 번만 등장하고 기존 18개의 함수 대응이 일치해야 한다.

## C2 계약 재생성과 회귀 확인

고정 도구 버전과 깨끗한 생성 경로를 확인한다. 스냅샷은 Git에 추가하지 않는다. 수집 시점의 해시와 작업 목록이 달라지면 새 차이를 먼저 검토한다.
특히 D1·D5 계약이 새로 배포되었는지 확인하고 추가 범위는 별도로 보고한다.

```sh
mise exec -- pnpm install --frozen-lockfile
curl --fail --silent --show-error --location \
  https://vko4mtd7l4.execute-api.ap-northeast-2.amazonaws.com/v3/api-docs \
  -o .context/openapi-dev.json
shasum -a 256 .context/openapi-dev.json
export OPENAPI_INPUT="$PWD/.context/openapi-dev.json"
mise exec -- pnpm --filter @yapp-plus/api generate
mkdir -p .context/tmp
find packages/api/src/generated -type f -exec shasum -a 256 {} + | sort > .context/tmp/first-generation.txt
mise exec -- pnpm --filter @yapp-plus/api generate
find packages/api/src/generated -type f -exec shasum -a 256 {} + | sort > .context/tmp/second-generation.txt
diff -u .context/tmp/first-generation.txt .context/tmp/second-generation.txt
```

두 결과가 같아야 한다. [호출부 대응표](contracts/refresh.md)에 따라 호환 수정 후 실행한다.

```sh
mise exec -- pnpm --filter @yapp-plus/api --filter @yapp-plus/web --filter @yapp-plus/admin --filter @yapp-plus/mobile typecheck
mise exec -- pnpm --filter @yapp-plus/web exec vitest run \
  home-page.test dining-detail-page.test use-settlement-list.test use-settlement-submission.test
mise exec -- pnpm --filter @yapp-plus/admin exec vitest run \
  admin-generation.test team-mapping-page.test member-api-queries.test import-preview.test \
  session-api.test session-attendance-query.test notice-queries.test
```

위 명령은 시작할 테스트 목록이다. 실제 변경 파일의 인접 테스트와 포맷·린트를 추가한다.
알림·뒤풀이 생성, 팀 사진, 통계 등 요청 검증이 비어 있는 경로는 가장 가까운 소비 테스트에서 보완한다.
생성된 MSW 핸들러의 이름만 대조하지 말고 메서드·경로와 캐시 갱신 결과를 확인한다.

## 후속 화면 검증

Doppler의 개발 환경에 접근 가능한 경우 `mise exec -- node --run dev:web` 또는 `mise exec -- node --run dev:admin`으로 실행한다.
실제 회원 흐름은 개발 WebView에서만 확인한다. 브라우저 테스트는 MSW와 전용 fixture를 사용한다.
실제 데이터 변경은 허용된 개발용 계정과 모임이 준비된 경우에만 수행한다.

| 대상   | 시나리오와 기대 결과                                                                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| W1~W4  | 전체 → 소모임 → 다음 페이지 → 참여자 → 활동 → 글 → 뒤로가기를 확인한다. 필터·스크롤 유지, 사진 만료 재조회, 403·404·409 처리를 본다. |
| W5~W8  | 좋아요와 취소, 댓글 추가·수정·삭제 뒤 목록과 상세의 수를 대조한다. 실패 시 초안, 중복 탭과 늦은 응답을 확인한다.                     |
| W9~W11 | 기존 사진을 유지하고 새 사진을 섞는다. 업로드 실패·순서·본문 초기화와 마지막 글 삭제 후 주차 요약을 확인한다.                        |
| A1·A2  | 진행 중인 모임의 주차별 집계와 대표 글 유무를 대조한다. 기수 변경, 직접 진입과 운영 접근 차단을 확인한다.                            |
| D1~D6  | 배포 명세 재확인 후 목록 집계·개설·멤버 추가, 현재·과거 주차 인증과 미래 주차 차단을 검증한다.                                       |
| 격리   | 패널에서 입력·초기화 후 실제 모임 요청 0건, 일반 빌드에서 준비 안내와 개발 경로 404, 계정 변경 뒤 이전 데이터 노출 0건을 확인한다.   |

재사용 UI가 바뀌면 Storybook과 키보드·스크린 리더·터치·WebView 안전 영역을 확인한다.
D5·D6 릴리스 QA에서는 개발 앱의 참여자 계정으로 실제 선택기에서 JPEG·PNG를 고르고 공개 확인을 취소한다.
초안이 남고 전송되지 않는지 확인한 후 완료된 지난 주차에 등록한다. 저장소 PUT과 글 등록 성공 후
기존 글·새 글·주차 요약을 확인한다. 사진 5장은 목록에 앞 두 장과 `+3`, 상세에 다섯 장으로 보여야 한다.
읽기 주소 만료 후 목록을 다시 읽고 비참여자와 종료 모임에서는 작성을 차단하는지 확인한다.

이슈마다 실제 base 대비 추가·삭제 줄 수, 신규 실행·Turbo 캐시·실패·미실행 및 복구 방법을 구분해 제출한다.
