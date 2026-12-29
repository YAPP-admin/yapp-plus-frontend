/** 소모임 만들기 입력 모달입니다. 입력을 검사한 뒤 대표 이미지를 올리고 소모임을 저장합니다. */
import { useRef, useState } from 'react';
import { Dialog, Portal } from '@seed-design/react';
import { revalidateLogic, useForm, useStore } from '@tanstack/react-form';
import type { AdminGenerationListItemResponse } from '@yapp-plus/api/generated';
import {
  ActionButton,
  Snackbar,
  TextField,
  TextFieldInput,
  TextFieldTextarea,
  useSnackbarAdapter,
} from '@yapp-plus/ui';
import { X } from 'lucide-react';
import { GATHERING_MEMBER_CATEGORY_LABELS } from '~/features/gathering';
import { SessionScheduleField } from '~/pages/sessions/ui/session-schedule-field';
import { gatheringFormDefaults, gatheringFormSchema } from '../model/gathering-form';
import { getCreateErrorMessage, useCreateGathering } from '../model/use-create-gathering';
import { useGatheringTarget } from '../model/use-gathering-target';
import * as styles from './gathering-create-dialog.css';
import {
  GatheringImageField,
  GatheringMemberField,
  GatheringMultiSelect,
} from './gathering-create-fields';

const CATEGORY_OPTIONS = Object.entries(GATHERING_MEMBER_CATEGORY_LABELS).map(([value, label]) => ({
  value,
  label,
}));

