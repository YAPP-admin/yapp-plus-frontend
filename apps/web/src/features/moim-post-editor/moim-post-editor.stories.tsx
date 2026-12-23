/** 사진과 본문의 필수·선택 조건과 오류 상태를 검수합니다. */
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { MoimPostEditor, type MoimPostDraft, type MoimPostErrors } from '.';

function Example({
  minPhotos = 1,
  bodyRequired = true,
  initialBody = '',
  errors,
  photoCount = 0,
}: {
  minPhotos?: number;
  bodyRequired?: boolean;
  initialBody?: string;
  errors?: MoimPostErrors;
  photoCount?: number;
}) {
  const [value, setValue] = useState<MoimPostDraft>(() => ({
    photos: Array.from({ length: photoCount }, (_, index) => ({
      id: `photo-${index}`,
      file: new File(
        [
          '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#aab8bd"/></svg>',
        ],
        `photo-${index}.svg`,
        { type: 'image/svg+xml' },
      ),
      status: 'pending',
    })),
    body: initialBody,
  }));

  return (
    <div style={{ padding: 16 }}>
      <MoimPostEditor
        value={value}
        onChange={setValue}
        minPhotos={minPhotos}
        bodyRequired={bodyRequired}
        bodyPlaceholder="활동 내용을 입력해 주세요"
        errors={errors}
      />
    </div>
  );
}
const meta = { title: '웹/모임/사진·본문 입력', component: Example } satisfies Meta<typeof Example>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Required: Story = {};
export const Optional: Story = { args: { minPhotos: 0, bodyRequired: false } };
export const FlashRecord: Story = { args: { minPhotos: 1, bodyRequired: false } };
export const BodyLimit: Story = { args: { initialBody: '가'.repeat(500) } };
export const FieldErrors: Story = {
  args: { errors: { photos: '사진을 1장 이상 추가해 주세요.', body: '내용을 입력해 주세요.' } },
};

export const WithPhotos: Story = {
  args: { photoCount: 3 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: '선택한 사진 1' })).toBeVisible();
    await expect(canvas.getByText('대표 사진')).toBeVisible();
    await expect(canvas.getByRole('textbox')).toHaveStyle({ minHeight: '200px' });
  },
};
export const PhotoLimit: Story = { args: { photoCount: 10 } };
