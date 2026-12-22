/** 홈 배너에 필요한 필드를 검증하며 생성 목록 API의 첫 페이지와 캐시 키를 그대로 사용합니다. */
import { queryOptions } from '@tanstack/react-query';
import {
  list6Options,
  zAppAfterpartyDetailResponse,
  zAppAfterpartyListItemResponse,
  zAppAfterpartyPageResponse,
} from '@yapp-plus/api/generated';

const HOME_DINING_PAGE_SCHEMA = zAppAfterpartyPageResponse.extend({
  items: zAppAfterpartyListItemResponse
    .required({ deadline: true })
    .extend({
      afterpartyId: zAppAfterpartyListItemResponse.shape.afterpartyId.positive(),
      // 목록에 본인 응답이 없는 서버에서도 배너를 표시하고 알 수 없는 분석 속성만 생략합니다.
      response: zAppAfterpartyDetailResponse.shape.response.nullable().catch(undefined),
    })
    .array(),
});

/** 인증 옵션을 전달받고 OPEN 첫 페이지의 서버 순서를 보존합니다. 다음 커서는 따라가지 않습니다. */
export function homeDiningQueryOptions(options?: Parameters<typeof list6Options>[0]) {
  return queryOptions({
    ...list6Options({ ...options, query: { filter: 'OPEN' } }),
    select: (data) => HOME_DINING_PAGE_SCHEMA.parse(data).items,
  });
}
