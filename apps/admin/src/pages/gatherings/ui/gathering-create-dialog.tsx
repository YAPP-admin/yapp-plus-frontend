/** 소모임 만들기 입력 모달입니다. 아직 API에 연결하지 않아 입력을 검사하지만 저장하지 않습니다. */
import { useRef, useState } from 'react';
import { Dialog, Portal } from '@seed-design/react';
import { revalidateLogic, useForm } from '@tanstack/react-form';
import type { AdminGenerationListItemResponse } from '@yapp-plus/api/generated';
import { ActionButton, TextField, TextFieldInput, TextFieldTextarea } from '@yapp-plus/ui';
import { X } from 'lucide-react';
import { GATHERING_MEMBER_CATEGORY_LABELS } from '~/features/gathering';
import { SessionScheduleField } from '~/pages/sessions/ui/session-schedule-field';
import { gatheringFormDefaults, gatheringFormSchema } from '../model/gathering-form';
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
  const [isSaveBlocked, setIsSaveBlocked] = useState(false);
  const form = useForm({
    defaultValues: gatheringFormDefaults(currentGenerationId),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: gatheringFormSchema },
    onSubmit: () => setIsSaveBlocked(true),
    onSubmitInvalid: () => {
      // 오류 상태가 화면에 반영된 뒤 첫 번째 잘못된 입력으로 이동합니다.
      requestAnimationFrame(() => {
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      });
    },
  });

  return (
    <Dialog.Root
      open
      closeOnInteractOutside={false}
      onOpenChange={(open) => {
        if (!open) {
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
              <Dialog.CloseButton aria-label="닫기">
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
                setIsSaveBlocked(false);
                void form.handleSubmit();
              }}
            >
              <Dialog.Body className={styles.body}>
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
                <GatheringImageField />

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
                        error={getErrorMessage(field.state.meta.errors)}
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

                <form.Field name="leaderIds">
                  {(field) => (
                    <GatheringMemberField
                      label="모임장"
                      placeholder="이름으로 검색"
                      selectedIds={field.state.value}
                      excludedIds={[]}
                      error={getErrorMessage(field.state.meta.errors)}
                      onAdd={(id) => {
                        // 모임장은 한 명이므로 새로 고르면 바꾸고, 멤버로 고른 회원이면 멤버에서 뺍니다.
                        field.handleChange([id]);
                        form.setFieldValue('memberIds', (ids) =>
                          ids.filter((memberId) => memberId !== id),
                        );
                      }}
                      onRemove={() => field.handleChange([])}
                    />
                  )}
                </form.Field>
                <form.Subscribe selector={(state) => state.values.leaderIds}>
                  {(leaderIds) => (
                    <form.Field name="memberIds">
                      {(field) => (
                        <GatheringMemberField
                          label="멤버"
                          indicator="모임장 포함 2명 이상"
                          placeholder="이름으로 검색해 추가"
                          description="참여 대상(기수 × 회원 분류)에 맞는 회원만 검색돼요"
                          selectedIds={field.state.value}
                          excludedIds={leaderIds}
                          error={getErrorMessage(field.state.meta.errors)}
                          onAdd={(id) => field.handleChange((ids) => [...ids, id])}
                          onRemove={(id) =>
                            field.handleChange((ids) => ids.filter((memberId) => memberId !== id))
                          }
                        />
                      )}
                    </form.Field>
                  )}
                </form.Subscribe>
              </Dialog.Body>
              <Dialog.Footer className={styles.footer}>
                <output className={styles.help}>
                  {isSaveBlocked && '아직 저장할 수 없어요. API 연결을 준비하고 있어요.'}
                </output>
                <ActionButton type="button" variant="neutralWeak" onClick={onClose}>
                  취소
                </ActionButton>
                <ActionButton type="submit">저장</ActionButton>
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
