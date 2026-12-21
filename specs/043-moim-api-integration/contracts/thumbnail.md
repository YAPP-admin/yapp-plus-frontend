# 백엔드 대표 이미지 계약 협의

**소모임 대표 이미지를 앱에서 바로 표시할 수 있는 URL로 제공한다**

[YAP-242](https://linear.app/yappplus/issue/YAP-242)로 등록했다. Yappplus · 소모임 인증 · Backend / 커뮤니티 / Improvement · Backlog · 담당자 미지정

## 작업 배경

앱 목록과 참여자 응답의 `thumbnailReference`는 문자열이다.
[기존 응답 테스트](https://github.com/YAPP-admin/yapp-plus-backend/blob/dev/api/src/test/kotlin/backend/yappplus/gathering/GatheringListControllerTest.kt#L76-L84)에서 허용하는 `gathering/cover`만으로는 앱이 이미지를 요청할 주소를 알 수 없다.

## 작업 내용

- [ ] `GET /api/gatherings`와 `GET /api/gatherings/{gatheringId}/participants`의 `thumbnailReference`에 브라우저에서 직접 표시할 수 있는 절대 HTTPS URL을 반환한다.
- [ ] 필드명과 문자열 타입을 유지하고 기존 저장 참조값의 변환 방식과 접근 권한, 유효기간 및 만료 후 갱신 방법을 정한다.
- [ ] OpenAPI 설명과 예시를 갱신하고 기존 참조로 저장한 모임의 조회를 검증한다.

## 완료 조건

- [ ] 개발 서버에서 같은 모임의 두 응답을 이용해 동일한 대표 이미지를 표시할 수 있다. 만료 시각에 따라 주소가 달라도 된다.
- [ ] 클라이언트가 저장소 경로를 조합하거나 별도 인증 헤더를 추가할 필요가 없고, 기존 데이터도 표시된다.

## 참고 사항

- 관련 이슈는 [목록](https://linear.app/yappplus/issue/YAP-222), [참여자](https://linear.app/yappplus/issue/YAP-223), [관리자 생성](https://linear.app/yappplus/issue/YAP-237)이다.
- 기존 구현은 [모임 목록](https://linear.app/yappplus/issue/YAP-194), [참여자 조회](https://linear.app/yappplus/issue/YAP-196), [관리자 생성 계약](https://linear.app/yappplus/issue/YAP-217)을 참고한다.
- 앱은 URL을 쓸 수 없을 때 기본 이미지를 표시한다. 이 협의는 목록 작업을 차단하지 않는다.
