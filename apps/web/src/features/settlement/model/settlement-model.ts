/** 정산 UI의 읽기 전용 입력과 순수 계산입니다. API·저장·화면 상태 수명은 소유하지 않습니다. */
import { koreanDateString, nextKoreanMidnight } from '@/shared/lib/korean-date-time';

/**
 * 정산 한 건의 읽기 전용 화면 입력입니다. API DTO나 실제 송금 내역이 아닙니다.
 * 폼·공급부에서 금액과 명단을 검증한 뒤 전달하며, 아래 계산 함수에서는 재검증하지 않습니다.
 */
export type Settlement = Readonly<{
  /** 정산 한 건의 식별자입니다. 같은 회식에도 여러 정산이 존재할 수 있습니다. */
  id: string;
  /** 이 정산이 속한 회식의 식별자입니다. 보낼 돈 상세에서는 이 값으로 여러 정산을 묶습니다. */
  diningId: string;
  /** 비용을 먼저 결제하고 돈을 받을 회원입니다. 명단에는 포함하지만 송금 요청에서는 제외합니다. */
  payerId: string;
  /** 비용을 나눌 고유 회원 ID 목록입니다. 정산자를 정확히 한 번 포함하며 본인 외 대상이 필요합니다. */
  memberIds: readonly string[];
  /** 실제 결제한 총액(원)입니다. 본인 몫을 포함하며 양의 안전한 정수여야 합니다. */
  totalAmount: number;
  /** 대상 한 명에게 요청할 금액(원)입니다. 기본값은 버림 계산이지만 사용자가 직접 수정할 수 있습니다. */
  chargeAmount: number;
  /** 송금 안내에 표시할 계좌입니다. 필수 입력 여부만 검증하며 실제 은행 계좌의 유효성을 보장하지 않습니다. */
  account: Readonly<{
    /** 화면에서 선택한 은행 표시명입니다. API의 은행 코드 계약은 아닙니다. */
    bankName: string;
    /** 앞자리 0·하이픈을 보존하는 문자열입니다. 복사할 때도 입력 문자열 그대로 사용합니다. */
    number: string;
    /** 계좌에 표시할 예금주 이름입니다. 현재 로그인 회원 이름과 같다고 가정하지 않습니다. */
    holder: string;
  }>;
  /** 선택 입력인 증빙 이미지 목록입니다. 최대 5장이며 배열의 첫 이미지가 대표입니다. */
  proofs: readonly Readonly<{
    /** 삭제·미리보기 대상을 구분하는 이미지 식별자입니다. */
    id: string;
    /** 미리보기 URL입니다. File은 폼이 보유하고 제출 후 URL 해제 책임은 개발 공급부가 가집니다. */
    url: string;
  }>[];
  /** 사용자가 남긴 송금 완료 표시입니다. 본인 외 명단의 회원별 최대 한 건이며 기록이 없으면 미완료입니다. */
  transfers: readonly Readonly<{
    /** 송금 표시의 주체입니다. memberIds에 속하며 payerId와 달라야 합니다. */
    memberId: string;
    /** 완료 표시 시각(epoch 밀리초)입니다. null은 미완료이며 은행의 실제 입금 확인 시각은 아닙니다. */
    completedAt: number | null;
  }>[];
}>;

/** 금액 편집에 필요한 값만 전달합니다. 원본 명단·금액은 변경하지 않습니다. */
export type SettlementAmounts = Pick<Settlement, 'totalAmount' | 'memberIds' | 'chargeAmount'>;

/**
 * 회식 다음 날 00:00(Asia/Seoul)을 epoch 밀리초로 반환합니다.
 * startsAt은 검증된 회식 시작 시각입니다. 조사 마감 시각은 정산 개시 조건에 사용하지 않습니다.
 * 예: 3월 21일 18:30 회식 → 3월 22일 00:00 개시. 시작 시각에 24시간을 더하는 규칙이 아닙니다.
 */
export function getSettlementOpensAt(startsAt: number): number {
  // 기기 시간대가 아니라 한국 달력 날짜를 먼저 구한 뒤 그 날짜의 다음 자정을 계산합니다.
  return nextKoreanMidnight(koreanDateString(startsAt));
}

/**
 * 개시 시각과 같거나 늦으면 정산 영역을 화면에 노출합니다. now도 epoch 밀리초입니다.
 * 서버의 정산 생성 권한·시각 제한을 판정하는 함수는 아닙니다.
 * 함수 내부에서 현재 시각을 읽지 않으므로 호출부가 상세 조회 완료 시각을 now로 전달해 판정합니다. 자정 자동 갱신은 하지 않습니다.
 */
export function isSettlementOpen(startsAt: number, now: number): boolean {
  return now >= getSettlementOpensAt(startsAt);
}

/**
 * 초기 정산 명단은 1차 또는 2차 참석자와 정산자의 합집합입니다.
 * 미응답·전부 불참인 회원은 기본 선택하지 않지만 정산자 자신은 응답과 관계없이 포함합니다.
 * 합집합 생성 시 중복을 제거하며, 이후 폼 명단의 유효성 검사를 대신하지는 않습니다.
 */
