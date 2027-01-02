/** 서버 호출 없이 실제 수정 시트의 선택·닫기·초기화 상태를 검수합니다. */
import { VStack } from '@seed-design/react';
import { ActionButton } from '@yapp-plus/ui';
import type { AfterpartyVoteRequest } from '@yapp-plus/api/generated';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { DiningAttendanceSheet } from './dining-attendance-page';
import { DiningResponseFields } from './dining-response-form';
import { sheetForm } from './dining-response-form.css';

function AttendancePreview({
  initialResponse,
}: {
  initialResponse: AfterpartyVoteRequest['response'];
}) {
  const [open, setOpen] = useState(true);
  const [response, setResponse] = useState(initialResponse);

  return (
    <VStack align="center" justify="center" minHeight="100vh">
      <ActionButton
        type="button"
        onClick={() => {
          setResponse(initialResponse);
          setOpen(true);
        }}
      >
        참석 여부 수정
      </ActionButton>
      <DiningAttendanceSheet open={open} onOpenChange={setOpen}>
        <VStack
          as="form"
          className={sheetForm}
          aria-label="뒤풀이 참여 여부"
          onSubmit={(event) => {
            event.preventDefault();
            setOpen(false);
          }}
        >
          <DiningResponseFields
            response={response}
            onResponseChange={setResponse}
            initialResponse={initialResponse}
            sheet={{ startsAt: '2026-03-21T09:30:00Z' }}
            blocked={false}
            pending={false}
          />
        </VStack>
      </DiningAttendanceSheet>
    </VStack>
  );
}

const meta = {
  title: '웹/뒤풀이 참석 수정',
  component: AttendancePreview,
  args: { initialResponse: 'ATTENDING' },
} satisfies Meta<typeof AttendancePreview>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Attending: Story = {};
export const NotAttending: Story = { args: { initialResponse: 'NOT_ATTENDING' } };
