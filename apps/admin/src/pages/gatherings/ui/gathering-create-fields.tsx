/** 소모임 만들기의 대표 이미지 입력입니다. */
import { useState } from 'react';
import { AttachmentInput, Field, type AttachmentInputFileEntry } from '@seed-design/react';
import { ImagePlus, X } from 'lucide-react';

/** 고른 이미지는 화면에서만 미리 보여 주고 업로드하지 않습니다. */
export function GatheringImageField() {
  const [entries, setEntries] = useState<AttachmentInputFileEntry[]>([]);
  const [isRejected, setIsRejected] = useState(false);

  return (
    <Field.Root invalid={isRejected}>
      <Field.Header>
        <Field.Label>대표 이미지</Field.Label>
      </Field.Header>
      <AttachmentInput.Root
        accept={['image/jpeg', 'image/png', 'image/webp']}
        maxFiles={1}
        maxFileSize={10 * 1024 * 1024}
        acceptedFileEntries={entries}
        onAcceptedFileEntriesChange={(next) => {
          setEntries(next);
          setIsRejected(false);
        }}
        onFileReject={() => setIsRejected(true)}
      >
        <AttachmentInput.HiddenInput />
        <AttachmentInput.Container>
          <AttachmentInput.Trigger aria-label="대표 이미지 추가">
            <ImagePlus size={24} aria-hidden="true" />
            <AttachmentInput.TriggerItemCount />
          </AttachmentInput.Trigger>
          <AttachmentInput.ItemGroup aria-label="고른 대표 이미지">
            {entries.map((entry) => (
              <li key={entry.id}>
                <AttachmentInput.Item fileEntry={entry} asChild>
                  <div>
                    <AttachmentInput.ItemImage />
                    <AttachmentInput.ItemRemoveButton aria-label={`${entry.file.name} 제거`}>
                      <X size={16} aria-hidden="true" />
                    </AttachmentInput.ItemRemoveButton>
                  </div>
                </AttachmentInput.Item>
              </li>
            ))}
          </AttachmentInput.ItemGroup>
        </AttachmentInput.Container>
      </AttachmentInput.Root>
      {isRejected && (
        <Field.ErrorMessage role="alert">
          10MB 이하의 JPG·PNG·WebP 이미지 한 장만 고를 수 있어요.
        </Field.ErrorMessage>
      )}
    </Field.Root>
  );
}
