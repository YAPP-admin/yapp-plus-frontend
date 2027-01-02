/** 금액 입력·검증·계산 결과를 표시합니다. 명단 왕복과 폼 수명은 상위 등록 화면이 소유합니다. */
import { Checkbox, HStack, VStack } from '@seed-design/react';
import { IconCheckmarkLine, IconChevronRightLine } from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Text, TextField, TextFieldInput } from '@yapp-plus/ui';
import { calculateSettlementShare } from '@/features/settlement';
import type { usePhotoPicker } from '@/shared/lib/use-photo-picker';
import { settlementAmountSchema, type SettlementForm } from '../model/settlement-form';
import { SettlementProofs } from './settlement-proofs';
import { SettlementAccountFields } from './settlement-account-fields';
import * as styles from './settlement-form.css';

/** 금액·계좌·사진을 편집하고 제출은 상위 폼에 위임합니다. 소수 표시가 청구액을 바꾸지는 않습니다. */
export function SettlementFormFields({
  draft,
  memberNames,
  memberCount = memberNames.length,
  onEditRoster,
  formId,
  disabled = false,
  photo,
  financialLocked = false,
}: {
  financialLocked?: boolean;
  formId?: string;
  disabled?: boolean;
  photo: ReturnType<typeof usePhotoPicker>;
  draft: SettlementForm;
  memberNames: readonly string[];
  memberCount?: number;
  onEditRoster: () => void;
}) {
  const { form, changeTotalAmount } = draft;

  return (
    <VStack gap="x7" pt="x3_5" px="x4" pb="x4" asChild>
      <form
        id={formId}
        inert={disabled}
        aria-label="정산 금액 입력"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();

          if (!photo.isPending) {
            void form.handleSubmit();
          }
        }}
      >
        <ActionButton
          variant="neutralWeak"
          type="button"
          className={styles.summary}
          style={{ height: 'auto', padding: '14px 16px' }}
          disabled={financialLocked}
          onClick={onEditRoster}
        >
          <VStack gap="x1" flexGrow={1} minWidth="0">
            <Text textStyle="t5Bold">정산할 사람 {memberCount}명</Text>
            <HStack gap="x1_5" align="center">
              <img
                className={styles.characters}
                src="/images/settlement/roster-characters.png"
                alt=""
                width={50}
                height={20}
              />
              <Text textStyle="t4Regular" color="fg.neutralSubtle">
                {memberNames.slice(0, 3).join(', ')}
                {memberCount > Math.min(3, memberNames.length)
                  ? ` 외 ${memberCount - Math.min(3, memberNames.length)}명`
                  : ''}
              </Text>
            </HStack>
          </VStack>
          {!financialLocked && <IconChevronRightLine width={16} height={16} aria-hidden="true" />}
        </ActionButton>

        <form.Field name="totalAmount" validators={{ onChange: settlementAmountSchema }}>
          {(field) => (
            <TextField
              disabled={financialLocked}
              label="총 금액"
              suffix="원"
              labelWeight="bold"
              value={field.state.value}
              onValueChange={({ value }) => changeTotalAmount(value)}
              invalid={field.state.meta.isBlurred && field.state.meta.errors.length > 0}
              errorMessage={
                field.state.meta.isBlurred ? field.state.meta.errors[0]?.message : undefined
              }
            >
              <TextFieldInput
                name={field.name}
                inputMode="numeric"
                placeholder="금액을 입력해 주세요"
                onBlur={() => {
                  field.handleBlur();
                  void field.validate('change');
                }}
              />
            </TextField>
          )}
        </form.Field>

        <form.Field name="proofs">
          {(field) => (
            <form.Field name="savedProofs">
              {(saved) => (
                <SettlementProofs
                  value={field.state.value}
                  onChange={field.handleChange}
                  photo={photo}
                  savedProofs={saved.state.value}
                  onSavedProofsChange={saved.handleChange}
                />
              )}
            </form.Field>
          )}
        </form.Field>
        <SettlementAccountFields draft={draft} disabled={financialLocked} />

        <VStack as="section" gap="x2" aria-label="1인 금액 계산">
          <form.Field name="chargeAmount" validators={{ onChange: settlementAmountSchema }}>
            {(field) => (
              <TextField
                disabled={financialLocked}
                label="1인 당 금액"
                labelWeight="bold"
                value={field.state.value}
                suffix="원"
                onValueChange={({ value }) => field.handleChange(value)}
                invalid={field.state.meta.isBlurred && field.state.meta.errors.length > 0}
                errorMessage={
                  field.state.meta.isBlurred ? field.state.meta.errors[0]?.message : undefined
                }
              >
                <TextFieldInput
                  name={field.name}
                  inputMode="numeric"
                  onBlur={() => {
                    field.handleBlur();
                    void field.validate('change');
                  }}
                />
              </TextField>
            )}
          </form.Field>

          <form.Subscribe selector={(state) => state.values}>
            {(values) => {
              const valid = settlementAmountSchema.safeParse(values.totalAmount);
              const share = calculateSettlementShare(
                valid.success ? Number(valid.data) : 0,
                values.recipientUserIds.length + 1,
              );

              return (
                <HStack
                  justify="space-between"
                  flexWrap="wrap"
                  gap="x2"
                  py="x3_5"
                  px="x4"
                  borderRadius="r3"
                  bg="bg.neutralWeak"
                >
                  <Text textStyle="t4Regular" color="fg.neutralSubtle">
                    총 금액 ÷ 선택 인원
                  </Text>
                  <Text textStyle="t6Bold">
                    {values.showDecimal
                      ? share.decimalAmount
                      : share.chargeAmount.toLocaleString('ko-KR')}
                    원
                  </Text>
                </HStack>
              );
            }}
          </form.Subscribe>

          <form.Field name="showDecimal">
            {(field) => (
              <Checkbox.Root
                tone="neutral"
                checked={field.state.value}
                onCheckedChange={field.handleChange}
              >
                <Checkbox.HiddenInput />
                <Checkbox.Control>
                  <Checkbox.Indicator checked={<IconCheckmarkLine width={16} height={16} />} />
                </Checkbox.Control>
                <Checkbox.Label>
                  <Text textStyle="t4Regular" color="fg.neutralSubtle">
                    소수점 포함 금액보기
                  </Text>
                </Checkbox.Label>
              </Checkbox.Root>
            )}
          </form.Field>
        </VStack>
      </form>
    </VStack>
  );
}
