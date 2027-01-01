/** 공지 Markdown의 서식·링크·이미지 보안 경계를 검증한다. */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { NoticeMarkdown } from './notice-markdown';

it('제목 계층과 CommonMark 서식을 화면 제목 아래에서 읽을 수 있게 표시한다', () => {
  render(
    <NoticeMarkdown
      content={
        '# 안내 제목\n\n## 소제목\n\n**중요**한 내용과 `코드`\n\n- 첫 번째\n- 두 번째\n\n> 인용문'
      }
    />,
  );

  expect(screen.getByRole('heading', { level: 2, name: '안내 제목' })).toBeVisible();
  expect(screen.getByRole('heading', { level: 3, name: '소제목' })).toBeVisible();
  expect(screen.getByText('중요').tagName).toBe('STRONG');
  expect(screen.getByText('코드').tagName).toBe('CODE');
  expect(screen.getByRole('list')).toHaveTextContent('첫 번째 두 번째');
  expect(screen.getByRole('blockquote')).toHaveTextContent('인용문');
});

it('HTML과 허용하지 않은 링크·이미지를 실행하거나 이동시키지 않는다', () => {
  render(
    <NoticeMarkdown
      content={
        '<script>alert(1)</script>\n\n[위험 링크](javascript:alert(1))\n\n![위험 이미지](data:image/svg+xml,unsafe)'
      }
    />,
  );

  expect(screen.queryByText('alert(1)')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: '위험 링크' })).not.toBeInTheDocument();
  expect(screen.getByText('위험 링크')).toBeVisible();
  expect(screen.getByText('위험 이미지')).toBeVisible();
});

it('HTTP(S) 링크는 새 창으로 열고 이미지는 실패 시 대체 문구를 표시한다', () => {
  render(
    <NoticeMarkdown
      content={
        '[공지 문서](https://example.com/notice)\n\n![행사 포스터](https://example.com/poster.png)'
      }
    />,
  );

  expect(screen.getByRole('link', { name: '공지 문서' })).toHaveAttribute(
    'href',
    'https://example.com/notice',
  );
  expect(screen.getByRole('link', { name: '공지 문서' })).toHaveAttribute('target', '_blank');
  expect(screen.getByRole('link', { name: '공지 문서' })).toHaveAttribute(
    'rel',
    'noopener noreferrer',
  );

  fireEvent.error(screen.getByRole('img', { name: '행사 포스터' }));
  expect(screen.getByText('행사 포스터')).toBeVisible();
});

it('본문 이미지의 등장 위치를 구분하고 링크 이미지는 전체보기에서 링크를 제공한다', async () => {
  const user = userEvent.setup();
  const viewer = {
    imageId: null,
    onSelect: vi.fn<(id: string) => void>(),
    onClose: vi.fn<() => void>(),
  };
  render(
    <NoticeMarkdown
      viewer={viewer}
      content={
        '![첫 사진](https://example.com/a.png)\n\n[![둘째 사진](https://example.com/a.png)](https://example.com/link)'
      }
    />,
  );
  const first = screen.getByRole('button', { name: '첫 사진 전체보기' });
  const second = screen.getByRole('button', { name: '둘째 사진 전체보기' });
  expect(first.dataset.noticeImageId).not.toBe(second.dataset.noticeImageId);
  expect(second).toHaveAttribute('data-notice-image-href', 'https://example.com/link');
  expect(second.closest('a')).toBeNull();
  await user.click(second);
  expect(viewer.onSelect).toHaveBeenCalledWith(second.dataset.noticeImageId);
});

it('링크 안의 텍스트·강조·이미지 순서를 유지하고 이미지는 키보드로 연다', async () => {
  const user = userEvent.setup();
  const viewer = {
    imageId: null,
    onSelect: vi.fn<(id: string) => void>(),
    onClose: vi.fn<() => void>(),
  };
  render(
    <NoticeMarkdown
      viewer={viewer}
      content="[앞 **강조** ![첫 사진](https://example.com/a.png) 가운데 ![둘째 사진](https://example.com/b.png) 뒤](https://example.com/notice)"
    />,
  );
  const first = screen.getByRole('button', { name: '첫 사진 전체보기' });
  const second = screen.getByRole('button', { name: '둘째 사진 전체보기' });
  const links = screen.getAllByRole('link');

  expect(screen.getByText('강조').tagName).toBe('STRONG');
  expect(screen.getByText('강조').closest('a')).toHaveAttribute(
    'href',
    'https://example.com/notice',
  );
  expect(links.length).toBeGreaterThan(0);

  for (const element of links) {
    expect(element).toHaveAttribute('href', 'https://example.com/notice');
    expect(element).toHaveAttribute('target', '_blank');
    expect(element).toHaveAttribute('rel', 'noopener noreferrer');
  }
  expect(first.closest('a')).toBeNull();
  expect(second.closest('a')).toBeNull();
  expect(first).toHaveAttribute('data-notice-image-href', 'https://example.com/notice');
  expect(second).toHaveAttribute('data-notice-image-href', 'https://example.com/notice');
  expect(first.dataset.noticeImageId).not.toBe(second.dataset.noticeImageId);
  expect(screen.getAllByRole('button', { name: /사진 전체보기/ })).toEqual([first, second]);

  for (let index = 0; index < 10 && document.activeElement !== first; index++) {
    await user.tab();
  }
  expect(first).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(viewer.onSelect).toHaveBeenCalledWith(first.dataset.noticeImageId);
});

