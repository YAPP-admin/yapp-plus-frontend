/** 녹화·클릭에 공개해도 되는 고정 UI 값입니다. API 응답·사용자 입력을 추가하지 않습니다. */
export const publicLabels = new Set([
  '홈',
  '일정',
  '게시판',
  '커뮤니티',
  'MY',
  'YAPP+',
  '알림',
  '설정',
  '출석',
  '출석 내역',
  '출석 규칙',
  '공지사항',
  '뒤풀이',
  '사전 출결 보고',
  '출석하기',
  '제출하기',
  '수정하기',
  '취소',
  '확인',
  '닫기',
  '이전',
  '다음',
  '뒤로',
  '저장',
  '저장하기',
  '다시 시도',
  'Apple로 계속하기',
  'Google로 계속하기',
  '로그아웃',
  '회원 탈퇴',
  '사진 촬영',
  '앨범에서 선택',
  '당신의 작은 아이디어가',
  '세상을 바꿉니다',
  '사전 출결 보고가 마감됐어요',
  '인증 사진은 YAPP+ 앱에서 제출해 주세요',
]);

/** 자동 클릭에 전달할 식별자입니다. 회원·공지 ID나 입력값을 포함하지 않습니다. */
export const publicClickIds = new Set([
  'nav_home',
  'nav_schedule',
  'nav_notices',
  'nav_community',
  'nav_my',
  'login_apple',
  'login_google',
  'attendance_code_open',
  'attendance_report_submit',
  'attendance_report_previous',
]);

const presentationAttributes = new Set([
  'viewbox',
  'd',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'fill-rule',
  'clip-rule',
  'opacity',
  'transform',
  'points',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'width',
  'height',
  'role',
  'type',
]);
const stateAttributes = new Set([
  'disabled',
  'hidden',
  'inert',
  'aria-hidden',
  'aria-expanded',
  'aria-selected',
  'aria-disabled',
  'aria-busy',
  'aria-current',
  'data-state',
  'data-disabled',
  'data-loading',
]);
const styleProperties = new Set([
  'grid-template-columns',
  'grid-template-rows',
  'grid-column',
  'grid-row',
  'font-size',
  'line-height',
  'text-align',
  'padding-top',
  'padding-bottom',
  'padding-left',
  'padding-right',
  'margin-top',
  'margin-bottom',
  'display',
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'width',
  'height',
  'min-width',
  'min-height',
  'max-width',
  'max-height',
  'opacity',
  'transform',
  'transform-origin',
  'color',
  'background-color',
  'border-radius',
  'overflow',
  'z-index',
  'visibility',
  'padding',
  'margin',
  'gap',
  'flex-direction',
  'align-items',
  'justify-content',
]);

/** 동일 출처의 public/images 경로만 허용합니다. 외부·서명 URL·query는 제외합니다. */
function isPublicImage(value: string): boolean {
  try {
    const origin = globalThis.location?.origin;
    if (!origin) {
      return false;
    }
    const url = new URL(value, origin);
    return (
      url.origin === origin &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password &&
      /^\/images\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:svg|png|webp|jpe?g)$/.test(url.pathname)
    );
  } catch {
    return false;
  }
}

/** 개인정보가 들어갈 수 있는 속성을 제거하고 화면 표현·상태 값만 보존합니다. */
export function maskReplayAttribute(name: string, value: string): string {
  const key = name.toLowerCase();
  // 녹화기가 스타일시트 본문을 담는 속성은 화면 재현을 위해 보존합니다.
  if (key === '_csstext') {
    return value;
  }
  if (key === 'rel' && value === 'stylesheet') {
    return value;
  }
  if (key === 'class') {
    return value
      .split(/\s+/)
      .filter((token) => !token.startsWith('language-'))
      .join(' ');
  }
  if (key === 'src') {
    return isPublicImage(value) ? value : '';
  }
  if (stateAttributes.has(key)) {
    return /^(?:|true|false|open|closed|checked|unchecked|indeterminate|active|inactive|on|off|page|step)$/.test(
      value,
    )
      ? value
      : '';
  }
  if (presentationAttributes.has(key)) {
    return /^[a-zA-Z0-9\s.,%#()+-]*$/.test(value) ? value : '';
  }
  if (key === 'style') {
    return value
      .split(';')
      .filter((declaration) => {
        const colon = declaration.indexOf(':');
        const property = declaration.slice(0, colon).trim().toLowerCase();
        const content = declaration.slice(colon + 1).trim();
        return (
          styleProperties.has(property) &&
          /^[a-zA-Z0-9\s.,%#()+-]+$/.test(content) &&
          !/url|var|attr|expression/i.test(content.replace(/var\(--seed-[a-z0-9-]+\)/g, '0'))
        );
      })
      .join(';');
  }
  return '';
}
