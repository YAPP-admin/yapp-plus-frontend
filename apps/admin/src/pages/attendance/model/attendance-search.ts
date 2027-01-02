import { z } from 'zod';
import { MEMBER_PART_LABELS } from '~/features/member-management';

export const attendancePartSchema = z.enum([
  'all',
  'pm',
  'design',
  'android',
  'ios',
  'web',
  'mobile',
  'server',
  'ai-native',
]);
export const attendanceSessionPartSchema = z.enum(['common', ...attendancePartSchema.options]);
export type AttendancePart = z.infer<typeof attendancePartSchema>;
export type AttendanceSessionPart = z.infer<typeof attendanceSessionPartSchema>;
export const attendanceSearchSchema = z.object({
  part: attendancePartSchema.default('all').catch('all'),
});
export const attendanceSessionSearchSchema = z.object({
  part: attendanceSessionPartSchema.default('all').catch('all'),
});
export const partLabels = {
  all: '모든 직군',
  common: '전체 직군 대상',
  ...MEMBER_PART_LABELS,
} satisfies Record<AttendanceSessionPart, string>;

/** 세션별 출석부의 출결 상태 필터입니다. 요약 카드의 상태와 같은 기준(`attendance.status`)을 사용합니다. */
export const attendanceStatusFilterSchema = z.enum([
  'all',
  'present',
  'late',
  'earlyLeave',
  'absent',
  'undecided',
]);

/** 세션별 출석부 정렬입니다. `default`는 출석 API가 내려준 순서를 유지합니다. */
export const attendanceSortSchema = z.enum(['default', 'name']);
export type AttendanceStatusFilter = z.infer<typeof attendanceStatusFilterSchema>;
export type AttendanceSort = z.infer<typeof attendanceSortSchema>;

/**
 * 세션별 출석부 URL 검색 조건입니다. 잘못된 값은 오류 대신 기본값으로 바꿔 화면을 유지합니다.
 * 검색은 화면에 이미 받은 전체 명단을 대상으로 하며 서버 조회 매개변수로 쓰지 않습니다.
 */
export const sessionAttendanceSearchSchema = attendanceSearchSchema.extend({
  q: z.string().default('').catch(''),
  status: attendanceStatusFilterSchema.default('all').catch('all'),
  sort: attendanceSortSchema.default('default').catch('default'),
});
export type SessionAttendanceSearch = z.infer<typeof sessionAttendanceSearchSchema>;
export const sessionAttendanceSearchDefaults: SessionAttendanceSearch = {
  part: 'all',
  q: '',
  status: 'all',
  sort: 'default',
};

/** 바뀐 검색 조건만 전달합니다. `replace`는 현재 브라우저 기록 항목을 교체할지 나타냅니다. */
export type SessionAttendanceSearchChange = (
  change: Partial<SessionAttendanceSearch>,
  options?: { replace?: boolean },
) => void;
