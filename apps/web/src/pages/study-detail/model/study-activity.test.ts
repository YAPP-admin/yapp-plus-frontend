/** 인증 글의 삭제 권한이 이름이나 열람 여부에 의존하지 않는지 확인합니다. */
import { fakeGatheringActivityPostDetailResponse } from '@yapp-plus/api/generated/faker';
import { expect, it, vi } from 'vitest';
import { toCertificationComments, toCertificationPost } from './study-activity';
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
