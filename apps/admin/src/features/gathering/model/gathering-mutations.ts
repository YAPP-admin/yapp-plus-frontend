/** 소모임 종료·삭제 요청과 성공 이후 조회 갱신을 연결합니다. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { delete4Mutation, endMutation, read3QueryKey } from '@yapp-plus/api/generated';

/** 개설 기수를 모르는 소모임은 모든 기수에 표시되므로 기수·탭·검색어와 관계없이 목록을 갱신합니다. */
const GATHERING_LISTS_KEY = [{ _id: 'list3' }];

export function useGatheringMutations() {
  const client = useQueryClient();

  const end = useMutation({
    ...endMutation(),
    onSuccess: (_, { path }) => {
      void client.invalidateQueries({ queryKey: GATHERING_LISTS_KEY });
      void client.invalidateQueries({
        queryKey: read3QueryKey({ path: { gatheringId: String(path.gatheringId) } }),
      });
    },
  });

  // 상세를 다시 조회하면 화면을 떠나기 전에 404가 보이므로 목록만 갱신합니다.
  const remove = useMutation({
    ...delete4Mutation(),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: GATHERING_LISTS_KEY });
    },
  });

  return { end, remove };
}
