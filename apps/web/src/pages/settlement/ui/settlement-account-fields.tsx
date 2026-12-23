/** 받을 계좌를 등록 폼에 연결합니다. 은행 시트나 명단 왕복으로 값이 초기화되지 않습니다. */
import { HStack, VStack } from '@seed-design/react';
import { Text, TextField, TextFieldInput } from '@yapp-plus/ui';
import {
  settlementAccountHolderSchema,
  settlementAccountNumberSchema,
  type SettlementForm,
} from '../model/settlement-form';
import { SettlementBankSheet } from './settlement-bank-sheet';
import * as styles from './settlement-account-fields.css';

/** 앞자리 0·하이픈을 보존하며, 오류는 처음 blur 이후에만 표시합니다. */
export function SettlementAccountFields({
  draft,
  disabled = false,
}: {
  draft: SettlementForm;
  disabled?: boolean;
}) {
  const { form } = draft;

  return (
    <VStack asChild gap="x2" minWidth="0" p="0" m="0">
      <fieldset disabled={disabled} className={styles.section}>
        <legend className={styles.legend}>받을 계좌</legend>
        <HStack align="flex-start" gap="x2">
          <form.Field name="bank">
            {(field) => (
              <SettlementBankSheet value={field.state.value} onChange={field.handleChange} />
            )}
          </form.Field>
          <form.Field name="accountNumber" validators={{ onChange: settlementAccountNumberSchema }}>
            {(field) => (
              <TextField
                value={field.state.value}
                className={styles.number}
                onValueChange={({ value }) => field.handleChange(value)}
                invalid={field.state.meta.isBlurred && field.state.meta.errors.length > 0}
                errorMessage={
                  field.state.meta.isBlurred ? field.state.meta.errors[0]?.message : undefined
                }
              >
                <TextFieldInput
                  aria-label="계좌번호"
                  name={field.name}
                  inputMode="text"
                  placeholder="계좌번호"
                  onBlur={() => {
                    field.handleBlur();
                    void field.validate('change');
                  }}
                />
              </TextField>
            )}
          </form.Field>
        </HStack>
        <form.Field name="accountHolder" validators={{ onChange: settlementAccountHolderSchema }}>
          {(field) => (
            <TextField
              value={field.state.value}
              onValueChange={({ value }) => field.handleChange(value)}
              invalid={field.state.meta.isBlurred && field.state.meta.errors.length > 0}
              errorMessage={
                field.state.meta.isBlurred ? field.state.meta.errors[0]?.message : undefined
              }
            >
              <TextFieldInput
                aria-label="예금주"
                name={field.name}
                placeholder="예금주"
                onBlur={() => {
                  field.handleBlur();
                  void field.validate('change');
                }}
              />
            </TextField>
          )}
        </form.Field>
        <Text textStyle="t3Regular" color="fg.neutralSubtle">
          정산받는 사람에게 은행, 계좌번호, 예금주가 그대로 보여요.
        </Text>
      </fieldset>
    </VStack>
  );
}
