/** 증빙 선택의 장수·파일 제약입니다. 파일은 전송 전까지 작성 폼에만 보관합니다. */
import type { AttachmentInput } from '@seed-design/react';

/** SEED의 선택 식별자·File·업로드 상태를 그대로 보관해 명단 왕복 시 선택을 유지합니다. */
export type SettlementProof = NonNullable<AttachmentInput.RootProps['acceptedFileEntries']>[number];
export const MAX_SETTLEMENT_PROOFS = 5;
export const MAX_SETTLEMENT_PROOF_BYTES = 10 * 1024 * 1024;
