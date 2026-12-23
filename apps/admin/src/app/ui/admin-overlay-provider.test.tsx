/** 실제 SEED 모달과 Overlay Kit으로 열기·콜백·페이지 수명을 검증합니다. */
import { createContext, useContext, useState } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dialog, Portal } from '@seed-design/react';
import { seedThemeScript } from '@yapp-plus/ui/seed-theme';
import { useQueryClient } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
  useLocation,
} from '@tanstack/react-router';
import { expect, it, vi } from 'vitest';
import { overlay } from 'overlay-kit';
import { Providers } from '../../providers';
import { AdminOverlayProvider, SessionGenerationOverlayProvider } from './admin-overlay-provider';

const OVERLAY_TEST_QUERY_KEY = ['overlay-test'] as const;

function TestDialog({
  onConfirm,
  onClose,
}: {
  onConfirm: (value: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState('');
  const client = useQueryClient();
  const pathname = useLocation({ select: (location) => location.pathname });

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>연결 확인</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <p>
                {pathname}: {client.getQueryData<string>(OVERLAY_TEST_QUERY_KEY)}
              </p>
              <label>
                선택값
                <input value={draft} onChange={(event) => setDraft(event.target.value)} />
              </label>
            </Dialog.Body>
            <Dialog.Footer>
              <button type="button" onClick={onClose}>
                취소
              </button>
              <button type="button" onClick={() => onConfirm(draft)}>
                확인
              </button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

function GenerationScopedLauncher() {
  return (
    <button
      type="button"
      onClick={() => {
        overlay.open(({ unmount }) => <TestDialog onClose={unmount} onConfirm={unmount} />);
      }}
    >
      모달 열기
    </button>
  );
}

const GenerationContext = createContext(33);

function GenerationScopedHarness() {
  const generationId = useContext(GenerationContext);

  return (
    <Providers>
      <SessionGenerationOverlayProvider generationId={generationId}>
        <GenerationScopedLauncher />
      </SessionGenerationOverlayProvider>
    </Providers>
  );
}

async function setup() {
  const onConfirm = vi.fn<(value: string) => void>();
  function Launcher() {
    const client = useQueryClient();

    return (
      <button
        type="button"
        onClick={() => {
          client.setQueryData(OVERLAY_TEST_QUERY_KEY, '공유 캐시');
          overlay.open(({ unmount }) => (
            <TestDialog
              onClose={unmount}
              onConfirm={(value) => {
                onConfirm(value);
                unmount();
              }}
            />
          ));
        }}
      >
        모달 열기
      </button>
    );
  }
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <Providers>
          <AdminOverlayProvider>
            <Launcher />
          </AdminOverlayProvider>
        </Providers>
      ),
    }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);

  return { user: userEvent.setup(), router, onConfirm };
}

async function setupGenerationScoped() {
  const router = createRouter({
    routeTree: createRootRoute({ component: GenerationScopedHarness }),
    history: createMemoryHistory({ initialEntries: ['/sessions'] }),
  });
  await router.load();
  const { rerender } = render(
    <GenerationContext value={33}>
      <RouterProvider router={router} />
    </GenerationContext>,
  );

  return {
    user: userEvent.setup(),
    changeGeneration: (generationId: number) =>
      rerender(
        <GenerationContext value={generationId}>
          <RouterProvider router={router} />
        </GenerationContext>,
      ),
  };
}

it('모달이 Query·Router 컨텍스트를 공유하고 확인값을 콜백으로 전달한 뒤 제거된다', async () => {
  const { user, onConfirm } = await setup();
  await user.click(screen.getByRole('button', { name: '모달 열기' }));
  expect(await screen.findByText('/: 공유 캐시')).toBeVisible();
  await user.type(screen.getByLabelText('선택값'), '선택한 일정');
  await user.click(screen.getByRole('button', { name: '확인' }));
  expect(onConfirm).toHaveBeenCalledExactlyOnceWith('선택한 일정');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('시스템 테마가 바뀌어도 Portal 모달의 입력과 포커스를 유지한다', async () => {
  let dark = false;
  const events = new EventTarget();
  const previousScheme = document.documentElement.dataset.seedUserColorScheme;
  vi.spyOn(window, 'matchMedia').mockImplementation(() => ({
    get matches() {
      return dark;
    },
    media: '(prefers-color-scheme: dark)',
    onchange: null,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => true,
  }));

  try {
    window.eval(seedThemeScript);
    const { user } = await setup();
    await user.click(screen.getByRole('button', { name: '모달 열기' }));
    const input = await screen.findByLabelText('선택값');
    await user.type(input, '유지할 초안');
    const dialog = screen.getByRole('dialog');
    expect(dialog.closest('[data-seed-user-color-scheme="light"]')).toBe(document.documentElement);

    dark = true;
    events.dispatchEvent(new Event('change'));
    expect(dialog.closest('[data-seed-user-color-scheme="dark"]')).toBe(document.documentElement);
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(input).toHaveValue('유지할 초안');
    expect(input).toHaveFocus();
  } finally {
    vi.restoreAllMocks();

    if (previousScheme === undefined) {
      delete document.documentElement.dataset.seedUserColorScheme;
    } else {
      document.documentElement.dataset.seedUserColorScheme = previousScheme;
    }
  }
});

it('검색 조건만 바뀌면 초안을 유지하고 pathname이 바뀌면 모달을 제거한다', async () => {
  const { user, router, onConfirm } = await setup();
  await user.click(screen.getByRole('button', { name: '모달 열기' }));
  await user.type(await screen.findByLabelText('선택값'), '유지할 초안');
  await act(async () => {
    router.history.push('/?type=team');
    await router.load();
  });
  expect(screen.getByLabelText('선택값')).toHaveValue('유지할 초안');
  await act(async () => {
    router.history.push('/next');
    await router.load();
  });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(onConfirm).not.toHaveBeenCalled();
});

it('세션 경로에서 기수를 전환하면 열린 모달을 제거한다', async () => {
  const { user, changeGeneration } = await setupGenerationScoped();
  await user.click(screen.getByRole('button', { name: '모달 열기' }));
  await user.type(await screen.findByLabelText('선택값'), '기수별 초안');

  // 모달이 열린 동안 외부에서 바뀐 기수 값을 Provider에 전달합니다.
  changeGeneration(32);

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
