/** 주차와 필수 조건별 작성 상태 및 목록 등록·삭제 흐름을 검수합니다. */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { StudyCertEditPage } from '@/pages/study-cert-edit';
import { StudyCertComposePage } from '@/pages/study-cert-compose';
import { studyActivityPostsFixture } from '@/pages/study-detail';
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
export const Uploading: Story = {
  name: '사진 전송과 등록 중',
  args: { ...BodyOptional.args, pending: true },
};
export const Unconfirmed: Story = {
  name: '등록 결과 확인 필요',
  args: {
    ...BodyOptional.args,
    canCreateCertification: false,
    error: '등록 결과를 확인하지 못했어요. 활동 탭에서 확인해 주세요.',
  },
};
export const ReadOnly: Story = {
  name: '작성 불가 · 기존 내 글 수정·삭제 허용',
  render: () => <StudyCertPreview study={{ ...study, canCreateCertification: false }} />,
};
export const RegistrationFlow: Story = {
  name: '인증 등록 · 목록과 상세에서 수정·삭제',
  render: () => <StudyCertPreview study={study} />,
};

export const DeleteLast: Story = {
  name: '마지막 인증 삭제 후 빈 목록',
  render: () => <StudyCertPreview study={study} initialPosts={[studyActivityPostsFixture[1]]} />,
};
export const DeleteDisabled: Story = {
  name: '새 인증 삭제 불가',
  render: () => (
    <StudyCertPreview study={{ ...study, canDeleteNewCertification: false }} initialPosts={[]} />
  ),
};

export const Edit: Story = {
  name: '인증 수정 · 기존 사진과 주차 복원',
  render: () => (
    <StudyCertEditPage
      post={studyActivityPostsFixture[1]}
      weeks={certificationWeeks}
      requirements={study.requirements}
      onSubmit={() => {}}
      onCancel={() => {}}
    />
  ),
};

export const EditDraft: Story = {
  name: '인증 수정 · 본문 선택 및 저장 준비 중',
  render: () => (
    <StudyCertEditPage
      post={{ ...studyActivityPostsFixture[1], body: '' }}
      weeks={certificationWeeks}
      requirements={{ minPhotos: 1, bodyRequired: false }}
      onCancel={() => {}}
    />
  ),
};

export const EditDisabled: Story = {
  name: '내 인증 · 삭제만 허용',
  render: () => (
    <StudyCertPreview
      study={study}
      initialPosts={[{ ...studyActivityPostsFixture[1], canEdit: false }]}
    />
  ),
};
