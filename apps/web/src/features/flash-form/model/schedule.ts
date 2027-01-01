/** 번개 일정과 추가 모집의 편집 값과 COM-04 입력 조건을 정의합니다. */
import { z } from 'zod';
import { koreanTimestamp, nextKoreanMidnight } from '@/shared/lib/korean-date-time';

/** 한국 자정으로 변환해도 같은 달력 날짜인지 확인합니다. */
export function isValidFlashDate(value: string) {
  if (!value) {
    return false;
  }

  try {
    koreanTimestamp(value);

    return true;
  } catch {
    return false;
  }
}

/** 분 단위의 24시간 형식만 허용합니다. */
export const flashTimeSchema = z.iso.time({ precision: -1 });

const startSchema = z.object({
  startsDate: z.string().refine(isValidFlashDate, '번개 날짜를 선택해 주세요.'),
  startsTime: z.string(),
  timeUndecided: z.boolean(),
});
const deadlineSchema = z.object({
  recruitmentDeadlineDate: z.string().refine(isValidFlashDate, '모집 마감 날짜를 선택해 주세요.'),
  recruitmentDeadlineTime: z.iso.time({ precision: -1, error: '모집 마감 시간을 선택해 주세요.' }),
});
const recruitmentSchema = deadlineSchema.extend({
  capacity: z.string().superRefine((value, ctx) => {
    if (!/^\d+$/.test(value)) {
      ctx.addIssue({ code: 'custom', message: '최대 인원을 숫자로 입력해 주세요.' });
    } else if (Number(value) < 2 || Number(value) > 30) {
      ctx.addIssue({ code: 'custom', message: '최대 인원은 2명에서 30명까지 입력해 주세요.' });
    }
  }),
});
const scheduleSchema = recruitmentSchema.extend({ ...startSchema.shape, openChatUrl: z.string() });

type Start = z.input<typeof startSchema>;

/** 추가 모집은 마감과 정원만 편집하며 정원 원문은 제출 전까지 유지합니다. */
export type FlashRecruitmentDraft = z.input<typeof recruitmentSchema>;

/** 일정은 한국 날짜와 시각을 사용하며 미정 전환 시 복원용 시작 시각을 보관합니다. */
export type FlashScheduleDraft = z.input<typeof scheduleSchema>;

/** 상위 폼에서 추가 모집 입력으로 전달하는 필드별 메시지입니다. */
export type FlashRecruitmentErrors = Partial<Record<keyof FlashRecruitmentDraft, string>>;

/** 상위 폼에서 일정 입력으로 전달하는 필드별 메시지입니다. */
export type FlashScheduleErrors = Partial<
  Record<Exclude<keyof FlashScheduleDraft, 'timeUndecided'>, string>
>;

/** 빈 시각과 시간 미정은 모두 null로 제출합니다. */
export function getFlashStartTime(start: Start) {
  return start.timeUndecided || !start.startsTime ? null : start.startsTime;
}

function getRecruitmentDeadlineIssue(draft: FlashRecruitmentDraft, start: Start, now: number) {
  if (!deadlineSchema.safeParse(draft).success) {
    return undefined;
  }

  const deadline = koreanTimestamp(draft.recruitmentDeadlineDate, draft.recruitmentDeadlineTime);

  if (deadline <= now) {
    return {
      path: ['recruitmentDeadlineTime'],
      message: '현재보다 늦은 마감 일시를 선택해 주세요.',
    };
  }

  const startsTime = getFlashStartTime(start);

  if (
    !isValidFlashDate(start.startsDate) ||
    (startsTime && !flashTimeSchema.safeParse(startsTime).success)
  ) {
    return undefined;
  }

  if (startsTime && deadline > koreanTimestamp(start.startsDate, startsTime)) {
    return { path: ['recruitmentDeadlineTime'], message: '번개 시작 시각까지 모집할 수 있어요.' };
  }

  if (!startsTime && deadline >= nextKoreanMidnight(start.startsDate)) {
    return { path: ['recruitmentDeadlineDate'], message: '번개 당일까지 모집할 수 있어요.' };
  }

  return undefined;
}

/** 추가 모집 폼은 기존 번개 일정과 검증 시점의 시계를 전달합니다. */
export function createFlashRecruitmentDraftSchema(start: Start, now: () => number = Date.now) {
  return recruitmentSchema.superRefine((draft, ctx) => {
    const issue = getRecruitmentDeadlineIssue(draft, start, now());

    if (issue) {
      ctx.addIssue({ code: 'custom', ...issue });
    }
  });
}

/** 생성·수정 폼의 검증에 연결합니다. 미정으로 전환한 시각과 선택 링크 원문을 보존합니다. */
export function createFlashScheduleDraftSchema(now: () => number = Date.now) {
  return scheduleSchema.superRefine((draft, ctx) => {
    const startsTime = getFlashStartTime(draft);

    if (startsTime && !flashTimeSchema.safeParse(startsTime).success) {
      ctx.addIssue({ code: 'custom', path: ['startsTime'], message: '시작 시간을 확인해 주세요.' });
    }

    const issue = getRecruitmentDeadlineIssue(draft, draft, now());

    if (issue) {
      ctx.addIssue({ code: 'custom', ...issue });
    }
  });
}
