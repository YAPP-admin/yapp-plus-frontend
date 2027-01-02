/** 댓글 입력 영역을 키보드와 안전 영역 위에 유지합니다. */
import { useEffect, useRef } from 'react';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';

/** 입력 영역 높이를 알리고 화면 비활성 시 관찰을 중단합니다. */
export function useCommentInputContainer(onHeightChange: (height: number) => void) {
  const active = useScreenActiveContext();
  const inputContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const input = inputContainerRef.current;

    if (!active || !input) {
      return undefined;
    }

    // iOS WebView가 키보드를 따라 이미 이동한 거리만큼은 다시 보정하지 않습니다.
    const viewport = window.visualViewport;
    let frame: number | undefined;
    const syncViewport = () => {
      const visibleBottom =
        viewport?.scale === 1 ? `${viewport.offsetTop + viewport.height}px` : '100dvh';
      input.style.setProperty('--comment-visible-bottom', visibleBottom);
    };
    const scheduleViewportSync = () => {
      if (frame !== undefined) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = undefined;
        syncViewport();
      });
    };
    syncViewport();
    viewport?.addEventListener('resize', scheduleViewportSync);
    viewport?.addEventListener('scroll', scheduleViewportSync);

    // 여러 줄 초안과 수정 안내, 하단 여백을 포함한 입력 영역 위에 스낵바를 띄웁니다.
    const observer = new ResizeObserver(() => onHeightChange(input.offsetHeight));
    observer.observe(input, { box: 'border-box' });

    return () => {
      observer.disconnect();
      viewport?.removeEventListener('resize', scheduleViewportSync);
      viewport?.removeEventListener('scroll', scheduleViewportSync);

      if (frame !== undefined) {
        cancelAnimationFrame(frame);
      }
    };
  }, [active, onHeightChange]);

  return inputContainerRef;
}
