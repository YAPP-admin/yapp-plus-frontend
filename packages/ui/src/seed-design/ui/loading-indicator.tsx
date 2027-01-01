/**
 * @file ui:loading-indicator
 * @requires @seed-design/react@^2.0.0 || ^3.0.0
 **/

'use client';

import {
  LoadingIndicator as SeedLoadingIndicator,
  type LoadingIndicatorProps as SeedLoadingIndicatorProps,
} from '@seed-design/react';
import * as React from 'react';
import { ProgressCircle } from './progress-circle';

export type LoadingIndicatorProps = Omit<SeedLoadingIndicatorProps, 'indicator'> & {
  indicator?: React.ReactNode;
};

const DEFAULT_INDICATOR = <ProgressCircle size="inherit" tone="inherit" aria-label="처리 중" />;

/**
 * @see https://seed-design.io/react/components/loading-indicator
 */
export const LoadingIndicator = ({
  ref,
  children,
  indicator = DEFAULT_INDICATOR,
  ...otherProps
}: React.PropsWithoutRef<LoadingIndicatorProps> &
  React.RefAttributes<React.ElementRef<typeof SeedLoadingIndicator>>) => {
  return (
    <SeedLoadingIndicator ref={ref} indicator={indicator} {...otherProps}>
      {children}
    </SeedLoadingIndicator>
  );
};
LoadingIndicator.displayName = 'LoadingIndicator';

/**
 * This file is a snippet from SEED Design, helping you get started quickly with @seed-design/* packages.
 * You can extend this snippet however you want.
 */
