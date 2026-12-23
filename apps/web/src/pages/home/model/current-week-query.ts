/** 공용 현재 세션 조회에 홈의 정적 시연 응답만 연결한다. */
import { queryOptions } from '@tanstack/react-query';
import {
  currentWeekQueryOptions as apiCurrentWeekQueryOptions,
  currentWeekSchema,
} from '@/features/team-attendance';
import { getStaticCurrentWeek, staticContentEnabled } from '@/features/static-content';

/** 운영 응답은 공용 Query를 사용하고 정적 모드에서도 동일한 응답 검증을 적용한다. */
export function currentWeekQueryOptions(
  options?: Parameters<typeof apiCurrentWeekQueryOptions>[0],
) {
  const generated = apiCurrentWeekQueryOptions(options);

  return staticContentEnabled()
    ? queryOptions({
        ...generated,
        queryFn: () =>
          getStaticCurrentWeek().then(async (data) => {
            await currentWeekSchema.parseAsync(data);

            return data;
          }),
      })
    : generated;
}
