/** 홈 배너에 필요한 필드를 검증하며 생성 목록 API의 첫 페이지와 캐시 키를 그대로 사용합니다. */
import { queryOptions } from '@tanstack/react-query';
import {
  list5Options,
  zAppAfterpartyListItemResponse,
  zAppAfterpartyPageResponse,
} from '@yapp-plus/api/generated';

const HOME_DINING_PAGE_SCHEMA = zAppAfterpartyPageResponse.extend({
  items: zAppAfterpartyListItemResponse
    .required({ afterpartyId: true, title: true, deadline: true })
    .extend({ afterpartyId: zAppAfterpartyListItemResponse.shape.afterpartyId.unwrap().positive() })
    .array(),
});

/** 인증 옵션을 전달받고 OPEN 첫 페이지의 서버 순서를 보존합니다. 다음 커서는 따라가지 않습니다. */
export function homeDiningQueryOptions(options?: Parameters<typeof list5Options>[0]) {
  return queryOptions({
    ...list5Options({ ...options, query: { filter: 'OPEN' } }),
    select: (data) => HOME_DINING_PAGE_SCHEMA.parse(data).items,
  });
}
