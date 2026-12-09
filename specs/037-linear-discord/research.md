# 연구 결정

- [공식 SDK](https://linear.app/developers/sdk-webhooks)의 104.1.0 배포 타입·코드를 확인했다.
  parseData는 서명·시각을 검증하지만 전체 필드 검증은 하지 않는다. 공식 이벤트 타입을 참고하되
  JSON의 시각 문자열·updatedFrom은 별도로 검증한다. 이슈에 속하지 않는 Comment는 제외한다.
- [Cloudflare Node 호환](https://developers.cloudflare.com/changelog/post/2026-08-04-nodejs-compat-default/)
  은 현재 날짜 설정에서 기본 활성화다. 설정을 추가하지 않고 실제 Wrangler 실행으로 검증한다.
- [Discord embed](https://docs.discord.com/developers/resources/message#embed-object)는 공식 API
  타입으로 검사한다. 단순 메시지에 builder를 추가하지 않고 개별·전체 길이를 제한한다.
- HMAC 구현·추가 API 조회·DB·실패 큐는 추가하지 않는다. 미리보기를 저장 전에 줄인다.
- 사용자 확인으로 비공개 Discord 채널의 본문 미리보기는 정규식으로 치환하지 않고 길이만 줄인다.
