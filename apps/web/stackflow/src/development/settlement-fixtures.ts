/** 개발 흐름 전용 정산 입력입니다. 실제 계좌·회원 정보를 포함하지 않으며 운영에서는 공급하지 않습니다. */
import type { Settlement } from '@/features/settlement';
import { koreanTimestamp } from '@/shared/lib/korean-date-time';

/** 호출마다 새 입력을 반환합니다. 화면 변경은 공급부가 소유하며 새로고침 뒤에는 저장하지 않습니다. */
export function getSettlementDevelopmentFixtures() {
  if (!import.meta.env.DEV) {
    return null;
  }
  const currentMemberId = 'dining-demo-me';
  const first: Settlement = {
    id: 'settlement-demo-1',
    diningId: 'settlement-demo-dining',
    payerId: currentMemberId,
    memberIds: [currentMemberId, 'dining-demo-1', 'dining-demo-2'],
    totalAmount: 10000,
    chargeAmount: 3333,
    account: { bankName: '개발용 은행', number: '000-0000-0000', holder: '예시 정산자' },
    proofs: [],
    transfers: [],
  };
  const second: Settlement = {
    ...first,
    id: 'settlement-demo-2',
    payerId: 'dining-demo-1',
    totalAmount: 15000,
    chargeAmount: 5000,
  };
  const completedAt = koreanTimestamp('2026-03-22', '12:00');

  return {
    currentMemberId,
    diningId: first.diningId,
    startsAt: koreanTimestamp('2026-03-21', '18:30'),
    scenarios: {
      empty: [] as readonly Settlement[],
      single: [first],
      multiple: [first, second],
      partial: [{ ...first, transfers: [{ memberId: 'dining-demo-1', completedAt }] }],
      complete: [
        {
          ...first,
          transfers: ['dining-demo-1', 'dining-demo-2'].map((memberId) => ({
            memberId,
            completedAt,
          })),
        },
      ],
    },
  } as const;
}
