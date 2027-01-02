import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@yapp-plus/api';
import { pullToRefresh } from '@/shared/testing/pull-to-refresh';
import type * as ReactQuery from '@tanstack/react-query';
import {
  TeamAttendanceGalleryPage,
  type TeamAttendanceFeedLinkProps,
} from './team-attendance-gallery-page';

const state = vi.hoisted(() => ({
  canQuery: true,
  currentSessionId: 42 as number | undefined,
  weekError: null as Error | null,
  progress: {} as Record<string, unknown>,
  generation: {} as Record<string, unknown>,
  gallery: {} as Record<string, unknown>,
  retries: vi.fn<() => void>(),
  invalidate: vi.fn<(options: { queryKey: unknown; exact: boolean }) => Promise<void>>(
    async () => {},
  ),
  galleryCalls: 0,
  photos: [] as unknown[],
}));
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof ReactQuery>()),
  useQuery: () => state.generation,
  useSuspenseQuery: () => {
    state.galleryCalls += 1;

    return state.gallery;
  },
  useQueryClient: () => ({
    invalidateQueries: state.invalidate,
    resetQueries: () => Promise.resolve(),
  }),
}));
vi.mock('@yapp-plus/api/generated', () => ({
  find9Options: () => ({ queryKey: ['generation'] }),
  find8Options: () => ({ queryKey: ['gallery'] }),
  find7QueryKey: () => ['progress'],
  find8QueryKey: ({ path }: { path: { generationId: number } }) => ['gallery', path.generationId],
}));
vi.mock('@/features/auth', () => ({
  isAuthenticationError: (error: unknown) => error instanceof ApiError && error.status === 401,
}));
vi.mock('@/features/team-attendance', () => ({
  currentWeekQueryOptions: () => ({ queryKey: ['week'] }),
  isMissingTeamPhotoProgress: (error: unknown) =>
    error instanceof ApiError &&
    error.status === 404 &&
    typeof error.body === 'object' &&
    error.body !== null &&
    'code' in error.body &&
    error.body.code === 'TEAM_PHOTO_NOT_FOUND',
  useTeamAttendanceGalleryAccess: () => ({ canQuery: state.canQuery, apiOptions: {} }),
  useCurrentWeekTeamPhotoProgress: () => state.progress,
  useCurrentWeekTeamPhotoSession: () => {
    if (state.weekError) {
      throw state.weekError;
    }

    return { sessionId: state.currentSessionId, error: null, refetch };
  },
  useTeamAttendancePhotoUrls: (photos: unknown[]) => {
    state.photos = photos;

    return {
      getImageUrl: (photo: { imageUrl: string | null }) => photo.imageUrl,
      onImageError: vi.fn<() => void>(),
      onImageLoad: vi.fn<() => void>(),
      retryImages: state.retries,
      imageRefreshFailed: false,
    };
  },
}));
vi.mock('@/app/navigation/back-button', () => ({ BackButton: () => null }));
function TestFeedLink({ children, sessionId, photoId, ...props }: TeamAttendanceFeedLinkProps) {
  return (
    <a
      {...props}
      href={`/team-attendance/proofs/${sessionId}${photoId ? `?photoId=${photoId}` : ''}`}
    >
      {children}
    </a>
  );
}
const photo = {
  photoId: 8,
  teamId: 1,
  teamName: '웹 1팀',
  imageUrl: 'https://example.com/photo',
  imageUrlExpiresAt: '2099-01-01T00:00:00Z',
  approvedAt: null,
};
const refetch = vi.fn<() => void>();
beforeEach(() => {
  state.canQuery = true;
  state.invalidate.mockClear();
  state.galleryCalls = 0;
  state.currentSessionId = 42;
  state.weekError = null;
  state.progress = {
    isSuccess: true,
    data: {
      sessionId: 42,
      sessionName: '팀 세션',
      approvedTeamCount: 1,
      totalTeamCount: 2,
      teams: [
        { teamId: 1, teamName: '웹 1팀', approved: true, uploaderPosition: 'WEB' },
        { teamId: 2, teamName: '웹 2팀', approved: false, uploaderPosition: null },
      ],
    },
    refetch,
  };
  state.generation = { isSuccess: true, data: { generationId: 29 }, refetch };
  state.gallery = {
    isSuccess: true,
    data: {
      sessions: [
        {
          sessionId: 11,
          title: '서버 세션 제목',
          photos: [photo, { ...photo, photoId: 9, imageUrl: null }],
        },
        { sessionId: 12, title: '빈 세션', photos: [] },
      ],
    },
    refetch,
  };
});

