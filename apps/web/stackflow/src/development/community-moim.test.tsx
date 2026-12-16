import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SnackbarProvider } from '@yapp-plus/ui';
import { expect, it, vi } from 'vitest';
import { ScreenActiveContext } from '@/shared/lib/screen-activity';
import { CommunityMoim } from './community-moim';

it('필터와 준비 안내를 제공하고 비활성화 시 만들기 버튼을 제거한다', async () => {
  const user = userEvent.setup();
  const select = vi.fn<(studyId: string) => void>();
  const view = (active: boolean) => (
    <SnackbarProvider>
      <ScreenActiveContext value={active}>
        <CommunityMoim onSelectStudy={select} />
      </ScreenActiveContext>
    </SnackbarProvider>
  );
  const { rerender } = render(view(true));
  await user.click(screen.getByRole('button', { name: /세션 끝나고 공덕 저녁/ }));
  expect(await screen.findByText('번개 상세는 아직 준비 중이에요')).toBeVisible();
  await user.click(screen.getByRole('button', { name: /iOS 아키텍처 소모임/ }));
  expect(select).toHaveBeenCalledWith('preview-study');
  await user.click(screen.getByRole('radio', { name: '번개' }));
  await user.click(screen.getByRole('button', { name: '번개 만들기' }));
  expect(await screen.findByText('번개 만들기는 아직 준비 중이에요')).toBeVisible();
  rerender(view(false));
  expect(screen.queryByRole('button', { name: '번개 만들기' })).not.toBeInTheDocument();
  rerender(view(true));
  expect(screen.getByRole('radio', { name: '번개' })).toBeChecked();
});
