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
  'data-checked',
  'data-attended',
  'data-active',
  'data-reduced-motion',
  'data-snap-points',
  'data-snap-points-overlay',
  'data-animation-done',
  'data-should-overlay-animate',
  'data-loading-state',
  'data-progress-state',
  'data-seed-color-mode',
  'data-seed-user-color-scheme',
  'data-seed-platform',
  'data-stackflow-component-name',
]);
const layoutVariables = new Set([
  '--z-index-base',
  '--layer-index',
  '--indicator-left',
  '--indicator-width',
  '--snackbar-region-offset',
  '--app-bar-area-extent',
  '--centered-title-padding-x',
  '--initial-transform',
  '--snap-point-height',
  '--circumference',
]);
// 자유 문자열이나 외부 리소스를 표현할 수 있는 속성은 녹화하지 않습니다.
const unsafeStyleProperties =
  /^(?:content|font(?:-family|-feature-settings|-variation-settings)?|animation(?:-name)?|counter-.+|quotes|list-style(?:-image)?|grid(?:-area|-template|-template-areas)?|view-transition-name|anchor-name|position-anchor|container(?:-name)?|timeline-scope|scroll-timeline(?:-name)?|view-timeline(?:-name)?)$/;
const safeSeedVariables =
  /^(?:--seed-box-(?:display|gap|flex-direction|justify-content|align-items|padding|padding-x|padding-y|margin-x|width|height|min-width|min-height|max-width|max-height|background|border-radius|flex-grow)(?:-base)?|--seed-grid-(?:rows|columns)-base|--seed-text-color|--seed-white-space|--seed-element-(?:width|height)|--seed-safe-area-(?:top|bottom|left|right))$/;

function isSafeVariable(name: string): boolean {
  return safeSeedVariables.test(name) || layoutVariables.has(name);
}

function variableProperty(name: string): string | undefined {
  if (name.startsWith('--seed-box-')) {
    return name
      .slice('--seed-box-'.length)
      .replace(/-base$/, '')
      .replace(/^padding-x$/, 'padding-inline')
      .replace(/^padding-y$/, 'padding-block')
      .replace(/^margin-x$/, 'margin-inline');
  }
  if (name === '--seed-grid-rows-base') {
    return 'grid-template-rows';
  }
  if (name === '--seed-grid-columns-base') {
    return 'grid-template-columns';
  }
  if (name === '--seed-text-color') {
    return 'color';
  }
  if (name === '--seed-white-space') {
    return 'white-space';
  }
  if (name === '--seed-element-width') {
    return 'width';
  }
  if (name === '--seed-element-height') {
    return 'height';
  }
  if (name.startsWith('--seed-safe-area-')) {
    return 'padding';
  }
  if (name === '--layer-index' || name === '--z-index-base') {
    return 'z-index';
  }
  if (name === '--initial-transform') {
    return 'transform';
  }
  if (layoutVariables.has(name)) {
    return 'width';
  }
  return undefined;
}

function safeStyleValue(value: string): boolean {
  // CSS escape, 문자열과 URL은 파싱된 값에서도 제거합니다.
  if (/[\\'";{}]/.test(value) || /(?:url|attr|expression|image-set)\s*\(/i.test(value)) {
    return false;
  }
  const withoutVariables = value.replace(/var\(\s*(--[a-z0-9-]+)\s*\)/gi, (_, name: string) =>
    isSafeVariable(name) ||
    /^--seed-(?:color|dimension|radius|font-size|line-height|font-weight)-[a-z0-9-]+$/.test(name)
      ? '0'
      : '!',
  );
  return !withoutVariables.includes('!') && !withoutVariables.includes('--');
}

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
  if (key === 'id' && /^(?:mask|clip|stroke)\d+_[a-z0-9_]+$/i.test(value)) {
    return value;
  }
  if (
    (key === 'clip-path' || key === 'mask') &&
    /^url\(#(?:mask|clip|stroke)\d+_[a-z0-9_]+\)$/i.test(value)
  ) {
    return value;
  }
  if (/^rr_(?:width|height|left|top|position|display)$/.test(key)) {
    return /^(?:-?\d+(?:\.\d+)?px|static|relative|absolute|fixed|sticky|block|inline|inline-block|flex|grid|none)$/.test(
      value,
    )
      ? value
      : '';
  }
  if (stateAttributes.has(key)) {
    return /^(?:|true|false|open|closed|checked|unchecked|indeterminate|active|inactive|on|off|page|step|loaded|error|system|light|dark|light-only|dark-only|ios|android|AppScreen)$/.test(
      value,
    )
      ? value
      : '';
  }
  if (presentationAttributes.has(key)) {
    return /^[a-zA-Z0-9\s.,%#()+-]*$/.test(value) ? value : '';
  }
  if (key === 'style') {
    if (typeof document === 'undefined') {
      return '';
    }
    const parsed = document.createElement('div').style;
    parsed.cssText = value;
    return Array.from({ length: parsed.length }, (_, index) => parsed.item(index))
      .flatMap((property) => {
        const content = parsed.getPropertyValue(property).trim();
        const isVariable = property.startsWith('--');
        const validationProperty = isVariable ? variableProperty(property) : property;
        const allowed = isVariable
          ? isSafeVariable(property)
          : !unsafeStyleProperties.test(property);
        if (!allowed || !validationProperty || !safeStyleValue(content)) {
          return [];
        }
        return globalThis.CSS?.supports(validationProperty, content)
          ? [`${property}: ${content}`]
          : [];
      })
      .join('; ');
  }
  return '';
}
