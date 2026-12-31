/** 고른 참여 대상에 맞는 회원과 활동 종료일의 한계를 조회합니다. */
import { useQueries } from '@tanstack/react-query';
import {
  candidatesOptions,
  detail6Options,
  type TeamMemberCandidateResponse,
} from '@yapp-plus/api/generated';
import { MEMBER_PART_BY_API_POSITION, MEMBER_PART_LABELS } from '~/features/member-management';
import type { GatheringMember } from './gathering-form';

/** 후보 API는 기수마다 응답하므로 여러 기수에 속한 회원은 한 번만 남깁니다. */
export function useGatheringTarget(generationIds: string[], memberCategories: string[]) {
  const paths = generationIds.map((id) => ({ path: { generationId: Number(id) } }));
  const candidates = useQueries({ queries: paths.map((path) => candidatesOptions(path)) });
  const generations = useQueries({ queries: paths.map((path) => detail6Options(path)) });

  const rows = candidates.flatMap(({ data }) => data ?? []);
  const current = generations.find(({ data }) => data?.current)?.data;

  return {
    /** 모임장은 회원 분류와 관계없이 고른 기수에서 찾습니다. */
    leaders: toMembers(rows),
    members: toMembers(
      rows.filter(
        ({ memberCategory }) =>
          memberCategory !== null && memberCategories.includes(memberCategory),
      ),
    ),
    isPending: candidates.some(({ isPending }) => isPending),
    isError: candidates.some(({ isError }) => isError),
    retry: () => {
      for (const query of candidates) {
        if (query.isError) {
          void query.refetch();
        }
      }
    },

    /** 서버는 현재 기수가 참여 대상일 때만 그 기수의 종료일을 넘지 못하게 합니다. */
    endLimit: current && { name: current.generationName, date: current.activityEndDate },
  };
}

function toMembers(rows: readonly TeamMemberCandidateResponse[]): GatheringMember[] {
  const members = new Map<number, GatheringMember>();

  for (const { userId, name, position } of rows) {
    if (!members.has(userId)) {
      members.set(userId, {
        id: userId,
        name,
        position: position && MEMBER_PART_LABELS[MEMBER_PART_BY_API_POSITION[position]],
      });
    }
  }

  return [...members.values()];
}
