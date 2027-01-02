/** 가상 게시물로 두 화면의 공개 계약과 전체보기, 관리 슬롯을 독립 검수합니다. */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { IconDot3VerticalLine } from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Icon } from '@yapp-plus/ui';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import { MoimPost, MoimPostDeleteDialog, type MoimPostData } from '..';

const PHOTOS = Array.from({ length: 10 }, (_, index) => ({
  src: '/images/home/team-session-sample-photo.png',
  alt: `활동 현장 ${index + 1}`,
}));
const STUDY: MoimPostData = {
  id: 'study-post',
  kind: 'certification',
  studyId: 'study',
  weekId: 'week-6',
  weekLabel: '6주차',
  author: { name: '최야뿌', profileImageSrc: getPositionProfileImage('MOBILE') },
  createdAtLabel: '04.08 (수) 22:40',
  body: '5장 같이 읽고 각자 리팩터링한 코드 리뷰했어요. 다음 주는 Reducer 테스트!',
  photos: PHOTOS.slice(0, 4),
  likeCount: 4,
  commentCount: 3,
  isMine: false,
  canEdit: false,
  canDelete: false,
};
const FLASH: MoimPostData = {
  id: 'flash-post',
  kind: 'memory',
  flashId: 'flash',
  author: { name: '이야뿌', profileImageSrc: getPositionProfileImage('DESIGN') },
  createdAtLabel: '03.14 (토) 18:20',
  body: '처음 해본 게임인데 다들 너무 잘해서 놀랐어요 ㅋㅋ 다음에 또 해요!',
  photos: PHOTOS.slice(0, 6),
  likeCount: 6,
  commentCount: 4,
  isMine: true,
  canEdit: true,
  canDelete: false,
};

function Example({ post, detail = false }: { post: MoimPostData; detail?: boolean }) {
  const [opened, setOpened] = useState(false);

  if (!detail && !opened) {
    return <MoimPost post={post} variant="list" onOpenPost={() => setOpened(true)} />;
  }

  return (
    <>
      {opened && (
        <ActionButton variant="ghost" onClick={() => setOpened(false)}>
          목록으로
        </ActionButton>
      )}
      <MoimPost
        post={post}
        variant="detail"
        management={
          <ActionButton aria-label="내 글 관리" layout="iconOnly" variant="ghost" disabled>
            <Icon svg={<IconDot3VerticalLine />} />
          </ActionButton>
        }
      />
    </>
  );
}

const meta = { title: '웹/모임/게시물', component: Example } satisfies Meta<typeof Example>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Certification: Story = { args: { post: STUDY } };
export const CertificationPreview: Story = {
  name: '활동 목록 · 미리보기 3장과 전체 10장',
  args: { post: { ...STUDY, photos: PHOTOS.slice(0, 3), photoCount: 10 } },
  render: ({ post }) => <MoimPost post={post} variant="list" />,
};
export const Detail: Story = {
  args: { post: { ...STUDY, photos: PHOTOS.slice(0, 3) }, detail: true },
};
export const Memory: Story = { args: { post: FLASH } };
export const OwnMemory: Story = { args: { post: FLASH, detail: true } };
export const OnePhoto: Story = {
  name: '본문 없는 목록 · 사진으로 상세 열기',
  args: { post: { ...FLASH, photos: PHOTOS.slice(0, 1), body: '' } },
};
export const TwoPhotos: Story = { args: { post: { ...STUDY, photos: PHOTOS.slice(0, 2) } } };
export const NoPhotos: Story = {
  args: { post: { ...STUDY, photos: [], likeCount: 0, commentCount: 0 } },
};
export const TenPhotos: Story = {
  args: {
    post: {
      ...STUDY,
      photos: PHOTOS,
      body: '함께 읽고 토론한 내용을 기록했어요.\n다음 주에 다시 만나요! '.repeat(15).slice(0, 500),
    },
  },
};

export const Deleting: Story = {
  name: '활동 인증 삭제 중',
  args: { post: STUDY },
  render: () => (
    <MoimPostDeleteDialog
      postId={STUDY.id}
      title="활동 인증을 삭제할까요?"
      open
      isPending
      onDeletePost={() => {}}
      onCancel={() => {}}
    />
  ),
};
