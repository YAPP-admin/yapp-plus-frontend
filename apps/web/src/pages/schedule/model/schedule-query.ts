/** 생성 Query의 요청 정책을 유지하면서 API와 정적 일정에 같은 응답 정규화를 적용합니다. */
import { queryOptions } from '@tanstack/react-query';
import { find7Options } from '@yapp-plus/api/generated';
import { getStaticSchedule, staticContentEnabled } from '@/features/static-content';
import { scheduleSchema } from './schedule-schema';

/** 검증 함수의 반환값은 SDK가 버리므로 응답 변환 단계에서 정규화된 날짜를 캐시에 반영합니다. */
export function scheduleQueryOptions(options?: Parameters<typeof find7Options>[0]) {
  const generated = find7Options({
    ...options,
    responseValidator: (value: unknown) => scheduleSchema.parseAsync(value),
    responseTransformer: (value: unknown) => scheduleSchema.parseAsync(value),
  });
  return staticContentEnabled()
    ? queryOptions({
        ...generated,
        queryFn: () => getStaticSchedule().then((data) => scheduleSchema.parseAsync(data)),
      })
    : generated;
}
