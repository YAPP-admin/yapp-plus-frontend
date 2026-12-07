/** 오류 화면에서 관리자 세션을 정리하고 로그인 화면으로 이동합니다. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { ActionButton } from '@yapp-plus/ui';
import { clearAdminAccessToken } from '~/shared/auth/admin-session';

/** 토큰과 사용자 캐시를 정리하고 실패하면 오류 화면에서 재시도를 허용합니다. */
export function LogoutButton() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const logout = useMutation({
    mutationFn: async () => {
      if (!clearAdminAccessToken()) {
        throw new Error('관리자 세션을 삭제하지 못했습니다.');
      }
      await queryClient.cancelQueries();
      queryClient.clear();
      await navigate({ to: '/login', replace: true });
    },
  });

  return (
    <>
      <ActionButton
        type="button"
        variant="neutralWeak"
        disabled={logout.isPending}
        onClick={() => {
          if (!logout.isPending) {
            logout.mutate();
          }
        }}
      >
        로그아웃하고 다시 로그인
      </ActionButton>
      {logout.isError && <p role="alert">로그아웃하지 못했어요. 다시 시도해 주세요.</p>}
    </>
  );
}
