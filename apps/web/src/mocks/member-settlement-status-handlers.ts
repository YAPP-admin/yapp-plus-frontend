/** 개발 환경에서 정산 현황과 revision 기반 수정 API를 검수합니다. 실제 서버 데이터는 변경하지 않습니다. */
import { zSettlementUpdateRequest, type SettlementDetailResponse } from '@yapp-plus/api/generated';
import { HttpResponse } from 'msw';
import { createMswHandlers } from '@yapp-plus/api/generated/msw';
import { fakeSettlementPersonResponse } from '@yapp-plus/api/generated/faker';

const POSITIONS = [
  'PM',
  'DESIGN',
  'WEB',
  'ANDROID',
  'IOS',
  'MOBILE',
  'SERVER',
  'AI_NATIVE',
  null,
] as const;

const initialSummary = (afterpartyId: unknown, settlementId: unknown) => {
  if (Number(afterpartyId) === 4 && Number(settlementId) === 7) {
    return {
      settlementId: 7,
      perPersonAmount: 10000,
      debtorCount: 6,
      paidCount: 0,
      expectedReceivableAmount: 60000,
    };
  }

  if (Number(afterpartyId) === 4 && Number(settlementId) === 5) {
    return {
      settlementId: 5,
      perPersonAmount: 10000,
      debtorCount: 31,
      paidCount: 19,
      expectedReceivableAmount: 310000,
    };
  }

  if (Number(afterpartyId) === 3 && Number(settlementId) === 6) {
    return {
      settlementId: 6,
      perPersonAmount: 10000,
      debtorCount: 8,
      paidCount: 8,
      expectedReceivableAmount: 80000,
    };
  }

  return undefined;
};

const key = (afterpartyId: unknown, settlementId: unknown) =>
  `${String(afterpartyId)}:${String(settlementId)}`;

/** 정산 상세 초기값은 호출마다 독립된 객체로 생성합니다. */
export function createInitialSettlementDetail(afterpartyId: number, settlementId: number) {
  const summary = initialSummary(afterpartyId, settlementId);

  if (!summary) {
    return undefined;
  }

  return {
    ...summary,
    afterpartyId,
    creatorUserId: 1,
    creatorName: '김야뿌',
    isMe: true,
    myAmount: 0,
    paymentStatus: null,
    statusChangedAt: null,
    bank: 'TOSS',
    accountNumber: '001-234-5678',
    accountHolder: '김야뿌',
    totalAmount: (summary.debtorCount + 1) * summary.perPersonAmount,
    recipientUserIds: Array.from({ length: summary.debtorCount }, (_, index) => index + 2),
    photos: [{ imageId: 101, readUrl: null, expiresAt: null, retentionExpiresAt: null }],
    revision: 1,
  } satisfies SettlementDetailResponse;
}

/** 개발 목록의 4번 회식/5번 정산과 3번 회식/6번 정산을 같은 ID로 제공합니다. */
export function createMemberSettlementStatusHandlers(baseUrl: string) {
  const factory = createMswHandlers({ baseUrl });
  const details = new Map<string, SettlementDetailResponse>();

  for (const [afterpartyId, settlementId] of [
    [4, 5],
    [3, 6],
    [4, 7],
  ] as const) {
    const detail = createInitialSettlementDetail(afterpartyId, settlementId);

    if (!detail) {
      continue;
    }
    details.set(key(afterpartyId, settlementId), detail);
  }
  const findSummary = (afterpartyId: unknown, settlementId: unknown) => {
    const detail = details.get(key(afterpartyId, settlementId));

    if (!detail) {
      return undefined;
    }
    const debtorCount = detail.recipientUserIds?.length ?? 0;
    const perPersonAmount = detail.perPersonAmount ?? 0;

    return {
      settlementId: detail.settlementId,
      debtorCount,
      perPersonAmount,
      paidCount: detail.paidCount ?? 0,
      expectedReceivableAmount: debtorCount * perPersonAmount,
    };
  };

  return [
    factory.pick.detail1(({ params }) => {
      const detail = details.get(key(params.afterpartyId, params.settlementId));

      return detail ? HttpResponse.json(detail) : undefined;
    }),
    factory.pick.update(async ({ params, request }) => {
      const detail = details.get(key(params.afterpartyId, params.settlementId));

      if (!detail) {
        return undefined;
      }
      const parsed = zSettlementUpdateRequest.safeParse(await request.json());

      if (!parsed.success) {
        return new HttpResponse(null, { status: 400 });
      }
      const input = parsed.data;

      if (input.expectedRevision !== detail.revision) {
        return HttpResponse.json({ code: 'SETTLEMENT_REVISION_CONFLICT' }, { status: 409 });
      }

      if (!input.recipientUserIds) {
        return new HttpResponse(null, { status: 400 });
      }
      const financial = {
        bank: input.bank,
        accountNumber: input.accountNumber,
        accountHolder: input.accountHolder,
        totalAmount: input.totalAmount,
        perPersonAmount: input.perPersonAmount,
        recipientUserIds: input.recipientUserIds,
      };

      if (
        (detail.paidCount ?? 0) > 0 &&
        Object.entries(financial).some(
          ([field, value]) => JSON.stringify(Reflect.get(detail, field)) !== JSON.stringify(value),
        )
      ) {
        return HttpResponse.json({ code: 'SETTLEMENT_FINANCIAL_EDIT_LOCKED' }, { status: 409 });
      }
      Object.assign(detail, financial, {
        revision: (detail.revision ?? 0) + 1,
        photos: input.imageIds.map(
          (imageId) =>
            detail.photos?.find((photo) => photo.imageId === imageId) ?? {
              imageId,
              readUrl: null,
              expiresAt: null,
              retentionExpiresAt: null,
            },
        ),
      });

      return HttpResponse.json(detail);
    }),
    factory.pick.summary(({ params }) => {
      const summary = findSummary(params.afterpartyId, params.settlementId);

      return summary ? HttpResponse.json(summary) : undefined;
    }),
    factory.pick.recipients(({ params, request }) => {
      const summary = findSummary(params.afterpartyId, params.settlementId);

      if (!summary) {
        return undefined;
      }
      const query = new URL(request.url).searchParams;
      const paymentStatus = query.get('paymentStatus');
      const count =
        paymentStatus === 'PAID' ? summary.paidCount : summary.debtorCount - summary.paidCount;
      const offset = Number(query.get('cursor') ?? 0);

      return HttpResponse.json({
        afterpartyId: Number(params.afterpartyId),
        settlementId: summary.settlementId,
        items: Array.from({ length: Math.min(20, count - offset) }, (_, index) => ({
          ...fakeSettlementPersonResponse({ includeOptional: false }),
          recipientId: details.get(key(params.afterpartyId, params.settlementId))
            ?.recipientUserIds?.[
            (paymentStatus === 'PAID' ? 0 : summary.paidCount) + offset + index
          ],
          userId: details.get(key(params.afterpartyId, params.settlementId))?.recipientUserIds?.[
            (paymentStatus === 'PAID' ? 0 : summary.paidCount) + offset + index
          ],
          name: `회원 ${offset + index + 1}`,
          teamName: '1팀',
          position: POSITIONS[(offset + index) % POSITIONS.length],
          paymentStatus,
          isMe: false,
          statusChangedAt: paymentStatus === 'PAID' ? '2026-11-28T00:00:00Z' : null,
        })),
        nextCursor: offset + 20 < count ? String(offset + 20) : null,
      });
    }),
  ];
}
