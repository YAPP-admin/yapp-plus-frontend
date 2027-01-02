/** 소모임 목록, 인증 글과 댓글 화면에 공통으로 쓰는 응답과 탐색 진입점을 구성합니다. */
import { renderStack } from './stack-test-utils';
import { screen } from '@testing-library/react';
import { vi } from 'vitest';
import { apiBaseUrl, server } from '@/mocks/server';
import {
  fakeGatheringActivityPostResponse,
  fakeGatheringActivityResponse,
} from '@yapp-plus/api/generated/faker';
import { http, HttpResponse } from 'msw';

export const gathering = {
  id: 7,
  title: '웹 스터디',
  subtitle: '함께 공부해요',
  thumbnailReference: 'gathering/cover',
  participantCount: 3,
  capacity: 6,
  openChatUrl: null,
};
export const participants = [
  { name: '김야뿌', role: 'MEMBER', position: 'WEB', generationNumber: null },
  { name: '김야뿌', role: 'LEADER', position: null, generationNumber: 29 },
  { name: '이야뿌', role: 'MEMBER', position: null, generationNumber: null },
];
export const participantUrl = `${apiBaseUrl}/api/gatherings/7/participants`;
export const activityUrl = `${apiBaseUrl}/api/gatherings/7/activity`;

/** 화면에 표시된 활동 주차의 순서와 완료 상태를 읽습니다. */
export function activityWeekLabels() {
  return screen.getAllByRole('listitem').map((item) => item.textContent);
}

/** 목록 항목의 작성자, 주차와 본문을 지정해 인증 미리보기 응답을 만듭니다. */
export function certification(
  id: number,
  week: number,
  authorName: string | null,
  body: string | null,
) {
  return {
    ...fakeGatheringActivityPostResponse(),
    id,
    authorId: 10,
    week,
    authorName,
    createdAt: '2026-12-20T15:30:00Z',
    body,
    photoPreviewReferences: ['photo/4', 'photo/5', 'photo/6'],
    photoPreviewUrls: [4, 5, 6].map((number) => `https://images.example.com/${id}/${number}.jpg`),
    photoCount: 5,
    likeCount: 2,
    commentCount: 1,
  };
}

export const postPath = '/gatherings/7/posts/3';
export const postUrl = `${apiBaseUrl}/api${postPath}`;
export const commentsUrl = `${postUrl}/comments`;
export const comment = {
  id: 1,
  authorId: 1,
  authorName: '이야뿌',
  authorProfileImageUrl: null,
  createdAt: '2026-12-21T01:30:00Z',
  body: '인증 댓글',
  edited: false,
  editedAt: null,
  canEdit: true,
  canDelete: true,
};
export const postDetail = {
  id: 3,
  week: 2,
  authorId: 10,
  authorName: '김야뿌',
  authorProfileImageUrl: null,
  createdAt: '2026-12-20T15:30:00Z',
  body: '인증 본문',
  photoUrls: ['https://example.org/b', 'https://example.org/a'],
  photoReferences: ['storage/b', 'storage/a'],
  likeCount: 4,
  commentCount: 1,
  likedByMe: true,
};

/** 인증 목록과 참여자, 댓글을 연결하고 목록 조회 횟수 확인용 mock을 반환합니다. */
export function mockActivity(reaction?: () => { likedByMe: boolean; likeCount: number }) {
  const activity = vi.fn<() => Response>(() =>
    HttpResponse.json({
      ...fakeGatheringActivityResponse(),
      weeks: [{ week: 2, completed: true }],
      items: [{ ...certification(3, 2, '김야뿌', '목록 본문'), ...reaction?.() }],
      canWrite: false,
      nextCursor: null,
    }),
  );
  server.use(
    http.get(commentsUrl, () => HttpResponse.json({ items: [comment], nextCursor: null })),
    http.get(participantUrl, () => HttpResponse.json({ ...gathering, participants })),
    http.get(activityUrl, activity),
  );

  return activity;
}

/** 인증 상세로 직접 진입하고 요청한 댓글 수를 최초 응답으로 사용합니다. */
export function openPostWithComments(count = 1) {
  server.use(http.get(postUrl, () => HttpResponse.json({ ...postDetail, commentCount: count })));
  window.history.replaceState({}, '', postPath);

  return renderStack({ native: true, staleTime: 30000 });
}
