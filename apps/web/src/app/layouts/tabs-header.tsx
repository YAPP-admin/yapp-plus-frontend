'use client';

/** 현재 탭의 제목과 보조 탐색을 SEED 레이아웃으로 표시합니다. */
import { HStack, Text } from '@seed-design/react';

import { IconBellFill, IconGearFill } from '@karrotmarket/react-monochrome-icon';
import { ActivityLink } from '@/app/navigation/activity-link';
import { TabLink } from '@/app/navigation/tab-link';
import type { TabName } from '@/app/navigation/tab';
import {
  bellButton,
  defaultHeader,
  defaultTitle,
  headerActionButton,
  homeHeader,
  logoLink,
} from './tabs-header.css';

const TAB_TITLES: Partial<Record<TabName, string>> = {
  schedule: '일정',
  notices: '게시판',
  my: '마이페이지',
};

type TabsHeaderProps = {
  activeTab: TabName | null;
};

export function TabsHeader({ activeTab }: TabsHeaderProps) {
  if (activeTab === 'home') {
    return (
      <HStack
        align="center"
        justify="space-between"
        px="x4"
        py="x3"
        bg="bg.layerBasement"
        className={homeHeader}
      >
        <TabLink tab="home" className={logoLink} aria-label="YAPP 홈">
          <svg
            width={80}
            height={30}
            viewBox="0 0 80 30"
            fill="currentColor"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M59.958 24.4998V6H67.9658C69.622 6 71.0491 6.27309 72.2472 6.81928C73.4453 7.34784 74.3703 8.11426 75.0221 9.11854C75.674 10.1228 76 11.3209 76 12.7128C76 14.0871 75.674 15.2763 75.0221 16.2806C74.3703 17.2849 73.4453 18.0601 72.2472 18.6063C71.0491 19.1349 69.622 19.3992 67.9658 19.3992H62.3366L64.2394 17.4699V24.4998H59.958ZM64.2394 17.9456L62.3366 15.9106H67.7279C69.0494 15.9106 70.036 15.6287 70.6879 15.0649C71.3398 14.5011 71.6658 13.7171 71.6658 12.7128C71.6658 11.6909 71.3398 10.898 70.6879 10.3342C70.036 9.77044 69.0494 9.48854 67.7279 9.48854H62.3366L64.2394 7.45356V17.9456Z" />
            <path d="M41.6523 24.4998V6H49.6601C51.3163 6 52.7434 6.27309 53.9415 6.81928C55.1396 7.34784 56.0646 8.11426 56.7165 9.11854C57.3684 10.1228 57.6943 11.3209 57.6943 12.7128C57.6943 14.0871 57.3684 15.2763 56.7165 16.2806C56.0646 17.2849 55.1396 18.0601 53.9415 18.6063C52.7434 19.1349 51.3163 19.3992 49.6601 19.3992H44.0309L45.9337 17.4699V24.4998H41.6523ZM45.9337 17.9456L44.0309 15.9106H49.4223C50.7437 15.9106 51.7303 15.6287 52.3822 15.0649C53.0341 14.5011 53.3601 13.7171 53.3601 12.7128C53.3601 11.6909 53.0341 10.898 52.3822 10.3342C51.7303 9.77044 50.7437 9.48854 49.4223 9.48854H44.0309L45.9337 7.45356V17.9456Z" />
            <path d="M19.7795 24.4998L28.0252 6H32.2537L40.5258 24.4998H36.0329L29.2673 8.16712H30.9587L24.1666 24.4998H19.7795ZM23.9024 20.5356L25.0388 17.2849H34.553L35.7158 20.5356H23.9024Z" />
            <path d="M11.1621 24.4998V16.9413L12.1399 19.5313L4 6H8.54567L14.7827 16.3863H12.1663L18.4299 6H22.632L14.492 19.5313L15.4435 16.9413V24.4998H11.1621Z" />
          </svg>
        </TabLink>
        <ActivityLink
          activityName="Alerts"
          activityParams={{}}
          className={bellButton}
          aria-label="알림"
        >
          <IconBellFill width={24} height={24} />
        </ActivityLink>
      </HStack>
    );
  }

  if (activeTab === null) {
    return null;
  }

  if (activeTab === 'community') {
    return null;
  }

  const title = TAB_TITLES[activeTab] ?? 'YAPP+';

  return (
    <HStack
      align="center"
      justify="space-between"
      px="x5"
      bg="bg.layerDefault"
      className={defaultHeader}
    >
      <Text as="h1" textStyle="t8Bold" color="fg.neutral" className={defaultTitle}>
        {title}
      </Text>
      {activeTab === 'my' ? (
        <ActivityLink
          activityName="Settings"
          activityParams={{}}
          className={headerActionButton}
          aria-label="설정"
        >
          <IconGearFill width={24} height={24} />
        </ActivityLink>
      ) : null}
    </HStack>
  );
}
