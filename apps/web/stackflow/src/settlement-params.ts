/** 개발 정산 화면과 탐색 연결이 공유하는 URL·step 입력 계약입니다. */
import type { ActivityBaseParams } from '@stackflow/config';
import type { SettlementListSelection } from '@/pages/settlement';

type EmptyActivityParams = ActivityBaseParams;
declare module '@stackflow/config' {
  // Stackflow의 module augmentation은 interface 병합이 필요합니다.
  // oxlint-disable-next-line typescript/consistent-type-definitions
  interface Register {
    DiningSettlementPreview: EmptyActivityParams;
    HomeDiningPreview: EmptyActivityParams;
    DiningList: EmptyActivityParams;
    DiningAttendance: { diningId: string };
    SettlementCreate: { diningId: string; step?: 'amount' };
    SettlementList: Partial<SettlementListSelection>;
    SettlementSend: { diningId: string; imageId?: string };
    SettlementEdit: { diningId: string; settlementId: string; step?: 'roster' };
    SettlementStatus: { diningId: string; settlementId: string; imageId?: string };
  }
}
