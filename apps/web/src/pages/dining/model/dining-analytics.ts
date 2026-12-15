/** 뒤풀이 상세 응답에서 허용된 속성만 선택하고 화면 노출에 연결합니다. */
import type { AppAfterpartyDetailResponse } from '@yapp-plus/api/generated';
import { useScreenExposure } from '@/shared/lib/analytics/use-screen-exposure';

type DiningExposureInput = Required<Pick<AppAfterpartyDetailResponse, 'afterpartyId' | 'state'>>;
type DiningViewedEvent = {
  name: 'dining_viewed';
  properties: {
    dining_id: string;
    survey_status: DiningExposureInput['state'];
  };
};

/** 검증된 상세 응답의 ID와 조사 상태를 사용하며 진입 경로는 추정하지 않습니다. */
export function createDiningViewedEvent(dining: DiningExposureInput): DiningViewedEvent {
  return {
    name: 'dining_viewed',
    properties: { dining_id: String(dining.afterpartyId), survey_status: dining.state },
  };
}

/** 재조회한 조사 상태는 다음 활성·전면 구간의 노출에 반영합니다. */
export function useDiningExposure(dining: DiningExposureInput) {
  useScreenExposure(() => createDiningViewedEvent(dining));
}
