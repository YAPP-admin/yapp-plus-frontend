/** 증빙 사진의 선택·미리보기와 폼 단계 전환 시 보존을 검증합니다. */
import { readFileSync } from 'node:fs';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  isPhotoPickerSupported,
  pickPhotos,
  type pickAttendancePhoto,
} from '@yapp-plus/app-bridge/web';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { usePhotoPicker } from '@/shared/lib/use-photo-picker';
import { useSettlementForm } from '../model/settlement-form';
import { MAX_SETTLEMENT_PROOF_BYTES } from '../model/settlement-proofs';
import { SettlementProofs } from './settlement-proofs';

vi.mock('@yapp-plus/app-bridge/web', () => ({
  isPhotoPickerSupported: vi.fn<typeof isPhotoPickerSupported>(() => false),
  pickPhotos: vi.fn<typeof pickPhotos>(),
  pickAttendancePhoto: vi.fn<typeof pickAttendancePhoto>(),
}));

function Draft() {
  const { form } = useSettlementForm();
  const picker = usePhotoPicker((files) => {
    form.setFieldValue('proofs', (proofs) => [
      ...proofs,
      ...files.map((file) => ({ id: crypto.randomUUID(), file, status: 'pending' as const })),
    ]);
  });
  const [visible, setVisible] = useState(true);

  return (
    <>
      <button type="button" onClick={() => setVisible(!visible)}>
        단계 전환
      </button>
      {visible && (
        <form.Field name="proofs">
          {(field) => (
            <SettlementProofs
              value={field.state.value}
              onChange={field.handleChange}
              photo={picker}
            />
          )}
        </form.Field>
      )}
    </>
  );
}
const photo = (name: string) => new File(['photo'], name, { type: 'image/png' });
function mount() {
  let id = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:proof-${++id}`);
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

  return {
    view: render(
      <QueryClientProvider client={new QueryClient()}>
        <Draft />
      </QueryClientProvider>,
    ),
    revoke,
  };
}
afterEach(() => vi.restoreAllMocks());

it('지원 앱에서 남은 장수만 요청하고 일부 실패와 취소에도 기존 사진을 보존한다', async () => {
  vi.mocked(isPhotoPickerSupported).mockReturnValue(true);
  vi.mocked(pickPhotos)
    .mockResolvedValueOnce({
      status: 'SUCCESS',
      photos: [
        {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
          sizeBytes: 3,
          width: 1,
          height: 1,
          base64: 'YWJj',
        },
      ],
      failures: ['TOO_LARGE'],
    })
    .mockResolvedValueOnce({ status: 'CANCELLED' });
  mount();
  const user = userEvent.setup();
  screen.getByRole('button', { name: '증빙 사진 추가' }).focus();
  await user.keyboard('{Enter}');
  expect(await screen.findByRole('button', { name: '증빙 사진 1 크게 보기' })).toBeVisible();
  expect(pickPhotos).toHaveBeenNthCalledWith(1, { source: 'library', maxFiles: 5 });
  expect(screen.getByRole('alert')).toHaveTextContent('1장의 사진을 추가하지 못했어요');
  await user.click(screen.getByRole('button', { name: '증빙 사진 추가' }));
  expect(pickPhotos).toHaveBeenNthCalledWith(2, { source: 'library', maxFiles: 4 });
  expect(screen.getAllByRole('button', { name: /크게 보기/ })).toHaveLength(1);
  vi.mocked(isPhotoPickerSupported).mockReturnValue(false);
});

it('선택·확대·단계 왕복 후에도 사진을 유지하고 삭제 시 대표와 URL 수명을 정리한다', async () => {
  const { view, revoke } = mount();

  // 배포 빌드처럼 첨부 항목 스타일이 나중에 적용돼도 사진과 확대 버튼이 보여야 합니다.
  const css = new URL(import.meta.resolve('@seed-design/css/recipes/attachment-input-item.css'));
  render(<style>{readFileSync(css, 'utf8')}</style>);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText('증빙 사진 선택'), [photo('1.png'), photo('2.png')]);
  const thumbnail = screen.getByAltText('증빙 사진 1');
  expect(thumbnail).toBeVisible();
  expect(thumbnail).toHaveAttribute('src', expect.stringMatching(/^blob:/));
  expect(screen.getByText('대표 사진')).toBeVisible();
  await user.click(screen.getByRole('button', { name: '증빙 사진 1 크게 보기' }));
  const dialog = await screen.findByRole('dialog', { name: '증빙 사진 1' });
  expect(dialog).toBeVisible();
  expect(screen.getByLabelText('증빙 사진')).not.toContainElement(dialog);
  expect(screen.getByAltText('증빙 사진 1 원본')).toHaveAttribute(
    'src',
    thumbnail.getAttribute('src'),
  );
  await user.click(screen.getByRole('button', { name: '닫기' }));
  await user.click(screen.getByRole('button', { name: '단계 전환' }));
  await user.click(screen.getByRole('button', { name: '단계 전환' }));
  expect(screen.getAllByRole('button', { name: /크게 보기/ })).toHaveLength(2);
  const url = screen.getByRole('img', { name: '증빙 사진 1' }).getAttribute('src');
  await user.click(screen.getByRole('button', { name: '증빙 사진 1 삭제' }));
  expect(revoke).toHaveBeenCalledWith(url);
  expect(screen.getAllByText('대표 사진')).toHaveLength(1);
  const remainingUrl = screen.getByRole('img', { name: '증빙 사진 1' }).getAttribute('src');
  view.unmount();
  expect(revoke).toHaveBeenCalledWith(remainingUrl);
});

it('SEED가 거절한 파일의 사유를 안내하고 유효한 파일은 추가한다', () => {
  mount();
  const input = screen.getByLabelText('증빙 사진 선택');

  // happy-dom의 파일 input 초기화 뒤 userEvent.upload가 FileList.item을 잃습니다.
  // 반복 선택의 change만 실제 FileList로 전달하고 클릭·확대는 userEvent로 검증합니다.
  const select = (files: File[]) => {
    const transfer = new DataTransfer();
    files.forEach((file) => transfer.items.add(file));
    // oxlint-disable-next-line testing-library/prefer-user-event -- happy-dom의 반복 파일 선택을 실제 FileList로 재현합니다.
    fireEvent.change(input, { target: { files: transfer.files } });
  };
  select([photo('original.png')]);
  select([photo('valid.png'), new File(['gif'], 'bad.gif', { type: 'image/gif' })]);
  expect(screen.getByRole('alert')).toHaveTextContent('JPEG 또는 PNG');
  select([
    new File([new Uint8Array(MAX_SETTLEMENT_PROOF_BYTES + 1)], 'large.png', { type: 'image/png' }),
  ]);
  expect(screen.getByRole('alert')).toHaveTextContent('10MB 이하');
  expect(screen.getAllByRole('button', { name: /크게 보기/ })).toHaveLength(2);
  select([
    new File([new Uint8Array(MAX_SETTLEMENT_PROOF_BYTES)], 'limit.png', { type: 'image/png' }),
  ]);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: /크게 보기/ })).toHaveLength(3);
  select(Array.from({ length: 3 }, (_, i) => photo(`${i}.png`)));
  expect(screen.getByRole('alert')).toHaveTextContent('최대 5장');
  expect(screen.getAllByRole('button', { name: /크게 보기/ })).toHaveLength(5);
});
