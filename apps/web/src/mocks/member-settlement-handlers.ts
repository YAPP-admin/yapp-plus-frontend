/** 개발 브라우저와 테스트에서만 사진 업로드·정산 등록 후 재조회를 재현합니다. 서버 데이터는 변경하지 않습니다. */
import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import { createMswHandlers } from '@yapp-plus/api/generated/msw';
import { fakeSettlementPersonResponse } from '@yapp-plus/api/generated/faker';
import { zSettlementWriteRequest, type SettlementDetailResponse } from '@yapp-plus/api/generated';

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
  const settlements: (z.infer<typeof REQUEST> & {
    settlementId: number;
    afterpartyId: number;
    revision: number;
  })[] = [];
  const images = new Map<number, Blob>();

  // 기존 고정 송금·수금 시나리오의 ID와 겹치지 않게 합니다.
  let settlementId = 1000;
  let imageId = 0;
  const findSettlement = (afterpartyId: unknown, id: unknown) =>
    settlements.find(
      (item) => item.afterpartyId === Number(afterpartyId) && item.settlementId === Number(id),
    );
  const detailResponse = (settlement: (typeof settlements)[number]): SettlementDetailResponse => ({
    ...settlement,
    creatorUserId: 1,
    creatorName: '김야뿌',
    isMe: true,
    myAmount: 0,
    paymentStatus: null,
    statusChangedAt: null,
    participantCount: settlement.recipientUserIds.length + 1,
    debtorCount: settlement.recipientUserIds.length,
    paidCount: 0,
    photos: settlement.imageIds.map((id) => ({
      imageId: id,
      readUrl: images.has(id) ? `${baseUrl}/__development/settlement-images/${id}` : null,
      expiresAt: null,
      retentionExpiresAt: null,
    })),
  });

  return [
    factory.pick.presign2(async ({ request }) => {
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
    http.put(`${baseUrl}/__development/settlement-images/:id`, async ({ params, request }) => {
      images.set(Number(params.id), await request.blob());

      return new HttpResponse(null, { status: 200 });
    }),
    http.get(`${baseUrl}/__development/settlement-images/:id`, ({ params }) => {
      const image = images.get(Number(params.id));

      return image
        ? new HttpResponse(image, { headers: { 'Content-Type': image.type } })
        : new HttpResponse(null, { status: 404 });
    }),
    factory.pick.create3(async ({ request, params }) => {
      const parsed = REQUEST.safeParse(await request.json());

      if (!parsed.success) {
        return new HttpResponse(null, { status: 400 });
      }
      const settlement = {
        ...parsed.data,
        settlementId: ++settlementId,
        revision: 1,
        afterpartyId: Number(params.afterpartyId),
      };
      settlements.unshift(settlement);

      return HttpResponse.json(
        {
          settlementId: settlement.settlementId,
          isMe: true,
          myAmount: 0,
          paymentStatus: null,
          statusChangedAt: null,
        },
        { status: 201 },
      );
    }),
    factory.pick.detail1(({ params }) => {
      const settlement = findSettlement(params.afterpartyId, params.settlementId);

      return settlement ? HttpResponse.json(detailResponse(settlement)) : undefined;
    }),
    factory.pick.update(async ({ params, request }) => {
      const settlement = findSettlement(params.afterpartyId, params.settlementId);

      if (!settlement) {
        return undefined;
      }
      const parsed = REQUEST.extend({ expectedRevision: z.number().int().nonnegative() }).safeParse(
        await request.json(),
      );

      if (!parsed.success) {
        return new HttpResponse(null, { status: 400 });
      }

      if (parsed.data.expectedRevision !== settlement.revision) {
        return HttpResponse.json({ code: 'SETTLEMENT_REVISION_CONFLICT' }, { status: 409 });
      }
      const { expectedRevision, ...input } = parsed.data;
      Object.assign(settlement, input, { revision: expectedRevision + 1 });

      return HttpResponse.json(detailResponse(settlement));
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
