/** 번개 생성과 추가 모집에서 사용하는 제어 입력을 고정된 한국 시각으로 검수합니다. */
import { useEffect } from 'react';
import { revalidateLogic, useForm } from '@tanstack/react-form';
import { z } from 'zod';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { VStack } from '@seed-design/react';
import {
  FlashRecruitmentFields,
  FlashScheduleFields,
  createFlashRecruitmentDraftSchema,
  createFlashScheduleDraftSchema,
  type FlashScheduleDraft,
} from '..';

const empty: FlashScheduleDraft = {
  startsDate: '',
  startsTime: '',
  timeUndecided: false,
  recruitmentDeadlineDate: '',
  recruitmentDeadlineTime: '',
  capacity: '',
  openChatUrl: '',
};
const filled: FlashScheduleDraft = {
  startsDate: '2026-03-21',
  startsTime: '15:00',
  timeUndecided: false,
  recruitmentDeadlineDate: '2026-03-19',
  recruitmentDeadlineTime: '23:59',
  capacity: '10',
  openChatUrl: 'open.kakao.com/o/sYappRun',
};

const NOW = () => Date.parse('2026-03-18T10:00:00+09:00');
const SCHEDULE = z.object({ schedule: createFlashScheduleDraftSchema(NOW) });
const REOPEN = z.object({ recruitment: createFlashRecruitmentDraftSchema(filled, NOW) });
const VALIDATION_LOGIC = revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' });

function Example({
  initial = empty,
  showErrors = false,
}: {
  initial?: FlashScheduleDraft;
  showErrors?: boolean;
}) {
  const form = useForm({
    defaultValues: { schedule: initial },
    validationLogic: VALIDATION_LOGIC,
    validators: { onDynamic: SCHEDULE },
  });

  useEffect(() => {
    if (showErrors) {
      void form.handleSubmit();
    }
  }, [form, showErrors]);

  return (
    <form.Subscribe
      selector={({ values, errorMap }) => [values.schedule, errorMap.onDynamic] as const}
    >
      {([schedule, errors]) => (
        <FlashScheduleFields
          value={schedule}
          onChange={(value) => form.setFieldValue('schedule', value)}
          errors={{
            startsDate: errors?.['schedule.startsDate']?.[0]?.message,
            startsTime: errors?.['schedule.startsTime']?.[0]?.message,
            recruitmentDeadlineDate: errors?.['schedule.recruitmentDeadlineDate']?.[0]?.message,
            recruitmentDeadlineTime: errors?.['schedule.recruitmentDeadlineTime']?.[0]?.message,
            capacity: errors?.['schedule.capacity']?.[0]?.message,
          }}
        />
      )}
    </form.Subscribe>
  );
}

function ReopenExample() {
  const form = useForm({
    defaultValues: {
      recruitment: {
        recruitmentDeadlineDate: '2026-03-20',
        recruitmentDeadlineTime: '23:59',
        capacity: '12',
      },
    },
    validators: { onChange: REOPEN },
  });

  return (
    <form.Subscribe
      selector={({ values, errorMap }) => [values.recruitment, errorMap.onChange] as const}
    >
      {([recruitment, errors]) => (
        <FlashRecruitmentFields
          value={recruitment}
          errors={{
            recruitmentDeadlineDate: errors?.['recruitment.recruitmentDeadlineDate']?.[0]?.message,
            recruitmentDeadlineTime: errors?.['recruitment.recruitmentDeadlineTime']?.[0]?.message,
            capacity: errors?.['recruitment.capacity']?.[0]?.message,
          }}
          onChange={(value) => form.setFieldValue('recruitment', value)}
        />
      )}
    </form.Subscribe>
  );
}

const meta = {
  title: '웹/번개/일정과 모집 조건',
  component: Example,
  decorators: [
    (Story) => (
      <VStack px="x4" py="x5" bg="bg.layerDefault" minHeight="100dvh">
        <Story />
      </VStack>
    ),
  ],
} satisfies Meta<typeof Example>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Empty: Story = {};
export const Filled: Story = { args: { initial: filled } };
export const Undecided: Story = { args: { initial: { ...filled, timeUndecided: true } } };
export const Errors: Story = { args: { showErrors: true } };
export const Reopen: Story = { render: () => <ReopenExample /> };
