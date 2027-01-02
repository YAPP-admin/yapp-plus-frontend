/** 공지 본문과 첨부를 하나의 이미지 탐색 목록으로 연결한다. */
import { useEffect, useRef, useState, type Ref } from 'react';
import { Box, Flex } from '@seed-design/react';
import {
  ImageViewer,
  ImageViewerGroup,
  type ImageViewerItem,
  type ImageViewerNavigation,
} from '@/shared/ui/image-viewer';
import type { MemberNoticeDetail } from '../model/notice-detail-query';
import { contentSection } from './notice-detail-page.css';
import { NoticeMarkdown } from './notice-markdown';
import { NoticeAttachments } from './notice-attachments';

/** 본문 이미지 순서 뒤에 첨부를 연결하고 선택과 이력은 호출자가 소유한다. */
export function NoticeGallery({
  markdown,
  images,
  viewer,
  contentRef,
}: {
  markdown: string;
  images: MemberNoticeDetail['images'];
  viewer: ImageViewerNavigation;
  contentRef?: Ref<HTMLElement>;
}) {
  const [aspectRatios, setAspectRatios] = useState<Record<string, number>>({});
  const markdownRef = useRef<HTMLDivElement>(null);
  const [bodyItems, setBodyItems] = useState<{
    markdown: string;
    prefix: string;
    items: ImageViewerItem[];
  } | null>(null);

  // 첨부 ID를 보존하면서 본문 ID와 겹치지 않는 접두사를 고른다.
  const idPrefix = images.reduce(
    (prefix, image) => (image.imageKey.startsWith(prefix) ? `${image.imageKey}:` : prefix),
    'notice-body:',
  );
  useEffect(() => {
    const buttons =
      markdownRef.current?.querySelectorAll<HTMLButtonElement>('[data-notice-image-id]') ?? [];
    setBodyItems({
      markdown,
      prefix: idPrefix,
      items: Array.from(buttons, (button) => ({
        id: button.dataset.noticeImageId ?? '',
        src: button.dataset.noticeImageSrc ?? null,
        alt: button.dataset.noticeImageAlt ?? '이미지',
        href: button.dataset.noticeImageHref,
      })),
    });
  }, [markdown, idPrefix]);

  return (
    <ImageViewerGroup>
      <Flex asChild direction="column" className={contentSection}>
        <article ref={contentRef}>
          <Box ref={markdownRef}>
            <NoticeMarkdown content={markdown} viewer={viewer} idPrefix={idPrefix} />
          </Box>
        </article>
      </Flex>
      <NoticeAttachments
        images={images}
        viewer={viewer}
        onAspectRatio={(id, ratio) => {
          setAspectRatios((previous) =>
            previous[id] === ratio ? previous : { ...previous, [id]: ratio },
          );
        }}
      />
      {bodyItems?.markdown === markdown && bodyItems.prefix === idPrefix && (
        <ImageViewer
          items={[
            ...bodyItems.items,
            ...images.map((item) => ({
              id: item.imageKey,
              src: item.readUrl,
              alt: item.filename,
              aspectRatio: aspectRatios[item.imageKey],
            })),
          ]}
          navigation={viewer}
        />
      )}
    </ImageViewerGroup>
  );
}
