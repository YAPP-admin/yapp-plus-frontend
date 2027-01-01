/** 라우터 통합 테스트마다 실제 라우트 트리에 데스크톱 셸, 인증과 모의 공지를 연결합니다. */
import type * as SeedDesign from '@seed-design/react';
import { render, screen } from '@testing-library/react';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { HttpResponse, http } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, vi } from 'vitest';
import type {
  AdminPostDetailResponse,
  AdminPostListResponse,
  AdminPostRecipientListResponse,
} from '@yapp-plus/api/generated';
import { apiBaseUrl, server } from './mocks/server';
import { Providers } from './providers';
import { getRouter } from './router';
import { clearAdminAccessToken, saveAdminAccessToken } from './features/login';
import type * as RootRouteModule from './routes/__root';

const noticeListResponse: AdminPostListResponse = {
  totalPostCount: 3,
  nextCursor: null,
  items: [
    {
      postId: 101,
      title: '예시 세션 안내',
      publishedAt: '2026-10-20T00:00:00Z',
      type: 'SESSION',
      audience: { type: 'GROUP', target: 'ALL_USERS', positions: [] },
      recipientCount: 4,
      readCount: 1,
      deadlineDate: null,
      daysUntilDeadline: null,
    },
    {
      postId: 102,
      title: '예시 제출 안내',
      publishedAt: '2026-10-21T00:00:00Z',
      type: 'ASSIGNMENT',
      audience: { type: 'GROUP', target: 'PLAYER', positions: [] },
      recipientCount: 4,
      readCount: 0,
      deadlineDate: '2026-11-01',
      daysUntilDeadline: 7,
    },
    {
      postId: 103,
      title: '예시 운영 안내',
      publishedAt: '2026-10-22T00:00:00Z',
      type: 'OPERATION',
      audience: { type: 'GROUP', target: 'COMPLETED_MEMBER', positions: [] },
      recipientCount: 1,
      readCount: 0,
      deadlineDate: null,
      daysUntilDeadline: null,
    },
  ],
};

/** 공지 상세 수정 흐름은 같은 초기 응답에서 필요한 필드만 대체합니다. */
export const noticeDetailResponse: AdminPostDetailResponse = {
  postId: 101,
  title: '예시 세션 안내',
  contentMarkdown: '화면 검증용 예시 공지입니다.',
  type: 'SESSION',
  audience: { type: 'GROUP', target: 'ALL_USERS', positions: [] },
  createdAt: '2026-10-20T00:00:00Z',
  publishedAt: '2026-10-20T00:00:00Z',
  updatedAt: '2026-10-20T00:00:00Z',
  recipientCount: 2,
  readCount: 1,
  assignment: null,
  images: [
    {
      imageKey: 'demo-image',
      filename: '세션 안내.PNG',
      contentType: 'image/png',
      sizeBytes: 1,
      displayOrder: 0,
      readUrl: 'https://api.yapp.test/images/demo-image',
    },
  ],
};

const noticeRecipientsResponse: AdminPostRecipientListResponse = {
  asOf: '2026-10-20T02:00:00Z',
  recipientCount: 2,
  readCount: 1,
  nextCursor: null,
  items: [
    {
      userId: 11,
      name: '예시 웹회원',
      generationNumber: 30,
      position: 'WEB',
      read: true,
      readAt: '2026-10-20T01:00:00Z',
    },
    {
      userId: 12,
      name: '예시 디자인회원',
      generationNumber: 30,
      position: 'DESIGN',
      read: false,
      readAt: null,
    },
  ],
};

// 기존 라우팅 회귀는 데스크톱 레이아웃에서 검증합니다.
vi.mock('@seed-design/react', async (importOriginal) => ({
  ...(await importOriginal<typeof SeedDesign>()),
  useBreakpointValue: () => false,
}));

vi.mock('./routes/__root', async (importOriginal) => {
  const original = await importOriginal<typeof RootRouteModule>();

  // 실제 라우트 설정은 유지하고 테스트의 body 안에 html 문서가 중첩되는 것만 피한다.
  Object.assign(original.Route.options, {
    shellComponent: ({ children }: { children: ReactNode }) => <Providers>{children}</Providers>,
  });

  return original;
});

beforeEach(() => {
  localStorage.clear();
  saveAdminAccessToken('router-test-token');
  server.use(
    http.get(`${apiBaseUrl}/api/admin/generations/:generationId/posts`, () =>
      HttpResponse.json(noticeListResponse),
    ),
    http.get(`${apiBaseUrl}/api/admin/generations/:generationId/posts/:postId`, () =>
      HttpResponse.json(noticeDetailResponse),
    ),
    http.get(`${apiBaseUrl}/api/admin/generations/:generationId/posts/:postId/recipients`, () =>
      HttpResponse.json(noticeRecipientsResponse),
    ),
  );
});

afterEach(() => {
  clearAdminAccessToken();
  vi.unstubAllEnvs();
});

/** 매번 새 라우터를 준비하고 기본 메모리 이력 대신 필요 시 브라우저 이력을 주입합니다. */
export async function renderRoute(
  path: string,
  history = createMemoryHistory({ initialEntries: [path] }),
) {
  const router = getRouter();
  router.update({ history });
  await router.load();
  render(<RouterProvider router={router} />);

  return router;
}

/** 기수 조회가 끝나고 관리자 메뉴를 사용할 수 있을 때까지 기다립니다. */
export async function waitForAdminWorkspace() {
  return screen.findByRole('navigation', { name: '주요 메뉴' });
}
