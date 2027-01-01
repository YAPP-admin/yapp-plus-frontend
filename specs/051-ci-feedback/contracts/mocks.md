# API 테스트 핸들러 계약

`@yapp-plus/api/mocks`의 `createApiMockHandlerFactory(baseUrl, options)`는 인자 없는 함수를 반환한다.
같은 팩토리를 호출하면 생성된 기본 응답 핸들러를 공유하고 변경 가능한 내역은 새로 만든다.
직접 작성한 핸들러가 기본 응답에 우선한다. 기존 `createApiMockHandlers`는 호출마다 모두 새로 만든다.
