/** 관리자 화면 테스트에서 포털에 렌더링된 Select 옵션을 조회합니다. */
import { screen, within } from '@testing-library/react';

/** 닫힌 Select의 옵션과 이름이 같아도 열린 콤보박스가 제어하는 목록에서만 찾습니다. */
export async function findOpenOption(name: string) {
  const trigger = await screen.findByRole('combobox', { expanded: true });
  const listId = trigger.getAttribute('aria-controls');
  const list = (await screen.findAllByRole('listbox')).find((item) => item.id === listId);

  if (!list) {
    throw new Error('열린 콤보박스에 연결된 목록을 찾을 수 없습니다.');
  }

  return within(list).findByRole('option', { name });
}
