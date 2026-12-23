/** 기존 대상과 참석 후보를 병합하며 아직 조회되지 않은 대상의 선택도 보존합니다. */
import { useInfiniteQuery, useSuspenseQueries } from '@tanstack/react-query';
import { ApiError } from '@yapp-plus/api';
import { VStack } from '@seed-design/react';
import { ActionButton, Text } from '@yapp-plus/ui';
import { ErrorState } from '@/shared/ui/error-state';
import { find3Options, list5Options, participants1Options } from '@yapp-plus/api/generated';
import { useNativeAuthSession } from '@/features/auth';
import { useSettlementRecipientOptions } from '../model/use-settlement-status';
import {
  settlementCandidatesSchema,
  type SettlementCandidate,
} from '../model/settlement-candidates';
import { SettlementRoster, type RosterFilter } from './settlement-roster';

/** 선택 초안은 상위 수정 폼이 소유하고 이 컴포넌트는 명단 조회·선택만 담당합니다. */
export function SettlementEditRoster({
  diningId,
  settlementId,
  selectedIds,
  onChange,
  generationId,
  onGenerationChange,
  rosterFilter,
  onRosterFilterChange,
}: {
  diningId: number;
  settlementId: number;
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  generationId: number | null;
  onGenerationChange: (id: number) => void;
  rosterFilter: RosterFilter;
  onRosterFilterChange: (filter: RosterFilter) => void;
}) {
  const { apiOptions } = useNativeAuthSession();
  const [candidates, profile, generationList] = useSuspenseQueries({
    queries: [
      {
        ...participants1Options({
          ...apiOptions,
          path: { afterpartyId: diningId },
          query: { settlementId },
        }),
        select: (data: unknown) => settlementCandidatesSchema.parse(data),
      },
      find3Options(apiOptions),
      list5Options(apiOptions),
    ],
  });
  const generations = generationList.data.generations;
  const selectedGeneration = generations.some((item) => item.generationId === generationId)
    ? generationId
    : (generations[0]?.generationId ?? null);
  const recipients = useInfiniteQuery(
    useSettlementRecipientOptions(diningId, settlementId, 'UNPAID'),
  );
  const previous: SettlementCandidate[] = (recipients.data ?? []).flatMap((member) => {
    const userId = member.userId;

    return userId !== undefined && Number.isSafeInteger(userId) && userId > 0
      ? [
          {
            userId,
            name: member.name,
            teamName: member.teamName,
            position: member.position,
            isMe: member.isMe,
          },
        ]
      : [];
  });
  const combined = [
    ...new Map<number, SettlementCandidate>([
      ...previous.map((member) => [member.userId, member] as const),
      ...candidates.data.items.map((member) => [member.userId, member] as const),
    ]).values(),
  ];
  const missing = selectedIds.filter(
    (id) => !combined.some((member) => member.userId === id),
  ).length;

  return (
    <>
      {missing > 0 && (
        <Text as="p">아직 조회되지 않은 기존 대상 {missing}명의 선택은 유지해요.</Text>
      )}
      <SettlementRoster
        generationFilter={{
          generations,
          selectedId: selectedGeneration,
          onChange: onGenerationChange,
        }}
        rosterFilter={rosterFilter}
        onRosterFilterChange={onRosterFilterChange}
        candidates={combined}
        self={profile.data}
        selectedIds={selectedIds}
        onSelectionChange={onChange}
      />
      {recipients.isError && recipients.data === undefined && (
        <ErrorState
          variant="section"
          title="기존 명단을 불러오지 못했어요."
          description={
            recipients.error instanceof ApiError && recipients.error.status === 403
              ? '정산자만 확인할 수 있어요.'
              : undefined
          }
          retryLabel="명단 다시 시도"
          onRetry={() => void recipients.refetch()}
        />
      )}
      {recipients.isFetchNextPageError && recipients.data !== undefined && (
        <VStack role="alert">
          기존 명단을 불러오지 못했어요.
          <ActionButton onClick={() => void recipients.fetchNextPage()}>
            명단 다시 시도
          </ActionButton>
        </VStack>
      )}
      {recipients.hasNextPage && (
        <ActionButton
          disabled={recipients.isFetchingNextPage}
          onClick={() => void recipients.fetchNextPage()}
        >
          기존 대상 더 보기
        </ActionButton>
      )}
    </>
  );
}
