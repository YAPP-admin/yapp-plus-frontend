/** 탐색이나 API 없이 소모임 검수 입력과 상위의 탭 조합을 확인합니다. */
import { Box, Text } from '@seed-design/react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { StudyActivityWeek, StudyCertificationPost } from '../model/study-activity';
import {
  studyActivityPostsFixture,
  studyActivityWeeksFixture,
} from '../model/study-activity.fixture';
import type { StudyDetail, StudyDetailTab } from '../model/study-detail';
import { studyDetailFixture } from '../model/study-detail.fixture';
import { StudyDetailPage } from './study-detail-page';
import { StudyCertLoading, StudyDetailLoading } from './study-detail-loading';
import { MoimPostComments, MoimPostCommentsLoading, MoimPostReactions } from '@/features/moim-post';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';
import { StudyCertDetail } from './study-cert-detail';
import { StudyActivity, StudyActivityLoading } from './study-activity';

function StudyExample({
  study,
  initialTab,
  weeks,
  posts,
  canCreateCertification,
  registrationPending = false,
}: {
  study: StudyDetail;
  initialTab: StudyDetailTab;
  weeks: readonly StudyActivityWeek[];
  posts: readonly StudyCertificationPost[];
  canCreateCertification: boolean;
  registrationPending?: boolean;
}) {
  const [tab, setTab] = useState(initialTab);
  const [openedPost, setOpenedPost] = useState('');
  const [certificationTarget, setCertificationTarget] = useState('');

  return (
    <StudyDetailPage
      study={study}
      onBack={() => {}}
      selectedTab={tab}
      onTabChange={setTab}
      activityContent={
        <>
          <StudyActivity
            studyId={study.id}
            weeks={weeks}
            posts={posts}
            onOpenPost={registrationPending ? undefined : setOpenedPost}
            canCreateCertification={canCreateCertification}
            onCreateCertification={
              registrationPending
                ? undefined
                : ({ studyId, weekId }) => setCertificationTarget(`${studyId} · ${weekId}`)
            }
          />
          {openedPost && (
            <Box px="x5">
              <Text as="p">선택한 게시물: {openedPost}</Text>
            </Box>
          )}
          {certificationTarget && (
            <Box px="x5">
              <Text as="p">인증 진입: {certificationTarget}</Text>
            </Box>
          )}
        </>
      }
    />
  );
}

const meta = {
  title: '웹/소모임/소모임 상세',
  component: StudyExample,
  decorators: [
    (Story) => (
      <Box
        bg="bg.layerDefault"
        minHeight="100dvh"
        style={{ paddingBlock: 'var(--seed-safe-area-top) var(--seed-safe-area-bottom)' }}
      >
        <Story />
      </Box>
    ),
  ],
  args: {
    study: studyDetailFixture,
    initialTab: 'participants',
    weeks: studyActivityWeeksFixture,
    posts: studyActivityPostsFixture,
    canCreateCertification: true,
  },
} satisfies Meta<typeof StudyExample>;
export default meta;
type Story = StoryObj<typeof meta>;

export const DetailLoading: Story = {
  name: '소모임 상세 · 첫 조회',
  render: () => <StudyDetailLoading onBack={() => {}} />,
};

export const CertificationLoading: Story = {
  name: '인증 상세 · 첫 조회',
  render: () => <StudyCertLoading onBack={() => {}} />,
};

export const CommentsLoading: Story = {
  name: '인증 상세 · 댓글 조회',
  render: () => (
    <>
      <StudyCertDetail post={studyActivityPostsFixture[0]} onBack={() => {}} />
      <MoimPostCommentsLoading />
    </>
  ),
};

