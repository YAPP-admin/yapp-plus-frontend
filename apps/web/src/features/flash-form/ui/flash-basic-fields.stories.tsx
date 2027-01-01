/** 번개 생성·수정에서 공급하는 초안과 검증 상태를 독립적으로 검수합니다. */
import { useEffect } from 'react';
import { revalidateLogic, useForm } from '@tanstack/react-form';
import { z } from 'zod';
import { Box } from '@seed-design/react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { FlashBasicFields, flashBasicDraftSchema, type FlashBasicDraft } from '..';

const EMPTY: FlashBasicDraft = { title: '', body: '', photo: null };
const EXAMPLE = {
  title: '한강 러닝',
  body: '반포에서 5km 같이 뛰어요. 페이스는 느긋하게 맞춰요!',
};
const PHOTO = '/images/home/team-session-sample-photo.png';
const FORM_SCHEMA = z.object({ basic: flashBasicDraftSchema });

function Example({
  initial = EMPTY,
  showErrors = false,
}: {
  initial?: FlashBasicDraft;
  showErrors?: boolean;
}) {
  const form = useForm({
    defaultValues: { basic: initial },
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: { onDynamic: FORM_SCHEMA },
  });

  useEffect(() => {
    if (showErrors) {
      void form.handleSubmit();
    }
  }, [form, showErrors]);

  return (
    <Box px="x4" py="x3_5" bg="bg.layerDefault" minHeight="100dvh">
      <form.Subscribe
        selector={({ values, errorMap }) => [values.basic, errorMap.onDynamic] as const}
      >
        {([basic, errors]) => (
          <FlashBasicFields
            value={basic}
            onChange={(value) => form.setFieldValue('basic', value)}
            errors={{
              title: errors?.['basic.title']?.[0]?.message,
              body: errors?.['basic.body']?.[0]?.message,
              photo: errors?.['basic.photo']?.[0]?.message,
            }}
          />
        )}
      </form.Subscribe>
    </Box>
  );
}

const meta = { title: '웹/모임/번개 기본 정보', component: Example } satisfies Meta<typeof Example>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Empty: Story = {};
export const Filled: Story = {
  args: { initial: { ...EXAMPLE, photo: { src: PHOTO } } },
};
export const Limits: Story = {
  args: { initial: { title: '가'.repeat(30), body: '나'.repeat(300), photo: null } },
};
export const Errors: Story = { args: { showErrors: true } };
export const PhotoRequired: Story = {
  args: { initial: { ...EXAMPLE, photo: null }, showErrors: true },
};
export const Edit: Story = {
  args: {
    initial: { title: '주말 산책', body: '편한 신발을 준비해 주세요.', photo: { src: PHOTO } },
    showErrors: true,
  },
};
