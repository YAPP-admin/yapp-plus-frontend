/** 선택기 시트는 확인 전까지 임시 값만 편집하고, 닫거나 취소하면 원래 입력을 유지합니다. */
import { useId, useState } from 'react';
import { IconChevronDownLine } from '@karrotmarket/react-monochrome-icon';
import { HStack, Portal } from '@seed-design/react';
import {
  ActionButton,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetRoot,
  BottomSheetTrigger,
  DatePicker,
  Text,
  TimePicker,
} from '@yapp-plus/ui';
import { koreanDateString, koreanTimestamp } from '@/shared/lib/korean-date-time';
import { flashTimeSchema, isValidFlashDate } from '../model/schedule';
import * as styles from './schedule-fields.css';

const KOREAN_WEEKDAY_FORMATTER = new Intl.DateTimeFormat('ko-KR', {
  weekday: 'short',
  timeZone: 'Asia/Seoul',
});
const formatTwoDigits = (value: number) => String(value).padStart(2, '0');

function parsePickerDate(value: string) {
  return {
    year: Number(value.slice(0, 4)),
    month: Number(value.slice(5, 7)),
    day: Number(value.slice(8)),
  };
}

function formatPickerDate(value: string) {
  const weekday = KOREAN_WEEKDAY_FORMATTER.format(koreanTimestamp(value));

  return `${value.replaceAll('-', '.')} (${weekday})`;
}

function DatePickerEditor({ value, onChange }: PickerEditorProps) {
  const [today] = useState(() => parsePickerDate(koreanDateString(Date.now())));

  return (
    <DatePicker
      locale="ko-KR"
      today={today}
      value={parsePickerDate(value)}
      onValueChange={({ year, month, day }) =>
        onChange(`${year}-${formatTwoDigits(month)}-${formatTwoDigits(day)}`)
      }
    />
  );
}

function TimePickerEditor({ value, onChange }: PickerEditorProps) {
  const pickerTime = { hour: Number(value.slice(0, 2)), minute: Number(value.slice(3)) };

  return (
    <TimePicker
      locale="ko-KR"
      minuteStep={1}
      value={pickerTime}
      onValueChange={({ hour, minute }) =>
        onChange(`${formatTwoDigits(hour)}:${formatTwoDigits(minute)}`)
      }
    />
  );
}

type PickerEditorProps = { value: string; onChange: (value: string) => void };

type PickerFieldProps = {
  kind: 'date' | 'time';
  label: string;
  confirmedSelection: string;
  onConfirm: (selection: string) => void;
  errorMessage?: string;
  disabled?: boolean;
};

/** 확인한 값만 상위에 전달하며 날짜·시각별 오류 설명을 해당 버튼에 연결합니다. */
export function PickerField(props: PickerFieldProps) {
  const { kind, label, confirmedSelection, onConfirm, errorMessage, disabled } = props;
  const errorId = useId();

  // null은 시트가 닫혀 편집 중인 선택값이 없다는 뜻입니다.
  const [draftSelection, setDraftSelection] = useState<string | null>(null);
  const isPickerOpen = draftSelection !== null;
  const isDatePicker = kind === 'date';
  const hasDisplayableSelection =
    !disabled &&
    (isDatePicker
      ? isValidFlashDate(confirmedSelection)
      : flashTimeSchema.safeParse(confirmedSelection).success);
  const formattedSelection =
    hasDisplayableSelection && isDatePicker
      ? formatPickerDate(confirmedSelection)
      : confirmedSelection;
  const placeholder = isDatePicker ? '날짜 선택' : '시간 선택';
  const unselectedLabel = disabled ? '미정' : '미선택';
  const PickerEditor = isDatePicker ? DatePickerEditor : TimePickerEditor;

  function handlePickerOpenChange(open: boolean) {
    if (open) {
      const initialSelection = isDatePicker ? koreanDateString(Date.now()) : '00:00';
      setDraftSelection(hasDisplayableSelection ? confirmedSelection : initialSelection);
    } else {
      setDraftSelection(null);
    }
  }

  function handleConfirmSelection() {
    if (draftSelection !== null) {
      onConfirm(draftSelection);
      setDraftSelection(null);
    }
  }

  return (
    <>
      <BottomSheetRoot open={isPickerOpen} onOpenChange={handlePickerOpenChange}>
        <BottomSheetTrigger asChild>
          <HStack asChild align="center" justify="space-between" width="full" minHeight="x13">
            <button
              type="button"
              className={styles.trigger}
              disabled={disabled}
              aria-haspopup="dialog"
              aria-label={`${label} 선택, ${hasDisplayableSelection ? formattedSelection : unselectedLabel}`}
              data-invalid={Boolean(errorMessage)}
              aria-describedby={errorMessage ? errorId : undefined}
            >
              <Text
                textStyle="t5Regular"
                color={hasDisplayableSelection ? 'fg.neutral' : 'fg.placeholder'}
              >
                {hasDisplayableSelection ? formattedSelection : placeholder}
              </Text>
              <IconChevronDownLine width={16} height={16} aria-hidden="true" />
            </button>
          </HStack>
        </BottomSheetTrigger>
        <Portal>
          <BottomSheetContent title={`${label} 선택`}>
            <BottomSheetBody>
              {isPickerOpen && <PickerEditor value={draftSelection} onChange={setDraftSelection} />}
            </BottomSheetBody>
            <BottomSheetFooter>
              <ActionButton
                type="button"
                variant="brandSolid"
                size="large"
                onClick={handleConfirmSelection}
              >
                확인
              </ActionButton>
            </BottomSheetFooter>
          </BottomSheetContent>
        </Portal>
      </BottomSheetRoot>
      {errorMessage && (
        <Text id={errorId} color="fg.critical" textStyle="t4Regular" className={styles.error}>
          {errorMessage}
        </Text>
      )}
    </>
  );
}
