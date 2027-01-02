/** SEED가 환경별로 사용하는 단일 터치 또는 포인터의 당기기 동작을 재현합니다. */
import { fireEvent } from '@testing-library/react';

const touchPoint = (clientY: number) => ({ touches: [{ clientX: 100, clientY }] });

const pointerPoint = (clientY: number) => ({ buttons: 1, clientX: 100, clientY });

/** userEvent에서 지원하지 않는 터치 좌표 이동과 손 떼기를 한 동작으로 보냅니다. */
export function pullToRefresh(element: HTMLElement, distance = 180) {
  if ('ontouchstart' in window) {
    fireEvent.touchStart(element, touchPoint(50));
    fireEvent.touchMove(element, touchPoint(60));
    fireEvent.touchMove(element, touchPoint(60 + distance));
    fireEvent.touchEnd(element);
  } else {
    fireEvent.pointerDown(element, pointerPoint(50));
    fireEvent.pointerMove(element, pointerPoint(60));
    fireEvent.pointerMove(element, pointerPoint(60 + distance));
    fireEvent.pointerUp(element);
  }
}
