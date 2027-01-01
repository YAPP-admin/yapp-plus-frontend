/** 번개 기본 정보의 편집 값과 COM-04 입력 조건을 정의합니다. */
import { z } from 'zod';

export const TITLE_LIMIT = 30;
export const BODY_LIMIT = 300;

const SEGMENTER = new Intl.Segmenter('ko', { granularity: 'grapheme' });
const PHOTO_SCHEMA = z
  .union([z.object({ src: z.string() }), z.object({ file: z.file() })])
  .nullable();

function textFieldSchema(limit: number, requiredMessage: string, lengthMessage: string) {
  return z
    .string()
    .refine((value) => Boolean(value.trim()), { error: requiredMessage, abort: true })
    .refine((value) => Array.from(SEGMENTER.segment(value)).length <= limit, lengthMessage);
}

/** TanStack Form에서 사용할 스키마입니다. 입력 원문과 기존 사진 주소를 그대로 보존합니다. */
export const flashBasicDraftSchema = z.object({
  title: textFieldSchema(
    TITLE_LIMIT,
    '번개 이름을 입력해 주세요.',
    `번개 이름은 최대 ${TITLE_LIMIT}자까지 입력할 수 있어요.`,
  ),
  body: textFieldSchema(
    BODY_LIMIT,
    '내용을 입력해 주세요.',
    `내용은 최대 ${BODY_LIMIT}자까지 입력할 수 있어요.`,
  ),
  photo: PHOTO_SCHEMA.refine(hasFlashPhoto, '대표 사진을 추가해 주세요.'),
});

/** 기존 사진 주소는 상위에서 관리하고 새 사진은 미리보기 주소 대신 파일로 전달합니다. */
export type FlashBasicDraft = z.input<typeof flashBasicDraftSchema>;

/** 상위 폼이 검증 결과에서 읽어 전달하는 필드별 메시지입니다. */
export type FlashBasicErrors = Partial<Record<keyof FlashBasicDraft, string>>;

/** 빈 주소로 복원된 사진은 입력과 검증 모두 미선택 상태로 취급합니다. */
export function hasFlashPhoto(photo: z.input<typeof PHOTO_SCHEMA>): boolean {
  return photo !== null && ('file' in photo || Boolean(photo.src.trim()));
}
