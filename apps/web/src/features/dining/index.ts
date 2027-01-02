/** 뒤풀이 목록 소비자가 운영과 개발 서버에서 같은 응답을 읽도록 합니다. */
import {
  zAppAfterpartyListItemResponse,
  zAppAfterpartyPageResponse,
} from '@yapp-plus/api/generated';

/** 운영 서버에서 본인 응답을 생략하는 동안 필드 부재를 null로 정규화합니다. */
export const diningPageResponseSchema = zAppAfterpartyPageResponse.extend({
  items: zAppAfterpartyListItemResponse
    .extend({
      response: zAppAfterpartyListItemResponse.shape.response.default(null),
    })
    .array(),
});
