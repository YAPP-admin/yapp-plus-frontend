// 세션별 출석부 화면에서 이미 조회한 전체 명단을 검색 조건으로 좁히고 정렬한다.
// 출결 수정·마감 대상은 이 결과가 아니라 원본 명단을 기준으로 한다.
import type { AttendanceMemberViewModel } from '~/features/session-management';
import type { SessionAttendanceSearch } from './attendance-search';

type AttendanceMemberSearch = Pick<SessionAttendanceSearch, 'q' | 'part'>;

/** 이름 부분 일치와 직군으로 회원을 거른다. 사전 보고 기록 탭도 같은 조건을 사용한다. */
export function filterAttendanceMembersByNameAndPart(
  members: readonly AttendanceMemberViewModel[],
  { q, part }: AttendanceMemberSearch,
) {
  const query = q.trim();

  return members.filter(
    (member) => (part === 'all' || member.part === part) && member.name.includes(query),
  );
}

/**
 * 출석 체크 탭의 명단을 만든다. 이름·직군 조건에 출결 상태를 더하고,
 * `name` 정렬은 한국어 가나다순으로, 동명이인은 membershipId로 순서를 고정한다.
 */
export function selectAttendanceCheckMembers(
  members: readonly AttendanceMemberViewModel[],
  search: SessionAttendanceSearch,
) {
  const filtered = filterAttendanceMembersByNameAndPart(members, search).filter(
    (member) => search.status === 'all' || member.attendance.status === search.status,
  );

  if (search.sort === 'default') {
    return filtered;
  }

  return filtered.toSorted(
    (a, b) =>
      a.name.localeCompare(b.name, 'ko') || a.membershipId.localeCompare(b.membershipId, 'en'),
  );
}

/** 기본값이 아닌 검색·필터·정렬 조건이 하나라도 있는지 확인한다. */
export function hasSessionAttendanceSearch(search: SessionAttendanceSearch) {
  return (
    search.q.trim() !== '' ||
    search.part !== 'all' ||
    search.status !== 'all' ||
    search.sort !== 'default'
  );
}
