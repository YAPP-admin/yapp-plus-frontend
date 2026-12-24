/** 일정 선택창의 초안만 보관하고, 확인한 날짜·시간을 부모 폼에 전달합니다. */
import { useState } from 'react';
import { overlay } from 'overlay-kit';
import { Dialog, FieldButton, Portal } from '@seed-design/react';
import { ActionButton, DatePicker, TimePicker } from '@yapp-plus/ui';
import * as styles from './session-form.css';

type Props = {
  type: 'date' | 'time';
  label: string;
  value: string;
  displayValue?: string;
  labelClassName?: string;
  required?: boolean;
  disabled: boolean;
  error?: string;

  /**
   * 오류 문구를 상위 묶음에서 한 번만 보여줄 때 칸에는 오류 상태만 표시합니다.
   * 지정하면 칸 아래 문구 영역을 만들지 않고, 생략하면 `error` 여부를 따릅니다.
   */
  invalid?: boolean;
  onChange: (value: string) => void;
  onBlur: () => void;
};

function calendarDate(value: string) {
  return {
    year: Number(value.slice(0, 4)),
    month: Number(value.slice(5, 7)),
    day: Number(value.slice(8, 10)),
  };
}
function twoDigits(value: number) {
  return String(value).padStart(2, '0');
}

export function SessionScheduleField({
  type,
  label,
  value,
  displayValue = value,
  labelClassName,
  required = false,
  disabled,
  error,
  invalid,
  onChange,
  onBlur,
}: Props) {
  const showsFeedback = invalid === undefined;

  return (
    <FieldButton.Root
      values={value ? [value] : []}
      disabled={disabled}
      invalid={invalid ?? Boolean(error)}
    >
      <FieldButton.Label className={labelClassName}>
        {label}
        {required && <FieldButton.RequiredIndicator />}
      </FieldButton.Label>
      <FieldButton.Control>
        <FieldButton.Button
          type="button"
          aria-label={`${label}, ${displayValue || '선택'}`}
          aria-haspopup="dialog"
          aria-required={required}
          onClick={() => {
            overlay.open(({ unmount }) => (
              <SchedulePickerDialog
                type={type}
                label={label}
                value={value}
                onConfirm={onChange}
                onClose={unmount}
              />
            ));
          }}
          onBlur={onBlur}
        />
        {value ? (
          <FieldButton.Value>{displayValue}</FieldButton.Value>
        ) : (
          <FieldButton.Placeholder>선택해 주세요</FieldButton.Placeholder>
        )}
      </FieldButton.Control>
      {showsFeedback ? (
        <div className={styles.feedback}>
          {error && <FieldButton.ErrorMessage role="alert">{error}</FieldButton.ErrorMessage>}
        </div>
      ) : null}
    </FieldButton.Root>
  );
}

/** 선택 중인 값은 이 모달 안에서만 유지하고 확인할 때 전달합니다. */
function SchedulePickerDialog({
  type,
  label,
  value,
  onConfirm,
  onClose,
}: Pick<Props, 'type' | 'label' | 'value'> & {
  onConfirm: (value: string) => void;
  onClose: () => void;
}) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const [draft, setDraft] = useState(value || (type === 'date' ? today : '00:00'));

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content className={styles.pickerDialog}>
            <Dialog.Header>
              <Dialog.Title>{label} 선택</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              {type === 'date' ? (
                <DatePicker
                  locale="ko-KR"
                  today={calendarDate(today)}
                  value={calendarDate(draft)}
                  onValueChange={({ year, month, day }) =>
                    setDraft(
                      `${String(year).padStart(4, '0')}-${twoDigits(month)}-${twoDigits(day)}`,
                    )
                  }
                />
              ) : (
                <TimePicker
                  locale="ko-KR"
                  minuteStep={1}
                  value={{ hour: Number(draft.slice(0, 2)), minute: Number(draft.slice(3, 5)) }}
                  onValueChange={({ hour, minute }) =>
                    setDraft(`${twoDigits(hour)}:${twoDigits(minute)}`)
                  }
                />
              )}
            </Dialog.Body>
            <Dialog.Footer className={styles.actions}>
              <ActionButton type="button" variant="neutralWeak" onClick={onClose}>
                취소
              </ActionButton>
              <ActionButton
                type="button"
                onClick={() => {
                  onConfirm(draft);
                  onClose();
                }}
              >
                확인
              </ActionButton>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
