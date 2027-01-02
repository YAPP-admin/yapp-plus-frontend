/** 뒤풀이 상세 노출과 저장 성공에 허용된 속성만 선택합니다. */
import type { AfterpartyVoteRequest, AppAfterpartyDetailResponse } from '@yapp-plus/api/generated';
import { isDiningSurveyOpen } from './dining-model';
import { useScreenExposure } from '@/shared/lib/analytics/use-screen-exposure';

/** 실제 링크에서만 전달하며 URL이나 부모 화면에서 추정하지 않습니다. */
export type DiningSource = 'home_banner' | 'community_list';

type DiningExposureInput = Required<
  Pick<
    AppAfterpartyDetailResponse,
    'afterpartyId' | 'state' | 'response' | 'deadline' | 'settlementOpen'
  >
>;
type DiningViewedEvent = {
  name: 'dining_viewed';
  properties: {
    dining_id: string;
    survey_status: DiningExposureInput['state'];
    source?: DiningSource;
    has_responded: boolean;
    can_respond: boolean;
  };
};
type DiningSubmittedEvent = {
  name: 'dining_rsvp_submitted';
  properties: {
    dining_id: string;
    response: AfterpartyVoteRequest['response'];
    is_edit: boolean;
    hours_before_close?: number;
  };
};

/** 복원된 탐색 정보에서도 허용된 출처만 선택합니다. */
export function createDiningViewedEvent(
  dining: DiningExposureInput,
  now: number,
  source?: DiningSource,
): DiningViewedEvent {
  return {
    name: 'dining_viewed',
    properties: {
      dining_id: String(dining.afterpartyId),
      survey_status: dining.state,
      ...(source === 'home_banner' || source === 'community_list' ? { source } : {}),
      has_responded: dining.response !== 'UNANSWERED',
      can_respond: !dining.settlementOpen && isDiningSurveyOpen(dining, now),
    },
  };
}

/** 재조회한 조사 상태는 다음 활성·전면 구간의 노출에 반영합니다. */
export function useDiningExposure(dining: DiningExposureInput, source?: DiningSource) {
  useScreenExposure(() => createDiningViewedEvent(dining, Date.now(), source));
}

/** 서버 저장 시각이 없으면 남은 시간을 클라이언트 시각으로 추정하지 않습니다. */
export function createDiningSubmittedEvent(
  afterpartyId: number,
  response: AfterpartyVoteRequest['response'],
  isEdit: boolean,
  deadline: string,
  respondedAt: string | null,
): DiningSubmittedEvent {
  const hours = respondedAt ? (Date.parse(deadline) - Date.parse(respondedAt)) / 3_600_000 : NaN;

  return {
    name: 'dining_rsvp_submitted',
    properties: {
      dining_id: String(afterpartyId),
      response,
      is_edit: isEdit,
      ...(Number.isFinite(hours) ? { hours_before_close: hours } : {}),
    },
  };
}
