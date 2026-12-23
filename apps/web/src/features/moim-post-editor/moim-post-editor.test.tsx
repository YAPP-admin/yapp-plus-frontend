/** 사진과 본문 입력의 경계와 초안 수명을 검증합니다. */
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { MoimPostEditor, validateMoimPostDraft, type MoimPostDraft } from '.';

function Example() {
  const [draft, setDraft] = useState<MoimPostDraft>({ photos: [], body: '' });

  return (
    <MoimPostEditor
      value={draft}
      onChange={setDraft}
      minPhotos={1}
      bodyRequired
      bodyPlaceholder="내용 입력"
    />
  );
}
const photo = (index: number) => new File(['photo'], `${index}.png`, { type: 'image/png' });
afterEach(() => vi.restoreAllMocks());

it('필수 조건은 소비 화면이 지정하며 공백 본문을 빈 값으로 검사한다', () => {
  const draft = { photos: [], body: '  \n' };
  expect(validateMoimPostDraft(draft, { minPhotos: 0, bodyRequired: false })).toEqual({});
  expect(validateMoimPostDraft(draft, { minPhotos: 1, bodyRequired: true })).toEqual({
    photos: '사진을 1장 이상 추가해 주세요.',
    body: '내용을 입력해 주세요.',
  });
  expect(draft.body).toBe('  \n');
});

it('사진 11장 중 10장만 추가하고 삭제하면 해당 미리보기를 해제한다', async () => {
  let id = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++id}`);
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const user = userEvent.setup();
  const view = render(<Example />);
  await user.upload(
    screen.getByLabelText('사진 선택'),
    Array.from({ length: 11 }, (_, i) => photo(i)),
  );
  expect(screen.getAllByRole('img')).toHaveLength(10);
  expect(screen.getByRole('alert')).toHaveTextContent('최대 10장');
  const url = screen.getByRole('img', { name: '선택한 사진 1' }).getAttribute('src');
  await user.click(screen.getByRole('button', { name: '사진 1 삭제' }));
  expect(revoke).toHaveBeenCalledWith(url);
  expect(screen.getAllByRole('img')).toHaveLength(9);
  view.unmount();
  expect(revoke).toHaveBeenCalledTimes(10);
});

it('본문은 500 grapheme까지 입력하고 카운터를 표시한다', async () => {
  const user = userEvent.setup();
  render(<Example />);
  const input = screen.getByRole('textbox', { name: /내용/ });
  await user.click(input);
  await user.paste(`${'가'.repeat(499)}😀나`);
  expect(input).toHaveValue(`${'가'.repeat(499)}😀`);
  expect(screen.getByText('/500').parentElement).toHaveTextContent('500/500');
});

it('한 장을 삭제하고 같은 파일을 다시 선택하면 새 미리보기가 표시된다', async () => {
  let id = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++id}`);
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const user = userEvent.setup();
  render(<Example />);
  const file = photo(1);
  const input = screen.getByLabelText('사진 선택');
  await user.upload(input, file);
  expect(screen.getByRole('img', { name: '선택한 사진 1' })).toHaveAttribute('src', 'blob:1');
  await user.click(screen.getByRole('button', { name: '사진 1 삭제' }));
  expect(revoke).toHaveBeenCalledWith('blob:1');
  await user.upload(input, file);
  expect(screen.getByRole('img', { name: '선택한 사진 1' })).toHaveAttribute('src', 'blob:2');
});

// 파일 선택 창 취소는 빈 FileList change로 전달되는 환경도 있습니다.
it('파일 선택 취소는 선택한 사진과 미리보기를 유지한다', async () => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:photo');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const user = userEvent.setup();
  render(<Example />);
  const input = screen.getByLabelText('사진 선택');
  await user.upload(input, photo(1));
  // oxlint-disable-next-line testing-library/prefer-user-event -- 빈 FileList change를 전달하는 파일 선택 취소를 재현합니다.
  fireEvent.change(input, { target: { files: new DataTransfer().files } });
  expect(screen.getByRole('img', { name: '선택한 사진 1' })).toHaveAttribute('src', 'blob:photo');
});

it('500자에서 마지막 글자를 지우고 이모지를 붙여넣는다', async () => {
  const user = userEvent.setup();
  render(<Example />);
  const input = screen.getByRole('textbox', { name: /내용/ });
  await user.click(input);
  await user.paste('가'.repeat(500));
  await user.keyboard('{Backspace}');
  expect(screen.getByText('/500').parentElement).toHaveTextContent('499/500');
  await user.paste('😀');
  expect(input).toHaveValue(`${'가'.repeat(499)}😀`);
  expect(screen.getByText('/500').parentElement).toHaveTextContent('500/500');
});
