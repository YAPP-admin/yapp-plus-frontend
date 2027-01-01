/**
 * @file ui:action-button
 * @requires @seed-design/react@^2.0.0 || ^3.0.0
 **/

'use client';

import {
  ActionButton as SeedActionButton,
  type ActionButtonProps as SeedActionButtonProps,
} from '@seed-design/react';
import * as React from 'react';
import { LoadingIndicator } from './loading-indicator';

export type ActionButtonProps = SeedActionButtonProps;

/**
 * @see https://seed-design.io/react/components/action-button
 * `asChild`를 사용하면 소비자가 `LoadingIndicator`를 직접 구성합니다.
 */
export const ActionButton = ({
  ref,
  loading = false,
  children,
  ...otherProps
}: React.PropsWithoutRef<ActionButtonProps> &
  React.RefAttributes<React.ElementRef<typeof SeedActionButton>>) => {
  return (
    <SeedActionButton ref={ref} loading={loading} {...otherProps}>
      {loading && !otherProps.asChild ? <LoadingIndicator>{children}</LoadingIndicator> : children}
    </SeedActionButton>
  );
};
ActionButton.displayName = 'ActionButton';

/**
 * This file is a snippet from SEED Design, helping you get started quickly with @seed-design/* packages.
 * You can extend this snippet however you want.
 */
