/** 서버 Markdown 본문을 읽기 전용 React 요소로 바꾸고 외부 URL 경계를 적용한다. */
import { PullToRefresh } from '@seed-design/react';
import {
  createContext,
  isValidElement,
  use,
  useState,
  type ComponentProps,
  type ReactElement,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ActionButton } from '@yapp-plus/ui';
import ReactMarkdown, { type ExtraProps } from 'react-markdown';
import type { ImageViewerNavigation } from '@/shared/ui/image-viewer';
import {
  codeBlock,
  content,
  heading2,
  heading3,
  image,
  imageFallback,
  imageTrigger,
  imageSurface,
  inlineCode,
  link,
  list,
  paragraph,
  quote,
} from './notice-markdown.css';

type NoticeMarkdownProps = {
  content: string;
  viewer?: ImageViewerNavigation;
  idPrefix?: string;
};

const ImageContext = createContext<{
  viewer?: ImageViewerNavigation;
  idPrefix: string;
  href?: string;
}>({ idPrefix: 'notice-body:' });

/** 신뢰하지 않는 본문을 HTML 없이 표시하고 HTTP(S) 외부 자원만 연결한다. */
export function NoticeMarkdown({
  content: markdown,
  viewer,
  idPrefix = 'notice-body:',
}: NoticeMarkdownProps) {
  const contextValue = { viewer, idPrefix };

  return (
    <div className={content}>
      <ImageContext value={contextValue}>
        <ReactMarkdown skipHtml components={markdownComponents}>
          {markdown}
        </ReactMarkdown>
      </ImageContext>
    </div>
  );
}

function NoticeMarkdownLink({ href, children, node }: ComponentProps<'a'> & ExtraProps) {
  const context = use(ImageContext);
  const safeHref = isSafeHttpUrl(href) ? href : undefined;
  const hasImage = node?.children.some(
    (child) => child.type === 'element' && child.tagName === 'img',
  );

  if (hasImage && context.viewer) {
    // 동기 react-markdown 변환은 단일 자식 또는 키가 붙은 평탄한 자식 목록을 전달합니다.
    const parts: readonly unknown[] = Array.isArray(children) ? children : [children];

    if (
      !parts.every(
        (part): part is string | ReactElement =>
          typeof part === 'string' || (isValidElement(part) && part.key !== null),
      )
    ) {
      return <span>{children}</span>;
    }

    return (
      <ImageContext value={{ ...context, href: safeHref }}>
        {parts.map((part, position) => {
          if (typeof part !== 'string' && part.type === NoticeMarkdownImage) {
            return part;
          }

          // 텍스트에는 원본 키가 없어 이전과 동일하게 자식의 위치로 구분합니다.
          const key = typeof part === 'string' ? `text:${position}` : `element:${part.key}`;

          if (safeHref) {
            return (
              <a
                key={key}
                className={link}
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                {part}
              </a>
            );
          }

          return <span key={key}>{part}</span>;
        })}
      </ImageContext>
    );
  }

  if (!safeHref) {
    return <span>{children}</span>;
  }

  return (
    <a className={link} href={safeHref} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function NoticeMarkdownImage({ src, alt, node }: ComponentProps<'img'> & ExtraProps) {
  const [failed, setFailed] = useState(() => !isSafeHttpUrl(src));
  const { viewer, idPrefix, href } = use(ImageContext);
  const reducedMotion = useReducedMotion();
  const id = `${idPrefix}${node?.position?.start.offset ?? 0}`;
  const imageName = alt?.trim() ? alt : '이미지';

  if (failed) {
    return <span className={imageFallback}>{alt ?? '이미지를 표시할 수 없어요.'}</span>;
  }
  const picture = <img className={image} src={src} alt={alt} onError={() => setFailed(true)} />;

  if (!viewer) {
    return picture;
  }

  return (
    <ActionButton
      variant="ghost"
      type="button"
      className={imageTrigger}
      aria-label={`${imageName} 전체보기`}
      data-notice-image-id={id}
      data-notice-image-src={src}
      data-notice-image-alt={imageName}
      data-notice-image-href={href}
      onClick={() => viewer.onSelect(id)}
    >
      <motion.span
        className={imageSurface}
        layoutId={reducedMotion ? undefined : `${id}:frame`}
        data-viewer-selected={viewer.imageId === id || undefined}
      >
        <motion.span className={imageSurface} layoutId={reducedMotion ? undefined : `${id}:image`}>
          {picture}
        </motion.span>
      </motion.span>
    </ActionButton>
  );
}

const markdownComponents = {
  h1: MarkdownHeading2,
  h2: MarkdownHeading3,
  p: MarkdownParagraph,
  ul: MarkdownList,
  ol: MarkdownOrderedList,
  blockquote: MarkdownQuote,
  pre: MarkdownPre,
  code: MarkdownCode,
  a: NoticeMarkdownLink,
  img: NoticeMarkdownImage,
};

function MarkdownHeading2({ children }: ComponentProps<'h1'>) {
  return <h2 className={heading2}>{children}</h2>;
}

function MarkdownHeading3({ children }: ComponentProps<'h2'>) {
  return <h3 className={heading3}>{children}</h3>;
}

function MarkdownParagraph({ children }: ComponentProps<'p'>) {
  return <p className={paragraph}>{children}</p>;
}

function MarkdownList({ children }: ComponentProps<'ul'>) {
  return <ul className={list}>{children}</ul>;
}

function MarkdownOrderedList({ children }: ComponentProps<'ol'>) {
  return <ol className={list}>{children}</ol>;
}

function MarkdownQuote({ children }: ComponentProps<'blockquote'>) {
  return <blockquote className={quote}>{children}</blockquote>;
}

function MarkdownPre({ children }: ComponentProps<'pre'>) {
  return (
    <pre className={codeBlock} {...PullToRefresh.preventPull}>
      {children}
    </pre>
  );
}

function MarkdownCode({ children }: ComponentProps<'code'>) {
  return <code className={inlineCode}>{children}</code>;
}

function isSafeHttpUrl(value: string | undefined) {
  if (!value) {
    return false;
  }

  try {
    const url = new URL(value);

    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
