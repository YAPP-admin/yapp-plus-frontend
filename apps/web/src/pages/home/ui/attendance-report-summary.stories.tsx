/** 제출한 보고를 실제 바텀시트 안에서 확인합니다. */
import { VStack } from '@seed-design/react';
import { ActionButton, BottomSheetContent, BottomSheetRoot } from '@yapp-plus/ui';
import { useId, useState, type ComponentProps } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { AttendanceReportSummary } from './attendance-report-sheet';
import { reportHandleArea, sheetContent, sheetHandleBar } from './home-page.css';

function ReportPreview(props: ComponentProps<typeof AttendanceReportSummary>) {
  const [open, setOpen] = useState(true);
  const titleId = useId();

  return (
    <VStack align="center" justify="center" gap="x5" minHeight="100vh" px="x4">
      <h1>출결 보고 미리보기</h1>
      <ActionButton type="button" variant="brandSolid" onClick={() => setOpen(true)}>
        출결 보고 확인하기
      </ActionButton>
      <BottomSheetRoot open={open} onOpenChange={setOpen}>
        <BottomSheetContent
          className={sheetContent}
          aria-labelledby={titleId}
          showHandle={false}
          showCloseButton={false}
        >
          <div className={reportHandleArea} aria-hidden="true">
            <div className={sheetHandleBar} />
          </div>
          <AttendanceReportSummary {...props} titleId={titleId} onEdit={() => setOpen(false)} />
        </BottomSheetContent>
      </BottomSheetRoot>
    </VStack>
  );
}

const meta = {
  title: '웹/홈 출결 보고 확인',
  component: ReportPreview,
  args: {
    values: {
      types: ['LATE', 'EARLY_LEAVE'],
      reason: '교통 지연으로 늦고 개인 일정으로 조퇴합니다.',
    },
    submittedAt: new Date(Date.now() - 86_400_000).toISOString(),
  },
} satisfies Meta<typeof ReportPreview>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Combined: Story = {};
export const AbsentWithoutReason: Story = {
  args: { values: { types: ['ABSENT'], reason: '' }, submittedAt: null },
};
