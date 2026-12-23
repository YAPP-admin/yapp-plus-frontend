import { useEffect, useRef, useState } from 'react';
import { useScreenActiveContext } from '@/shared/lib/screen-activity';

/** 댓글 입력창의 실제 표시 높이로 여러 줄 여부를 판단합니다. */
export function useCommentInputMultiline() {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const active = useScreenActiveContext();
  const [multiline, setMultiline] = useState(false);

  useEffect(() => {
    const input = inputRef.current;

    if (!active || !input) {
      return undefined;
    }

    const observer = new ResizeObserver(([entry]) => {
      if (!entry) {
        return;
      }
      const lineHeight = Number.parseFloat(getComputedStyle(input).lineHeight);

      // 최소 높이로 생기는 여백을 감안해 한 줄과 두 줄 높이의 중간값으로 구분합니다.
      setMultiline(entry.contentRect.height >= lineHeight * 1.5);
    });
    observer.observe(input);

    return () => observer.disconnect();
  }, [active]);

  return { inputRef, multiline };
}
