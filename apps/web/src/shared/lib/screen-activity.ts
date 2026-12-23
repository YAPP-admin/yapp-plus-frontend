/** 화면 활성 상태만 전달해 조회 코드가 Stackflow 구현에 의존하지 않게 합니다. */
import { createContext, useContext } from 'react';

/** 화면 셸이 제공하는 활성 상태입니다. 셸 밖의 단독 화면은 활성 상태로 취급합니다. */
export const ScreenActiveContext = createContext(true);

/** 화면 셸의 활성 상태를 읽는다. Provider 밖에서는 활성 상태를 반환한다. */
export function useScreenActiveContext() {
  return useContext(ScreenActiveContext);
}