/** 닫으면 입력을 버립니다. 고를 수 있는 기수는 사이드바가 이미 조회한 목록을 받습니다. */
export function GatheringCreateDialog({
  generations,
  currentGenerationId,
  onClose,
}: {
  generations: readonly AdminGenerationListItemResponse[];
  currentGenerationId: number;
  onClose: () => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [failureMessage, setFailureMessage] = useState<string>();
  const snackbar = useSnackbarAdapter();
  const createGathering = useCreateGathering();
  const form = useForm({
    defaultValues: gatheringFormDefaults(currentGenerationId),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: gatheringFormSchema },
    onSubmit: async ({ value }) => {
      if (endDateError || membersError) {
        focusFirstError();

        return;
      }

      // 참여 대상을 바꾼 직후에는 고른 멤버가 대상에 맞는지 아직 알 수 없습니다.
      if (target.isPending || target.isError) {
        setFailureMessage('참여 대상 회원을 확인하지 못했어요. 잠시 후 다시 저장해 주세요.');

        return;
      }

      try {
        await createGathering(gatheringFormSchema.parse(value));
      } catch (error) {
        setFailureMessage(getCreateErrorMessage(error));

        return;
      }

      onClose();
      snackbar.create({
        render: () => <Snackbar variant="positive" message="소모임을 만들었어요." />,
      });
    },
    onSubmitInvalid: focusFirstError,
  });
  const { generationIds, memberCategories, members, endDate } = useStore(
    form.store,
    ({ values }) => values,
  );
  const isSubmitting = useStore(form.store, (state) => state.isSubmitting);
  const target = useGatheringTarget(generationIds, memberCategories);
  const endDateError =
    target.endLimit && endDate > target.endLimit.date
      ? `${target.endLimit.name} 활동 종료일(${target.endLimit.date})까지 고를 수 있어요.`
      : undefined;
  const outsiders =
    target.isPending || target.isError
      ? []
      : members.filter(({ id }) => !target.members.some((member) => member.id === id));
  const membersError =
    outsiders.length > 0
      ? `참여 대상이 아닌 멤버를 빼 주세요: ${outsiders.map(({ name }) => name).join(', ')}`
      : undefined;
  const source = { isPending: target.isPending, isError: target.isError, onRetry: target.retry };

  function focusFirstError() {
    // 오류 상태가 화면에 반영된 뒤 이동합니다. 날짜 버튼은 aria-invalid 대신 data-invalid를 씁니다.
    requestAnimationFrame(() => {
      formRef.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"], button[data-invalid]')
        ?.focus();
    });
  }

  return (
    <Dialog.Root
      open
      closeOnInteractOutside={false}
      closeOnEscape={!isSubmitting}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) {
          onClose();
        }
      }}
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content className={styles.dialog} aria-describedby={undefined}>
            <Dialog.Header>
              <Dialog.Title>소모임 만들기</Dialog.Title>
              <Dialog.CloseButton aria-label="닫기" disabled={isSubmitting}>
                <X size={20} aria-hidden="true" />
              </Dialog.CloseButton>
            </Dialog.Header>
            <form
              ref={formRef}
              className={styles.form}
              aria-label="소모임 입력"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                setFailureMessage(undefined);
                void form.handleSubmit();
              }}
            >
              <Dialog.Body className={styles.body} inert={isSubmitting}>
                <form.Field name="title">
                  {(field) => (
                    <TextField
                      label="소모임 이름"
                      indicator="최대 30자"
                      required
                      showRequiredIndicator
                      invalid={field.state.meta.errors.length > 0}
                      errorMessage={getErrorMessage(field.state.meta.errors)}
                      value={field.state.value}
                      onValueChange={({ value }) => field.handleChange(value)}
                    >
                      <TextFieldInput
                        name="title"
                        autoComplete="off"
                        placeholder="예) iOS 아키텍처 소모임"
                      />
                    </TextField>
                  )}
                </form.Field>
                <form.Field name="description">
                  {(field) => (
                    <TextField
                      label="소개"
                      value={field.state.value}
                      onValueChange={({ value }) => field.handleChange(value)}
                    >
                      <TextFieldTextarea
                        name="description"
                        className={styles.description}
                        placeholder="어떤 활동을 하는지 적어 주세요"
                      />
                    </TextField>
                  )}
                </form.Field>
                <form.Field name="image">
                  {(field) => (
                    <GatheringImageField
                      error={getErrorMessage(field.state.meta.errors)}
                      onChange={field.handleChange}
                    />
                  )}
                </form.Field>

                <div className={styles.columns}>
                  <form.Field name="startDate">
                    {(field) => (
                      <SessionScheduleField
                        type="date"
                        label="활동 시작"
                        required
                        disabled={false}
                        value={field.state.value}
                        error={getErrorMessage(field.state.meta.errors)}
                        onChange={field.handleChange}
                        onBlur={field.handleBlur}
                      />
                    )}
                  </form.Field>
                  <form.Field name="endDate">
                    {(field) => (
                      <SessionScheduleField
                        type="date"
                        label="활동 종료"
                        required
                        disabled={false}
                        value={field.state.value}
                        error={getErrorMessage(field.state.meta.errors) ?? endDateError}
                        onChange={field.handleChange}
                        onBlur={field.handleBlur}
                      />
                    )}
                  </form.Field>
                  <div>
                    <p className={styles.label}>인증 규칙</p>
                    <p className={styles.help}>
                      주 1회 · 월~일 · 멤버 중 한 명이 사진을 올리면 그 주 완료
                    </p>
                  </div>
                  <form.Field name="openChatUrl">
                    {(field) => (
                      <TextField
                        label="카카오톡 오픈채팅"
                        description="모임 소통은 카카오톡에서 해요"
                        invalid={field.state.meta.errors.length > 0}
                        errorMessage={getErrorMessage(field.state.meta.errors)}
                        value={field.state.value}
                        onValueChange={({ value }) => field.handleChange(value.trim())}
                      >
                        <TextFieldInput
                          type="url"
                          name="openChatUrl"
                          autoComplete="off"
                          placeholder="https://open.kakao.com/…"
                        />
                      </TextField>
                    )}
                  </form.Field>
                </div>

                <fieldset className={styles.target}>
                  <legend className={styles.legend}>
                    참여 대상<span className={styles.required}>*</span>{' '}
                    <span className={styles.help}>모든 조건을 만족하는 회원만 대상이에요</span>
                  </legend>
                  <div className={styles.columns}>
                    <form.Field name="generationIds">
                      {(field) => (
                        <GatheringMultiSelect
                          label="기수"
                          values={field.state.value}
                          options={generations.map(({ generationId, generationName }) => ({
                            value: String(generationId),
                            label: generationName,
                          }))}
                          error={getErrorMessage(field.state.meta.errors)}
                          onChange={field.handleChange}
                        />
                      )}
                    </form.Field>
                    <form.Field name="memberCategories">
                      {(field) => (
                        <GatheringMultiSelect
                          label="회원 분류"
                          values={field.state.value}
                          options={CATEGORY_OPTIONS}
                          error={getErrorMessage(field.state.meta.errors)}
                          onChange={field.handleChange}
                        />
                      )}
                    </form.Field>
                  </div>
                  <p className={styles.help}>
                    만든 뒤에도 넓힐 수 있어요. 좁히면 이미 들어온 멤버는 그대로 남아요
                  </p>
                </fieldset>

                <form.Field name="leader">
                  {(field) => (
                    <GatheringMemberField
                      label="모임장"
                      placeholder="이름으로 검색"
                      source={{ ...source, members: target.leaders }}
                      selected={field.state.value}
                      error={getErrorMessage(field.state.meta.errors)}
                      onAdd={(leader) => {
                        // 모임장은 한 명이므로 새로 고르면 바꾸고, 멤버로 고른 회원이면 멤버에서 뺍니다.
                        field.handleChange([leader]);
                        form.setFieldValue('members', (current) =>
                          current.filter(({ id }) => id !== leader.id),
                        );
                      }}
                      onRemove={() => field.handleChange([])}
                    />
                  )}
                </form.Field>
                <form.Subscribe selector={(state) => state.values.leader}>
                  {(leader) => (
                    <form.Field name="members">
                      {(field) => (
                        <GatheringMemberField
                          label="멤버"
                          indicator="모임장 포함 2명 이상"
                          placeholder="이름으로 검색해 추가"
                          description="참여 대상(기수 × 회원 분류)에 맞는 회원만 검색돼요"
                          source={{ ...source, members: target.members }}
                          selected={field.state.value}
                          excluded={leader}
                          error={getErrorMessage(field.state.meta.errors) ?? membersError}
                          onAdd={(member) => field.handleChange((current) => [...current, member])}
                          onRemove={(id) =>
                            field.handleChange((current) =>
                              current.filter((member) => member.id !== id),
                            )
                          }
                        />
                      )}
                    </form.Field>
                  )}
                </form.Subscribe>
              </Dialog.Body>
              <Dialog.Footer className={styles.footer}>
                {failureMessage && (
                  <p className={styles.failure} role="alert">
                    {failureMessage}
                  </p>
                )}
                <ActionButton
                  type="button"
                  variant="neutralWeak"
                  disabled={isSubmitting}
                  onClick={onClose}
                >
                  취소
                </ActionButton>
                <ActionButton type="submit" loading={isSubmitting} disabled={isSubmitting}>
                  저장
                </ActionButton>
              </Dialog.Footer>
            </form>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

/** 한 필드에 여러 오류가 있으면 먼저 해결할 첫 문구만 보여 줍니다. */
function getErrorMessage(errors: readonly ({ message: string } | undefined)[]) {
  return errors[0]?.message;
}
