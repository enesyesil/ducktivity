function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function applyInlineMarkdown(value: string): string {
  return escapeHtml(value)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

function flushParagraph(buffer: string[], chunks: string[]): void {
  if (buffer.length === 0) {
    return;
  }

  chunks.push(`<p>${applyInlineMarkdown(buffer.join('<br />'))}</p>`);
  buffer.length = 0;
}

function flushList(
  listType: 'ul' | 'ol' | 'checklist' | null,
  items: string[],
  chunks: string[]
): void {
  if (!listType || items.length === 0) {
    return;
  }

  if (listType === 'checklist') {
    chunks.push(`<ul class="markdown-checklist">${items.join('')}</ul>`);
  } else {
    chunks.push(`<${listType}>${items.join('')}</${listType}>`);
  }

  items.length = 0;
}

export function renderMarkdown(markdown: string): string {
  const normalizedMarkdown = markdown.trim();

  if (normalizedMarkdown.length === 0) {
    return '<p class="markdown-empty">Nothing written yet.</p>';
  }

  const lines = normalizedMarkdown.split(/\r?\n/);
  const chunks: string[] = [];
  const paragraphBuffer: string[] = [];
  const listItems: string[] = [];
  let listType: 'ul' | 'ol' | 'checklist' | null = null;
  let inCodeBlock = false;
  let codeLines: string[] = [];

  function resetStructuredContent(): void {
    flushParagraph(paragraphBuffer, chunks);
    flushList(listType, listItems, chunks);
    listType = null;
  }

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      resetStructuredContent();

      if (inCodeBlock) {
        chunks.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        codeLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }

      continue;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    if (trimmed.length === 0) {
      resetStructuredContent();
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);

    if (headingMatch) {
      resetStructuredContent();
      const hashes = headingMatch[1]!;
      const headingBody = headingMatch[2]!;
      const level = hashes.length;
      chunks.push(`<h${level}>${applyInlineMarkdown(headingBody)}</h${level}>`);
      continue;
    }

    if (trimmed === '---') {
      resetStructuredContent();
      chunks.push('<hr />');
      continue;
    }

    if (trimmed.startsWith('> ')) {
      resetStructuredContent();
      chunks.push(`<blockquote>${applyInlineMarkdown(trimmed.slice(2))}</blockquote>`);
      continue;
    }

    const checklistMatch = trimmed.match(/^-\s\[( |x)\]\s+(.+)$/i);

    if (checklistMatch) {
      flushParagraph(paragraphBuffer, chunks);

      if (listType !== 'checklist') {
        flushList(listType, listItems, chunks);
        listType = 'checklist';
      }

      const checkedMarker = checklistMatch[1]!;
      const checklistBody = checklistMatch[2]!;
      const checked = checkedMarker.toLowerCase() === 'x';
      listItems.push(
        `<li><span aria-hidden="true">${checked ? '☑' : '☐'}</span><span>${applyInlineMarkdown(checklistBody)}</span></li>`
      );
      continue;
    }

    const orderedMatch = trimmed.match(/^\d+\.\s+(.+)$/);

    if (orderedMatch) {
      flushParagraph(paragraphBuffer, chunks);

      if (listType !== 'ol') {
        flushList(listType, listItems, chunks);
        listType = 'ol';
      }

      listItems.push(`<li>${applyInlineMarkdown(orderedMatch[1]!)}</li>`);
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);

    if (bulletMatch) {
      flushParagraph(paragraphBuffer, chunks);

      if (listType !== 'ul') {
        flushList(listType, listItems, chunks);
        listType = 'ul';
      }

      listItems.push(`<li>${applyInlineMarkdown(bulletMatch[1]!)}</li>`);
      continue;
    }

    flushList(listType, listItems, chunks);
    listType = null;
    paragraphBuffer.push(applyInlineMarkdown(trimmed));
  }

  if (inCodeBlock) {
    chunks.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }

  flushParagraph(paragraphBuffer, chunks);
  flushList(listType, listItems, chunks);

  return chunks.join('');
}

export function countMarkdownWords(markdown: string): number {
  const tokens = markdown
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0);

  return tokens.length;
}

export function estimateMarkdownReadingMinutes(markdown: string): number {
  const words = countMarkdownWords(markdown);
  return Math.max(1, Math.ceil(words / 220));
}

export type MarkdownToolbarAction =
  | 'heading1'
  | 'heading2'
  | 'bulletList'
  | 'checklist'
  | 'quote'
  | 'codeBlock'
  | 'divider';

export function insertMarkdownTemplate(
  source: string,
  action: MarkdownToolbarAction,
  selectionStart: number,
  selectionEnd: number
): {
  value: string;
  nextSelectionStart: number;
  nextSelectionEnd: number;
} {
  const selectedText = source.slice(selectionStart, selectionEnd);
  const prefix = source.slice(0, selectionStart);
  const suffix = source.slice(selectionEnd);
  const normalizedPrefix = prefix.length === 0 || prefix.endsWith('\n') ? prefix : `${prefix}\n`;
  const normalizedSuffix = suffix.length === 0 || suffix.startsWith('\n') ? suffix : `\n${suffix}`;

  const template =
    action === 'heading1'
      ? `# ${selectedText || 'Heading'}`
      : action === 'heading2'
        ? `## ${selectedText || 'Section'}`
        : action === 'bulletList'
          ? `- ${selectedText || 'List item'}`
          : action === 'checklist'
            ? `- [ ] ${selectedText || 'Checklist item'}`
            : action === 'quote'
              ? `> ${selectedText || 'Key thought'}`
              : action === 'divider'
                ? '---'
                : `\`\`\`\n${selectedText || 'Code or structured block'}\n\`\`\``;

  const value = `${normalizedPrefix}${template}${normalizedSuffix}`;
  const insertionStart = normalizedPrefix.length;
  const nextSelectionStart = insertionStart + template.length;

  return {
    value,
    nextSelectionStart,
    nextSelectionEnd: nextSelectionStart
  };
}
