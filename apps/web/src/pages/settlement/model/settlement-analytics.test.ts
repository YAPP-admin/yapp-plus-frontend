/** COM-02 정산 원문은 로컬에서만 비교하고 허용한 집계와 필드명만 전송하는지 검증합니다. */
import type { SettlementWriteRequest } from '@yapp-plus/api/generated';
import { expect, it } from 'vitest';
import {
  createSettlementAbandonedEvent,
  createSettlementProofUploadFailedEvent,
  createSettlementRosterConfirmedEvent,
  createSettlementStartedEvent,
  createSettlementSubmitFailedEvent,
  getSettlementSavedEvent,
} from './settlement-analytics';

const ORIGINAL: SettlementWriteRequest = {
  bank: 'TOSS',
  accountNumber: '0001',
  accountHolder: '테스트',
  totalAmount: 1000,
  perPersonAmount: 333,
  recipientUserIds: [12, 13],
  imageIds: [21, 22],
};

it('수정 시작에만 정산 ID를 포함하고 명단 확인과 이탈에는 집계와 단계만 추가한다', () => {
  expect(createSettlementStartedEvent({ diningId: 3, isEdit: false })).toStrictEqual({
    name: 'settlement_create_started',
    properties: { dining_id: '3' },
  });
  expect(
    createSettlementStartedEvent({ diningId: 3, isEdit: true, settlementId: 7 }),
  ).toStrictEqual({
    name: 'settlement_edit_started',
    properties: { dining_id: '3', settlement_id: '7' },
  });
  expect(createSettlementRosterConfirmedEvent(3, true, 2)).toStrictEqual({
    name: 'settlement_roster_confirmed',
    properties: { dining_id: '3', is_edit: true, participant_count: 3 },
  });
  expect(createSettlementAbandonedEvent(3, false, 'amount')).toStrictEqual({
    name: 'settlement_create_abandoned',
    properties: { dining_id: '3', is_edit: false, step: 'amount' },
  });
});

it('증빙 실패에만 사진 수를 포함하고 분류할 수 없는 저장 오류의 원문은 제외한다', () => {
  expect(createSettlementProofUploadFailedEvent(3, false, 2, 'presign_failed')).toStrictEqual({
    name: 'settlement_proof_upload_failed',
    properties: { dining_id: '3', is_edit: false, photo_count: 2, error_type: 'presign_failed' },
  });
  expect(createSettlementSubmitFailedEvent(3, true, new Error('오류 원문'))).toStrictEqual({
    name: 'settlement_submit_failed',
    properties: { dining_id: '3', is_edit: true, error_type: 'unknown' },
  });
});

it.each([333, 334])('생성 청구액 %i원을 정산자 포함 기본 청구액과 비교한다', (amount) => {
  expect(
    getSettlementSavedEvent(3, 7, { ...ORIGINAL, perPersonAmount: amount }, false),
  ).toStrictEqual({
    name: 'settlement_created',
    properties: {
      settlement_id: '7',
      dining_id: '3',
      participant_count: 3,
      per_person_amount: amount,
      is_amount_edited: amount !== 333,
      proof_photo_count: 2,
    },
  });
});

it('수정된 값 대신 고정 순서의 필드명만 보내고 같은 인원의 교체도 구분한다', () => {
  const changed: SettlementWriteRequest = {
    bank: 'HANA',
    accountNumber: '0002',
    accountHolder: '변경',
    totalAmount: 1200,
    perPersonAmount: 400,
    recipientUserIds: [12, 14],
    imageIds: [21, 23],
  };
  expect(getSettlementSavedEvent(3, 7, changed, true, ORIGINAL)).toStrictEqual({
    name: 'settlement_edited',
    properties: {
      settlement_id: '7',
      edited_fields:
        'bank,accountNumber,accountHolder,totalAmount,perPersonAmount,recipientUserIds,imageIds',
    },
  });
});

it('명단·증빙의 순서만 바뀌면 변경 없음으로 기록하고 원본이 없으면 비교를 생략한다', () => {
  const reordered = { ...ORIGINAL, recipientUserIds: [13, 12], imageIds: [22, 21] };
  expect(getSettlementSavedEvent(3, 7, reordered, true, ORIGINAL)).toStrictEqual({
    name: 'settlement_edited',
    properties: { settlement_id: '7', edited_fields: '' },
  });
  expect(getSettlementSavedEvent(3, 7, reordered, true)).toStrictEqual({
    name: 'settlement_edited',
    properties: { settlement_id: '7' },
  });
});
