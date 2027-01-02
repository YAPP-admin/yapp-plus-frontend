/** 회원 정정 폼이 원래 소속과 변경할 기수를 구분해 서버에 전달하는지 검증한다. */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import {
  fakeAdminGenerationListItemResponse,
  fakeAdminMemberDetailResponse,
} from '@yapp-plus/api/generated/faker';
import { apiBaseUrl, server } from '~/mocks/server';
import { createAdminQueryClient } from '~/query-client';
import { memberSearchDefaults } from '../model/member-search';
import { ApiMemberEditDialog } from './api-member-edit-dialog';

it.each([33, 34])(
  'STAFF 회원 정정은 선택한 %s기수를 targetGenerationId로 보낸다',
  async (target) => {
    const detail = {
      ...fakeAdminMemberDetailResponse(),
      memberId: 7,
      generationId: 33,
      name: '운영진',
      status: 'STAFF' as const,
      revision: 2,
      previousActivities: [],
      attendanceScore: null,
      changes: [],
    };
    let body: unknown;
    const onSaved = vi.fn<() => void>();
    const url = `${apiBaseUrl}/api/admin/generations/33/members/7`;
    server.use(
      http.get(url, () => HttpResponse.json(detail)),
      http.put(url, async ({ request }) => {
        body = await request.json();

        return HttpResponse.json(detail);
      }),
    );
    render(
      <QueryClientProvider client={createAdminQueryClient()}>
        <ApiMemberEditDialog
          generationId={33}
          generationNumber={33}
          generations={[33, 34].map((generationId) => ({
            ...fakeAdminGenerationListItemResponse(),
            generationId,
            generationNumber: generationId,
          }))}
          memberId={7}
          search={memberSearchDefaults}
          onClose={vi.fn<() => void>()}
          onSaved={onSaved}
        />
      </QueryClientProvider>,
    );
    const user = userEvent.setup();
    await screen.findByRole('textbox', { name: '이름' }, { timeout: 1500 });

    if (target !== 33) {
      await user.click(screen.getByRole('combobox', { name: '기수' }));
      await user.click(await screen.findByRole('option', { name: String(target) }));
    }
    await user.click(screen.getByRole('button', { name: '저장하기' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(body).toMatchObject({
      targetGenerationId: target,
      status: 'STAFF',
      expectedRevision: 2,
    });
    expect(body).not.toHaveProperty('generationId');
  },
);
