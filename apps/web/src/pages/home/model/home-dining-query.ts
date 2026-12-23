/** 홈 배너에 필요한 필드를 검증하며 생성 목록 API의 첫 페이지와 캐시 키를 그대로 사용합니다. */
import { queryOptions } from '@tanstack/react-query';
import { list7Options } from '@yapp-plus/api/generated';

import { diningPageResponseSchema } from '@/features/dining';

const HOME_DINING_PAGE_SCHEMA = diningPageResponseSchema.extend({
  items: diningPageResponseSchema.shape.items.element
    .required({ deadline: true })
    .extend({
      afterpartyId: diningPageResponseSchema.shape.items.element.shape.afterpartyId.positive(),

      // 홈 배너는 처음 보는 응답 상태에서도 투표 진입을 유지합니다.
      response: diningPageResponseSchema.shape.items.element.shape.response.catch(null),
    })
    .array(),
});

/** 인증 옵션을 전달받고 OPEN 첫 페이지의 서버 순서를 보존합니다. 다음 커서는 따라가지 않습니다. */
export function homeDiningQueryOptions(options?: Parameters<typeof list7Options>[0]) {
  return queryOptions({
    ...list7Options({
      ...options,
      query: { filter: 'OPEN' },
      responseValidator: (data) => HOME_DINING_PAGE_SCHEMA.parseAsync(data),
    }),
    select: (data) => HOME_DINING_PAGE_SCHEMA.parse(data).items,
  });
}
