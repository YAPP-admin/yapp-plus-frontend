/** 명단·금액·계좌·증빙 초안을 같은 폼에 보관하며, 총액이나 명단 변경 때만 기본 청구액을 계산합니다. */
import type { SettlementProof } from './settlement-proofs';
import { useForm } from '@tanstack/react-form';
import { z } from 'zod';
import {
  zSettlementWriteRequest,
  type SettlementWriteRequest,
  type SettlementPhotoResponse,
} from '@yapp-plus/api/generated';
import { calculateSettlementShare } from '@/features/settlement';

/** 편집 중에는 빈 문자열을 허용하고, 필드 검증 시 양의 안전한 정수만 통과시킵니다. */
export const settlementAmountSchema = z
  .string()
  .trim()
  .regex(/^\d+$/, '원 단위 숫자를 입력해 주세요.')
  .refine(
    (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0,
    '0원보다 큰 정수 금액을 입력해 주세요.',
  );

/** 은행 미선택은 빈 문자열이며, 선택한 값은 생성 API의 은행 코드 그대로 보관합니다. */
export type SettlementBank = SettlementWriteRequest['bank'];

/** 계좌번호를 숫자로 변환하지 않아 앞자리 0과 하이픈을 보존합니다. */
export const settlementAccountNumberSchema = z
  .string()
  .trim()
  .min(1, '계좌번호를 입력해 주세요.')
  .max(50, '계좌번호는 50자 이내로 입력해 주세요.')
  .regex(/^[0-9-]+$/, '계좌번호는 숫자와 하이픈만 입력해 주세요.');

/** 서버의 길이 기준인 코드포인트로 계산합니다. 실제 계좌 소유 여부는 검증하지 않습니다. */
export const settlementAccountHolderSchema = z
  .string()
  .trim()
  .min(1, '예금주를 입력해 주세요.')
  .refine((value) => Array.from(value).length <= 100, '예금주는 100자 이내로 입력해 주세요.');

/** 제출 직전 전체 필드를 검사합니다. 숫자 변환은 이 검증을 통과한 값에만 적용합니다. */
export const settlementSubmitSchema = z.object({
  bank: zSettlementWriteRequest.shape.bank,
  accountNumber: settlementAccountNumberSchema,
  accountHolder: settlementAccountHolderSchema,
  totalAmount: settlementAmountSchema,
  chargeAmount: settlementAmountSchema,
  recipientUserIds: z
    .array(z.number().int().positive().max(Number.MAX_SAFE_INTEGER))
    .min(1, '본인 외에 한 명 이상 선택해 주세요.')
    .refine((ids) => new Set(ids).size === ids.length, '중복된 대상이 있어요.'),
});

/** 검증된 폼 값과 파일을 서버 저장 단계에 넘깁니다. */
export type SettlementSubmission = z.infer<typeof settlementSubmitSchema> & {
  proofs: SettlementProof[];
  savedProofs: (SettlementPhotoResponse & { imageId: number })[];
};

/** 입력 step 왕복은 같은 폼을 유지하고 제출 중 중복 실행은 TanStack Form이 차단합니다. */
export function useSettlementForm(
  onSubmit?: (values: SettlementSubmission) => Promise<void>,
  initial?: SettlementSubmission,
) {
  const recipientUserIds: number[] = [];
  const proofs: SettlementProof[] = [];
  const account: { bank: SettlementBank | ''; accountNumber: string; accountHolder: string } = {
    bank: '',
    accountNumber: '',
    accountHolder: '',
  };
  const form = useForm({
    validators: {
      onSubmit: ({ value }) =>
        settlementSubmitSchema.safeParse(value).success
          ? undefined
          : '은행·계좌·예금주와 금액을 확인해 주세요.',
    },
    onSubmit: async ({ value }) => {
      const values = settlementSubmitSchema.parse(value);
      await onSubmit?.({ ...values, proofs: value.proofs, savedProofs: value.savedProofs });
    },
    defaultValues: {
      recipientUserIds,
      proofs,
      totalAmount: '',
      chargeAmount: '0',
      showDecimal: false,
      ...account,
      savedProofs: [] as SettlementSubmission['savedProofs'],
      ...initial,
    },
  });

  function recalculateCharge(totalAmount: string, recipientCount: number) {
    const parsed = settlementAmountSchema.safeParse(totalAmount);
    form.setFieldValue(
      'chargeAmount',
      parsed.success
        ? String(calculateSettlementShare(Number(parsed.data), recipientCount + 1).chargeAmount)
        : '0',
    );
  }

  function changeTotalAmount(value: string) {
    const previous = form.state.values;
    form.setFieldValue('totalAmount', value);

    // 앞자리 0 등 표시만 달라졌다면 직접 수정한 청구액을 보존합니다.
    if (Number(previous.totalAmount) !== Number(value)) {
      recalculateCharge(value, previous.recipientUserIds.length);
    }
  }

  function changeRecipients(ids: number[]) {
    const previous = form.state.values;
    form.setFieldValue('recipientUserIds', ids);

    // 명단 화면을 왕복하거나 순서만 바뀐 경우에는 수동 금액을 덮어쓰지 않습니다.
    const unchanged =
      previous.recipientUserIds.length === ids.length &&
      ids.every((id) => previous.recipientUserIds.includes(id));

    if (!unchanged) {
      recalculateCharge(previous.totalAmount, ids.length);
    }
  }

  return { form, changeTotalAmount, changeRecipients };
}

/** 금액 화면은 폼을 새로 만들지 않고 상위 등록 화면이 소유한 인스턴스를 전달받습니다. */
export type SettlementForm = ReturnType<typeof useSettlementForm>;
