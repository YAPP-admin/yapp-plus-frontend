/** 화면의 핵심 콘텐츠 렌더링 여부를 시작 계측 경계에 전달합니다. */
import { createContext, useContext, useLayoutEffect } from 'react';

/** 데이터가 있거나 정상적으로 비어 있으면 ready이고, 핵심 조회 오류는 failed입니다. */
export type StartupContent = 'ready' | 'failed';

/** 자신의 상태만 정리할 수 있는 해제 함수를 반환합니다. */
export type StartupContentPublisher = (status: StartupContent) => () => void;

/** 현재 Activity의 콘텐츠 신호를 받고 해당 신호의 해제 함수를 반환합니다. */
export const StartupContentPublisherContext = createContext<StartupContentPublisher | undefined>(
  undefined,
);

/** 현재 콘텐츠 commit을 알리고 언마운트 또는 조건 변경 시 해당 신호를 제거합니다. */
export function useStartupContent(status: StartupContent | null) {
  const publish = useContext(StartupContentPublisherContext);
  useLayoutEffect(() => (status ? publish?.(status) : undefined), [publish, status]);
}
