/** 통합 API 연결 전 개발 전용 읽기 전용 데이터입니다. 서버 상태를 흉내 내지 않습니다. */
import { useActivity, useStepFlow } from '@stackflow/react';
import { NotFoundPage } from '@/pages/not-found';
import {
  SettlementListPage,
  parseSettlementListSelection,
  type SettlementListEntry,
} from '@/pages/settlement';
import { PageShell } from '@/app/layouts/page-shell';
import { ActivityScreen } from '../activities/activity-screen';

const ENTRIES: readonly SettlementListEntry[] = [
  {
    settlementId: 1,
    diningId: 1,
    creatorUserId: 2,
    title: '33기 OT 뒤풀이',
    dateLabel: '03.21 (토) 18:30',
    myPayment: { amount: 30000, completed: false },
    recipientCount: 31,
    paidCount: 19,
  },
  {
    settlementId: 2,
    diningId: 1,
    creatorUserId: 3,
    title: '33기 OT 뒤풀이',
    dateLabel: '03.21 (토) 18:30',
    myPayment: { amount: 20000, completed: false },
    recipientCount: 10,
    paidCount: 3,
  },
  {
    settlementId: 3,
    diningId: 2,
    creatorUserId: 2,
    title: '32기 수료 회식',
    dateLabel: '2025.10.25 (토) 18:00',
    myPayment: { amount: 25000, completed: true },
    recipientCount: 8,
    paidCount: 8,
  },
  {
    settlementId: 4,
    diningId: 3,
    creatorUserId: 2,
    title: '32기 데모데이 회식',
    dateLabel: '2025.08.30 (토) 19:00',
    myPayment: { amount: 15000, completed: true },
    recipientCount: 8,
    paidCount: 8,
  },
  {
    settlementId: 5,
    diningId: 4,
    creatorUserId: 1,
    title: '33기 OT 뒤풀이',
    dateLabel: '03.21 (토) 18:30',
    myPayment: null,
    recipientCount: 31,
    paidCount: 19,
  },
  {
    settlementId: 6,
    diningId: 3,
    creatorUserId: 1,
    title: '32기 데모데이 회식',
    dateLabel: '2025.08.30 (토) 19:00',
    myPayment: null,
    recipientCount: 8,
    paidCount: 8,
  },
];

/** 필터 변경은 현재 step을 교체하므로 뒤로가기에 필터 변경 이력을 쌓지 않습니다. */
export function SettlementListPreview() {
  const activity = useActivity();
  const step = useStepFlow('SettlementList');
  const params = activity.steps.at(-1)?.params ?? activity.params;
  const selection = parseSettlementListSelection(params);

  if (!import.meta.env.DEV) {
    return (
      <ActivityScreen title="페이지 없음">
        <NotFoundPage />
      </ActivityScreen>
    );
  }

  return (
    <ActivityScreen title="뒤풀이 정산">
      <PageShell header={null} plain>
        <SettlementListPage
          entries={ENTRIES}
          userId={1}
          selection={selection}
          onSelectionChange={(next) => step.replaceStep(next, { targetActivityId: activity.id })}
        />
      </PageShell>
    </ActivityScreen>
  );
}
