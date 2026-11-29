/** 계좌번호 복사를 공용 브리지에 위임하고 결과를 스낵바로 안내합니다. */
import { useMutation } from '@tanstack/react-query';
import { copyClipboard } from '@yapp-plus/app-bridge/web';
import { Snackbar, useSnackbarAdapter } from '@yapp-plus/ui';

/** 계좌번호의 공백·선행 0·하이픈을 보존하며 오프라인에서도 복사를 실행합니다. */
export function useCopySettlementAccount(accountNumber: string) {
  const snackbar = useSnackbarAdapter();
  const notify = (message: string) =>
    snackbar.create({ render: () => <Snackbar message={message} /> });

  return useMutation({
    networkMode: 'always',
    mutationFn: () => copyClipboard(accountNumber),
    onSuccess: () => notify('계좌번호를 복사했어요'),
    onError: (error) =>
      notify(
        error.message === '복사하려면 앱을 업데이트해 주세요.'
          ? error.message
          : '복사하지 못했어요. 계좌번호를 직접 선택해 복사해 주세요.',
      ),
  });
}
