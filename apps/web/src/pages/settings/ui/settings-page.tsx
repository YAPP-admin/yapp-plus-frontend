'use client';

/** 회원 설정과 계정 작업 확인을 표시하고 실행 결과를 안내합니다. */
import { BackButton } from '@/app/navigation/back-button';
import { AlertDialog, Portal, ResponsivePair, VStack, HStack } from '@seed-design/react';
import { Image } from '@/app/navigation/image';
import { useFlow } from '@stackflow/react';
import { NotificationSetting } from './notification-setting';
import {
  useNativeAuthSession,
  useSettingsSignOutMutation,
  useNativeWithdrawMutation,
} from '@/features/auth';
import { ActionButton, Snackbar, useSnackbarAdapter } from '@yapp-plus/ui';
import {
  bottomSection,
  dialogPositioner,
  headerSpacer,
  headerTitle,
  screen,
  logoutButton,
  menuChevron,
  menuItem,
  menuLabel,
  content,
} from './settings-page.css';

const SETTINGS_LINKS = [
  {
    id: 'privacy',
    label: '개인정보 처리 방침',
    href: 'https://yapp-workspace.notion.site/3db2106a0e8480899e28c3788ebeaa6f',
  },
  {
    id: 'terms',
    label: '이용 약관',
    href: 'https://yapp-workspace.notion.site/3db2106a0e84806f91f8d6c4ac97af5f',
  },
];

/** 앱에서는 확인 후 계정 작업을 요청하고 일반 브라우저에서는 로그인 화면으로 이동합니다. */
export function SettingsPage() {
  const flow = useFlow();
  const { isNative } = useNativeAuthSession();
  const snackbar = useSnackbarAdapter();
  const withdrawMutation = useNativeWithdrawMutation({
    onFailure: () => showAccountError('탈퇴 처리 결과를 확인하지 못했어요. 다시 시도해 주세요.'),
  });
  const signOutMutation = useSettingsSignOutMutation({
    onFailure: () =>
      showAccountError('로그아웃 처리 결과를 확인하지 못했어요. 다시 시도해 주세요.'),
  });
  const isAccountActionPending = withdrawMutation.isPending || signOutMutation.isPending;

  const showAccountError = (message: string): void => {
    snackbar.create({
      render: () => <Snackbar variant="critical" message={message} />,
    });
  };

  const handleWithdraw = () => {
    if (!isNative) {
      flow.push('Login', {});

      return;
    }

    withdrawMutation.mutate(undefined);
  };

  const handleLogout = () => {
    if (!isNative) {
      flow.push('Login', {});

      return;
    }

    if (isAccountActionPending) {
      return;
    }
    signOutMutation.confirm();
  };

  return (
    <VStack width="full" bg="bg.layerDefault" className={screen}>
      <HStack
        as="header"
        align="center"
        justify="space-between"
        height="54px"
        px="x4"
        width="full"
        maxWidth="480px"
        mx="auto"
      >
        <BackButton
          fallbackActivityName="Tabs"
          fallbackActivityParams={{ initialTab: 'my' }}
          iconOnly
        />
        <h1 className={headerTitle} data-analytics-public>
          설정
        </h1>
        <div className={headerSpacer} aria-hidden="true" />
      </HStack>

      <VStack
        as="main"
        justify="space-between"
        px="x5"
        width="full"
        maxWidth="480px"
        mx="auto"
        className={content}
      >
        <VStack as="section" width="full" aria-label="설정 메뉴">
          <NotificationSetting />

          {SETTINGS_LINKS.map((link) => (
            <a
              key={link.id}
              href={link.href}
              target={isNative ? '_self' : '_blank'}
              rel={isNative ? undefined : 'noopener noreferrer'}
              className={menuItem}
            >
              <span className={menuLabel}>{link.label}</span>
              <Image
                src="/images/my/chevron-right.svg"
                alt=""
                width={24}
                height={24}
                className={menuChevron}
              />
            </a>
          ))}

          {/* 회원 탈퇴 다이얼로그 (Figma #222:48187) */}
          <AlertDialog.Root>
            <AlertDialog.Trigger asChild>
              <button type="button" className={menuItem}>
                <span className={menuLabel} data-analytics-public>
                  회원 탈퇴
                </span>
                <Image
                  src="/images/my/chevron-right.svg"
                  alt=""
                  width={24}
                  height={24}
                  className={menuChevron}
                />
              </button>
            </AlertDialog.Trigger>
            <Portal>
              <AlertDialog.Positioner className={dialogPositioner}>
                <AlertDialog.Backdrop />
                <AlertDialog.Content>
                  <AlertDialog.Header>
                    <AlertDialog.Title>정말 탈퇴하시겠어요?</AlertDialog.Title>
                    <AlertDialog.Description>
                      탈퇴하시면 모든 정보가 삭제돼요.
                    </AlertDialog.Description>
                  </AlertDialog.Header>
                  <AlertDialog.Footer>
                    <ResponsivePair gap="x2">
                      <AlertDialog.Action asChild>
                        <ActionButton
                          type="button"
                          size="medium"
                          variant="neutralWeak"
                          data-analytics-public
                        >
                          취소
                        </ActionButton>
                      </AlertDialog.Action>
                      <AlertDialog.Action asChild>
                        <ActionButton
                          type="button"
                          size="medium"
                          variant="criticalSolid"
                          disabled={isAccountActionPending}
                          onClick={handleWithdraw}
                        >
                          탈퇴하기
                        </ActionButton>
                      </AlertDialog.Action>
                    </ResponsivePair>
                  </AlertDialog.Footer>
                </AlertDialog.Content>
              </AlertDialog.Positioner>
            </Portal>
          </AlertDialog.Root>
        </VStack>
      </VStack>

      {/* 로그아웃 다이얼로그 (Figma #222:48244) */}
      <section className={bottomSection} aria-label="계정 관리">
        <AlertDialog.Root>
          <AlertDialog.Trigger asChild>
            <button type="button" className={logoutButton} data-analytics-public>
              로그아웃
            </button>
          </AlertDialog.Trigger>
          <Portal>
            <AlertDialog.Positioner className={dialogPositioner}>
              <AlertDialog.Backdrop />
              <AlertDialog.Content>
                <AlertDialog.Header>
                  <AlertDialog.Title>로그아웃 할까요?</AlertDialog.Title>
                </AlertDialog.Header>
                <AlertDialog.Footer>
                  <ResponsivePair gap="x2">
                    <AlertDialog.Action asChild>
                      <ActionButton
                        type="button"
                        size="medium"
                        variant="neutralWeak"
                        data-analytics-public
                      >
                        취소
                      </ActionButton>
                    </AlertDialog.Action>
                    <AlertDialog.Action asChild>
                      <ActionButton
                        type="button"
                        size="medium"
                        variant="brandSolid"
                        disabled={isAccountActionPending}
                        onClick={handleLogout}
                        data-analytics-public
                      >
                        로그아웃
                      </ActionButton>
                    </AlertDialog.Action>
                  </ResponsivePair>
                </AlertDialog.Footer>
              </AlertDialog.Content>
            </AlertDialog.Positioner>
          </Portal>
        </AlertDialog.Root>
      </section>
    </VStack>
  );
}
