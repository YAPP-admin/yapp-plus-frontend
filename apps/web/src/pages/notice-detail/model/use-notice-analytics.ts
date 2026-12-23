/** 준비된 공지의 DOM 수명에 노출·전면 읽기 시간을 연결한다. 본문과 URL은 수집하지 않는다. */
import { useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import { observeAppForeground } from '@/shared/lib/analytics/foreground';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';
import { useNotificationDestination } from '@/shared/lib/analytics/use-notification-destination';

/** 공지·계정별로 소유 컴포넌트를 key로 분리한다. ref는 본문 뒤 확인 영역에 연결한다. */
export function useNoticeAnalytics(postId: number, category: string) {
  useNotificationDestination({ type: 'POST', postId });
  const client = useQueryClient();
  const active = useScreenActiveContext();
  const readingRef = useRef<{
    opened: boolean;
    elapsed: number;
    started: number | null;
    bottom: boolean;
  }>({
    opened: false,
    elapsed: 0,
    started: null,
    bottom: false,
  });

  // 일반 재렌더로 구독·시간 구간을 재시작하지 않도록 DOM callback만 안정화한다.
  const endRef = useCallback(
    (node: HTMLElement | null) => {
      if (!node || !active) {
        return () => {};
      }
      const state = readingRef.current;
      const pause = () => {
        if (state.started !== null) {
          state.elapsed += performance.now() - state.started;
          state.started = null;
        }
      };
      const observer =
        typeof IntersectionObserver === 'undefined'
          ? undefined
          : new IntersectionObserver((entries) => {
              if (state.started !== null && entries.some((entry) => entry.isIntersecting)) {
                state.bottom = true;
              }
            });
      const unsubscribe = observeAppForeground((foreground) => {
        observer?.disconnect();

        if (!foreground) {
          pause();

          return;
        }
        state.started = performance.now();
        observer?.observe(node);

        if (!state.opened) {
          state.opened = true;
          captureAnalyticsEvent(client, {
            name: 'notice_opened',
            properties: { notice_id: String(postId), category },
          });
        }
      });

      return () => {
        unsubscribe();
        observer?.disconnect();
        pause();
      };
    },
    [active, category, client, postId],
  );

  const confirmRead = () => {
    const state = readingRef.current;

    if (state.started === null) {
      return;
    }
    captureAnalyticsEvent(client, {
      name: 'notice_read_confirmed',
      properties: {
        notice_id: String(postId),
        category,
        read_seconds: (state.elapsed + performance.now() - state.started) / 1_000,
        ...(typeof IntersectionObserver !== 'undefined' && { scrolled_to_bottom: state.bottom }),
      },
    });
  };
  const clickLink = (linkType: 'content' | 'submission') => {
    if (readingRef.current.started === null) {
      return;
    }
    captureAnalyticsEvent(client, {
      name: 'notice_link_clicked',
      properties: { notice_id: String(postId), link_type: linkType },
    });
  };
  const contentRef = (node: HTMLElement | null) => {
    if (!node) {
      return () => {};
    }
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 && event.button !== 1) {
        return;
      }

      if (event.target instanceof Element && event.target.closest('a[href]')) {
        clickLink('content');
      }
    };
    node.addEventListener('click', onClick);
    node.addEventListener('auxclick', onClick);

    return () => {
      node.removeEventListener('click', onClick);
      node.removeEventListener('auxclick', onClick);
    };
  };

  return { endRef, contentRef, confirmRead, clickLink };
}
