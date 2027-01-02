/** 인증 화면의 사용자 동작에만 해당하는 이벤트를 기존 전송 경계에 연결합니다. */
import { useQueryClient } from '@tanstack/react-query';
import {
  captureAuthEvent,
  createSignupStepCompletedEvent,
  createSupportContactClickedEvent,
  loggedOutEvent,
  type SupportSource,
} from './analytics';
import { useNativeSignOutMutation, type NativeAuthCallbacks } from './mutations';

/** 실제 문의 링크를 활성화한 화면을 기록합니다. 링크 이동은 브라우저에 맡깁니다. */
export function useSupportContact(source: SupportSource) {
  const client = useQueryClient();

  return () => captureAuthEvent(client, createSupportContactClickedEvent(source));
}

/** 폼이 이름 검증을 통과할 때마다 완료를 기록하고 휴대폰 번호 단계로 이동합니다. */
export function useCompleteSignupName(onPhoneStep: () => void) {
  const client = useQueryClient();

  return () => {
    captureAuthEvent(client, createSignupStepCompletedEvent('name'));
    onPhoneStep();
  };
}

/** 설정에서 확인한 로그아웃만 기록합니다. 제한 계정 정리는 공통 로그아웃을 사용합니다. */
export function useSettingsSignOutMutation(callbacks: NativeAuthCallbacks = {}) {
  const client = useQueryClient();
  const signOut = useNativeSignOutMutation(callbacks);

  return {
    isPending: signOut.isPending,
    confirm: () => {
      captureAuthEvent(client, loggedOutEvent);
      signOut.mutate(undefined);
    },
  };
}
