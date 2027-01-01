import { describe, expect, it } from 'vitest';
import { createSessionStore } from '~/features/session-management/testing';
import {
  sessionAttendanceSearchDefaults,
  sessionAttendanceSearchSchema,
} from './attendance-search';
import {
  filterAttendanceMembersByNameAndPart,
  hasSessionAttendanceSearch,
  selectAttendanceCheckMembers,
} from './session-attendance-filter';

const [base] = createSessionStore().getSessionAttendance('demo-regular-session').members;

if (!base) {
  throw new Error('정규 세션 fixture에 회원이 없습니다.');
}
const absent = {
  ...base.attendance,
  status: 'absent' as const,
  penaltyCategory: 'unauthorized' as const,
  durationBand: null,
};
const members = [
  { ...base, membershipId: 'm-3', name: '하윤', part: 'web' },
  { ...base, membershipId: 'm-1', name: '김민수', part: 'web', attendance: absent },
  { ...base, membershipId: 'm-2', name: '가온', part: 'ios' },
  { ...base, membershipId: 'm-4', name: '김민수', part: 'ios', attendance: absent },
];
const ids = (list: readonly { membershipId: string }[]) =>
  list.map((member) => member.membershipId);

describe('세션별 출석부 검색', () => {
  it('이름 부분 일치와 직군을 함께 적용하고 앞뒤 공백은 무시한다', () => {
    expect(
      ids(filterAttendanceMembersByNameAndPart(members, { q: ' 민수 ', part: 'all' })),
    ).toEqual(['m-1', 'm-4']);
    expect(ids(filterAttendanceMembersByNameAndPart(members, { q: '민수', part: 'ios' }))).toEqual([
      'm-4',
    ]);
    expect(filterAttendanceMembersByNameAndPart(members, { q: '없는 이름', part: 'all' })).toEqual(
      [],
    );
  });

  it('출결 상태 필터를 이름·직군 조건과 함께 적용한다', () => {
    const search = {
      ...sessionAttendanceSearchDefaults,
      part: 'web' as const,
      status: 'absent' as const,
    };
    expect(ids(selectAttendanceCheckMembers(members, search))).toEqual(['m-1']);
  });

  it('기본 순서는 API 순서를 유지하고 가나다순은 동명이인을 membershipId로 고정한다', () => {
    expect(ids(selectAttendanceCheckMembers(members, sessionAttendanceSearchDefaults))).toEqual([
      'm-3',
      'm-1',
      'm-2',
      'm-4',
    ]);
    expect(
      ids(
        selectAttendanceCheckMembers(members, { ...sessionAttendanceSearchDefaults, sort: 'name' }),
      ),
    ).toEqual(['m-2', 'm-1', 'm-4', 'm-3']);
  });

  it('기본값이 아닌 조건이 있을 때만 초기화 대상으로 본다', () => {
    expect(hasSessionAttendanceSearch(sessionAttendanceSearchDefaults)).toBe(false);
    expect(hasSessionAttendanceSearch({ ...sessionAttendanceSearchDefaults, q: '   ' })).toBe(
      false,
    );
    expect(hasSessionAttendanceSearch({ ...sessionAttendanceSearchDefaults, sort: 'name' })).toBe(
      true,
    );
  });

  it('URL의 잘못된 검색 조건은 기본값으로 바꾼다', () => {
    expect(
      sessionAttendanceSearchSchema.parse({ q: 1, part: 'WEB', status: 'unknown', sort: 'desc' }),
    ).toEqual(sessionAttendanceSearchDefaults);
    expect(
      sessionAttendanceSearchSchema.parse({ q: '김', part: 'web', status: 'late', sort: 'name' }),
    ).toEqual({ q: '김', part: 'web', status: 'late', sort: 'name' });
  });
});
