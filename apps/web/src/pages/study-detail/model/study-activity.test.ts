/** 인증 글·댓글의 표시와 권한, 이번 주와 목록 사진의 표시 조건을 확인합니다. */
import {
  fakeGatheringActivityPostDetailResponse,
  fakeGatheringActivityPostResponse,
  fakeGatheringActivityResponse,
} from '@yapp-plus/api/generated/faker';
import { expect, it, vi } from 'vitest';
import { currentStudyWeek, toCertificationComments, toCertificationPost } from './study-activity';
import { getPositionProfileImage } from '@/shared/lib/position-profile-image';

it.each([
  { authorId: 1, userId: 1, canWrite: false, isMine: true },
  { authorId: 1, userId: 1, canWrite: undefined, isMine: true },
  { authorId: 2, userId: 1, canWrite: true, isMine: false },
  { authorId: null, userId: 1, canWrite: true, isMine: false },
  { authorId: 1, userId: undefined, canWrite: true, isMine: false },
])(
  '삭제 불가 조건 · 작성자 $authorId 회원 $userId 쓰기 $canWrite',
  ({ authorId, userId, canWrite, isMine }) => {
    const post = { ...fakeGatheringActivityPostDetailResponse(), authorId };
    expect(toCertificationPost('7', post, userId, canWrite ?? false)).toMatchObject({
      isMine,
      canDelete: false,
      canEdit: false,
    });
  },
);

it('탈퇴 작성자의 이름과 프로필을 숨기고 본인 여부와 개별 권한을 구분한다', () => {
  const item = {
    id: 3,
    authorId: 7,
    authorName: '작성자',
    authorProfileImageUrl: 'https://example.org/profile',
    body: '수정한 내용',
    createdAt: '2026-12-20T15:30:00Z',
    edited: true,
    editedAt: '2026-12-21T06:00:00Z',
    canEdit: false,
    canDelete: true,
  };
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-20T15:32:00Z'));
  const [mine, other, withdrawn] = toCertificationComments('1', 7, [
    {
      items: [
        item,
        { ...item, id: 2, authorId: 8, authorProfileImageUrl: 'http://example.org/profile' },
        { ...item, id: 1, authorId: null },
      ],
      nextCursor: null,
    },
  ]);
  expect(mine).toMatchObject({
    id: '3',
    postId: '1',
    createdAtLabel: '2분 전',
    edited: true,
    author: { name: '작성자', profileImageSrc: item.authorProfileImageUrl },
    isMine: true,
    canEdit: false,
    canDelete: true,
  });
  vi.useRealTimers();
  const profileImageSrc = getPositionProfileImage(null);
  expect(other).toMatchObject({ isMine: false, author: { profileImageSrc } });
  expect(withdrawn).toMatchObject({
    author: { name: '탈퇴 사용자', profileImageSrc },
    isMine: false,
    body: '수정한 내용',
  });
});

it.each([
  [59_999, '방금'],
  [60_000, '1분 전'],
  [3_600_000, '1시간 전'],
  [86_400_000, '1일 전'],
  [-1_000, '방금'],
])('경과 시간 %i ms를 %s로 표시한다', (elapsed, label) => {
  const now = Date.parse('2026-12-21T12:00:00Z');
  vi.useFakeTimers();
  vi.setSystemTime(now);
  const result = toCertificationComments('1', 1, [
    {
      items: [
        {
          id: 1,
          authorId: 1,
          authorName: '회원',
          authorProfileImageUrl: null,
          body: '댓글',
          createdAt: new Date(now - elapsed).toISOString(),
          edited: false,
          editedAt: null,
          canEdit: false,
          canDelete: false,
        },
      ],
      nextCursor: null,
    },
  ]);
  vi.useRealTimers();
  expect(result[0]?.createdAtLabel).toBe(label);
});

it('활동 중인 참여자는 순서나 완료 여부에 관계없이 가장 큰 주차를 기본값으로 사용한다', () => {
  const activity = {
    ...fakeGatheringActivityResponse(),
    canWrite: true,
    weeks: [
      { week: 2, completed: true },
      { week: 1, completed: false },
    ],
  };
  expect(currentStudyWeek(activity)).toBe(2);
  expect(currentStudyWeek({ ...activity, canWrite: false })).toBeUndefined();
  expect(currentStudyWeek({ ...activity, weeks: [] })).toBeUndefined();
});

it('목록의 읽기 주소가 유효하지 않아도 저장소 참조를 이미지로 노출하지 않는다', () => {
  const post = toCertificationPost(
    '7',
    {
      ...fakeGatheringActivityPostResponse(),
      photoPreviewUrls: ['http://images.example.com/photo.jpg'],
      photoPreviewReferences: ['https://images.example.com/reference.jpg'],
      photoCount: 1,
    },
    1,
    true,
  );
  expect(post.photos).toEqual([]);
  expect(post.photoCount).toBe(1);
});
