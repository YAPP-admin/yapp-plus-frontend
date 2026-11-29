/** WebView에서 받은 텍스트를 iOS 클립보드에 쓰며 원문은 기록하지 않습니다. */
import { setStringAsync } from 'expo-clipboard';

/** 비어 있지 않은 문자열을 변환 없이 복사하고 실제 쓰기 완료 후 resolve합니다. */
export async function copyClipboard(text: string): Promise<void> {
  if (typeof text !== 'string' || text.length === 0) {
    throw new Error('복사할 텍스트를 확인해 주세요.');
  }
  try {
    if (await setStringAsync(text)) {
      return;
    }
  } catch {
    // OS 오류의 원문이 브리지 경계를 넘지 않도록 공통 오류로 바꿉니다.
  }
  throw new Error('클립보드에 복사하지 못했어요.');
}
