/** 현재 세션 조회의 생성 key와 응답 검증을 공유한다. 화면별 재조회 수명은 호출자가 소유한다. */
import { find6Options } from '@yapp-plus/api/generated';
import { currentWeekSchema } from './current-week-schema';

/** 홈·사진 제출에서 동일 계약을 사용하며 응답의 세션 유형과 제출 권한은 그대로 보존한다. */
export function currentWeekQueryOptions(options?: Parameters<typeof find6Options>[0]) {
  return find6Options({
    ...options,
    responseValidator: (value) => currentWeekSchema.parseAsync(value),
  });
}
