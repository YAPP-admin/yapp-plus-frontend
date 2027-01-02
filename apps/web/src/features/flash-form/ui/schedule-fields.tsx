/** 일정과 모집 조건의 편집만 담당합니다. 초안과 오류 노출 시점은 상위에서 관리합니다. */
import { Checkbox, Grid, VStack } from '@seed-design/react';
import { IconCheckmarkLine } from '@karrotmarket/react-monochrome-icon';
import { Text, TextField, TextFieldInput } from '@yapp-plus/ui';
import type {
  FlashRecruitmentDraft,
  FlashRecruitmentErrors,
  FlashScheduleDraft,
  FlashScheduleErrors,
} from '../model/schedule';
import { PickerField } from './picker-field';

type FieldsProps<Draft, Errors> = {
  /** 검수 시 폼 검증과 날짜 선택기의 오늘을 같은 기준으로 고정합니다. */
  referenceTime?: number;
  value: Draft;
  onChange: (draft: Draft) => void;
  errors?: Errors;
};

const DATE_TIME_COLUMNS = 'minmax(0, 1fr) min(38%, 132px)';
const EMPTY_ERRORS: FlashScheduleErrors = {};

/** 추가 모집에서도 마감과 정원만 독립적으로 편집할 수 있습니다. */
export function FlashRecruitmentFields(
  props: FieldsProps<FlashRecruitmentDraft, FlashRecruitmentErrors>,
) {
  const { value, onChange, errors = EMPTY_ERRORS } = props;

  return (
    <VStack gap="x7">
      <VStack gap="x2">
        <Text textStyle="t5Bold">모집 마감</Text>
        <Grid columns={DATE_TIME_COLUMNS} gap="x2">
          <PickerField
            kind="date"
            referenceTime={props.referenceTime}
            label="모집 마감 날짜"
            confirmedSelection={value.recruitmentDeadlineDate}
            errorMessage={errors.recruitmentDeadlineDate}
            onConfirm={(recruitmentDeadlineDate) => onChange({ ...value, recruitmentDeadlineDate })}
          />
          <PickerField
            kind="time"
            label="모집 마감 시간"
            confirmedSelection={value.recruitmentDeadlineTime}
            errorMessage={errors.recruitmentDeadlineTime}
            onConfirm={(recruitmentDeadlineTime) => onChange({ ...value, recruitmentDeadlineTime })}
          />
        </Grid>
      </VStack>
      <TextField
        label="최대 인원"
        labelWeight="bold"
        required
        suffix={value.capacity ? '명' : undefined}
        value={value.capacity}
        onValueChange={({ value: capacity }) => onChange({ ...value, capacity })}
        invalid={Boolean(errors.capacity)}
        errorMessage={errors.capacity}
      >
        <TextFieldInput inputMode="numeric" placeholder="최대 인원을 입력해 주세요" />
      </TextField>
    </VStack>
  );
}

/** 변경 때마다 일정 영역 전체를 전달합니다. 미정 전환은 날짜와 복원용 시작 시각을 보존합니다. */
export function FlashScheduleFields(props: FieldsProps<FlashScheduleDraft, FlashScheduleErrors>) {
  const { value, onChange, errors = EMPTY_ERRORS } = props;

  return (
    <VStack gap="x7">
      <VStack gap="x2">
        <Text textStyle="t5Bold">날짜</Text>
        <Grid columns={DATE_TIME_COLUMNS} gap="x2">
          <PickerField
            kind="date"
            referenceTime={props.referenceTime}
            label="번개 날짜"
            confirmedSelection={value.startsDate}
            errorMessage={errors.startsDate}
            onConfirm={(startsDate) => onChange({ ...value, startsDate })}
          />
          <PickerField
            kind="time"
            label="시작 시간"
            confirmedSelection={value.startsTime}
            disabled={value.timeUndecided}
            errorMessage={value.timeUndecided ? undefined : errors.startsTime}
            onConfirm={(startsTime) => onChange({ ...value, startsTime })}
          />
        </Grid>
        <Checkbox.Root
          tone="neutral"
          size="medium"
          checked={value.timeUndecided}
          onCheckedChange={(timeUndecided) => onChange({ ...value, timeUndecided })}
        >
          <Checkbox.HiddenInput />
          <Checkbox.Control>
            <Checkbox.Indicator checked={<IconCheckmarkLine width={16} height={16} />} />
          </Checkbox.Control>
          <Checkbox.Label>
            <Text textStyle="t4Regular" color="fg.neutralSubtle">
              나중에 정할게요
            </Text>
          </Checkbox.Label>
        </Checkbox.Root>
      </VStack>
      <FlashRecruitmentFields
        referenceTime={props.referenceTime}
        value={value}
        errors={errors}
        onChange={(recruitmentDraft) => onChange({ ...value, ...recruitmentDraft })}
      />
      <TextField
        label="오픈카톡 링크"
        labelWeight="bold"
        indicator="(선택)"
        description="참여한 사람에게만 보여요"
        value={value.openChatUrl}
        onValueChange={({ value: openChatUrl }) => onChange({ ...value, openChatUrl })}
        invalid={Boolean(errors.openChatUrl)}
        errorMessage={errors.openChatUrl}
      >
        <TextFieldInput inputMode="url" placeholder="오픈카톡 링크를 붙여 넣어 주세요" />
      </TextField>
    </VStack>
  );
}
