/** 회원 웹의 오류 표시만 담당한다. 조회 재시도와 인증·탐색 정책은 호출자가 소유한다. */
import { Text, VStack } from '@seed-design/react';
import { ActionButton, ResultSection } from '@yapp-plus/ui';
import { ErrorIllustration } from './error-illustration';
import { actions, actionTarget, content, pageRoot, root } from './error-state.css';

/** 안전한 표시 문구와 복구 행동을 받는다. 원본 Error·요청 정보는 받거나 DOM에 전달하지 않는다. */
export type ErrorStateProps = {
  variant: 'page' | 'section';
  title?: string;
  description?: string;
  titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  onRetry: () => void;
  retryLabel?: string;
  secondaryAction?: { label: string; href: string };
};

/** 페이지형에만 장식 그림을 표시한다. 보조 링크는 최종 앱 복구처럼 명시한 경우에만 제공한다. */
export function ErrorState({
  variant,
  title = '앗, 오류가 발생했어요!',
  description = '잠시 후 다시 시도해 주세요.',
  titleAs = 'h2',
  onRetry,
  retryLabel = '다시 시도',
  secondaryAction,
}: ErrorStateProps) {
  if (variant === 'page') {
    return (
      <VStack className={pageRoot} role="alert" align="center">
        <VStack className={content} align="center" gap="x1_5">
          <ErrorIllustration />
          <VStack gap="x1_5" align="center" width="full">
            <Text as={titleAs} textStyle="t7Bold" color="fg.neutral" align="center">
              {title}
            </Text>
            <Text as="p" textStyle="t5Regular" color="fg.neutralMuted" align="center">
              {description}
            </Text>
          </VStack>
          <VStack className={actions} align="center" gap="x5">
            <ActionButton
              className={actionTarget}
              type="button"
              variant="neutralSolid"
              size="medium"
              onClick={onRetry}
            >
              {retryLabel}
            </ActionButton>
            {secondaryAction && (
              <ActionButton className={actionTarget} asChild variant="ghost" size="small">
                <a href={secondaryAction.href}>{secondaryAction.label}</a>
              </ActionButton>
            )}
          </VStack>
        </VStack>
      </VStack>
    );
  }

  return (
    <ResultSection
      className={root}
      role="alert"
      size="medium"
      title={title}
      titleAs={titleAs}
      description={description}
      primaryActionProps={{ type: 'button', children: retryLabel, onClick: onRetry }}
      secondaryActionProps={
        secondaryAction
          ? {
              asChild: true,
              children: <a href={secondaryAction.href}>{secondaryAction.label}</a>,
            }
          : undefined
      }
    />
  );
}
