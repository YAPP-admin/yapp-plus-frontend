/** 관리자 사이드바의 배포 환경별 문구와 접근성 이름을 검증합니다. */
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    search,
    activeOptions,
    inactiveProps,
    resetScroll,
    ...props
  }: React.ComponentProps<'a'> & {
    to: string;
    search?: unknown;
    activeOptions?: unknown;
    inactiveProps?: unknown;
    resetScroll?: unknown;
  }) => {
    void search;
    void activeOptions;
    void inactiveProps;
    void resetScroll;

    return (
      <a href={to} {...props}>
        {children}
      </a>
    );
  },
  useRouterState: () => false,
}));

vi.mock('~/features/admin-generation', () => ({
  useAdminGeneration: () => ({
    generations: [{ generationId: 33, generationNumber: 33, generationName: '33기' }],
    currentGeneration: { generationId: 33, generationNumber: 33, generationName: '33기' },
    selectGeneration: vi.fn<() => void>(),
  }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('관리자 배포 환경 표시', () => {
  it.each([
    [true, '관리자 개발 환경', 'YAPP+ 관리자 개발 환경'],
    [false, 'Admin workspace', 'YAPP+ Admin'],
  ])('배포 설정이 %s이면 올바른 문구를 표시한다', async (deployment, label, name) => {
    vi.stubEnv('ADMIN_DEV_DEPLOYMENT', deployment ? 'true' : '');
    vi.resetModules();
    const { SideNavigation } = await import('@seed-design/react');
    const { AdminSidebar } = await import('./admin-sidebar');
    render(
      <SideNavigation.Provider collapsed={false}>
        <AdminSidebar menu="sessions" />
      </SideNavigation.Provider>,
    );

    expect(within(screen.getByRole('link', { name })).getByText(label)).toBeVisible();
  });
});
