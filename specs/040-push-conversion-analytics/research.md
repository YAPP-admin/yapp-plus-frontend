# 조사와 결정

- [운영 배포 기록](https://github.com/YAPP-admin/yapp-plus-backend/actions/runs/48795295560)과 해당 커밋의 [FCM 발송 코드](https://github.com/YAPP-admin/yapp-plus-backend/blob/d016749dd62a4847815fdec8fa6859bc3f2baa0e/infra/src/main/kotlin/backend/yappplus/notification/fcm/FcmSenderAdapter.kt#L105-L140), [메시지 테스트](https://github.com/YAPP-admin/yapp-plus-backend/blob/d016749dd62a4847815fdec8fa6859bc3f2baa0e/infra/src/test/kotlin/backend/yappplus/notification/fcm/FcmPayloadTest.kt)를 확인했다. 구형 일반 알림은 source가 생략된다. 실제 단말 수신은 배포 후 별도로 확인한다.
- [운영 프로젝트](https://us.posthog.com/project/796826/dashboard/2467972)에서 2026-12-07~14 한국 시간 기준 진입 27건 중 푸시 22건 모두 유형과 대상 ID가 없었다. 기존 공지 확인과 송금 완료 표시 이벤트에는 각각 대상 ID가 있다.
- 알림함 API의 type과 FCM source는 별도 계약이다. 고정 enum을 복제하면 새 유형이 누락되므로 이름과 문자열 자료형만 제한한다. 탐색용 공지 ID의 숫자 변환은 기존 경로에만 적용한다.
- 수신과 탭이 탐색 파서를 공유한다. 중복 검사 후 수락한 탭에서만 원본 data의 분석 필드를 읽어 탐색·수신 갱신 동작을 보존한다.