export function selectSettlementMemberIds(
  members: readonly Readonly<{
    /** 회식 명단에서 회원을 식별하는 ID입니다. */
    id: string;
    /** null은 미응답입니다. FIRST·SECOND는 각각 1차·2차 참석 여부이며 둘 중 하나만 참이어도 포함합니다. */
    attendance: Readonly<{ FIRST: boolean; SECOND: boolean }> | null;
  }>[],
  payerId: string,
): readonly string[] {
  // 본인을 먼저 배치하고 나머지는 입력 순서를 유지합니다. 양쪽 차수 참석도 한 명으로 셉니다.
  return [
    ...new Set([
      payerId,
      ...members
        .filter(({ attendance }) => attendance !== null && (attendance.FIRST || attendance.SECOND))
        .map(({ id }) => id),
    ]),
  ];
}

/**
 * 총액을 정산자 포함 인원으로 나눕니다. memberCount는 송금 대상 수보다 한 명 많습니다.
 * 총액·인원·계산 후 0원 제출 여부는 폼에서 검증합니다. 이 함수는 계산값만 반환합니다.
 */
export function calculateSettlementShare(totalAmount: number, memberCount: number) {
  const amountPerMember = totalAmount / memberCount;
  return {
    // 실제 기본 청구액은 원 단위 버림입니다. 나머지 금액을 특정 회원에게 추가 배분하지 않습니다.
    chargeAmount: Math.floor(amountPerMember),
    // 소수 셋째 자리까지 반올림한 표시용 문자열입니다. 이를 선택해도 실제 청구액은 변하지 않습니다.
    decimalAmount: amountPerMember.toFixed(3),
  };
}

/**
 * previous는 변경 전 금액·명단이며 totalAmount·memberIds는 편집 후 값입니다.
 * 명단은 본인을 포함하고 중복이 없다는 전제로 비교합니다. 입력과 이전 객체는 변경하지 않습니다.
 * 총액 또는 구성원이 바뀌면 기본 금액을 다시 계산합니다. 인원이 같아도 구성원 교체는 변경입니다.
 * 명단 화면 왕복·순서 변경만으로는 사용자가 직접 입력한 청구액을 덮어쓰지 않습니다.
 * 완료자 존재에 따른 편집 차단은 호출 화면에서 처리하며, 이 함수는 잠금 여부를 판단하지 않습니다.
 */
export function updateSettlementAmounts(
  previous: SettlementAmounts,
  totalAmount: number,
  memberIds: readonly string[],
): SettlementAmounts {
  // 중복 없는 두 명단은 길이가 같고 모든 ID가 포함되면 같은 집합입니다. 순서는 비교하지 않습니다.
  // 총액까지 같을 때만 기존 수동 청구액을 보존합니다.
  const unchanged =
    totalAmount === previous.totalAmount &&
    previous.memberIds.length === memberIds.length &&
    memberIds.every((id) => previous.memberIds.includes(id));
  return {
    totalAmount,
    memberIds,
    chargeAmount: unchanged
      ? previous.chargeAmount
      : calculateSettlementShare(totalAmount, memberIds.length).chargeAmount,
  };
}

/**
 * 한 정산의 받을 돈·송금 진행 상태를 계산합니다. 원본이나 완료 표시를 변경하지 않습니다.
 * 명단은 본인 포함·중복 없음, 송금 기록은 본인 외 대상별 최대 한 건이라는 공급부 계약을 따릅니다.
 * 총 결제액이 아니라 실제 1인 청구액으로 집계하므로 버림·수동 금액 수정도 현황에 반영됩니다.
 */
export function summarizeSettlement(settlement: Settlement) {
  // 정산자는 자기 자신에게 송금하지 않으므로 나눌 때의 인원에서 한 명을 뺍니다.
  const recipientCount = settlement.memberIds.length - 1;
  const completedCount = settlement.transfers.filter(
    ({ completedAt }) => completedAt !== null,
  ).length;
  return {
    /** 정산자를 제외한 송금 대상 인원입니다. */
    recipientCount,
    /** 완료 시각이 있는 송금 표시의 개수입니다. */
    completedCount,
    /** 정산자가 받을 총액입니다. 본인 몫이 포함된 totalAmount와 다릅니다. */
    totalRequested: settlement.chargeAmount * recipientCount,
    /** 아직 완료 표시하지 않은 대상에게 받을 금액입니다. */
    remainingAmount: settlement.chargeAmount * (recipientCount - completedCount),
    /** 한 명이라도 완료하면 금액·명단·계좌 정보 수정이 잠깁니다. 화면은 계좌에도 이 값을 적용합니다. 마지막 완료를 되돌리면 해제되며 증빙은 잠그지 않습니다. */
    amountsLocked: completedCount > 0,
  };
}
