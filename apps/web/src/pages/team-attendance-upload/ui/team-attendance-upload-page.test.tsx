import type * as TeamAttendanceFeature from '@/features/team-attendance';
/** 사진 미리보기와 참석자 선택을 유지하고 최종 확인에서 접수한다. */
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { ScreenActiveContext } from '@/shared/lib/screen-activity';
import { teamAttendanceTargetSchema, type TeamAttendanceReceipt } from '@/features/team-attendance';
import { apiBaseUrl, server } from '@/mocks/server';
import { TeamAttendanceUploadPage } from './team-attendance-upload-page';
import {
  TeamAttendancePhotoDraftProvider,
  useTeamAttendancePhotoDraft,
} from '../model/team-attendance-photo-draft';

const gallery = vi.hoisted(() => ({ enabled: false }));
vi.mock('@/features/team-attendance', async (importOriginal) => ({
  ...(await importOriginal<typeof TeamAttendanceFeature>()),
  isTeamAttendanceGalleryEnabled: () => gallery.enabled,
}));

const auth = vi.hoisted(() => ({
  phase: 'SIGNED_IN',
  session: { userId: 1 },
  apiOptions: {},
}));
vi.mock('@/features/auth', () => ({ useNativeAuthSession: () => auth }));
vi.mock('@stackflow/react', () => ({
  useActivity: () => ({ isRoot: true }),
  useFlow: () => ({ replace: vi.fn<() => void>(), pop: vi.fn<() => void>() }),
}));
vi.mock('@/app/navigation/tab-link', () => ({
  TabLink: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));

const target = teamAttendanceTargetSchema.parse({
  sessionId: 1,
  teamId: 1,
  teamName: '검증 팀',
  selfMembershipId: 2,
  members: [
    { membershipId: 1, name: '강야뿌', positionLabel: 'PM' },
    { membershipId: 2, name: '김야뿌', positionLabel: 'Design' },
  ],
});
const onSubmitted = vi.fn<(receipt: TeamAttendanceReceipt) => void>();

function PhotoDraftFixture({ children }: { children: ReactNode }) {
  const { setPhoto } = useTeamAttendancePhotoDraft();
  useEffect(() => {
    setPhoto(new File(['abc'], 'team-attendance.jpg', { type: 'image/jpeg' }));
  }, [setPhoto]);
  return children;
}

function setup() {
  const client = new QueryClient();
  return {
    ...render(
      <QueryClientProvider client={client}>
        <TeamAttendancePhotoDraftProvider>
          <PhotoDraftFixture>
            <ScreenActiveContext value>
              <TeamAttendanceUploadPage target={target} onSubmitted={onSubmitted} />
            </ScreenActiveContext>
          </PhotoDraftFixture>
        </TeamAttendancePhotoDraftProvider>
      </QueryClientProvider>,
    ),
    client,
    user: userEvent.setup(),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  gallery.enabled = false;
  server.use(
    http.post(`${apiBaseUrl}/api/sessions/1/team-attendance-photos/presign`, () =>
      HttpResponse.json({
        imageKey: 'uploaded-key',
        uploadUrl: 'https://storage.test/photo',
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        signedHeaders: { 'Content-Type': 'image/jpeg' },
      }),
    ),
    http.put('https://storage.test/photo', () => new HttpResponse(null, { status: 200 })),
    http.post(`${apiBaseUrl}/api/sessions/1/team-attendance-photos`, () =>
      HttpResponse.json(
        { photoId: 1, submittedAt: '2026-11-16T00:00:00Z', status: 'PENDING' },
        { status: 201 },
      ),
    ),
  );
});

it('선택한 사진을 미리보기로 유지하고 확인 때 명단과 함께 접수한다', async () => {
  const { user } = setup();
  expect((await screen.findByAltText('선택한 팀 인증 사진')).getAttribute('src')).toMatch(/^blob:/);
  expect(screen.getByRole('checkbox', { name: /김야뿌/ })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: /김야뿌/ })).toBeDisabled();
  await user.click(screen.getByRole('checkbox', { name: /강야뿌/ }));
  await user.click(screen.getByRole('button', { name: '인증 사진 제출하기' }));
  await waitFor(() =>
    expect(onSubmitted).toHaveBeenCalledWith(
      expect.objectContaining({ teamName: '검증 팀', status: 'PENDING' }),
    ),
  );
});

