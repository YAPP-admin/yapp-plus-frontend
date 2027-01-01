/** 작성·수정에서 공유하는 공지 메타데이터 입력과 조건부 제출 항목이다. */
import { useId, type ReactNode } from 'react';
import { revalidateLogic, useForm } from '@tanstack/react-form';
import { Checkbox, Field, RadioGroup, RadioGroupField, TextField, Text } from '@seed-design/react';
import { Check } from 'lucide-react';
import { ActionButton } from '@yapp-plus/ui';
import { noticeJobSchema } from '../model/notice';
import {
  emptyNoticeForm,
  emptySubmission,
  noticeFormSchema,
  validateNoticeForm,
  type NoticeFormValues,
  type NoticeFormContent,
} from '../model/notice-form';
import * as styles from './notice-form.css';
import { NoticeScheduleField } from './notice-schedule-field';

const categories = [
  { value: 'session', label: '세션' },
  { value: 'submission', label: '과제' },
  { value: 'operation', label: '기타' },
] as const;
const audiences = [
  { value: 'all', label: '전체 사용자' },
  { value: 'active', label: '활동회원' },
  { value: 'regular', label: '정회원' },
  { value: 'completed', label: '수료회원' },
] as const;
const submissionFields = [
  {
    name: 'submission.deadline.date',
    label: '마감 날짜',
    type: 'date',
    required: true,
    picker: true,
  },
  {
    name: 'submission.deadline.time',
    label: '마감 시각',
    type: 'time',
    required: true,
    picker: true,
  },
  {
    name: 'submission.method.name',
    label: '제출 방법',
    type: 'text',
    required: true,
    picker: false,
  },
  {
    name: 'submission.method.url',
    label: '제출 주소',
    type: 'text',
    required: true,
    picker: false,
  },
] as const;

type Props = {
  initialValues?: NoticeFormValues;
  children?: ReactNode;
  renderFooter?: (values: NoticeFormValues) => ReactNode;
  submitLabel?: string;
  submitDisabled?: boolean;
  isPending?: boolean;
  error?: string;
  onSubmit?: (content: NoticeFormContent) => void | Promise<void>;
};

/**
 * 제출 시 검증하고 이후 입력이 바뀌면 오류를 갱신합니다.
 * 제출 콜백이 Promise를 반환하면 완료될 때까지 제출 상태를 유지합니다.
 */
export function NoticeForm({
  initialValues = emptyNoticeForm,
  onSubmit,
  children,
  renderFooter,
  submitLabel = '입력 확인',
  submitDisabled = false,
  isPending = false,
  error,
}: Props) {
  const id = useId();
  const form = useForm({
    defaultValues: initialValues,
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: { onDynamic: ({ value }) => validateNoticeForm(value) },
    onSubmit: ({ value }) => onSubmit?.(noticeFormSchema.parse(value)),
  });

  /** 제출 종류 경계를 넘으면 대상·마감·방법을 함께 초기화한다. */
  function changeCategory(category: NoticeFormValues['category']) {
    const previous = form.getFieldValue('category');

    if ((previous === 'submission') !== (category === 'submission')) {
      form.setFieldValue('audience', 'all');
      form.setFieldValue('submission', emptySubmission());
    }
    form.setFieldValue('category', category);
  }

  return (
    <form
      className={styles.form}
      aria-label="공지 입력"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();

        if (!onSubmit || submitDisabled || isPending || form.state.isSubmitting) {
          return;
        }
        void form.handleSubmit();
      }}
    >
      <form.Subscribe selector={(state) => state.isSubmitting || isPending}>
        {(pending) => (
          <fieldset disabled={pending} className={styles.group}>
            <div className={styles.form}>
              <form.Field name="title">
                {(field) => (
                  <NoticeTextInput
                    disabled={pending}
                    name="title"
                    label="제목"
                    value={field.state.value}
                    errors={field.state.meta.errors}
                    onChange={field.handleChange}
                    onBlur={field.handleBlur}
                  />
                )}
              </form.Field>

              <form.Field name="category">
                {(field) => (
                  <NoticeRadioField
                    label="공지 종류"
                    name={`${id}-category`}
                    value={field.state.value}
                    options={categories}
                    disabled={pending}
                    onChange={changeCategory}
                    onBlur={field.handleBlur}
                  />
                )}
              </form.Field>

              <form.Subscribe selector={(state) => state.values.category}>
                {(category) => (
                  <>
                    <form.Field name="audience">
                      {(field) =>
                        category === 'submission' ? (
                          <Field.Root
                            invalid={field.state.meta.errors.length > 0}
                            disabled={pending}
                          >
                            <Field.Label asChild>
                              <span id={`${id}-audience-label`}>제출 대상 (활동회원)</span>
                            </Field.Label>
                            <Checkbox.Group
                              className={styles.choices}
                              aria-labelledby={`${id}-audience-label`}
                            >
                              <NoticeCheckbox
                                label="활동회원 전체"
                                checked={field.state.value === 'all'}
                                disabled={pending}
                                invalid={field.state.meta.errors.length > 0}
                                errorId={
                                  field.state.meta.errors.length
                                    ? `${id}-audience-error`
                                    : undefined
                                }
                                onBlur={field.handleBlur}
                                onChange={(checked) => field.handleChange(checked ? 'all' : [])}
                              />
                              {noticeJobSchema.options.map((job) => (
                                <NoticeCheckbox
                                  key={job}
                                  label={job}
                                  checked={
                                    Array.isArray(field.state.value) &&
                                    field.state.value.includes(job)
                                  }
                                  disabled={pending}
                                  onBlur={field.handleBlur}
                                  onChange={(checked) => {
                                    const jobs = Array.isArray(field.state.value)
                                      ? field.state.value
                                      : [];
                                    field.handleChange(
                                      checked
                                        ? [...jobs, job]
                                        : jobs.filter((value) => value !== job),
                                    );
                                  }}
                                />
                              ))}
                            </Checkbox.Group>
                            <FieldErrors
                              id={`${id}-audience-error`}
                              errors={field.state.meta.errors}
                            />
                          </Field.Root>
                        ) : (
                          <NoticeRadioField
                            label="공지 대상"
                            name={`${id}-audience`}
                            value={
                              typeof field.state.value === 'string' ? field.state.value : 'all'
                            }
                            options={audiences}
                            disabled={pending}
                            onChange={field.handleChange}
                            onBlur={field.handleBlur}
                          />
                        )
                      }
                    </form.Field>

                    {category === 'submission' && (
                      <fieldset className={styles.group}>
                        <div className={styles.form}>
                          {submissionFields.map(({ name, label, type, required, picker }) => (
                            <form.Field key={name} name={name}>
                              {(field) =>
                                picker ? (
                                  <NoticeScheduleField
                                    type={type}
                                    label={label}
                                    value={field.state.value}
                                    required={required}
                                    disabled={pending}
                                    errors={field.state.meta.errors}
                                    onChange={field.handleChange}
                                    onBlur={field.handleBlur}
                                  />
                                ) : (
                                  <NoticeTextInput
                                    disabled={pending}
                                    name={name}
                                    label={label}
                                    type={type}
                                    required={required}
                                    value={field.state.value}
                                    errors={field.state.meta.errors}
                                    onChange={field.handleChange}
                                    onBlur={field.handleBlur}
                                  />
                                )
                              }
                            </form.Field>
                          ))}
                        </div>
                      </fieldset>
                    )}
                  </>
                )}
              </form.Subscribe>
            </div>
          </fieldset>
        )}
      </form.Subscribe>

      {children}

      {onSubmit && (
        <form.Subscribe selector={(state) => state.isSubmitting || isPending}>
          {(pending) => (
            <ActionButton
              type="submit"
              disabled={pending ? true : submitDisabled}
              loading={pending}
            >
              {submitLabel}
            </ActionButton>
          )}
        </form.Subscribe>
      )}

      {error && (
        <Text as="p" role="alert" color="fg.criticalContrast">
          {error}
        </Text>
      )}

      {renderFooter && (
        <form.Subscribe selector={(state) => state.values}>
          {(values) => renderFooter(values)}
        </form.Subscribe>
      )}
    </form>
  );
}

