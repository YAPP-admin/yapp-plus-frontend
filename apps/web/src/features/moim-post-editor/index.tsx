/** 모임 기록의 사진과 본문 초안을 입력하며 제출과 저장은 상위 화면이 담당합니다. */
import { useId, useState } from 'react';
import { AttachmentInput, VStack } from '@seed-design/react';
import { IconCameraFill, IconXmarkFill } from '@karrotmarket/react-monochrome-icon';
import { Text, TextField, TextFieldTextarea } from '@yapp-plus/ui';
import * as styles from './moim-post-editor.css';

/** 사진의 File과 식별자는 화면 초안에만 보관하며 미리보기 URL은 포함하지 않습니다. */
export type MoimPostPhoto = NonNullable<AttachmentInput.RootProps['acceptedFileEntries']>[number];
/** 상위 화면이 소유하는 사진과 본문 초안입니다. */
export type MoimPostDraft = { photos: MoimPostPhoto[]; body: string };
/** 검수 또는 소비 화면이 정한 필수 조건입니다. */
export type MoimPostRequirements = { minPhotos: number; bodyRequired: boolean };
/** 소비 화면이 검증 시점에 전달하는 필드별 오류입니다. */
export type MoimPostErrors = { photos?: string; body?: string };

/** 입력값을 보존하면서 소비 화면의 필수 조건을 검사합니다. */
export function validateMoimPostDraft(
  draft: MoimPostDraft,
  requirements: MoimPostRequirements,
): MoimPostErrors {
  return {
    ...(draft.photos.length < requirements.minPhotos && {
      photos: `사진을 ${requirements.minPhotos}장 이상 추가해 주세요.`,
    }),
    ...(requirements.bodyRequired && !draft.body.trim() && { body: '내용을 입력해 주세요.' }),
  };
}

/** 변경은 전체 초안으로 전달하고 필수 조건과 오류 노출 시점은 소비 화면이 정합니다. */
export function MoimPostEditor({
  value,
  onChange,
  minPhotos,
  bodyRequired,
  bodyPlaceholder,
  errors = {},
}: MoimPostRequirements & {
  value: MoimPostDraft;
  onChange: (draft: MoimPostDraft) => void;
  bodyPlaceholder: string;
  errors?: MoimPostErrors;
}) {
  const descriptionId = useId();
  const errorId = useId();
  const [selectionError, setSelectionError] = useState('');
  return (
    <VStack gap="x7" minWidth="0">
      <VStack as="section" gap="x2" minWidth="0" aria-label="사진">
        <Text textStyle="t5Bold">
          사진{' '}
          {minPhotos === 0 && (
            <Text as="span" textStyle="t4Regular" color="fg.neutralSubtle">
              (선택)
            </Text>
          )}
        </Text>
        <AttachmentInput.Root
          accept="image/*"
          maxFiles={10}
          required={minPhotos > 0}
          invalid={Boolean(errors.photos)}
          acceptedFileEntries={value.photos}
          onAcceptedFileEntriesChange={(photos) => onChange({ ...value, photos })}
          onFileAccept={() => setSelectionError('')}
          onFileReject={(rejections) =>
            setSelectionError(
              rejections.some(({ errors: reasons }) => reasons.includes('TOO_MANY_FILES'))
                ? '사진은 최대 10장까지 추가할 수 있어요.'
                : '이미지 파일을 선택해 주세요.',
            )
          }
          preventDocumentDrop={false}
        >
          <AttachmentInput.HiddenInput aria-label="사진 선택" />
          <AttachmentInput.Container className={styles.row}>
            <AttachmentInput.Trigger
              aria-label="사진 추가"
              aria-describedby={
                errors.photos || selectionError ? `${descriptionId} ${errorId}` : descriptionId
              }
              aria-invalid={Boolean(errors.photos)}
            >
              <AttachmentInput.TriggerIcon general={<IconCameraFill />} />
              <Text textStyle="t2Regular">{value.photos.length}/10</Text>
            </AttachmentInput.Trigger>
            <AttachmentInput.ItemGroup>
              {value.photos.map((entry, index) => (
                <AttachmentInput.Item key={entry.id} fileEntry={entry}>
                  <AttachmentInput.ItemThumbnail>
                    <AttachmentInput.ItemImage alt={`선택한 사진 ${index + 1}`} />
                    {index === 0 && (
                      <AttachmentInput.ItemBadge>대표 사진</AttachmentInput.ItemBadge>
                    )}
                  </AttachmentInput.ItemThumbnail>
                  <AttachmentInput.ItemRemoveButton
                    aria-label={`사진 ${index + 1} 삭제`}
                    className={styles.removeButton}
                    onClick={() => setSelectionError('')}
                  >
                    <IconXmarkFill size={10} aria-hidden="true" />
                  </AttachmentInput.ItemRemoveButton>
                </AttachmentInput.Item>
              ))}
            </AttachmentInput.ItemGroup>
          </AttachmentInput.Container>
        </AttachmentInput.Root>
        <Text as="span" id={descriptionId} textStyle="t3Regular" color="fg.neutralSubtle">
          사진 {value.photos.length}장 선택, 최대 10장
        </Text>
        {(selectionError || errors.photos) && (
          <Text as="p" id={errorId} role="alert" color="fg.critical" textStyle="t4Regular">
            {selectionError || errors.photos}
          </Text>
        )}
      </VStack>
      <TextField
        label="내용"
        indicator={bodyRequired ? undefined : '(선택)'}
        required={bodyRequired}
        invalid={Boolean(errors.body)}
        errorMessage={errors.body}
        value={value.body}
        maxGraphemeCount={500}
        onValueChange={({ slicedValue }) => onChange({ ...value, body: slicedValue })}
      >
        <TextFieldTextarea className={styles.textarea} placeholder={bodyPlaceholder} />
      </TextField>
    </VStack>
  );
}
