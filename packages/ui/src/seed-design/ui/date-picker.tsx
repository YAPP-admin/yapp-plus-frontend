/**
 * @file ui:date-picker
 * @requires @karrotmarket/react-monochrome-icon@^1.17.0
 * @requires @seed-design/react@^3.0.0
 **/

'use client';

import {
  IconChevronDownSmallLine,
  IconChevronLeftLine,
  IconChevronRightLine,
} from '@karrotmarket/react-monochrome-icon';
import { DatePicker as SeedDatePicker } from '@seed-design/react';
import * as React from 'react';
import { WheelPicker, type WheelPickerColumn } from './wheel-picker';

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

type DatePickerSharedProps = DistributiveOmit<
  SeedDatePicker.RootProps,
  'children' | 'asChild' | 'monthRange' | 'visibleRange'
>;

type ContinuousSizeConstraint =
  | (Required<Pick<SeedDatePicker.RootProps, 'height'>> &
      Pick<SeedDatePicker.RootProps, 'minHeight' | 'maxHeight'>)
  | (Required<Pick<SeedDatePicker.RootProps, 'minHeight'>> &
      Pick<SeedDatePicker.RootProps, 'height' | 'maxHeight'>)
  | (Required<Pick<SeedDatePicker.RootProps, 'maxHeight'>> &
      Pick<SeedDatePicker.RootProps, 'height' | 'minHeight'>);

export type DatePickerCellContentRenderProps = SeedDatePicker.CellContentRenderProps;
export type DatePickerActions = SeedDatePicker.Actions;
export type DatePickerProps = DatePickerSharedProps;
export type TwoMonthDatePickerProps = DatePickerSharedProps;
export type WeekDatePickerProps = DatePickerSharedProps;
export type ContinuousDatePickerProps = DatePickerSharedProps &
  ContinuousSizeConstraint & {
    /**
     * 노출하고 이동할 수 있는 월 범위입니다. 양끝 월을 포함합니다.
     * 생략하면 `yearRange.start`의 1월부터 `yearRange.end`의 12월까지 노출합니다.
     */
    monthRange?: SeedDatePicker.RootProps['monthRange'];
  };

type DatePickerImplementationProps = DatePickerSharedProps & {
  visibleRange: SeedDatePicker.RootProps['visibleRange'];
  monthRange?: SeedDatePicker.RootProps['monthRange'];
};

function renderWheelPicker({
  rootProps,
  columns,
}: SeedDatePicker.WheelRenderProps): React.ReactNode {
  const wheelPickerColumns: readonly WheelPickerColumn[] = columns;

  return <WheelPicker {...rootProps} columns={wheelPickerColumns} />;
}

const DatePickerImplementation = ({
  ref,
  visibleRange,
  ...props
}: React.PropsWithoutRef<DatePickerImplementationProps> & React.RefAttributes<HTMLDivElement>) => (
  <SeedDatePicker.Root ref={ref} {...props} visibleRange={visibleRange}>
    <SeedDatePicker.Header
      leftIcon={<IconChevronLeftLine />}
      rightIcon={<IconChevronRightLine />}
      headerIcon={<IconChevronDownSmallLine />}
    />
    <SeedDatePicker.Wheel>{renderWheelPicker}</SeedDatePicker.Wheel>
    <SeedDatePicker.Calendar
      leftIcon={<IconChevronLeftLine />}
      rightIcon={<IconChevronRightLine />}
    />
  </SeedDatePicker.Root>
);
DatePickerImplementation.displayName = 'DatePickerImplementation';

export const DatePicker = ({
  ref,
  ...props
}: React.PropsWithoutRef<DatePickerProps> & React.RefAttributes<HTMLDivElement>) => (
  <DatePickerImplementation ref={ref} {...props} visibleRange="month" />
);
DatePicker.displayName = 'DatePicker';

export const TwoMonthDatePicker = ({
  ref,
  ...props
}: React.PropsWithoutRef<TwoMonthDatePickerProps> & React.RefAttributes<HTMLDivElement>) => (
  <DatePickerImplementation ref={ref} {...props} visibleRange="twoMonths" />
);
TwoMonthDatePicker.displayName = 'TwoMonthDatePicker';

export const WeekDatePicker = ({
  ref,
  ...props
}: React.PropsWithoutRef<WeekDatePickerProps> & React.RefAttributes<HTMLDivElement>) => (
  <DatePickerImplementation ref={ref} {...props} visibleRange="week" />
);
WeekDatePicker.displayName = 'WeekDatePicker';

export const ContinuousDatePicker = ({
  ref,
  ...props
}: React.PropsWithoutRef<ContinuousDatePickerProps> & React.RefAttributes<HTMLDivElement>) => (
  <DatePickerImplementation ref={ref} {...props} visibleRange="continuous" />
);
ContinuousDatePicker.displayName = 'ContinuousDatePicker';

/**
 * This file is a snippet from SEED Design, helping you get started quickly with @seed-design/* packages.
 * You can extend this snippet however you want.
 */