/** 입력과 레이블·오류 설명을 한 묶음으로 연결한다. */
function NoticeTextInput({
  name,
  label,
  type = 'text',
  required = false,
  value,
  errors,
  onChange,
  onBlur,
  disabled,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  disabled: boolean;
  value: string;
  errors: (string | undefined)[];
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  return (
    <Field.Root required={required} invalid={errors.length > 0} disabled={disabled}>
      <Field.Label>{label}</Field.Label>
      <TextField.Root value={value} onValueChange={onChange}>
        <TextField.Input name={name} type={type} required={required} onBlur={onBlur} />
      </TextField.Root>
      <FieldErrors errors={errors} />
    </Field.Root>
  );
}

/** SEED가 입력과 오류 설명의 접근성 연결 및 오류 스타일을 관리한다. */
function FieldErrors({ id, errors }: { id?: string; errors: (string | undefined)[] }) {
  return errors.length ? (
    <Field.ErrorMessage id={id} role="alert">
      {errors.join(' ')}
    </Field.ErrorMessage>
  ) : null;
}

/** 공지의 단일 선택 항목을 SEED 라디오 구성으로 연결한다. */
function NoticeRadioField<T extends string>({
  label,
  name,
  value,
  options,
  disabled,
  onChange,
  onBlur,
}: {
  label: string;
  name: string;
  value: string;
  options: readonly { value: T; label: string }[];
  disabled: boolean;
  onChange: (value: T) => void;
  onBlur: () => void;
}) {
  return (
    <RadioGroupField.Root
      name={name}
      value={value}
      disabled={disabled}
      onValueChange={(nextValue) => {
        const selected = options.find((option) => option.value === nextValue);

        if (selected) {
          onChange(selected.value);
        }
      }}
    >
      <RadioGroupField.Label>{label}</RadioGroupField.Label>
      <RadioGroup.Root className={styles.choices}>
        {options.map((option) => (
          <RadioGroup.Item key={option.value} value={option.value}>
            <RadioGroup.ItemHiddenInput onBlur={onBlur} />
            <RadioGroup.ItemControl>
              <RadioGroup.ItemIndicator />
            </RadioGroup.ItemControl>
            <RadioGroup.ItemLabel>{option.label}</RadioGroup.ItemLabel>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </RadioGroupField.Root>
  );
}

/** 전체·직군 선택에 같은 SEED 체크박스 구조를 사용한다. */
function NoticeCheckbox({
  label,
  checked,
  disabled,
  invalid,
  errorId,
  onChange,
  onBlur,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  invalid?: boolean;
  errorId?: string;
  onChange: (checked: boolean) => void;
  onBlur: () => void;
}) {
  return (
    <Checkbox.Root
      checked={checked}
      disabled={disabled}
      invalid={invalid}
      onCheckedChange={onChange}
    >
      <Checkbox.HiddenInput aria-describedby={errorId} onBlur={onBlur} />
      <Checkbox.Control>
        <Checkbox.Indicator checked={<Check />} />
      </Checkbox.Control>
      <Checkbox.Label>{label}</Checkbox.Label>
    </Checkbox.Root>
  );
}
