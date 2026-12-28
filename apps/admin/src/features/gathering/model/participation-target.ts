/** 소모임 참여 대상을 목록과 상세에서 같은 문구로 표시합니다. */
import type { AdminGatheringParticipationTargetResponse } from '@yapp-plus/api/generated';
import { GATHERING_MEMBER_CATEGORY_LABELS } from './member-category';

/** 참여 대상이 없는 소모임은 대상을 제한하지 않은 것으로 표시합니다. */
export function formatParticipationTarget(
  target: AdminGatheringParticipationTargetResponse | null,
) {
  if (target === null) {
    return '전체';
  }

  const generations = target.generations.map(({ generationNumber }) => `${generationNumber}기`);
  const categories = target.memberCategories.map(
    (category) => GATHERING_MEMBER_CATEGORY_LABELS[category],
  );

  return `${generations.join('·')} · ${categories.join('·')}`;
}
