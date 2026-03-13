import {
  countMarkdownWords,
  estimateMarkdownReadingMinutes,
  insertMarkdownTemplate,
  renderMarkdown
} from '@shared/markdown';

describe('markdown helpers', () => {
  it('renders common markdown blocks into stable html', () => {
    expect(
      renderMarkdown(`# Heading

Paragraph with **bold** text.

- First
- [x] Done
> Quiet note`)
    ).toContain('<h1>Heading</h1>');
    expect(renderMarkdown('- [x] Done')).toContain('markdown-checklist');
    expect(renderMarkdown('> Quiet note')).toContain('<blockquote>Quiet note</blockquote>');
  });

  it('inserts toolbar templates around the current selection', () => {
    const next = insertMarkdownTemplate('Keep it small', 'heading2', 0, 0);

    expect(next.value).toContain('## Section');
    expect(next.nextSelectionStart).toBeGreaterThan(0);
  });

  it('counts words and reading time conservatively', () => {
    expect(countMarkdownWords('one two three')).toBe(3);
    expect(estimateMarkdownReadingMinutes('one two three')).toBe(1);
  });
});
