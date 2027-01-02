/** 대표 사진 한 장을 선택·교체하고 새 파일의 미리보기만 직접 관리합니다. */
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { AttachmentInput, VisuallyHidden, VStack } from '@seed-design/react';
import { attachmentInputItem } from '@seed-design/css/recipes/attachment-input-item';
import { IconCameraFill, IconXmarkFill } from '@karrotmarket/react-monochrome-icon';
import { Text } from '@yapp-plus/ui';
import type { FlashBasicDraft } from '../model/flash-basic-draft';
import * as styles from './flash-photo-field.css';

type Photo = FlashBasicDraft['photo'];
const ITEM = attachmentInputItem({ type: 'image' });

// SEED는 최대 장수에 도달하면 선택기를 잠그므로 기존 사진은 초안에서만 관리합니다.
const EMPTY_ENTRIES: AttachmentInput.RootProps['acceptedFileEntries'] = [];

function PhotoPreview({ photo }: { photo: NonNullable<Photo> }) {
  const file = 'file' in photo ? photo.file : null;
  const imageRef = useRef<HTMLImageElement>(null);

  useLayoutEffect(() => {
    const image = imageRef.current;

    if (!image || !file) {
      return undefined;
    }

    const url = URL.createObjectURL(file);
    image.src = url;

    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <img
      className={ITEM.image}
      alt="선택한 대표 사진"
      ref={imageRef}
      src={'src' in photo ? photo.src : undefined}
    />
  );
}

/** 선택 취소·거절 시 초안을 유지하고 유효한 파일 또는 삭제 의도만 전달합니다. */
export function FlashPhotoField({
  photo,
  onChange,
  error,
}: {
  photo: Photo;
  onChange: (photo: Photo) => void;
  error?: string;
}) {
  const descriptionId = useId();
  const errorId = useId();
  const [selectionError, setSelectionError] = useState('');
  const message = selectionError || error;
  const actionRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef(false);

  function changePhoto(next: Photo) {
    setSelectionError('');
    restoreFocusRef.current = true;
    onChange(next);
  }

  useLayoutEffect(() => {
    if (restoreFocusRef.current) {
      actionRef.current?.focus();
      restoreFocusRef.current = false;
    }
  });

  const feedback = {
    'aria-invalid': Boolean(message),
    'aria-describedby': message ? `${descriptionId} ${errorId}` : descriptionId,
  };

  return (
    <VStack as="section" gap="x2" aria-label="대표 사진">
      <Text textStyle="t5Bold">대표 사진</Text>
      <VisuallyHidden id={descriptionId}>필수, {photo ? 1 : 0}장 선택, 최대 1장</VisuallyHidden>
      <AttachmentInput.Root
        accept="image/jpeg,image/png"
        minFileSize={1}
        maxFileSize={10 * 1024 * 1024}
        maxFiles={1}
        required={!photo}
        invalid={Boolean(message)}
        preventDocumentDrop={false}
        acceptedFileEntries={EMPTY_ENTRIES}
        onFileAccept={([entry]) => {
          if (entry) {
            changePhoto({ file: entry.file });
          }
        }}
        onFileReject={(rejections) =>
          setSelectionError(
            rejections.some(({ errors }) => errors.includes('TOO_MANY_FILES'))
              ? '대표 사진은 1장만 추가할 수 있어요.'
              : '1바이트 이상 10MB 이하의 JPEG 또는 PNG 이미지 파일을 선택해 주세요.',
          )
        }
      >
        <AttachmentInput.HiddenInput aria-label="대표 사진 선택" />
        <AttachmentInput.Container className={styles.row}>
          <AttachmentInput.Trigger
            ref={photo ? undefined : actionRef}
            disabled={Boolean(photo)}
            aria-label="대표 사진 추가"
            {...feedback}
          >
            <AttachmentInput.TriggerIcon
              general={<IconCameraFill />}
              data-disabled={photo ? '' : undefined}
            />
            <Text textStyle="t2Regular">{photo ? 1 : 0}/1</Text>
          </AttachmentInput.Trigger>
          {photo && (
            <div className={ITEM.root}>
              <AttachmentInput.Context>
                {({ openFilePicker }) => (
                  <button
                    type="button"
                    ref={actionRef}
                    className={styles.replace}
                    aria-label="대표 사진 교체"
                    onClick={openFilePicker}
                    {...feedback}
                  >
                    <PhotoPreview photo={photo} />
                  </button>
                )}
              </AttachmentInput.Context>
              <button
                type="button"
                aria-label="대표 사진 삭제"
                className={`${ITEM.removeButton} ${styles.remove}`}
                onClick={() => changePhoto(null)}
              >
                <IconXmarkFill size={10} aria-hidden="true" />
              </button>
            </div>
          )}
        </AttachmentInput.Container>
      </AttachmentInput.Root>
      {message && (
        <Text as="p" role="alert" id={errorId} color="fg.critical" textStyle="t4Regular">
          {message}
        </Text>
      )}
    </VStack>
  );
}
