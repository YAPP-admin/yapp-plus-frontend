/** 기본 정보의 제어 입력, 오류 연결과 사진 미리보기 수명을 검증합니다. */
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import type { FlashBasicDraft } from '../model/flash-basic-draft';
import story from './flash-basic-fields.stories';
import { FlashBasicFields } from './flash-basic-fields';

const EMPTY: FlashBasicDraft = { title: '', body: '', photo: null };
const SAVED = { title: '한강 러닝', body: '같이 뛰어요', photo: { src: '/saved.png' } };

function Example() {
  const [draft, setDraft] = useState(EMPTY);

  return <FlashBasicFields value={draft} onChange={setDraft} />;
}

const file = (name: string) => new File(['photo'], name, { type: 'image/png' });
const picker = () => screen.getByLabelText<HTMLInputElement>('대표 사진 선택');
const preview = () => screen.getByRole('img', { name: '선택한 대표 사진' });
const add = () => screen.getByRole('button', { name: '대표 사진 추가' });
const replace = () => screen.getByRole('button', { name: '대표 사진 교체' });
const remove = () => screen.getByRole('button', { name: '대표 사진 삭제' });
afterEach(() => vi.restoreAllMocks());

it('초기에는 선택 표기나 오류가 없고 검증 시 각 필드에 오류 설명을 연결한다', async () => {
  const user = userEvent.setup();
  const Preview = story.component;
  const view = render(<Preview />);
  const title = screen.getByRole('textbox', { name: '번개 이름' });
  const body = screen.getByRole('textbox', { name: '내용' });
  expect(title).toBeRequired();
  expect(body).toBeRequired();
  expect(screen.queryByText(/\(선택\)/)).not.toBeInTheDocument();
  expect(screen.queryByText('번개 이름을 입력해 주세요.')).not.toBeInTheDocument();
  expect(add()).toHaveTextContent('0/1');
  view.rerender(<Preview showErrors />);
  await screen.findByText('번개 이름을 입력해 주세요.');
  expect(title).toHaveAccessibleDescription(/번개 이름을 입력해 주세요/);
  expect(body).toHaveAccessibleDescription(/내용을 입력해 주세요/);
  expect(add()).toHaveAccessibleDescription(/대표 사진을 추가해 주세요/);
  expect(add()).toHaveAttribute('aria-invalid', 'true');
  await user.type(title, '산책');
  expect(title).not.toBeInvalid();
  expect(body).toBeInvalid();
  expect(add()).toBeInvalid();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:photo');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  await user.upload(picker(), file('cover.png'));
  expect(replace()).not.toBeInvalid();
  expect(body).toBeInvalid();
});

it('한글과 이모지 붙여넣기에 상한을 적용하고 내용에만 글자 수를 표시한다', async () => {
  const user = userEvent.setup();
  render(<Example />);
  const title = screen.getByRole('textbox', { name: '번개 이름' });
  const body = screen.getByRole('textbox', { name: '내용' });
  await user.click(title);
  await user.paste(`${'가'.repeat(29)}👩‍💻나`);
  await user.click(body);
  await user.paste(`${'가'.repeat(299)}😀나`);
  expect(title).toHaveValue(`${'가'.repeat(29)}👩‍💻`);
  expect(body).toHaveValue(`${'가'.repeat(299)}😀`);
  expect(screen.queryByText('/30')).not.toBeInTheDocument();
  expect(screen.getByText('/300').parentElement).toHaveTextContent('300/300');
});

it('기존 사진 교체 취소와 잘못된 파일 선택은 수정 초안을 보존한다', async () => {
  const user = userEvent.setup({ applyAccept: false });
  const onChange = vi.fn<(draft: FlashBasicDraft) => void>();
  render(<FlashBasicFields value={SAVED} onChange={onChange} />);
  const open = vi.spyOn(picker(), 'click');
  await user.click(replace());
  expect(open).toHaveBeenCalledOnce();
  // oxlint-disable-next-line testing-library/prefer-user-event -- 선택 취소로 빈 FileList가 전달되는 환경을 재현합니다.
  fireEvent.change(picker(), { target: { files: new DataTransfer().files } });
  await user.upload(picker(), new File(['photo'], 'cover.webp', { type: 'image/webp' }));
  expect(replace()).toHaveAccessibleDescription(/이미지 파일을 선택/);
  await user.upload(picker(), new File([], 'empty.png', { type: 'image/png' }));
  expect(replace()).toHaveAccessibleDescription(/1바이트/);
  const large = new File([new Uint8Array(10_485_761)], 'large.jpg', { type: 'image/jpeg' });
  await user.upload(picker(), large);
  expect(replace()).toHaveAccessibleDescription(/10MB/);
  expect(preview()).toHaveAttribute('src', SAVED.photo.src);
  expect(onChange).not.toHaveBeenCalled();
  const next = file('new.png');
  await user.upload(picker(), next);
  expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...SAVED, photo: { file: next } });
});

it('두 장이 전달돼도 한 장만 유지하고 교체 후 초과 오류를 해제한다', async () => {
  const user = userEvent.setup();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:photo');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  render(<Example />);
  const files = new DataTransfer();
  files.items.add(file('a.png'));
  files.items.add(file('b.png'));

  // change에 files를 직접 지정하면 다음 업로드에도 이전 목록이 남아 한 번만 주입합니다.
  vi.spyOn(picker(), 'files', 'get').mockReturnValueOnce(files.files);
  // oxlint-disable-next-line testing-library/prefer-user-event -- user.upload는 단일 선택 입력에서 두 번째 파일을 미리 버립니다.
  fireEvent.change(picker());
  expect(screen.getByRole('alert')).toHaveTextContent('1장만');
  expect(screen.getAllByRole('img')).toHaveLength(1);
  expect(add()).toHaveTextContent('1/1');
  expect(replace()).toHaveFocus();
  await user.upload(picker(), file('replacement.png'));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('사진 교체·삭제·종료 시 로컬 URL을 해제하고 같은 파일을 다시 선택할 수 있다', async () => {
  let id = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++id}`);
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const user = userEvent.setup();
  const view = render(<Example />);
  const second = file('b.png');
  await user.upload(picker(), file('a.png'));
  expect(preview()).toHaveAttribute('src', 'blob:1');
  await user.type(screen.getByRole('textbox', { name: '번개 이름' }), '산책');
  expect(preview()).toHaveAttribute('src', 'blob:1');
  expect(revoke).not.toHaveBeenCalled();
  await user.click(replace());
  await user.upload(picker(), second);
  expect(preview()).toHaveAttribute('src', 'blob:2');
  expect(revoke).toHaveBeenCalledWith('blob:1');
  await user.click(remove());
  expect(revoke).toHaveBeenCalledWith('blob:2');
  expect(add()).toHaveFocus();
  await user.click(add());
  await user.upload(picker(), second);
  expect(preview()).toHaveAttribute('src', 'blob:3');
  view.unmount();
  expect(revoke).toHaveBeenCalledWith('blob:3');
});
