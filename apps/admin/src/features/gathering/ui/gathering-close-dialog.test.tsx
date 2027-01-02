/** 소모임 종료·삭제 확인 창의 오류별 안내와 종료 전환을 검증합니다. */
import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { apiBaseUrl, server } from '~/mocks/server';
import { createAdminQueryClient } from '~/query-client';
import { GatheringCloseDialog, type GatheringCloseAction } from './gathering-close-dialog';

const ENDPOINT = `${apiBaseUrl}/api/admin/gatherings/:gatheringId`;

function failWith(status: number) {
  return () => HttpResponse.json({ code: 'ERROR', message: '서버 원문' }, { status });
}

function renderDialog(initialAction: GatheringCloseAction) {
  const onDone = vi.fn<(action: GatheringCloseAction) => void>();
  const onMissing = vi.fn<() => void>();
  render(
    <QueryClientProvider client={createAdminQueryClient()}>
      <GatheringCloseDialog
        gathering={{ id: 7, title: '독서 모임' }}
        initialAction={initialAction}
        onClose={() => undefined}
        onDone={onDone}
        onMissing={onMissing}
      />
    </QueryClientProvider>,
  );

  return { onDone, onMissing };
}

it('지워진 인증 글 때문에 삭제할 수 없으면 종료로 바꿔 이어서 처리한다', async () => {
  server.use(http.delete(ENDPOINT, failWith(409)));
  const user = userEvent.setup();
  const { onDone } = renderDialog('delete');

  await user.click(screen.getByRole('button', { name: '삭제' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('지워진 인증 글이 있어');
  expect(screen.getByRole('alertdialog', { name: '소모임을 종료할까요?' })).toBeVisible();
  expect(onDone).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: '종료' }));
  await vi.waitFor(() => expect(onDone).toHaveBeenCalledExactlyOnceWith('end'));
});

it('이미 삭제된 소모임이면 오류 대신 화면에 알린다', async () => {
  server.use(http.delete(ENDPOINT, failWith(404)));
  const user = userEvent.setup();
  const { onMissing } = renderDialog('delete');

  await user.click(screen.getByRole('button', { name: '삭제' }));
  await vi.waitFor(() => expect(onMissing).toHaveBeenCalledOnce());
});

it.each([
  [401, '로그인이 만료되었어요. 다시 로그인해 주세요.'],
  [409, '활동 중인 소모임만 종료할 수 있어요. 새로고침해 상태를 확인해 주세요.'],
  [503, '소모임을 종료하지 못했어요. 다시 시도해 주세요.'],
])('종료가 %i로 실패하면 창을 유지하고 안내한다', async (status, message) => {
  server.use(http.post(`${ENDPOINT}/end`, failWith(status)));
  const user = userEvent.setup();
  const { onDone } = renderDialog('end');

  await user.click(screen.getByRole('button', { name: '종료' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.getByRole('button', { name: '종료' })).toBeEnabled();
  expect(onDone).not.toHaveBeenCalled();
});
