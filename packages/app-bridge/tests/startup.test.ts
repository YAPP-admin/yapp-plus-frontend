/** 시작 계측 신호가 문서 세대와 허용된 분류만 받는지 검증합니다. */
import { expect, it } from 'vitest';
import { screenReadyInputSchema, startupIssueInputSchema } from '../src';

it.each(['home', 'login'])('%s 준비 신호를 허용합니다', (screen) => {
  expect(screenReadyInputSchema.safeParse({ screen, documentId: '1' }).success).toBe(true);
});

it.each([
  { screen: 'settings', documentId: '1' },
  { screen: 'home', documentId: '' },
  { screen: 'home', documentId: ' ' },
  { screen: 'login', documentId: '1', accessToken: 'fixture' },
])('잘못된 준비 신호를 거절합니다', (input) => {
  expect(screenReadyInputSchema.safeParse(input).success).toBe(false);
});

it.each(['failure', 'cancelled', 'excluded'])('%s 종료 분류를 허용합니다', (outcome) => {
  expect(
    startupIssueInputSchema.safeParse({ documentId: '2', stage: 'auth', outcome }).success,
  ).toBe(true);
});

it.each([
  { documentId: '2', stage: 'api', outcome: 'failure' },
  { documentId: '2', stage: 'home', outcome: 'timeout' },
  { documentId: '', stage: 'login', outcome: 'excluded' },
  { documentId: '2', stage: 'auth', outcome: 'failure', response: 'fixture' },
])('잘못된 실패 신호를 거절합니다', (input) => {
  expect(startupIssueInputSchema.safeParse(input).success).toBe(false);
});
