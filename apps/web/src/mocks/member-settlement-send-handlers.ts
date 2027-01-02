/** 개발·테스트의 회식 1번 송금 사례입니다. 생성 API와 같은 조회·변경 경로를 사용하며 실제 송금은 하지 않습니다. */
import { HttpResponse } from 'msw';
import { createMswHandlers } from '@yapp-plus/api/generated/msw';
import { fakeSettlementDetailResponse } from '@yapp-plus/api/generated/faker';
import { zSettlementPaymentRequest } from '@yapp-plus/api/generated';

/** 핸들러 생성 시 초기화하며 다른 회식은 기존 핸들러가 처리합니다. */
export function createMemberSettlementSendHandlers(baseUrl: string) {
  const factory = createMswHandlers({ baseUrl });
  const entries = [34000, 16000].map((amount, index) => ({
    ...fakeSettlementDetailResponse({ includeOptional: false }),
    participantCount: 3,
    debtorCount: 2,
    paidCount: 0,
    revision: 1,
    recipientIds: [1, 4],
    settlementId: index + 1,
    afterpartyId: 1,
    creatorUserId: index + 2,
    creatorName: index === 0 ? '이야뿌' : '최야뿌',
    myAmount: amount,
    perPersonAmount: amount,
    totalAmount: amount * 3,
    bank: 'TOSS' as const,
    accountNumber: '1000-1234-5678',
    accountHolder: index === 0 ? '이야뿌' : '최야뿌',
    isMe: false,
    paymentStatus: 'UNPAID' as 'UNPAID' | 'PAID',
    statusChangedAt: null as string | null,
    photos:
      index === 0 ? [{ imageId: 1, readUrl: null, expiresAt: null, retentionExpiresAt: null }] : [],
  }));

  return [
    factory.pick.list(({ params }) => {
      if (Number(params.afterpartyId) !== 1) {
        return undefined;
      }

      return HttpResponse.json({ items: entries, nextCursor: null });
    }),
    factory.pick.detail1(({ params }) => {
      if (Number(params.afterpartyId) !== 1) {
        return undefined;
      }
      const entry = entries.find((item) => item.settlementId === Number(params.settlementId));

      return entry ? HttpResponse.json(entry) : new HttpResponse(null, { status: 404 });
    }),
    factory.pick.payment(async ({ params, request }) => {
      if (Number(params.afterpartyId) !== 1) {
        return undefined;
      }
      const entry = entries.find((item) => item.settlementId === Number(params.settlementId));

      if (!entry) {
        return new HttpResponse(null, { status: 404 });
      }
      entry.paymentStatus = zSettlementPaymentRequest.parse(await request.json()).paymentStatus;
      entry.statusChangedAt = new Date().toISOString();

      return HttpResponse.json({
        settlementId: entry.settlementId,
        recipientId: 1,
        paymentStatus: entry.paymentStatus,
        statusChangedAt: entry.statusChangedAt,
      });
    }),
  ];
}
