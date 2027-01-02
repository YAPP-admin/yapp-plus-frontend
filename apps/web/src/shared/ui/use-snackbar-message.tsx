/** 현재 화면의 스낵바 영역에 확인 버튼이 있는 안내를 표시합니다. */
import { Snackbar, useSnackbarAdapter } from '@yapp-plus/ui';

/** 새 메시지가 오면 이전 안내를 닫고 가장 최근 메시지만 표시합니다. */
export function useSnackbarMessage() {
  const snackbar = useSnackbarAdapter();

  return (message: string) => {
    snackbar.dismiss();
    snackbar.create({
      render: () => <Snackbar message={message} actionLabel="확인" onAction={snackbar.dismiss} />,
    });
  };
}
