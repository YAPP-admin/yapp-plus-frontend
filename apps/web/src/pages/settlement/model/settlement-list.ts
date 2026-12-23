/** 통합 조회 연결 전 목록의 표시·분류 계약입니다. 공급부가 검증한 본인 관련 정산만 받습니다. */
export type SettlementListEntry = Readonly<{
  settlementId: number;
  diningId: number;
  creatorUserId: number;
  title: string;
  dateLabel: string;

  /** 정산자에게는 null입니다. 다른 회원의 송금 상태를 넣지 않습니다. */
  myPayment: Readonly<{ amount: number; completed: boolean }> | null;

  /** 정산자 본인을 제외한 송금 대상 수와 완료 수입니다. */
  recipientCount: number;
  paidCount: number;
}>;

/** Activity가 소유하는 선택값입니다. 탭을 바꿔도 각 탭의 필터를 보존합니다. */
export type SettlementListSelection = {
  tab: 'send' | 'receive';
  sendFilter: 'all' | 'pending' | 'completed';
  receiveFilter: 'all' | 'pending' | 'completed';
};

function parseFilter(value: unknown) {
  return value === 'pending' || value === 'completed' ? value : 'all';
}

/** URL·step 입력 중 허용한 값만 복원합니다. 알 수 없는 값은 기본 선택으로 되돌립니다. */
export function parseSettlementListSelection(
  input: Record<string, unknown>,
): SettlementListSelection {
  return {
    tab: input.tab === 'receive' ? 'receive' : 'send',
    sendFilter: parseFilter(input.sendFilter),
    receiveFilter: parseFilter(input.receiveFilter),
  };
}

type SettlementGroup = {
  title: string;
  dateLabel: string;
  amount: number;
  completed: boolean;
};

/** 보낼 돈은 회식별로 합치고 받을 돈은 정산별로 유지합니다. 입력 순서는 공급부의 정렬을 따릅니다. */
export function getSettlementListRows(
  entries: readonly SettlementListEntry[],
  userId: number,
  tab: SettlementListSelection['tab'],
) {
  if (tab === 'receive') {
    return entries
      .filter((entry) => entry.creatorUserId === userId)
      .map((entry) => ({
        key: `${entry.diningId}:${entry.settlementId}`,
        diningId: entry.diningId,
        settlementId: entry.settlementId,
        title: entry.title,
        dateLabel: entry.dateLabel,
        completed: entry.paidCount === entry.recipientCount,
        detail: `${entry.paidCount}/${entry.recipientCount}명 송금`,
      }));
  }
  const payableEntries = entries.flatMap((entry) =>
    entry.creatorUserId !== userId && entry.myPayment !== null
      ? [{ entry, payment: entry.myPayment }]
      : [],
  );
  const groups = payableEntries.reduce((acc, { entry, payment }) => {
    const previous = acc.get(entry.diningId);

    acc.set(entry.diningId, {
      title: previous?.title ?? entry.title,
      dateLabel: previous?.dateLabel ?? entry.dateLabel,
      amount: (previous?.amount ?? 0) + (payment.completed ? 0 : payment.amount),
      completed: (previous?.completed ?? true) && payment.completed,
    });

    return acc;
  }, new Map<number, SettlementGroup>());

  return [...groups].map(([id, group]) => ({
    key: String(id),
    diningId: id,
    settlementId: null,
    title: group.title,
    dateLabel: group.dateLabel,
    completed: group.completed,
    detail: `남은 금액 ${group.amount.toLocaleString('ko-KR')}원`,
  }));
}
