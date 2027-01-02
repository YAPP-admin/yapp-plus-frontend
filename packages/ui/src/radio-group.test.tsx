import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { expect, it, vi } from 'vitest';
import { RadioGroup, RadioGroupItem } from './index';

it('라디오 항목의 ref와 rootRef를 입력과 라벨에 각각 전달한다', () => {
  const rootRef = createRef<HTMLLabelElement>();
  const onInputRef = vi.fn<(element: HTMLInputElement | null) => void>();
  const { unmount } = render(
    <RadioGroup label="참석 여부" name="attendance">
      <RadioGroupItem value="attend" label="참석" ref={onInputRef} rootRef={rootRef} />
    </RadioGroup>,
  );
  const input = screen.getByRole('radio', { name: '참석' });

  expect(onInputRef).toHaveBeenLastCalledWith(input);
  expect(rootRef.current).toBeInstanceOf(HTMLLabelElement);
  expect(rootRef.current).toContainElement(input);
  unmount();
  expect(onInputRef.mock.lastCall?.[0]).toBeNull();
  expect(rootRef.current).toBeNull();
});
