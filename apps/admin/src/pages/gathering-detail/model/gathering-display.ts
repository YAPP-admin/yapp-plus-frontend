/** 소모임 인증 현황 API 값을 화면 문구로 바꿉니다. 주차와 집계는 서버 값을 그대로 씁니다. */
import { ApiError } from '@yapp-plus/api';
import type { AdminGatheringCertificationResponse } from '@yapp-plus/api/generated';

type WeekStatus = AdminGatheringCertificationResponse['currentWeekStatus'];
type ParticipationTarget = AdminGatheringCertificationResponse['participationTarget'];
type MemberCategory = NonNullable<ParticipationTarget>['memberCategories'][number];

/** tone이 null인 상태는 아직 결과가 아니므로 배지 없이 글자로만 표시합니다. */
export const WEEK_STATUS = {
  COMPLETED: { label: '완료', tone: 'positive' },
  IN_PROGRESS: { label: '진행 중', tone: null },
  NOT_CERTIFIED: { label: '미인증', tone: 'critical' },
} as const satisfies Record<WeekStatus, { label: string; tone: string | null }>;

const MEMBER_CATEGORY_LABELS: Record<MemberCategory, string> = {
  PLAYER: '활동회원',
  ACTIVE_STAFF: '활동 운영진',
  FORMER_STAFF: '이전 운영진',
  OB: '정회원(OB)',
  COMPLETED_MEMBER: '수료회원',
};

const DATE_TIME_FORMAT = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function toKoreanDateTime(value: number) {
  const parts = Object.fromEntries(
    DATE_TIME_FORMAT.formatToParts(value).map(({ type, value: text }) => [type, text]),
  );

  return { date: `${parts.month}.${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** API의 종료 시각은 기간에 포함되지 않으므로 그 직전 날짜를 마지막 날로 표시합니다. */
export function formatPeriod(startsAt: string, endsAt: string) {
  const start = toKoreanDateTime(Date.parse(startsAt)).date;
  const lastDay = toKoreanDateTime(Date.parse(endsAt) - 1).date;

  return `${start} – ${lastDay}`;
}

export function formatPostedAt(createdAt: string) {
  const { date, time } = toKoreanDateTime(Date.parse(createdAt));

  return `${date} ${time}`;
}

export function formatParticipationTarget(target: ParticipationTarget) {
  if (target === null) {
    return '전체';
  }

  const generations = target.generations.map(({ generationNumber }) => `${generationNumber}기`);
  const categories = target.memberCategories.map((category) => MEMBER_CATEGORY_LABELS[category]);

  return `${generations.join('·')} · ${categories.join('·')}`;
}

/** 이름이 삭제된 계정은 빈칸 대신 탈퇴 사용자로 표시합니다. */
export function formatMemberName(name: string | null) {
  return name ?? '탈퇴 사용자';
}

/** 다시 시도해도 결과가 같은 오류는 재시도를 제공하지 않으며, 서버 오류 원문은 노출하지 않습니다. */
export function getGatheringError(error: unknown): {
  message: string;
  action: 'login' | 'retry' | null;
} {
  const status = error instanceof ApiError ? error.status : undefined;

  if (status === 401) {
    return { message: '로그인이 만료되었어요. 다시 로그인해 주세요.', action: 'login' };
  }

  // 400은 주소의 소모임 ID 형식이 잘못된 경우입니다.
  if (status === 400 || status === 404) {
    return { message: '소모임을 찾을 수 없어요.', action: null };
  }

  if (status === 409) {
    return { message: '활동을 시작한 소모임만 인증 현황을 볼 수 있어요.', action: null };
  }

  return { message: '소모임 정보를 불러오지 못했어요.', action: 'retry' };
}
