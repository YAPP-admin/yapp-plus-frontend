/** 원본 그림 좌표는 SVG가 소유하고 모션은 transform·opacity만 변경한다. */
import { keyframes, style } from '@vanilla-extract/css';

export const frame = style({ display: 'block', maxWidth: '100%', height: 'auto', flexShrink: 0 });

const motion = style({
  '@media': {
    '(prefers-reduced-motion: no-preference)': {
      animationDuration: '2s',
      animationIterationCount: 2,
      animationTimingFunction: 'cubic-bezier(0.42, 0, 0.58, 1)',
    },
  },
  selectors: { [`${frame}[data-active="false"] &`]: { animationPlayState: 'paused' } },
});

export const body = style([
  motion,
  {
    '@media': {
      '(prefers-reduced-motion: no-preference)': {
        animationName: keyframes({
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '80%': { transform: 'translate(-0.233712px, -1.005549px) scale(1.008, 1.025)' },
        }),
      },
    },
  },
]);

export const head = style([
  motion,
  {
    '@media': {
      '(prefers-reduced-motion: no-preference)': {
        animationName: keyframes({
          '0%, 100%': { transform: 'translateY(0)' },
          '80%': { transform: 'translateY(-1.2px)' },
        }),
      },
    },
  },
]);

const smallTravel = keyframes({
  '0%, 99.99%, 100%': { transform: 'translateY(0)' },
  '17.5%': { transform: 'translateY(-0.6px)' },
  '90%': { transform: 'translateY(-4px)' },
  '99.98%': { transform: 'translateY(-5px)' },
});
const smallFade = keyframes({
  '0%, 100%': { opacity: 0.55 },
  '20%': { opacity: 1 },
  '80%': { opacity: 0.8 },
  '99.98%, 99.99%': { opacity: 0 },
});
const mediumTravel = keyframes({
  '0%, 99.99%, 100%': { transform: 'translateY(0)' },
  '27.5%': { transform: 'translateY(-0.6px)' },
  '99.97%': { transform: 'translateY(-5px)' },
  '99.98%': { transform: 'translateY(-6px)' },
});
const mediumFade = keyframes({
  '0%, 100%': { opacity: 0.35 },
  '30%': { opacity: 1 },
  '90%': { opacity: 0.8 },
  '99.98%, 99.99%': { opacity: 0 },
});
const largeTravel = keyframes({
  '0%, 99.99%, 100%': { transform: 'translateY(0)' },
  '37.5%': { transform: 'translateY(-0.6px)' },
  '99.97%': { transform: 'translateY(-6px)' },
  '99.98%': { transform: 'translateY(-7px)' },
});
const largeFade = keyframes({
  '0%, 100%': { opacity: 0.2 },
  '40%': { opacity: 1 },
  '99.97%': { opacity: 0.8 },
  '99.98%, 99.99%': { opacity: 0 },
});

export const zzzSmall = style([
  motion,
  {
    '@media': {
      '(prefers-reduced-motion: no-preference)': { animationName: `${smallTravel}, ${smallFade}` },
    },
  },
]);
export const zzzMedium = style([
  motion,
  {
    '@media': {
      '(prefers-reduced-motion: no-preference)': {
        animationName: `${mediumTravel}, ${mediumFade}`,
      },
    },
  },
]);
export const zzzLarge = style([
  motion,
  {
    '@media': {
      '(prefers-reduced-motion: no-preference)': { animationName: `${largeTravel}, ${largeFade}` },
    },
  },
]);
