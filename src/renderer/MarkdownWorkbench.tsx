import { useMemo, useRef, useState } from 'react';
import {
  countMarkdownWords,
  estimateMarkdownReadingMinutes,
  insertMarkdownTemplate,
  renderMarkdown,
  type MarkdownToolbarAction
} from '@shared/markdown';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card';
import { Textarea } from './components/ui/textarea';

const TOOLBAR_ACTIONS: Array<{
  action: MarkdownToolbarAction;
  label: string;
  title: string;
}> = [
  {
    action: 'heading1',
    label: 'H1',
    title: 'Insert large heading'
  },
  {
    action: 'heading2',
    label: 'H2',
    title: 'Insert section heading'
  },
  {
    action: 'bulletList',
    label: 'List',
    title: 'Insert bullet list'
  },
  {
    action: 'checklist',
    label: 'Check',
    title: 'Insert checklist item'
  },
  {
    action: 'quote',
    label: 'Quote',
    title: 'Insert quote block'
  },
  {
    action: 'codeBlock',
    label: 'Code',
    title: 'Insert code block'
  },
  {
    action: 'divider',
    label: 'Rule',
    title: 'Insert divider'
  }
] as const;

type MarkdownWorkbenchProps = {
  bodyLabel: string;
  value: string;
  placeholder: string;
  helperText: string;
  onChange: (value: string) => void;
};

export function MarkdownWorkbench({
  bodyLabel,
  value,
  placeholder,
  helperText,
  onChange
}: MarkdownWorkbenchProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [activePane, setActivePane] = useState<'write' | 'preview'>('write');
  const wordCount = countMarkdownWords(value);
  const characterCount = value.trim().length;
  const readingMinutes = estimateMarkdownReadingMinutes(value);

  function applyToolbarAction(action: MarkdownToolbarAction): void {
    const textarea = textareaRef.current;

    if (!textarea) {
      return;
    }

    const selectionStart = textarea.selectionStart ?? value.length;
    const selectionEnd = textarea.selectionEnd ?? value.length;
    const next = insertMarkdownTemplate(value, action, selectionStart, selectionEnd);

    onChange(next.value);

    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(next.nextSelectionStart, next.nextSelectionEnd);
    });
  }

  return (
    <Card className="gap-6 overflow-hidden rounded-[30px] border-white/70 bg-[linear-gradient(180deg,rgba(255,253,250,0.96)_0%,rgba(250,246,239,0.92)_100%)]">
      <CardHeader className="gap-4 border-b border-border/70 pb-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <span className="section-label">Markdown workspace</span>
            <CardTitle className="text-[1.15rem]">Write like a clear note, not a dense document.</CardTitle>
            <p className="quiet-copy max-w-2xl">{helperText}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{wordCount} words</Badge>
            <Badge variant="outline">{characterCount} chars</Badge>
            <Badge variant="outline">{readingMinutes} min read</Badge>
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {TOOLBAR_ACTIONS.map((item) => (
              <Button
                key={item.action}
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-full border border-border/70 bg-white/70 px-3 text-[11px] uppercase tracking-[0.08em] text-muted-foreground hover:bg-accent/70 hover:text-foreground"
                title={item.title}
                onClick={() => {
                  applyToolbarAction(item.action);
                }}
              >
                {item.label}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-2 rounded-full border border-border/70 bg-white/70 p-1">
            <Button
              type="button"
              variant={activePane === 'write' ? 'secondary' : 'ghost'}
              size="sm"
              className="rounded-full px-4"
              onClick={() => {
                setActivePane('write');
              }}
            >
              Write
            </Button>
            <Button
              type="button"
              variant={activePane === 'preview' ? 'secondary' : 'ghost'}
              size="sm"
              className="rounded-full px-4"
              onClick={() => {
                setActivePane('preview');
              }}
            >
              Preview
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <label className={activePane === 'preview' ? 'hidden lg:block' : 'block'}>
            <span className="sr-only">{bodyLabel}</span>
            <div className="surface-panel flex min-h-[420px] flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b border-border/70 px-5 py-4">
                <div className="space-y-1">
                  <span className="section-label">Draft</span>
                  <p className="text-sm font-medium text-foreground">Basic notion-style markdown</p>
                </div>
                <span className="text-xs text-muted-foreground">Headings, lists, checklists, quotes, code</span>
              </div>
              <div className="flex-1 p-4">
                <Textarea
                  ref={textareaRef}
                  aria-label={bodyLabel}
                  className="min-h-[340px] resize-none border-0 bg-transparent px-2 py-2 text-[15px] leading-8 shadow-none focus-visible:ring-0"
                  placeholder={placeholder}
                  value={value}
                  onChange={(event) => {
                    onChange(event.target.value);
                  }}
                />
              </div>
            </div>
          </label>

          <div className={activePane === 'write' ? 'hidden lg:block' : 'block'}>
            <div className="surface-panel flex min-h-[420px] flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b border-border/70 px-5 py-4">
                <div className="space-y-1">
                  <span className="section-label">Preview</span>
                  <p className="text-sm font-medium text-foreground">
                    {value.trim().length > 0 ? 'How this page will read later' : 'Preview will appear here'}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">{value.trim().length > 0 ? 'Readable surface' : 'Start writing'}</span>
              </div>
              <div className="flex-1 overflow-auto px-6 py-5">
                <MarkdownContent markdown={value} />
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function MarkdownContent({ markdown }: { markdown: string }) {
  const html = useMemo(() => renderMarkdown(markdown), [markdown]);

  return (
    <div
      className="markdown-content"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
