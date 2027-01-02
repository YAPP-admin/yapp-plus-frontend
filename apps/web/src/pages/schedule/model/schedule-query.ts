/** 생성 Query의 요청 정책을 유지하면서 API와 정적 일정의 시간 형식을 검증합니다. */
import { queryOptions } from '@tanstack/react-query';
import { find9Options } from '@yapp-plus/api/generated';
import { getStaticSchedule, staticContentEnabled } from '@/features/static-content';
import { scheduleSchema } from './schedule-schema';

/** API 응답은 추가 시간 검증만 적용하며 날짜를 변환하지 않습니다. */
export function scheduleQueryOptions(options?: Parameters<typeof find9Options>[0]) {
  const generated = find9Options({
    ...options,
    responseValidator: (value: unknown) => scheduleSchema.parseAsync(value),
  });

  return staticContentEnabled()
    ? queryOptions({
        ...generated,
        queryFn: () => getStaticSchedule().then((data) => scheduleSchema.parseAsync(data)),
      })
    : generated;
}