export const Recruiting: Story = { name: '모집 중' };
export const Closed: Story = {
  name: '모집 마감',
  args: { study: { ...studyDetailFixture, recruitment: 'closed', inquiry: null } },
};
export const Participants: Story = {
  name: '참여 인원과 동명이인 · 대표 이미지와 소속 정보 누락',
  args: {
    study: {
      id: '7',
      title: '웹 접근성 모임',
      description: '매주 함께 공부해요',
      recruitment: null,
      inquiry: null,
      coverUrl: undefined,
      participantCount: 3,
      capacity: 6,
      participants: [
        { name: '김야뿌', position: 'WEB', generation: null, isLeader: true },
        { name: '김야뿌', position: null, generation: 29, isLeader: false },
        { name: '이야뿌', position: null, generation: null, isLeader: false },
      ],
    },
  },
};
export const Activity: Story = { name: '활동 인증', args: { initialTab: 'activity' } };
export const ActivityLoading: Story = {
  name: '활동 인증 · 첫 조회',
  render: ({ study }) => (
    <StudyDetailPage
      study={study}
      selectedTab="activity"
      activityContent={<StudyActivityLoading />}
      onTabChange={() => {}}
      onBack={() => {}}
    />
  ),
};
export const ActivityRegistrationPending: Story = {
  name: '활동 인증 · 사진 수와 등록 준비 중',
  args: {
    study: { ...studyDetailFixture, coverUrl: undefined },
    initialTab: 'activity',
    registrationPending: true,
    weeks: studyActivityWeeksFixture.map((week) => ({
      ...week,
      isCurrent: false,
      stamp: studyActivityPostsFixture.some((post) => post.weekId === week.id)
        ? 'done'
        : week.stamp,
    })),
    posts: studyActivityPostsFixture.map((post) => ({ ...post, photos: [], photoCount: 5 })),
  },
};
export const ActivityEmpty: Story = {
  name: '게시물 없음',
  args: { initialTab: 'activity', posts: [] },
};
export const ActivityReadOnly: Story = {
  name: '인증 작성 불가',
  args: { initialTab: 'activity', canCreateCertification: false },
};
export const ActivityNoCurrentWeek: Story = {
  name: '이번 주 없음',
  args: {
    initialTab: 'activity',
    weeks: studyActivityWeeksFixture.map((week) => ({ ...week, isCurrent: false })),
  },
};
export const ActivityPreviousOnly: Story = {
  name: '지난 주 게시물만 있음',
  args: { initialTab: 'activity', posts: studyActivityPostsFixture.slice(1) },
};
export const ActivityMultiplePosts: Story = {
  name: '한 주에 게시물 여러 개',
  args: {
    initialTab: 'activity',
    posts: [
      studyActivityPostsFixture[0],
      { ...studyActivityPostsFixture[0], id: 'post-6-2' },
      studyActivityPostsFixture[1],
    ],
  },
};
export const ActivityCompleted: Story = {
  name: '이번 주 인증 완료',
  args: {
    initialTab: 'activity',
    weeks: studyActivityWeeksFixture.map((week) =>
      week.isCurrent ? { ...week, stamp: 'done' } : week,
    ),
  },
};
export const ActivityManyWeeks: Story = {
  name: '주차가 많은 경우',
  args: {
    initialTab: 'activity',
    weeks: Array.from({ length: 12 }, (_, index) => ({
      id: `week-${index + 1}`,
      label: `${index + 1}주`,
      weekLabel: `${index + 1}주차`,
      isCurrent: index === 11,
      stamp: index === 11 ? 'pending' : 'done',
    })),
  },
};
export const ManyParticipants: Story = {
  name: '참여자가 많은 경우',
  args: {
    study: {
      ...studyDetailFixture,
      participants: Array.from({ length: 8 }, (_, group) =>
        studyDetailFixture.participants.map((participant, index) => ({
          ...participant,
          id: `member-${group}-${index}`,
          name: `참여자 ${group * 4 + index + 1}`,
          isLeader: group === 0 && index === 0,
        })),
      ).flat(),
    },
  },
};

function CertificationReactionsExample({ pending = false }: { pending?: boolean }) {
  const post = studyActivityPostsFixture[0];
  const [liked, setLiked] = useState(true);

  return (
    <StudyCertDetail
      post={post}
      onBack={() => {}}
      reactions={
        <MoimPostReactions
          postId={post.id}
          liked={liked}
          likeCount={liked ? post.likeCount : post.likeCount - 1}
          commentCount={post.commentCount}
          canLike={!pending}
          onToggleLike={() => setLiked(!liked)}
        />
      }
    />
  );
}

export const CertificationWithReactions: Story = {
  name: '인증 상세 · 좋아요 선택과 취소',
  render: () => <CertificationReactionsExample />,
};

export const CertificationLikePending: Story = {
  name: '인증 상세 · 좋아요 취소 처리 중',
  render: () => <CertificationReactionsExample pending />,
};

export const CertificationReadOnly: Story = {
  name: '인증 상세 · 읽기 전용',
  render: () => {
    const post = studyActivityPostsFixture[0];

    return (
      <StudyCertDetail
        onBack={() => {}}
        post={{ ...post, photos: [...post.photos, ...post.photos] }}
      />
    );
  },
};

export const CertificationComments: Story = {
  name: '인증 상세 · 수정된 댓글과 탈퇴 작성자',
  render: () => {
    const post = studyActivityPostsFixture[0];
    const mine = {
      id: '3',
      postId: post.id,
      author: { name: '김야뿌', profileImageSrc: getPositionProfileImage('DESIGN') },
      body: '다음 주에도 같이 읽어요!',
      createdAtLabel: '1분 전',
      isMine: true,
      canEdit: true,
      canDelete: true,
    };

    return (
      <>
        <StudyCertDetail post={post} onBack={() => {}} />
        <MoimPostComments
          totalCount={post.commentCount}
          comments={[
            { ...mine, edited: true },
            {
              ...mine,
              id: '2',
              isMine: false,
              canEdit: false,
              canDelete: false,
              author: post.author,
              createdAtLabel: '2시간 전',
              body: '오늘 리뷰한 내용도 정리해서 공유할게요.',
            },
            {
              ...mine,
              id: '1',
              isMine: false,
              canEdit: false,
              canDelete: false,
              author: { name: '탈퇴 사용자', profileImageSrc: getPositionProfileImage(null) },
              createdAtLabel: '1일 전',
              body: '다들 수고하셨어요!',
            },
          ]}
        />
      </>
    );
  },
};
