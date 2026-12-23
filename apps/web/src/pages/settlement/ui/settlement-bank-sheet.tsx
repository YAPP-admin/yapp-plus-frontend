/** 생성 API의 은행 코드와 화면 이름을 연결하는 단일 선택 시트입니다. */
import { useState } from 'react';
import { BottomSheet, Portal } from '@seed-design/react';
import { IconChevronDownLine } from '@karrotmarket/react-monochrome-icon';
import {
  ActionButton,
  Text,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetRoot,
  BottomSheetTrigger,
} from '@yapp-plus/ui';
import type { SettlementBank } from '../model/settlement-form';
import * as styles from './settlement-account-fields.css';

// 사용자에게 확인받은 은행 순서와 표시명입니다. 전송 값은 API 은행 코드를 유지합니다.
export const BANKS: readonly { code: SettlementBank; label: string }[] = [
  { code: 'HANA', label: '하나' },
  { code: 'KB_KOOKMIN', label: '국민' },
  { code: 'IBK', label: '기업' },
  { code: 'NH', label: '농협' },
  { code: 'KYONGNAM', label: '경남' },
  { code: 'KWANGJU', label: '광주' },
  { code: 'BUSAN', label: '부산' },
  { code: 'KDB', label: '산업' },
  { code: 'SUHYUP', label: '수협' },
  { code: 'SHINHAN', label: '신한' },
  { code: 'WOORI', label: '우리' },
  { code: 'JEONBUK', label: '전북' },
  { code: 'JEJU', label: '제주' },
  { code: 'KAKAO', label: '카카오뱅크' },
  { code: 'K_BANK', label: '케이뱅크' },
  { code: 'TOSS', label: '토스뱅크' },
  { code: 'IM_BANK', label: 'iM뱅크(대구)' },
  { code: 'SC_FIRST', label: 'SC제일' },
  { code: 'CITI', label: '한국씨티' },
  { code: 'MG', label: '새마을금고' },
  { code: 'FORESTRY', label: '산림조합' },
  { code: 'CREDIT_UNION', label: '신협' },
  { code: 'POST_OFFICE', label: '우체국' },
  { code: 'SAVINGS', label: '저축은행' },
];

/** 선택 즉시 폼에 은행 코드를 전달하고 닫습니다. 닫기만 하면 기존 선택을 유지합니다. */
export function SettlementBankSheet({
  value,
  onChange,
}: {
  value: SettlementBank | '';
  onChange: (value: SettlementBank) => void;
}) {
  const [open, setOpen] = useState(false);
  const selectedLabel = BANKS.find((bank) => bank.code === value)?.label;

  return (
    <BottomSheetRoot open={open} onOpenChange={setOpen}>
      <BottomSheetTrigger asChild>
        <ActionButton
          variant="ghost"
          type="button"
          className={styles.bankTrigger}
          size="large"
          fontWeight="regular"
          style={{ justifyContent: 'space-between' }}
          aria-label={`은행 선택: ${selectedLabel ?? '미선택'}`}
        >
          <Text as="span" className={selectedLabel ? undefined : styles.bankPlaceholder}>
            {selectedLabel ?? '은행 선택'}
          </Text>
          <IconChevronDownLine width={16} height={16} aria-hidden="true" />
        </ActionButton>
      </BottomSheetTrigger>
      {/* Stackflow 화면의 transform·스크롤 영역 밖에서 화면 전체를 덮습니다. */}
      <Portal>
        <BottomSheetContent className={styles.bankSheet} showCloseButton={false}>
          <BottomSheet.Handle className={styles.bankHandle} />
          <BottomSheet.Header className={styles.bankHeader}>
            <BottomSheet.Title className={styles.bankTitle}>은행 선택</BottomSheet.Title>
          </BottomSheet.Header>
          <BottomSheetBody className={styles.bankList}>
            {BANKS.map(({ code, label }) => (
              <ActionButton
                variant="ghost"
                key={code}
                type="button"
                className={styles.bankOption}
                size="large"
                fontWeight={value === code ? 'bold' : 'regular'}
                color={value === code ? 'fg.brand' : 'fg.neutral'}
                style={{ justifyContent: 'flex-start', paddingInline: 0 }}
                aria-pressed={value === code}
                onClick={() => {
                  onChange(code);
                  setOpen(false);
                }}
              >
                {label}
              </ActionButton>
            ))}
          </BottomSheetBody>
        </BottomSheetContent>
      </Portal>
    </BottomSheetRoot>
  );
}
