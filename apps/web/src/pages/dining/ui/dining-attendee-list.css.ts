/** 긴 이름·팀명이 참석자 명단의 화면 밖으로 넘치지 않게 합니다. */
import { style } from '@vanilla-extract/css';

export const wrapText = style({ overflowWrap: 'anywhere' });
