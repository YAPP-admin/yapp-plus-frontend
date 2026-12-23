export const tabNames = ['home', 'schedule', 'notices', 'community', 'my'] as const;

export type TabName = (typeof tabNames)[number];
export type NoticeCategory = 'ALL' | 'SESSION' | 'ASSIGNMENT' | 'OPERATION';
export type CommunityTab = 'dining' | 'moim';

export type TabsState = {
  initialTab?: TabName;
  session?: 'team';
  attendance?: 'attended';
  noticeCategory?: NoticeCategory;
  communityTab?: CommunityTab;
};

export function isTabName(value: unknown): value is TabName {
  return tabNames.some((tab) => tab === value);
}

export function isNoticeCategory(value: unknown): value is NoticeCategory {
  return value === 'ALL' || value === 'SESSION' || value === 'ASSIGNMENT' || value === 'OPERATION';
}

export function tabPath(tab: TabName): string {
  if (tab === 'community') {
    return '/dining';
  }

  return tab === 'home' ? '/' : `/${tab}`;
}

export function tabUrl({
  initialTab = 'home',
  session,
  attendance,
  noticeCategory,
  communityTab,
}: TabsState): string {
  const pathname = tabPath(initialTab);

  if (initialTab === 'community') {
    return communityTab === 'moim' ? `${pathname}?tab=moim` : pathname;
  }

  if (initialTab === 'notices') {
    return noticeCategory && noticeCategory !== 'ALL'
      ? `${pathname}?category=${noticeCategory}`
      : pathname;
  }

  if (initialTab !== 'home') {
    return pathname;
  }

  const searchParams = new URLSearchParams();

  if (session) {
    searchParams.set('session', session);
  }

  if (attendance) {
    searchParams.set('attendance', attendance);
  }

  const search = searchParams.toString();

  return search ? `${pathname}?${search}` : pathname;
}
