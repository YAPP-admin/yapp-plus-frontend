/** 주차와 필수 조건별 작성 상태 및 실제 목록 등록 흐름을 검수합니다. */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { StudyCertComposePage } from '@/pages/study-cert-compose';
import { DEFAULT_MOIM_SCENARIO } from './moim-preview-scenarios';
import { certificationWeeks, StudyCertPreview } from './study-cert-preview';

const study = DEFAULT_MOIM_SCENARIO.data;
const meta = {
  title: '웹/소모임/인증 등록',
  component: StudyCertComposePage,
  args: {
    studyId: study.id,
    initialWeekId: 'week-6',
    weeks: certificationWeeks,
    canCreateCertification: true,
    requirements: study.requirements,
    onSubmit: () => {},
    onCancel: () => {},
  },
} satisfies Meta<typeof StudyCertComposePage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '이번 주 · 사진과 내용 필수' };
export const PreviousWeek: Story = { name: '지난 주', args: { initialWeekId: 'week-5' } };
export const PhotoOptional: Story = {
  name: '사진 선택',
  args: { requirements: { minPhotos: 0, bodyRequired: true } },
};
export const BodyOptional: Story = {
  name: '내용 선택',
  args: { requirements: { minPhotos: 1, bodyRequired: false } },
};
export const ReadOnly: Story = {
  name: '작성 불가',
  render: () => <StudyCertPreview study={{ ...study, canCreateCertification: false }} />,
};
export const RegistrationFlow: Story = {
  name: '활동 목록에서 인증 등록',
  render: () => <StudyCertPreview study={study} />,
};
