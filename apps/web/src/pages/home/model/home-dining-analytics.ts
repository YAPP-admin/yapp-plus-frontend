/** 홈의 실제 뒤풀이 링크에서 확인한 노출·클릭만 기록합니다. */
import { useEffect, useEffectEvent, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { AppAfterpartyDetailResponse } from '@yapp-plus/api/generated';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import { observeAppForeground } from '@/shared/lib/analytics/foreground';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';

type Banner = {
  afterpartyId: number;
  response?: AppAfterpartyDetailResponse['response'] | null;
};

function properties({ afterpartyId, response }: Banner) {
  return {
    dining_id: String(afterpartyId),
    ...(response != null && { has_responded: response !== 'UNANSWERED' }),
  };
}

/** 같은 배너 재조회는 구독을 유지하고, 노출과 클릭 시점마다 최신 본인 응답을 읽습니다. */
export function useHomeDiningAnalytics(dining?: Banner) {
  const client = useQueryClient();
  const active = useScreenActiveContext();
  const titleRef = useRef<HTMLSpanElement>(null);
  const id = dining?.afterpartyId;
  const recordView = useEffectEvent(() => {
    if (dining) {
      captureAnalyticsEvent(client, {
        name: 'dining_banner_viewed',
        properties: properties(dining),
      });
    }
  });
  useEffect(() => {
    // Stackflow Link는 nullable ref를 받지 않아 내부 제목에서 링크를 찾습니다.
    const link = titleRef.current?.closest('a');

    if (!active || !id || !link || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    let observer: IntersectionObserver | undefined;
    const stop = () => {
      observer?.disconnect();
      observer = undefined;
    };
    const unsubscribe = observeAppForeground((foreground) => {
      stop();

      if (!foreground) {
        return;
      }
      const current = new IntersectionObserver(
        (entries) => {
          if (observer === current && entries.some((entry) => entry.intersectionRatio > 0)) {
            stop();
            recordView();
          }
        },
        { threshold: Number.EPSILON },
      );
      observer = current;
      observer.observe(link);
    });

    return () => {
      stop();
      unsubscribe();
    };
  }, [active, id]);

  const onClick = () => {
    if (active && dining) {
      captureAnalyticsEvent(client, {
        name: 'dining_banner_clicked',
        properties: properties(dining),
      });
    }
  };

  return { titleRef, onClick };
}
