'use client';

import { AlertDialog, Portal, ResponsivePair } from '@seed-design/react';
import { ActionButton, PrefixIcon, Text } from '@yapp-plus/ui';
import { useFlow } from '@stackflow/react';
import { useRef, useState } from 'react';
import {
  getLoginFailureType,
  isVerifiedLoginError,
  useAuthAnalytics,
  useNativeAuthSession,
  useNativeSignInMutation,
} from '@/features/auth';
import {
  buttonGroup,
  container,
  content,
  dialogPositioner,
  illustrationSection,
  socialButton,
} from './login-page.css';
import { LoginIllustration } from './login-illustration';
import { appleIcon, googleIcon } from './social-login-icons';

export function LoginPage({ initialError = false }: { initialError?: boolean }) {
  const flow = useFlow();
  const capture = useAuthAnalytics();
  const loginMethod = useRef<'google' | 'apple' | undefined>(undefined);
  const { isNative } = useNativeAuthSession();
  const [isErrorOpen, setIsErrorOpen] = useState(initialError);
  const [errorMessage, setErrorMessage] = useState(
    initialError ? '로그인 상태를 확인하지 못했어요. 다시 시도해 주세요.' : '',
  );
  const signInMutation = useNativeSignInMutation({
    onSignupRequired: () => flow.replace('Signup', {}),
    onFailure: (result) => {
      if (loginMethod.current && !(result?.status === 'ERROR' && result.code === 'BUSY')) {
        capture({
          name: 'login_failed',
          properties: {
            method: loginMethod.current,
            error_type: getLoginFailureType(result),
            ...(result?.status === 'ERROR' && isVerifiedLoginError(result)
              ? { error_code: result.code, retryable: result.retryable }
              : {}),
          },
        });
      }
      setErrorMessage(
        result
          ? '로그인 중 문제가 발생했어요. 잠시 후 다시 시도해 주세요.'
          : '로그인 브리지를 사용할 수 없어요. 앱을 다시 실행해 주세요.',
      );
      setIsErrorOpen(true);
    },
  });
  const isAuthenticating = signInMutation.isPending;

  function handleLogin(provider: 'apple' | 'google') {
    if (isAuthenticating) {
      return;
    }
    if (!isNative) {
      setErrorMessage('로그인은 YAPP+ 앱에서 이용할 수 있어요. 앱에서 다시 시도해 주세요.');
      setIsErrorOpen(true);
      return;
    }

    loginMethod.current = provider;
    signInMutation.mutate(provider);
  }

  return (
    <main className={container}>
      <Text
        data-analytics-public
        as="h1"
        textStyle="t10Bold"
        color="fg.neutral"
        whiteSpace="pre-line"
      >
        당신의 작은 아이디어가
        {'\n'}
        세상을 바꿉니다
      </Text>

      <div className={content}>
        <section className={illustrationSection} aria-label="YAPP 마스코트 일러스트">
          <LoginIllustration />
        </section>

        <section className={buttonGroup} aria-label="소셜 로그인">
          <ActionButton
            type="button"
            size="large"
            variant="neutralOutline"
            className={socialButton}
            disabled={isAuthenticating}
            data-analytics-public
            data-ph-capture-attribute-ui_action="login_google"
            onClick={() => handleLogin('google')}
          >
            <PrefixIcon svg={googleIcon} />
            구글로 계속하기
          </ActionButton>

          <ActionButton
            type="button"
            size="large"
            variant="neutralSolid"
            className={socialButton}
            disabled={isAuthenticating}
            data-analytics-public
            data-ph-capture-attribute-ui_action="login_apple"
            onClick={() => handleLogin('apple')}
          >
            <PrefixIcon svg={appleIcon} />
            애플로 계속하기
          </ActionButton>
        </section>
      </div>

      {/* 에러 팝업 (Figma #375:11225) */}
      <AlertDialog.Root open={isErrorOpen} onOpenChange={setIsErrorOpen}>
        <Portal>
          <AlertDialog.Positioner className={dialogPositioner}>
            <AlertDialog.Backdrop />
            <AlertDialog.Content>
              <AlertDialog.Header>
                <AlertDialog.Title>앗, 오류가 발생했어요!</AlertDialog.Title>
                <AlertDialog.Description>
                  {errorMessage || '계속해서 같은 문제가 발생한다면 운영팀에 제보해주세요'}
                </AlertDialog.Description>
              </AlertDialog.Header>
              <AlertDialog.Footer>
                <ResponsivePair gap="x2">
                  <AlertDialog.Action asChild>
                    <ActionButton
                      type="button"
                      variant="neutralWeak"
                      size="medium"
                      onClick={() => setIsErrorOpen(false)}
                      data-analytics-public
                    >
                      닫기
                    </ActionButton>
                  </AlertDialog.Action>
                  <AlertDialog.Action asChild>
                    <ActionButton asChild variant="brandSolid" size="medium">
                      <a
                        href="https://pf.kakao.com/_aGxofd"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          capture({
                            name: 'support_contact_clicked',
                            properties: { source_screen: 'login' },
                          });
                          setIsErrorOpen(false);
                        }}
                      >
                        제보하기
                      </a>
                    </ActionButton>
                  </AlertDialog.Action>
                </ResponsivePair>
              </AlertDialog.Footer>
            </AlertDialog.Content>
          </AlertDialog.Positioner>
        </Portal>
      </AlertDialog.Root>
    </main>
  );
}