it('뷰어가 없으면 링크 이미지와 텍스트를 하나의 링크로 유지한다', () => {
  render(
    <NoticeMarkdown content="[앞 ![사진](https://example.com/a.png) 뒤](https://example.com/notice)" />,
  );
  const link = screen.getByRole('link', { name: '앞 사진 뒤' });

  expect(link).toHaveAttribute('href', 'https://example.com/notice');
  expect(within(link).getByRole('img', { name: '사진' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '사진 전체보기' })).not.toBeInTheDocument();
});

it('위험한 링크를 가진 이미지와 텍스트에서 링크 주소를 노출하지 않는다', () => {
  const viewer = {
    imageId: null,
    onSelect: vi.fn<(id: string) => void>(),
    onClose: vi.fn<() => void>(),
  };
  render(
    <NoticeMarkdown
      viewer={viewer}
      content="[앞 ![사진](https://example.com/a.png) 뒤](javascript:alert(1))"
    />,
  );
  const image = screen.getByRole('button', { name: '사진 전체보기' });

  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(image).not.toHaveAttribute('data-notice-image-href');
  expect(image.closest('a')).toBeNull();
  expect(screen.getByText('앞')).toBeVisible();
  expect(screen.getByText('뒤')).toBeVisible();
});

it('단일 이미지 링크에 텍스트를 추가해 다시 렌더해도 이미지와 포커스를 유지한다', async () => {
  const user = userEvent.setup();
  const viewer = {
    imageId: null,
    onSelect: vi.fn<(id: string) => void>(),
    onClose: vi.fn<() => void>(),
  };
  const initial = '[![사진](https://example.com/a.png)](https://example.com/notice)';
  const withText = '[![사진](https://example.com/a.png) 설명](https://example.com/notice)';
  const { rerender } = render(<NoticeMarkdown viewer={viewer} content={initial} />);
  const image = screen.getByRole('button', { name: '사진 전체보기' });

  await user.tab();
  expect(image).toHaveFocus();
  rerender(<NoticeMarkdown viewer={viewer} content={withText} />);
  expect(screen.getByRole('button', { name: '사진 전체보기' })).toBe(image);
  expect(image).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(viewer.onSelect).toHaveBeenCalledWith(image.dataset.noticeImageId);
});

it('강조 링크 앞에 텍스트를 추가해도 같은 링크에 포커스를 유지한다', async () => {
  const user = userEvent.setup();
  const viewer = {
    imageId: null,
    onSelect: vi.fn<(id: string) => void>(),
    onClose: vi.fn<() => void>(),
  };
  const body = '**강조** ![사진](https://example.com/a.png)';
  const { rerender } = render(
    <NoticeMarkdown viewer={viewer} content={`[${body}](https://example.com/notice)`} />,
  );
  const link = screen.getByRole('link', { name: '강조' });
  const image = screen.getByRole('button', { name: '사진 전체보기' });

  await user.tab();
  expect(link).toHaveFocus();
  rerender(
    <NoticeMarkdown viewer={viewer} content={`[새 설명 ${body}](https://example.com/notice)`} />,
  );
  expect(screen.getByRole('link', { name: '강조' })).toBe(link);
  expect(link).toHaveFocus();
  expect(screen.getByRole('button', { name: '사진 전체보기' })).toBe(image);
});

it('같은 링크 이미지를 다시 렌더해도 이미지 실패 상태를 유지한다', () => {
  const viewer = {
    imageId: null,
    onSelect: vi.fn<(id: string) => void>(),
    onClose: vi.fn<() => void>(),
  };
  const content = '[![사진](https://example.com/a.png)](https://example.com/notice)';
  const { rerender } = render(<NoticeMarkdown viewer={viewer} content={content} />);

  fireEvent.error(screen.getByRole('img', { name: '사진' }));
  expect(screen.queryByRole('button', { name: '사진 전체보기' })).not.toBeInTheDocument();
  expect(screen.getByText('사진')).toBeVisible();
  rerender(<NoticeMarkdown viewer={viewer} content={content} />);
  expect(screen.queryByRole('button', { name: '사진 전체보기' })).not.toBeInTheDocument();
  expect(screen.getByText('사진')).toBeVisible();
});
