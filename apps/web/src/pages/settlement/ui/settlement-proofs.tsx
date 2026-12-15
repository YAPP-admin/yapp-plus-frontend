/** 증빙 선택·대표 표시·삭제·확대 보기를 SEED로 구성합니다. 서버 업로드는 등록 단계에서 연결합니다. */
import type { SettlementSubmission } from '../model/settlement-form';
import { useId, useState } from 'react';
import { isPhotoPickerSupported } from '@yapp-plus/app-bridge/web';
import type { usePhotoPicker } from '@/shared/lib/use-photo-picker';
import {
  Icon,
  Box,
  HStack,
  VStack,
  AttachmentInput,
  DialogRoot,
  DialogTrigger,
  DialogPositioner,
  DialogBackdrop,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogAction,
  DialogFooter,
} from '@seed-design/react';
import { IconCameraLine, IconXmarkLine } from '@karrotmarket/react-monochrome-icon';
import { ActionButton, Text } from '@yapp-plus/ui';
import {
  MAX_SETTLEMENT_PROOFS,
  MAX_SETTLEMENT_PROOF_BYTES,
  type SettlementProof,
} from '../model/settlement-proofs';
import * as styles from './settlement-proofs.css';

/** 파일 목록은 상위 폼이 소유합니다. 유효한 파일은 추가하고 거절된 파일의 사유를 안내합니다. */
export function SettlementProofs({
  value,
  onChange,
  photo,
  savedProofs = [],
  onSavedProofsChange,
}: {
  savedProofs?: SettlementSubmission['savedProofs'];
  onSavedProofsChange?: (photos: SettlementSubmission['savedProofs']) => void;
  value: SettlementProof[];
  onChange: (value: SettlementProof[]) => void;
  /** 선택 작업과 진행 상태는 제출 버튼을 소유한 부모에서 전달합니다. */
  photo: ReturnType<typeof usePhotoPicker>;
}) {
  const descriptionId = useId();
  // 폼에 반영되지 않은 파일 선택의 거절 사유이며, 저장된 필드의 유효성 오류가 아닙니다.
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const error = selectionError ?? photo.error;
  return (
    <VStack as="section" gap="x2" minWidth="0" aria-label="증빙 사진">
      <HStack gap="x1" align="center">
        <Text textStyle="t5Bold">증빙 사진</Text>{' '}
        <Text textStyle="t4Regular" color="fg.neutralSubtle">
          (선택)
        </Text>
      </HStack>
      <AttachmentInput.Root
        accept="image/jpeg,image/png"
        maxFiles={MAX_SETTLEMENT_PROOFS - savedProofs.length}
        maxFileSize={MAX_SETTLEMENT_PROOF_BYTES}
        acceptedFileEntries={value}
        onAcceptedFileEntriesChange={(entries) =>
          onChange(entries.slice(0, MAX_SETTLEMENT_PROOFS - savedProofs.length))
        }
        preventDocumentDrop={false}
        readOnly={photo.isPending || savedProofs.length === MAX_SETTLEMENT_PROOFS}
        onFileAccept={() => setSelectionError(null)}
        onFileReject={(rejections) => {
          const errors = rejections.flatMap((rejection) => rejection.errors);
          if (errors.includes('TOO_MANY_FILES')) {
            setSelectionError('증빙 사진은 최대 5장까지 선택할 수 있어요.');
          } else if (errors.includes('INVALID_TYPE')) {
            setSelectionError('JPEG 또는 PNG 사진을 선택해 주세요.');
          } else {
            setSelectionError('사진 한 장의 크기는 10MB 이하여야 해요.');
          }
        }}
      >
        <AttachmentInput.HiddenInput
          aria-label="증빙 사진 선택"
          aria-describedby={descriptionId}
          onClick={(event) => {
            setSelectionError(null);
            photo.reset();
            if (!isPhotoPickerSupported()) {
              return;
            }
            // Trigger는 내부에서 input.click()을 실행하므로 파일 대화상자의 기본 동작을 여기서 막습니다.
            event.preventDefault();
            const remaining = MAX_SETTLEMENT_PROOFS - value.length - savedProofs.length;
            if (!photo.isPending && remaining > 0) {
              photo.pick({ source: 'library', maxFiles: remaining });
            }
          }}
        />
        <AttachmentInput.Container className={styles.row}>
          <AttachmentInput.Trigger aria-label="증빙 사진 추가" aria-describedby={descriptionId}>
            <AttachmentInput.TriggerIcon general={<IconCameraLine />} />
            <Text textStyle="t2Regular">{value.length + savedProofs.length}/5</Text>
          </AttachmentInput.Trigger>
          {savedProofs.map((proof, index) => (
            <Box key={proof.imageId} position="relative" flexShrink={0} width="80px" height="80px">
              {proof.readUrl ? (
                <DialogRoot>
                  <DialogTrigger asChild>
                    <ActionButton
                      variant="ghost"
                      type="button"
                      className={styles.savedThumbnail}
                      style={{ width: 80, height: 80, padding: 0 }}
                      aria-label={`기존 증빙 사진 ${index + 1} 크게 보기`}
                    >
                      <img
                        src={proof.readUrl}
                        alt={`기존 증빙 사진 ${index + 1}`}
                        width={80}
                        height={80}
                      />
                      {index === 0 && (
                        <Text as="span" textStyle="t2Regular" className={styles.savedBadge}>
                          대표 사진
                        </Text>
                      )}
                    </ActionButton>
                  </DialogTrigger>
                  <DialogPositioner style={{ zIndex: 250 }}>
                    <DialogBackdrop />
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>기존 증빙 사진 {index + 1}</DialogTitle>
                      </DialogHeader>
                      <img
                        src={proof.readUrl}
                        className={styles.preview}
                        alt={`기존 증빙 사진 ${index + 1} 원본`}
                      />
                      <DialogFooter>
                        <DialogAction asChild>
                          <ActionButton variant="neutralWeak" data-analytics-public>
                            닫기
                          </ActionButton>
                        </DialogAction>
                      </DialogFooter>
                    </DialogContent>
                  </DialogPositioner>
                </DialogRoot>
              ) : (
                <Text as="span" className={styles.savedThumbnail}>
                  사진 만료
                </Text>
              )}
              <ActionButton
                variant="neutralSolid"
                type="button"
                className={styles.savedRemove}
                layout="iconOnly"
                style={{ width: 24, height: 24, minWidth: 24, padding: 0, borderRadius: '50%' }}
                aria-label={`기존 증빙 사진 ${index + 1} 삭제`}
                disabled={photo.isPending}
                onClick={() =>
                  onSavedProofsChange?.(
                    savedProofs.filter((item) => item.imageId !== proof.imageId),
                  )
                }
              >
                <Icon svg={<IconXmarkLine />} size="x2_5" aria-hidden="true" />
              </ActionButton>
            </Box>
          ))}
          <AttachmentInput.ItemGroup>
            {value.map((entry, index) => (
              <AttachmentInput.Item key={entry.id} fileEntry={entry}>
                <DialogRoot>
                  <DialogTrigger asChild>
                    <AttachmentInput.ItemThumbnail asChild>
                      <ActionButton
                        variant="ghost"
                        style={{ width: 80, height: 80, padding: 0 }}
                        type="button"
                        aria-label={`증빙 사진 ${index + 1} 크게 보기`}
                      >
                        <AttachmentInput.ItemImage alt={`증빙 사진 ${index + 1}`} />
                        {index === 0 && savedProofs.length === 0 && (
                          <AttachmentInput.ItemBadge>대표 사진</AttachmentInput.ItemBadge>
                        )}
                      </ActionButton>
                    </AttachmentInput.ItemThumbnail>
                  </DialogTrigger>
                  <DialogPositioner style={{ zIndex: 250 }}>
                    <DialogBackdrop />
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>증빙 사진 {index + 1}</DialogTitle>
                      </DialogHeader>
                      <AttachmentInput.ItemImage
                        className={styles.preview}
                        alt={`증빙 사진 ${index + 1} 원본`}
                      />
                      <DialogFooter>
                        <DialogAction asChild>
                          <ActionButton variant="neutralWeak" data-analytics-public>
                            닫기
                          </ActionButton>
                        </DialogAction>
                      </DialogFooter>
                    </DialogContent>
                  </DialogPositioner>
                </DialogRoot>
                <AttachmentInput.ItemRemoveButton aria-label={`증빙 사진 ${index + 1} 삭제`}>
                  <Icon svg={<IconXmarkLine />} size="x2_5" aria-hidden="true" />
                </AttachmentInput.ItemRemoveButton>
              </AttachmentInput.Item>
            ))}
          </AttachmentInput.ItemGroup>
        </AttachmentInput.Container>
      </AttachmentInput.Root>
      <Text as="p" id={descriptionId} textStyle="t4Regular" color="fg.neutralSubtle">
        영수증이나 결제 내역 캡처를 올려 주세요. JPEG·PNG, 한 장당 10MB 이하로 최대 5장까지 올릴 수
        있어요.
      </Text>
      {photo.isPending && (
        <output>
          <Text textStyle="t4Regular">사진을 준비하고 있어요.</Text>
        </output>
      )}
      {error && (
        <Text as="p" role="alert" textStyle="t4Regular" color="fg.critical">
          {error}
        </Text>
      )}
    </VStack>
  );
}
