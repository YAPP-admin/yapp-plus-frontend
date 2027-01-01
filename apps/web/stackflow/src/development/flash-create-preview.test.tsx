/** 검수 목록에서 실제 입력을 제출하고 생성된 번개의 표시와 사진 수명을 확인합니다. */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { MoimListPreview } from './moim-list-preview';
import { MoimPreviewContent } from './moim-preview';

afterEach(() => vi.restoreAllMocks());

const cards = () => within(screen.getByRole('list', { name: '모임 목록' }));

async function createFlash(day: '오늘' | '내일') {
  const user = userEvent.setup();
  let id = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:photo-${++id}`);
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  render(
    <MoimPreviewContent
      renderPreview={(scenario) => <MoimListPreview scenario={scenario} initialFilter="flash" />}
    />,
  );
  await user.click(screen.getByRole('button', { name: '번개 만들기' }));
  const form = within(screen.getByRole('form', { name: '번개 만들기' }));
  await user.type(form.getByRole('textbox', { name: '번개 이름' }), '저녁 산책');
  await user.type(form.getByRole('textbox', { name: '내용' }), '공원에서 만나요');
  await user.upload(
    form.getByLabelText('대표 사진 선택'),
    new File(['cover'], 'cover.png', { type: 'image/png' }),
  );
  const preview = form.getByRole('img', { name: '선택한 대표 사진' }).getAttribute('src');

  async function pressPickerButton(name: string) {
    const button = await screen.findByRole('button', { name });
    button.focus();
    await user.keyboard('{Enter}');
  }
  async function confirmPicker() {
    await pressPickerButton('확인');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  }
  await user.click(form.getByRole('button', { name: /번개 날짜 선택/ }));

  if (day === '내일') {
    await pressPickerButton('2026년 12월 15일 화요일');
  }
  await confirmPicker();
  await user.click(form.getByRole('checkbox', { name: '나중에 정할게요' }));
  await user.click(form.getByRole('button', { name: /모집 마감 날짜 선택/ }));
  await confirmPicker();
  await user.click(form.getByRole('button', { name: /모집 마감 시간 선택/ }));

  for (const name of ['오전/오후', '분']) {
    const column = await screen.findByRole('spinbutton', { name });
    column.focus();
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(column).toHaveValue(1));
  }
  await confirmPicker();
  await user.type(form.getByRole('textbox', { name: '최대 인원' }), '7');
  await user.dblClick(form.getByRole('button', { name: '번개 만들기' }));

  expect(await screen.findByText('번개를 만들었어요')).toBeVisible();
  expect(revoke).toHaveBeenCalledWith(preview);
  await user.click(screen.getByRole('button', { name: '확인' }));
  await waitFor(() => expect(screen.queryByText('번개를 만들었어요')).not.toBeInTheDocument());
  expect(screen.getByRole('radio', { name: '번개' })).toBeChecked();

  return { user, revoke };
}

it('연속 제출해도 맨 앞에 한 번만 추가하고 상세와 같은 사진·일정·방장 인원을 표시한다', async () => {
  const { user, revoke } = await createFlash('내일');
  const card = cards().getByRole('button', { name: /저녁 산책/ });
  expect(cards().getAllByRole('button')[0]).toBe(card);
  expect(card).toHaveAccessibleName(
    /모집 중 .*공원에서 만나요 .*12\.15 \(화\) 시간 추후 협의 1 \/ 7명/,
  );
  const src = within(card).getByAltText<HTMLImageElement>('').src;
  expect(src).toMatch(/^blob:/);
  await user.click(card);

  const detail = within(screen.getByRole('article', { name: '번개 상세' }));
  expect(detail.getByRole('heading', { name: '저녁 산책' })).toBeVisible();
  expect(detail.getByText('2026.12.15 (화) 시간 추후 협의')).toBeVisible();
  expect(detail.getByText('12.14 (월) 12:01')).toBeVisible();
  expect(detail.getByRole('listitem')).toHaveTextContent(/방장.*나/);
  expect(detail.getAllByText('1/7명')).toHaveLength(2);
  expect(detail.getAllByAltText('').some((image) => image.getAttribute('src') === src)).toBe(true);
  expect(detail.queryByRole('button', { name: '참여 취소하기' })).not.toBeInTheDocument();
  await user.click(detail.getByRole('button', { name: '뒤로가기' }));
  expect(cards().getByRole('button', { name: /저녁 산책/ })).toBeVisible();
  expect(revoke).not.toHaveBeenCalledWith(src);
  await user.click(screen.getByRole('button', { name: '현재 예시 초기화' }));
  expect(revoke).toHaveBeenCalledWith(src);
  expect(cards().queryByRole('button', { name: /저녁 산책/ })).not.toBeInTheDocument();
}, 15000);

it('당일 일정은 목록에서 제외하되 별도 검수 영역에서 상세를 연다', async () => {
  const { user } = await createFlash('오늘');
  expect(cards().queryByRole('button', { name: /저녁 산책/ })).not.toBeInTheDocument();
  const today = within(screen.getByRole('region', { name: '당일 번개 검수' }));
  await user.click(today.getByRole('button', { name: /저녁 산책/ }));
  expect(screen.getByRole('article', { name: '번개 상세' })).toHaveTextContent(
    '2026.12.14 (월) 시간 추후 협의',
  );
}, 15000);
