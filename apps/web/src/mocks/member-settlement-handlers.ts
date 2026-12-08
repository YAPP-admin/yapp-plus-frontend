/** 개발 브라우저와 테스트에서만 사진 업로드·정산 등록 후 재조회를 재현합니다. 서버 데이터는 변경하지 않습니다. */
import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import { createMswHandlers } from '@yapp-plus/api/generated/msw';
import { fakeSettlementPersonResponse } from '@yapp-plus/api/generated/faker';
import { zSettlementWriteRequest } from '@yapp-plus/api/generated';

const REQUEST = z.object({
  bank: zSettlementWriteRequest.shape.bank,
  accountNumber: z.string(),
  accountHolder: z.string(),
  totalAmount: z.number(),
  perPersonAmount: z.number(),
  recipientUserIds: z.array(z.number()),
  imageIds: z.array(z.number()),
});
/** 핸들러 인스턴스가 목업 저장소를 소유하므로 테스트마다 초기화할 수 있습니다. */
export function createMemberSettlementHandlers(baseUrl: string) {
  const factory = createMswHandlers({ baseUrl });
  const settlements: (z.infer<typeof REQUEST> & { settlementId: number; afterpartyId: number })[] =
    [];
  let imageId = 0;
  return [
    factory.pick.presign1(async ({ request }) => {
      const input = z
        .object({ contentType: z.string(), checksumSha256: z.string() })
        .parse(await request.json());
      imageId += 1;
      return HttpResponse.json({
        imageId,
        uploadUrl: `${baseUrl}/__development/settlement-images/${imageId}`,
        signedHeaders: {
          'Content-Type': input.contentType,
          'x-amz-checksum-sha256': input.checksumSha256,
        },
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
      });
    }),
    http.put(
      `${baseUrl}/__development/settlement-images/:id`,
      () => new HttpResponse(null, { status: 200 }),
    ),
    factory.pick.create(async ({ request, params }) => {
      const parsed = REQUEST.safeParse(await request.json());
      if (!parsed.success) {
        return new HttpResponse(null, { status: 400 });
      }
      const settlement = {
        ...parsed.data,
        settlementId: settlements.length + 1,
        afterpartyId: Number(params.afterpartyId),
      };
      settlements.unshift(settlement);
      return HttpResponse.json(
        {
          settlementId: settlement.settlementId,
          isMe: true,
          paymentStatus: null,
          statusChangedAt: null,
        },
        { status: 201 },
      );
    }),
    factory.pick.list(({ params }) =>
      HttpResponse.json({
        items: settlements
          .filter((item) => item.afterpartyId === Number(params.afterpartyId))
          .map((item) => ({
            settlementId: item.settlementId,
            afterpartyId: item.afterpartyId,
            creatorUserId: 1,
            creatorName: '김야뿌',
            participantCount: item.recipientUserIds.length + 1,
            myAmount: 0,
            isMe: true,
            paymentStatus: null,
            bank: null,
            accountNumber: null,
            accountHolder: null,
          })),
        nextCursor: null,
      }),
    ),
    factory.pick.recipients(({ params, request }) => {
      const settlement = settlements.find(
        (item) =>
          item.settlementId === Number(params.settlementId) &&
          item.afterpartyId === Number(params.afterpartyId),
      );
      if (!settlement) {
        return new HttpResponse(null, { status: 404 });
      }
      const query = new URL(request.url).searchParams;
      const recipientUserIds =
        query.get('paymentStatus') === 'UNPAID' ? settlement.recipientUserIds : [];
      const offset = Number(query.get('cursor') ?? 0);
      return HttpResponse.json({
        afterpartyId: settlement.afterpartyId,
        settlementId: settlement.settlementId,
        items: recipientUserIds.slice(offset, offset + 20).map((recipientId) => ({
          ...fakeSettlementPersonResponse({ includeOptional: false }),
          recipientId,
          userId: recipientId,
          name: `회원 ${recipientId}`,
          teamName: null,
          paymentStatus: 'UNPAID',
          statusChangedAt: null,
          isMe: false,
        })),
        nextCursor: offset + 20 < recipientUserIds.length ? String(offset + 20) : null,
      });
    }),
    factory.pick.summary(({ params }) => {
      const settlement = settlements.find(
        (item) =>
          item.settlementId === Number(params.settlementId) &&
          item.afterpartyId === Number(params.afterpartyId),
      );
      return settlement
        ? HttpResponse.json({
            settlementId: settlement.settlementId,
            perPersonAmount: settlement.perPersonAmount,
            debtorCount: settlement.recipientUserIds.length,
            paidCount: 0,
            expectedReceivableAmount:
              settlement.perPersonAmount * settlement.recipientUserIds.length,
          })
        : new HttpResponse(null, { status: 404 });
    }),
  ];
}
