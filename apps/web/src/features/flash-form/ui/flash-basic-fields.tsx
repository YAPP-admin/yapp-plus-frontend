/** 번개의 기본 정보만 편집하며 일정과 제출 상태는 상위 화면이 관리합니다. */
import { VStack } from '@seed-design/react';
import { TextField, TextFieldInput, TextFieldTextarea } from '@yapp-plus/ui';
import {
  BODY_LIMIT,
  TITLE_LIMIT,
  hasFlashPhoto,
  type FlashBasicDraft,
  type FlashBasicErrors,
} from '../model/flash-basic-draft';
import { FlashPhotoField } from './flash-photo-field';

const EMPTY_ERRORS: FlashBasicErrors = {};

/** 편집 시 다른 필드를 보존한 새 초안을 전달하고 상위 화면이 제공한 오류만 표시합니다. */
export function FlashBasicFields({
  value,
  onChange,
  errors = EMPTY_ERRORS,
}: {
  value: FlashBasicDraft;
  onChange: (draft: FlashBasicDraft) => void;
  errors?: FlashBasicErrors;
}) {
  return (
    <VStack gap="x7" minWidth="0">
      <TextField
        label="번개 이름"
        labelWeight="bold"
        size="large"
        required
        maxGraphemeCount={TITLE_LIMIT}
        hideCharacterCount
        value={value.title}
        onValueChange={({ slicedValue }) => onChange({ ...value, title: slicedValue })}
        invalid={Boolean(errors.title)}
        errorMessage={errors.title}
      >
        <TextFieldInput placeholder="번개 이름을 입력해 주세요" />
      </TextField>
      <VStack gap="x4" minWidth="0">
        <TextField
          label="내용"
          labelWeight="bold"
          size="large"
          required
          maxGraphemeCount={BODY_LIMIT}
          value={value.body}
          onValueChange={({ slicedValue }) => onChange({ ...value, body: slicedValue })}
          invalid={Boolean(errors.body)}
          errorMessage={errors.body}
        >
          <TextFieldTextarea placeholder="장소, 준비물 등을 적어 주세요" />
        </TextField>
        <FlashPhotoField
          photo={hasFlashPhoto(value.photo) ? value.photo : null}
          error={errors.photo}
          onChange={(photo) => onChange({ ...value, photo })}
        />
      </VStack>
    </VStack>
  );
}