function holdUpload(status: number) {
  let release: (() => void) | undefined;
  const upload = new Promise<void>((resolve) => {
    release = resolve;
  });
  const onUpload = vi.fn<() => void>();
  server.use(
    http.put('https://storage.test/photo', async () => {
      onUpload();
      await upload;
      return new HttpResponse(null, { status });
    }),
  );
  return { onUpload, release: () => release?.() };
}

it('업로드 중 버튼에 로딩을 표시하고 중복 제출을 막은 뒤 완료한다', async () => {
  const upload = holdUpload(200);
  const { user } = setup();
  const button = await screen.findByRole('button', { name: '인증 사진 제출하기' });

  try {
    await user.click(button);
    await waitFor(() => expect(upload.onUpload).toHaveBeenCalledOnce());
    expect(within(button).getByRole('progressbar', { name: '처리 중' })).toBeInTheDocument();
    expect(button).toHaveAccessibleName(/인증 사진 제출하기/);
    expect(button).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /강야뿌/ })).toBeDisabled();
    expect(screen.queryByText('인증 사진을 제출하고 있어요.')).not.toBeInTheDocument();
    expect(screen.queryByText('제출 중')).not.toBeInTheDocument();

    await user.click(button);
    await user.keyboard('{Enter}');
    expect(upload.onUpload).toHaveBeenCalledOnce();
    expect(onSubmitted).not.toHaveBeenCalled();
  } finally {
    upload.release();
  }

  await waitFor(() => expect(onSubmitted).toHaveBeenCalledOnce());
  expect(button).toBeDisabled();
  expect(within(button).queryByRole('progressbar')).not.toBeInTheDocument();
});

it('업로드 실패 시 로딩을 해제하고 사진과 명단을 유지해 재시도한다', async () => {
  const upload = holdUpload(400);
  const { user } = setup();
  const button = await screen.findByRole('button', { name: '인증 사진 제출하기' });
  await user.click(screen.getByRole('checkbox', { name: /강야뿌/ }));
  const previewUrl = screen.getByAltText('선택한 팀 인증 사진').getAttribute('src');

  try {
    await user.click(button);
    expect(await within(button).findByRole('progressbar', { name: '처리 중' })).toBeInTheDocument();
    expect(button).toBeDisabled();
  } finally {
    upload.release();
  }

  expect(await screen.findByRole('alert')).toHaveTextContent(
    '사진을 제출하지 못했어요. 다시 시도해 주세요.',
  );
  expect(button).toBeEnabled();
  expect(within(button).queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: /강야뿌/ })).toBeEnabled();
  expect(screen.getByRole('checkbox', { name: /강야뿌/ })).toBeChecked();
  expect(screen.getByAltText('선택한 팀 인증 사진')).toHaveAttribute('src', previewUrl);
  expect(onSubmitted).not.toHaveBeenCalled();

  server.use(http.put('https://storage.test/photo', () => new HttpResponse(null, { status: 200 })));
  await user.click(button);
  await waitFor(() => expect(onSubmitted).toHaveBeenCalledOnce());
  expect(within(button).queryByRole('progressbar')).not.toBeInTheDocument();
});

it('공개 설정이 활성화된 경우에만 승인 사진의 열람 대상을 제출 전에 안내한다', async () => {
  const { rerender, client, user } = setup();
  const previewSrc = (await screen.findByAltText('선택한 팀 인증 사진')).getAttribute('src');
  const notice = '운영진이 승인한 사진은 현재 기수 활동회원과 활동 운영진이 볼 수 있어요.';
  expect(screen.queryByText(notice)).not.toBeInTheDocument();
  await user.click(screen.getByRole('checkbox', { name: /강야뿌/ }));
  gallery.enabled = true;
  // 폼과 사진 초안을 유지한 채 설정에 따라 안내만 바뀌는지 확인한다.
  rerender(
    <QueryClientProvider client={client}>
      <TeamAttendancePhotoDraftProvider>
        <PhotoDraftFixture>
          <ScreenActiveContext value>
            <TeamAttendanceUploadPage target={target} onSubmitted={onSubmitted} />
          </ScreenActiveContext>
        </PhotoDraftFixture>
      </TeamAttendancePhotoDraftProvider>
    </QueryClientProvider>,
  );
  expect(await screen.findByText(notice)).toBeVisible();
  expect(screen.getByRole('checkbox', { name: /강야뿌/ })).toBeChecked();
  expect(screen.getByAltText('선택한 팀 인증 사진')).toHaveAttribute('src', previewSrc);
});
