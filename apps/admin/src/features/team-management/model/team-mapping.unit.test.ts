/** 팀 원본 참조·직군 집계·필터가 변경 예정 없이 동작하는지 검증한다. */
import { describe, expect, it } from 'vitest';
import {
  getTeamFilterCounts,
  getTeamPartCounts,
  getTeamsForFilter,
  getUnassignedMembers,
  isTeamCompositionComplete,
  teamMappingSnapshotSchema,
  type TeamPartCounts,
} from '../index';

const members = [
  { activityId: 'pm-1', name: '김피엠', part: 'pm', previousGenerations: [] },
  { activityId: 'design-1', name: '김디자인', part: 'design', previousGenerations: [] },
  { activityId: 'android-1', name: '김안드로이드', part: 'android', previousGenerations: [] },
  { activityId: 'unassigned-1', name: '김미배정', part: 'web', previousGenerations: [32] },
] as const;

const snapshot = teamMappingSnapshotSchema.parse({
  generation: 33,
  status: 'draft',
  members,
  teams: [
    {
      id: 'team-alpha',
      name: '1팀 모아',
      serviceName: '일정 조율',
      memberActivityIds: ['pm-1', 'design-1'],
      leaderActivityId: 'pm-1',
    },
    {
      id: 'team-beta',
      name: '2팀 루틴',
      serviceName: null,
      memberActivityIds: ['android-1'],
      leaderActivityId: null,
    },
  ],
});

describe('팀 매핑 원본 집계', () => {
  it('직군 수를 계산하고 구성 누락 여부와 무관하게 팀을 유지한다', () => {
    const team = snapshot.teams[0];

    if (team === undefined) {
      throw new Error('팀 fixture가 비어 있습니다.');
    }
    expect(getTeamPartCounts(snapshot, team)).toEqual({
      pm: 1,
      design: 1,
      android: 0,
      ios: 0,
      web: 0,
      server: 0,
      mobile: 0,
      'ai-native': 0,
      unassigned: 0,
    });
    expect(getTeamsForFilter(snapshot, 'all').map((candidate) => candidate.id)).toEqual([
      'team-alpha',
      'team-beta',
    ]);
    expect(getTeamsForFilter(snapshot, 'complete').map((candidate) => candidate.id)).toEqual([
      'team-alpha',
    ]);
    expect(getTeamsForFilter(snapshot, 'needs-check').map((candidate) => candidate.id)).toEqual([
      'team-beta',
    ]);
  });

  it('미배정 회원과 필터별 개수를 원본에서 계산한다', () => {
    expect(getUnassignedMembers(snapshot).map((member) => member.activityId)).toEqual([
      'unassigned-1',
    ]);
    expect(getTeamFilterCounts(snapshot)).toEqual({
      all: 2,
      complete: 1,
      needsCheck: 1,
      unassigned: 1,
    });
    expect(getTeamsForFilter(snapshot, 'unassigned').map((team) => team.id)).toEqual([
      'team-alpha',
      'team-beta',
    ]);
  });
});

describe('팀 매핑 원본 검증', () => {
  it('중복 소속과 팀장 외부 참조를 정확한 경로로 거부한다', () => {
    const result = teamMappingSnapshotSchema.safeParse({
      ...snapshot,
      teams: [
        snapshot.teams[0],
        {
          ...snapshot.teams[1],
          memberActivityIds: ['android-1', 'pm-1'],
          leaderActivityId: 'pm-1',
        },
      ],
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      '회원 활동은 여러 팀에 배정할 수 없습니다.',
    ]);
  });

  it('팀 빌딩 전에는 팀이 있는 입력을 허용하지 않는다', () => {
    const result = teamMappingSnapshotSchema.safeParse({ ...snapshot, status: 'before' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('팀 빌딩 전 상태에는 팀이 없어야 합니다.');
  });
});

describe('팀 구성 완료 판정', () => {
  const emptyCounts: TeamPartCounts = {
    pm: 0,
    design: 0,
    android: 0,
    ios: 0,
    web: 0,
    server: 0,
    mobile: 0,
    'ai-native': 0,
    unassigned: 0,
  };

  it.each([
    ['PM·Design이 모두 있는 팀', { pm: 1, design: 1, web: 2 }, true],
    ['AI Native로만 구성된 팀', { 'ai-native': 3 }, true],
    ['PM·Design과 AI Native가 함께 있는 팀', { pm: 1, design: 1, 'ai-native': 1 }, true],
    ['Design이 없는 팀', { pm: 1, web: 2 }, false],
    ['AI Native와 다른 개발 직군만 있는 팀', { 'ai-native': 2, web: 1 }, false],
  ] as const)('%s의 완료 여부를 판정한다', (_, partial, expected) => {
    expect(isTeamCompositionComplete({ ...emptyCounts, ...partial })).toBe(expected);
  });
});