it('현황과 서버 제목·승인 사진을 표시하고 제목과 사진을 각 위치로 연결한다', () => {
  render(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
  expect(screen.getByRole('progressbar', { name: '팀 인증 진행률' })).toHaveValue(1);
  expect(screen.getByText('웹 2팀')).toHaveTextContent('웹 2팀');
  expect(screen.getByRole('link', { name: '서버 세션 제목' })).toHaveAttribute(
    'href',
    '/team-attendance/proofs/11',
  );
  expect(screen.getByRole('link', { name: '웹 1팀 인증 사진 보기' })).toHaveAttribute(
    'href',
    '/team-attendance/proofs/11?photoId=8',
  );
  expect(screen.getAllByRole('link', { name: /인증 사진 보기/ })).toHaveLength(1);
  expect(screen.getByRole('link', { name: '빈 세션' })).toBeInTheDocument();
});

it.each([
  { approved: false, uploaderPosition: null, image: '/images/team-attendance/avatar-blank.png' },
  { approved: true, uploaderPosition: 'WEB', image: '/images/my/profile-web.svg' },
  { approved: true, uploaderPosition: null, image: '/images/my/user-profile.svg' },
])(
  '승인 여부($approved)와 업로더 직군($uploaderPosition)에 맞는 프로필과 배지를 표시한다',
  ({ approved, uploaderPosition, image }) => {
    state.progress = {
      isSuccess: true,
      data: {
        sessionId: 42,
        sessionName: '팀 세션',
        approvedTeamCount: approved ? 1 : 0,
        totalTeamCount: 1,
        teams: [{ teamId: 1, teamName: '웹 1팀', approved, uploaderPosition }],
      },
      refetch,
    };
    render(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
    const team = within(screen.getByRole('listitem'));
    expect(team.getByAltText('')).toHaveAttribute('src', image);
    expect(team.queryByText('✓') !== null).toBe(approved);
  },
);

it('당기면 현황과 새로 확인한 기수의 사진 목록만 무효화한다', async () => {
  const fetchGeneration = vi.fn<() => Promise<unknown>>(() =>
    Promise.resolve({ isSuccess: true, data: { generationId: 30 } }),
  );
  state.generation = { ...state.generation, refetch: fetchGeneration };
  render(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
  pullToRefresh(screen.getByRole('heading', { name: '팀 세션 인증' }));
  expect(state.invalidate).not.toHaveBeenCalled();
  expect(fetchGeneration).not.toHaveBeenCalled();
  pullToRefresh(screen.getByRole('main'));

  await waitFor(() => expect(state.invalidate).toHaveBeenCalledTimes(3));
  expect(fetchGeneration).toHaveBeenCalledOnce();
  expect(state.invalidate.mock.calls.map(([options]) => options)).toEqual([
    { queryKey: ['week'], exact: true },
    { queryKey: ['progress'], exact: true },
    { queryKey: ['gallery', 30], exact: true },
  ]);
});

it('이번 주 현황이 없거나 일반 오류여도 기수 목록을 유지한다', async () => {
  const user = userEvent.setup();
  state.progress = { isSuccess: true, data: null, refetch };
  const { rerender } = render(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
  expect(screen.getByText('서버 세션 제목')).toBeInTheDocument();
  state.progress = { isError: true, error: new ApiError(503, undefined), refetch };
  rerender(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
  expect(screen.getByText('서버 세션 제목')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(refetch).toHaveBeenCalled();
});

it('권한 오류가 발생하면 이전에 성공한 사진을 숨긴다', () => {
  state.progress = { isError: true, error: new ApiError(403, undefined), refetch };
  render(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
  expect(screen.getByRole('alert')).toHaveTextContent('팀 세션 인증을 볼 권한이 없어요.');
  expect(screen.queryByText('서버 세션 제목')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: '웹 1팀 인증 사진 보기' })).not.toBeInTheDocument();
});

it('사진 목록 재조회가 403이면 기존 사진과 현황을 숨긴다', () => {
  const { rerender } = render(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
  expect(screen.getByRole('link', { name: '웹 1팀 인증 사진 보기' })).toBeVisible();
  state.gallery = { ...state.gallery, error: new ApiError(403, undefined), isFetching: false };
  rerender(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
  expect(screen.getByRole('alert')).toHaveTextContent('팀 세션 인증을 볼 권한이 없어요.');
  expect(screen.queryByRole('link', { name: '웹 1팀 인증 사진 보기' })).not.toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});

it('권한 오류에서 재시도하면 목록을 다시 표시한다', async () => {
  const user = userEvent.setup();
  const authorizedProgress = state.progress;
  state.progress = { isError: true, error: new ApiError(403, undefined), refetch };
  render(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
  expect(screen.queryByText('서버 세션 제목')).not.toBeInTheDocument();
  state.progress = authorizedProgress;
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByText('서버 세션 제목')).toBeInTheDocument();
});

it('유효하지 않은 기수 ID로 사진 목록 요청을 활성화하지 않는다', () => {
  state.generation = { isSuccess: true, data: { generationId: 0 }, refetch };
  state.gallery = { isPending: true, refetch };
  render(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
  expect(state.galleryCalls).toBe(0);
  expect(screen.getByText(/목록을 불러오지 못했어요/)).toBeInTheDocument();
});

it('팀이 0개여도 진행률을 표현하고 접근 불가 시 조회 화면을 열지 않는다', () => {
  state.progress = {
    isSuccess: true,
    data: {
      sessionId: 42,
      sessionName: '팀 세션',
      approvedTeamCount: 0,
      totalTeamCount: 0,
      teams: [],
    },
    refetch,
  };
  const { rerender } = render(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
  expect(screen.getByRole('progressbar')).toHaveAttribute('max', '1');
  state.canQuery = false;
  rerender(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
  expect(screen.queryByText('서버 세션 제목')).not.toBeInTheDocument();
});

it('이번 주 팀 세션이 없으면 현황 조회 없이 지난 사진 목록을 유지한다', () => {
  state.currentSessionId = undefined;
  state.progress = { error: new ApiError(403, undefined), refetch };
  render(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
  expect(screen.getByText('서버 세션 제목')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('세션 조회의 404는 현황 API의 정상 부재와 구분한다', () => {
  state.weekError = new ApiError(404, { code: 'TEAM_PHOTO_NOT_FOUND' });
  render(<TeamAttendanceGalleryPage FeedLink={TestFeedLink} />);
  expect(screen.getByRole('alert')).toHaveTextContent('이번 주 현황을 불러오지 못했어요.');
  expect(screen.getByText('서버 세션 제목')).toBeInTheDocument();
});
