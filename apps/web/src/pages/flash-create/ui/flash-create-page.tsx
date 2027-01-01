/** 번개 입력을 함께 검증하고, 등록과 화면 이동은 상위 흐름에 위임합니다. */
import { useRef } from 'react';
import { IconChevronLeftLine } from '@karrotmarket/react-monochrome-icon';
import { Grid, VStack } from '@seed-design/react';
import { revalidateLogic, useForm } from '@tanstack/react-form';
import { ActionButton, Icon, Text } from '@yapp-plus/ui';
import { z } from 'zod';
import {
  FlashBasicFields,
  FlashScheduleFields,
  createFlashScheduleDraftSchema,
  flashBasicDraftSchema,
  type FlashBasicDraft,
  type FlashScheduleDraft,
} from '@/features/flash-form';
import * as styles from './flash-create-page.css';

const emptyDraft: { basic: FlashBasicDraft; schedule: FlashScheduleDraft } = {
  basic: { title: '', body: '', photo: null },
  schedule: {
    startsDate: '',
    startsTime: '',
    timeUndecided: false,
    recruitmentDeadlineDate: '',
    recruitmentDeadlineTime: '',
    capacity: '',
    openChatUrl: '',
  },
};

/** 새 번개의 대표 사진은 선택한 파일로 전달하며 미정 전환 전의 입력 시각도 보존합니다. */
export type FlashCreateDraft = {
  basic: Omit<FlashBasicDraft, 'photo'> & { photo: { file: File } };
  schedule: FlashScheduleDraft;
};

type Props = {
  referenceTime: number;
  onSubmit: (draft: FlashCreateDraft) => void;
  onCancel: () => void;
};

/** 검수 기준 시각으로 마감을 검증하며 한 번의 작성에서 유효한 초안 하나만 전달합니다. */
export function FlashCreatePage({ referenceTime, onSubmit, onCancel }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const submittedRef = useRef(false);
  const form = useForm({
    defaultValues: emptyDraft,
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: {
      onDynamic: z.object({
        basic: flashBasicDraftSchema,
        schedule: createFlashScheduleDraftSchema(() => referenceTime),
      }),
    },
    onSubmitInvalid: () => {
      // 오류가 실제 입력과 선택 버튼에 반영된 뒤 문서 순서로 첫 오류를 찾습니다.
      requestAnimationFrame(() => {
        formRef.current
          ?.querySelector<HTMLElement>(
            ':is(input:not([type="file"]), textarea, button)[aria-invalid="true"], button[data-invalid="true"]',
          )
          ?.focus();
      });
    },
    onSubmit: ({ value: { basic, schedule } }) => {
      const { photo } = basic;

      if (submittedRef.current || !photo || !('file' in photo)) {
        return;
      }
      submittedRef.current = true;
      onSubmit({ basic: { ...basic, photo }, schedule });
    },
  });

  return (
    <form
      ref={formRef}
      aria-label="번개 만들기"
      noValidate
      className={styles.page}
      onSubmit={(event) => {
        event.preventDefault();

        if (!form.state.isSubmitting && !submittedRef.current) {
          void form.handleSubmit();
        }
      }}
    >
      <Grid as="header" columns="44px 1fr 44px" align="center" className={styles.header}>
        <ActionButton
          type="button"
          variant="ghost"
          layout="iconOnly"
          aria-label="뒤로가기"
          onClick={onCancel}
        >
          <Icon svg={<IconChevronLeftLine />} color="fg.neutralMuted" />
        </ActionButton>
        <Text as="h2" textStyle="t6Bold">
          번개 만들기
        </Text>
      </Grid>
      <VStack px="x4" py="x4" gap="x7" flexGrow={1} minWidth="0">
        <form.Subscribe selector={({ values, errorMap }) => [values, errorMap.onDynamic] as const}>
          {([{ basic, schedule }, errors]) => (
            <>
              <FlashBasicFields
                value={basic}
                onChange={(value) => form.setFieldValue('basic', value)}
                errors={{
                  title: errors?.['basic.title']?.[0]?.message,
                  body: errors?.['basic.body']?.[0]?.message,
                  photo: errors?.['basic.photo']?.[0]?.message,
                }}
              />
              <FlashScheduleFields
                referenceTime={referenceTime}
                value={schedule}
                onChange={(value) => form.setFieldValue('schedule', value)}
                errors={{
                  startsDate: errors?.['schedule.startsDate']?.[0]?.message,
                  startsTime: errors?.['schedule.startsTime']?.[0]?.message,
                  recruitmentDeadlineDate:
                    errors?.['schedule.recruitmentDeadlineDate']?.[0]?.message,
                  recruitmentDeadlineTime:
                    errors?.['schedule.recruitmentDeadlineTime']?.[0]?.message,
                  capacity: errors?.['schedule.capacity']?.[0]?.message,
                }}
              />
            </>
          )}
        </form.Subscribe>
      </VStack>
      <VStack as="footer" px="x5" pt="x3" className={styles.footer}>
        <ActionButton type="submit" size="large" variant="brandSolid">
          번개 만들기
        </ActionButton>
      </VStack>
    </form>
  );
}
