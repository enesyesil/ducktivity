import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DOCUMENT_KINDS, type DocumentKind } from '@shared/models';
import { orderFocusAreas } from '@shared/focusAreas';
import type {
  DocumentPageContract,
  FocusAreaContract,
  JournalEntryContract,
  PomodoroSessionContract,
  TaskItemContract
} from '@shared/contracts/models';
import {
  DOCUMENT_FILTER_SCOPES,
  buildDocumentSessionRelationLabel,
  createDefaultDocumentEditorInput,
  createDocumentEditorInput,
  filterDocumentPages,
  makeDocsRecommendation,
  type DocumentEditorInput,
  type DocumentFilterScope,
  type DocsRecommendation
} from '@shared/docs';
import { orderJournalEntries } from '@shared/journal';
import { getRecentPomodoroSessions } from '@shared/pomodoro';
import { taskPlanningSort } from '@shared/tasks';
import { cn } from '@renderer/lib/utils';
import { MarkdownContent, MarkdownWorkbench } from './MarkdownWorkbench';
import { MyDuckRecommendationCard } from './MyDuckRecommendationCard';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { Select } from './components/ui/select';

type DocsViewProps = {
  createActionCounter: number;
};

type EditorState =
  | {
      mode: 'create';
      draft: DocumentEditorInput;
    }
  | {
      mode: 'edit';
      pageId: string;
      draft: DocumentEditorInput;
    };

type MutationKind = 'create' | 'update' | 'delete' | 'generate' | null;
type SurfaceMode = 'library' | 'page';

export function DocsView({ createActionCounter }: DocsViewProps) {
  const [pages, setPages] = useState<DocumentPageContract[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntryContract[]>([]);
  const [tasks, setTasks] = useState<TaskItemContract[]>([]);
  const [focusAreas, setFocusAreas] = useState<FocusAreaContract[]>([]);
  const [sessions, setSessions] = useState<PomodoroSessionContract[]>([]);
  const [searchText, setSearchText] = useState('');
  const [filterScope, setFilterScope] = useState<DocumentFilterScope>('All');
  const [selectedKind, setSelectedKind] = useState<DocumentKind | null>(null);
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [surfaceMode, setSurfaceMode] = useState<SurfaceMode>('library');
  const [editorState, setEditorState] = useState<EditorState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [mutationKind, setMutationKind] = useState<MutationKind>(null);
  const createActionCounterRef = useRef(createActionCounter);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const result = await fetchDocsData();

        if (cancelled) {
          return;
        }

        setPages(result.pages);
        setJournalEntries(result.journalEntries);
        setTasks(result.tasks);
        setFocusAreas(result.focusAreas);
        setSessions(result.sessions);
        setSelectedPageId((current) => resolveSelectedPageId(current, result.pages));
        setError(null);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : 'Failed to load docs data.');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (createActionCounter > createActionCounterRef.current) {
      setEditorState({
        mode: 'create',
        draft: createDefaultDocumentEditorInput()
      });
      setSurfaceMode('page');
    }

    createActionCounterRef.current = createActionCounter;
  }, [createActionCounter]);

  const orderedTasks = [...tasks].sort(taskPlanningSort);
  const orderedFocusAreas = orderFocusAreas(focusAreas);
  const orderedJournalEntries = orderJournalEntries(journalEntries);
  const orderedSessions = getRecentPomodoroSessions(sessions);
  const filteredPages = filterDocumentPages(pages, filterScope, selectedKind, searchText);
  const selectedPage = pages.find((page) => page.id === selectedPageId) ?? pages[0] ?? null;
  const recommendation = makeDocsRecommendation({
    pages,
    journalEntries,
    tasks,
    focusAreas
  });

  async function refreshData(preferredSelectedPageId?: string | null): Promise<void> {
    const result = await fetchDocsData();

    setPages(result.pages);
    setJournalEntries(result.journalEntries);
    setTasks(result.tasks);
    setFocusAreas(result.focusAreas);
    setSessions(result.sessions);
    setSelectedPageId(resolveSelectedPageId(preferredSelectedPageId ?? selectedPageId, result.pages));
    setError(null);
  }

  async function withMutation(
    kind: Exclude<MutationKind, null>,
    operation: () => Promise<void>
  ): Promise<void> {
    setMutationKind(kind);
    setError(null);

    try {
      await operation();
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : 'Document action failed.');
    } finally {
      setMutationKind(null);
    }
  }

  async function saveEditor(): Promise<void> {
    if (!editorState) {
      return;
    }

    await withMutation(editorState.mode === 'create' ? 'create' : 'update', async () => {
      const saved =
        editorState.mode === 'create'
          ? await window.ducktivity.docs.create(editorState.draft)
          : await window.ducktivity.docs.update(editorState.pageId, editorState.draft);

      setEditorState(null);
      setSurfaceMode('page');
      await refreshData(saved.id);
    });
  }

  async function deletePage(page: DocumentPageContract): Promise<void> {
    await withMutation('delete', async () => {
      await window.ducktivity.docs.delete(page.id);
      const nextPageId =
        selectedPageId === page.id
          ? pages.find((item) => item.id !== page.id)?.id ?? null
          : selectedPageId;
      setSurfaceMode(nextPageId ? 'page' : 'library');
      await refreshData(nextPageId);
    });
  }

  async function generateDocument(kind: Exclude<DocumentKind, 'Note'>): Promise<void> {
    await withMutation('generate', async () => {
      const generated = await window.ducktivity.docs.generate(kind);
      setSurfaceMode('page');
      await refreshData(generated.id);
    });
  }

  function runRecommendationAction(actionId: DocsRecommendation['actionId']): void {
    if (actionId === 'newDocument') {
      setEditorState({
        mode: 'create',
        draft: createDefaultDocumentEditorInput()
      });
      setSurfaceMode('page');
      return;
    }

    if (actionId === 'generateWeeklyReview') {
      void generateDocument('Weekly Review');
    }
  }

  const viewError = error ? (
    <div className="rounded-[20px] border border-[#e6c9b4] bg-[#fbf1e8] px-4 py-3 text-sm text-[#8c5031]">
      {error}
    </div>
  ) : null;

  if (isLoading) {
    return (
      <Card className="gap-2">
        <CardHeader>
          <span className="section-label">Docs</span>
          <CardTitle>Loading docs...</CardTitle>
          <CardDescription>The renderer is waiting for document pages, journals, and relation data from the local store.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {editorState ? (
        <DocumentEditorSurface
          draft={editorState.draft}
          focusAreas={orderedFocusAreas}
          journalEntries={orderedJournalEntries}
          sessions={orderedSessions}
          tasks={orderedTasks}
          isSaving={mutationKind === 'create' || mutationKind === 'update'}
          mode={editorState.mode}
          onChange={(draft) => {
            setEditorState((currentState) => (currentState ? { ...currentState, draft } : currentState));
          }}
          onClose={() => {
            setEditorState(null);
            if (!selectedPage) {
              setSurfaceMode('library');
            }
          }}
          onSave={() => {
            void saveEditor();
          }}
        />
      ) : surfaceMode === 'page' && selectedPage ? (
        <>
          <DocumentPageSurface
            page={selectedPage}
            focusAreas={orderedFocusAreas}
            journalEntries={orderedJournalEntries}
            sessions={orderedSessions}
            tasks={orderedTasks}
            isDeleting={mutationKind === 'delete'}
            onBack={() => {
              setSurfaceMode('library');
            }}
            onDelete={() => {
              void deletePage(selectedPage);
            }}
            onEdit={() => {
              setEditorState({
                mode: 'edit',
                pageId: selectedPage.id,
                draft: createDocumentEditorInput(selectedPage)
              });
            }}
          />
          {viewError}
        </>
      ) : (
        <>
          <KnowledgeRecommendationCard
            eyebrow="Docs guidance"
            recommendation={recommendation}
            onRunAction={runRecommendationAction}
          />

          <Card className="gap-5">
            <CardHeader className="gap-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                  <span className="section-label">Docs workspace</span>
                  <CardTitle>Structured notes, reviews, and briefs.</CardTitle>
                  <CardDescription>
                    Click a page to open it as a focused document. Keep pages close to the tasks, focus areas, journals, and sessions they summarize.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="accent"
                  onClick={() => {
                    setEditorState({
                      mode: 'create',
                      draft: createDefaultDocumentEditorInput()
                    });
                    setSurfaceMode('page');
                  }}
                >
                  New doc
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                {(['Daily Summary', 'Weekly Review', 'Focus Brief', 'Plan', 'Life Snapshot'] as const).map((kind) => (
                  <Button
                    key={kind}
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="rounded-full"
                    disabled={mutationKind === 'generate'}
                    onClick={() => {
                      void generateDocument(kind);
                    }}
                  >
                    {kind}
                  </Button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="gap-4">
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)]">
                <Input
                  aria-label="Search title or body"
                  placeholder="Search title or body"
                  value={searchText}
                  onChange={(event) => {
                    setSearchText(event.target.value);
                  }}
                />

                <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
                  <div className="flex flex-wrap gap-2">
                    {DOCUMENT_FILTER_SCOPES.map((scope) => (
                      <PillButton
                        key={scope}
                        active={filterScope === scope}
                        onClick={() => {
                          setFilterScope(scope);
                        }}
                      >
                        {scope}
                      </PillButton>
                    ))}
                  </div>

                  <Select
                    aria-label="Kind filter"
                    value={selectedKind ?? 'all'}
                    onChange={(event) => {
                      setSelectedKind(event.target.value === 'all' ? null : (event.target.value as DocumentKind));
                    }}
                  >
                    <option value="all">All kinds</option>
                    {DOCUMENT_KINDS.map((kind) => (
                      <option
                        key={kind}
                        value={kind}
                      >
                        {kind}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <InfoBadge label="Docs" value={String(filteredPages.length)} />
                <InfoBadge
                  label="Generated"
                  value={String(filteredPages.filter((page) => page.kind !== 'Note').length)}
                />
              </div>
            </CardContent>
          </Card>

          {filteredPages.length === 0 ? (
            <Card>
              <CardHeader>
                <h2 className="text-2xl font-semibold tracking-[-0.03em] text-foreground">
                  {pages.length === 0 ? 'No docs yet' : 'No docs match this view'}
                </h2>
                <CardDescription>
                  {pages.length === 0
                    ? 'Start with a blank note or generate a summary, review, focus brief, plan, or snapshot from your current data.'
                    : 'Change the search or filter, or create a fresh note.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setEditorState({
                      mode: 'create',
                      draft: createDefaultDocumentEditorInput()
                    });
                    setSurfaceMode('page');
                  }}
                >
                  New doc
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="border border-border/70 bg-white/70"
                  disabled={mutationKind === 'generate'}
                  onClick={() => {
                    void generateDocument('Weekly Review');
                  }}
                >
                  Weekly review
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card className="knowledge-list-panel gap-4">
              <CardHeader className="gap-2">
                <CardTitle>Pages</CardTitle>
                <CardDescription>Each card opens into a focused page so long-form notes feel less cramped.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filteredPages.map((page) => (
                    <button
                      key={page.id}
                      type="button"
                      className={cn(
                        'knowledge-row flex min-h-[220px] flex-col rounded-[24px] border px-5 py-5 text-left transition',
                        selectedPage?.id === page.id
                          ? 'border-[#d8c19c] bg-[#f6edde]'
                          : 'border-border bg-[#fcfaf6] hover:-translate-y-0.5 hover:bg-white'
                      )}
                      onClick={() => {
                        setSelectedPageId(page.id);
                        setSurfaceMode('page');
                      }}
                    >
                      <div className="mb-4 flex items-start justify-between gap-3">
                        <Badge variant="outline">{page.kind}</Badge>
                        <span className="text-xs text-muted-foreground">{formatDateTime(page.updatedAt)}</span>
                      </div>
                      <h2 className="text-lg font-semibold tracking-[-0.03em] text-foreground">{page.title}</h2>
                      <p className="mt-3 line-clamp-4 text-sm leading-7 text-muted-foreground">
                        {page.bodyMarkdown || 'No body yet.'}
                      </p>
                      <div className="mt-auto flex flex-wrap gap-2 pt-4">
                        {page.relatedTaskIds.length > 0 ? (
                          <MiniPill label="Tasks" value={String(page.relatedTaskIds.length)} />
                        ) : null}
                        {page.relatedFocusAreaIds.length > 0 ? (
                          <MiniPill label="Focus" value={String(page.relatedFocusAreaIds.length)} />
                        ) : null}
                        {page.relatedJournalEntryIds.length > 0 ? (
                          <MiniPill label="Journal" value={String(page.relatedJournalEntryIds.length)} />
                        ) : null}
                      </div>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
          {viewError}
        </>
      )}
    </div>
  );
}

function DocumentEditorSurface({
  mode,
  draft,
  tasks,
  focusAreas,
  journalEntries,
  sessions,
  isSaving,
  onChange,
  onClose,
  onSave
}: {
  mode: 'create' | 'edit';
  draft: DocumentEditorInput;
  tasks: readonly TaskItemContract[];
  focusAreas: readonly FocusAreaContract[];
  journalEntries: readonly JournalEntryContract[];
  sessions: readonly PomodoroSessionContract[];
  isSaving: boolean;
  onChange: (draft: DocumentEditorInput) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <div
      aria-modal="true"
      className="knowledge-detail-panel surface-card flex flex-col gap-8 px-5 py-5 lg:px-8 lg:py-7"
      role="dialog"
    >
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={onClose}
              >
                Back to library
              </Button>
              <Badge variant="outline">{mode === 'create' ? 'New doc' : 'Edit doc'}</Badge>
            </div>
            <h2 className="text-[2.3rem] font-semibold tracking-[-0.06em] text-foreground">
              {mode === 'create' ? 'Write a new document' : 'Edit document'}
            </h2>
            <p className="max-w-3xl text-sm leading-7 text-muted-foreground">
              Use the page like a calm workspace. Keep structure light, keep the title explicit, and link only the context that helps later.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="accent"
              disabled={isSaving}
              onClick={onSave}
            >
              {isSaving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_260px]">
          <Field label="Title">
            <Input
              aria-label="Title"
              placeholder="Untitled document"
              value={draft.title}
              onChange={(event) => {
                onChange({ ...draft, title: event.target.value });
              }}
            />
          </Field>

          <Field label="Kind">
            <Select
              aria-label="Kind"
              value={draft.kind}
              onChange={(event) => {
                onChange({
                  ...draft,
                  kind: event.target.value as DocumentEditorInput['kind']
                });
              }}
            >
              {DOCUMENT_KINDS.map((kind) => (
                <option
                  key={kind}
                  value={kind}
                >
                  {kind}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <MarkdownWorkbench
          bodyLabel="Body"
          helperText="Use headings, bullets, and checklists so long pages remain easy to revisit later."
          placeholder="Outline the document the way you would want to reread it next week."
          value={draft.bodyMarkdown}
          onChange={(bodyMarkdown) => {
            onChange({ ...draft, bodyMarkdown });
          }}
        />

        <div className="grid gap-4 xl:grid-cols-2">
          <RelationChecklist
            title="Tasks"
            items={tasks.map((task) => ({
              id: task.id,
              title: task.title,
              subtitle: task.focusAreaId
                ? focusAreas.find((focusArea) => focusArea.id === task.focusAreaId)?.title ?? null
                : null
            }))}
            selectedIds={draft.relatedTaskIds}
            onToggle={(id) => {
              onChange({
                ...draft,
                relatedTaskIds: toggleSelection(draft.relatedTaskIds, id)
              });
            }}
          />
          <RelationChecklist
            title="Focus areas"
            items={focusAreas.map((focusArea) => ({
              id: focusArea.id,
              title: focusArea.title,
              subtitle: focusArea.focusRole
            }))}
            selectedIds={draft.relatedFocusAreaIds}
            onToggle={(id) => {
              onChange({
                ...draft,
                relatedFocusAreaIds: toggleSelection(draft.relatedFocusAreaIds, id)
              });
            }}
          />
          <RelationChecklist
            title="Journal"
            items={journalEntries.map((entry) => ({
              id: entry.id,
              title: entry.title,
              subtitle: entry.kind
            }))}
            selectedIds={draft.relatedJournalEntryIds}
            onToggle={(id) => {
              onChange({
                ...draft,
                relatedJournalEntryIds: toggleSelection(draft.relatedJournalEntryIds, id)
              });
            }}
          />
          <RelationChecklist
            title="Sessions"
            items={sessions.map((session) => ({
              id: session.id,
              title: buildDocumentSessionRelationLabel(session),
              subtitle: formatDateTime(session.startedAt ?? session.createdAt)
            }))}
            selectedIds={draft.relatedSessionIds}
            onToggle={(id) => {
              onChange({
                ...draft,
                relatedSessionIds: toggleSelection(draft.relatedSessionIds, id)
              });
            }}
          />
        </div>
      </div>
    </div>
  );
}

function DocumentPageSurface({
  page,
  tasks,
  focusAreas,
  journalEntries,
  sessions,
  isDeleting,
  onBack,
  onDelete,
  onEdit
}: {
  page: DocumentPageContract;
  tasks: readonly TaskItemContract[];
  focusAreas: readonly FocusAreaContract[];
  journalEntries: readonly JournalEntryContract[];
  sessions: readonly PomodoroSessionContract[];
  isDeleting: boolean;
  onBack: () => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  return (
    <Card className="knowledge-detail-panel gap-8 overflow-hidden rounded-[32px] border-white/70 bg-[linear-gradient(180deg,rgba(255,253,250,0.98)_0%,rgba(248,245,239,0.94)_100%)] px-4 py-5 lg:px-8 lg:py-7">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-8">
        <div className="flex flex-col gap-5 border-b border-border/70 pb-6">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={onBack}
            >
              Back to library
            </Button>
            <Badge variant="outline">{page.kind}</Badge>
            <span className="text-sm text-muted-foreground">{`Updated ${formatFullDateTime(page.updatedAt)}`}</span>
          </div>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-4">
              <h2 className="text-[2.8rem] font-semibold tracking-[-0.07em] text-foreground">{page.title}</h2>
              <div className="flex flex-wrap gap-2">
                <MiniPill
                  label="Body"
                  value={page.bodyMarkdown.trim().length > 0 ? 'Markdown' : 'Empty'}
                />
                <MiniPill label="Tasks" value={String(page.relatedTaskIds.length)} />
                <MiniPill label="Focus" value={String(page.relatedFocusAreaIds.length)} />
                <MiniPill label="Journal" value={String(page.relatedJournalEntryIds.length)} />
                <MiniPill label="Sessions" value={String(page.relatedSessionIds.length)} />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={onEdit}
              >
                Edit
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="border border-[#ebd1bd] bg-[#fff7f2] text-[#8c5031]"
                disabled={isDeleting}
                onClick={onDelete}
              >
                Delete
              </Button>
            </div>
          </div>
        </div>

        <section className="surface-panel overflow-hidden border-white/80 bg-white/88">
          <div className="mx-auto flex max-w-[780px] flex-col gap-8 px-6 py-10 lg:px-10 lg:py-12">
            <div className="space-y-2">
              <span className="section-label">Document body</span>
              <p className="text-sm leading-7 text-muted-foreground">
                This page opens in a quieter reading mode so the body feels closer to a document than a dashboard card.
              </p>
            </div>
            <MarkdownContent markdown={page.bodyMarkdown} />
          </div>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <KnowledgeReferenceSection
            title="Related tasks"
            rows={tasks
              .filter((task) => page.relatedTaskIds.includes(task.id))
              .map((task) => task.title)}
          />
          <KnowledgeReferenceSection
            title="Related focus areas"
            rows={focusAreas
              .filter((focusArea) => page.relatedFocusAreaIds.includes(focusArea.id))
              .map((focusArea) => `${focusArea.title} - ${focusArea.focusRole}`)}
          />
          <KnowledgeReferenceSection
            title="Referenced journal entries"
            rows={journalEntries
              .filter((entry) => page.relatedJournalEntryIds.includes(entry.id))
              .map((entry) => entry.title)}
          />
          <KnowledgeReferenceSection
            title="Related sessions"
            rows={sessions
              .filter((session) => page.relatedSessionIds.includes(session.id))
              .map(buildDocumentSessionRelationLabel)}
          />
        </div>
      </div>
    </Card>
  );
}

function RelationChecklist({
  title,
  items,
  selectedIds,
  onToggle
}: {
  title: string;
  items: Array<{
    id: string;
    title: string;
    subtitle: string | null;
  }>;
  selectedIds: readonly string[];
  onToggle: (id: string) => void;
}) {
  return (
    <section className="relation-card rounded-[26px] border border-border bg-[#fcfaf6] p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        <Badge variant="outline">{selectedIds.length}</Badge>
      </div>
      <div className="grid gap-2">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing available</p>
        ) : (
          items.map((item) => (
            <label
              key={item.id}
              className="flex cursor-pointer items-start gap-3 rounded-[18px] border border-border/70 bg-white/70 px-4 py-3"
            >
              <input
                checked={selectedIds.includes(item.id)}
                type="checkbox"
                className="mt-1 size-4 rounded border-border accent-[#a77043]"
                onChange={() => {
                  onToggle(item.id);
                }}
              />
              <span className="flex flex-col gap-1">
                <strong className="text-sm font-medium text-foreground">{item.title}</strong>
                {item.subtitle ? <small className="text-xs text-muted-foreground">{item.subtitle}</small> : null}
              </span>
            </label>
          ))
        )}
      </div>
    </section>
  );
}

function KnowledgeRecommendationCard({
  eyebrow,
  recommendation,
  onRunAction
}: {
  eyebrow: string;
  recommendation: DocsRecommendation;
  onRunAction: (actionId: DocsRecommendation['actionId']) => void;
}) {
  return (
    <MyDuckRecommendationCard
      section="docs"
      eyebrow={eyebrow}
      className="rounded-[28px]"
      localRecommendation={recommendation}
      onAction={
        recommendation.actionId
          ? () => {
              onRunAction(recommendation.actionId);
            }
          : undefined
      }
    />
  );
}

function KnowledgeReferenceSection({
  title,
  rows
}: {
  title: string;
  rows: readonly string[];
}) {
  return (
    <section className="rounded-[24px] border border-border bg-[#fcfaf6] p-5">
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Nothing linked yet.</p>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {rows.map((row) => (
            <span
              key={row}
              className="rounded-full border border-border/70 bg-white/75 px-3 py-2 text-xs text-foreground"
            >
              {row}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

function Field({
  label,
  children
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
    </label>
  );
}

function PillButton({
  active,
  children,
  onClick
}: {
  active?: boolean;
  children: string;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant={active ? 'secondary' : 'ghost'}
      size="sm"
      className={cn(
        'rounded-full border px-4 text-xs uppercase tracking-[0.08em]',
        active
          ? 'border-[#c98b2f] bg-[linear-gradient(180deg,#efc26b_0%,#dfa245_100%)] text-[#5a3814]'
          : 'border-[#d4c7b6] bg-[#f8f2ea] text-[#5a5145]'
      )}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function MiniPill({ label, value }: { label: string; value: string }) {
  return (
    <span className="rounded-full border border-border/70 bg-white/75 px-3 py-2 text-xs text-muted-foreground">
      <strong className="mr-1 font-semibold text-foreground">{label}</strong>
      {value}
    </span>
  );
}

function InfoBadge({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-full border border-border/70 bg-white/75 px-4 py-2">
      <span className="mr-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </span>
      <span className="text-sm font-medium text-foreground">{value}</span>
    </div>
  );
}

async function fetchDocsData(): Promise<{
  pages: DocumentPageContract[];
  journalEntries: JournalEntryContract[];
  tasks: TaskItemContract[];
  focusAreas: FocusAreaContract[];
  sessions: PomodoroSessionContract[];
}> {
  const [pages, journalEntries, tasks, focusAreas, sessions] = await Promise.all([
    window.ducktivity.docs.list(),
    window.ducktivity.journal.list(),
    window.ducktivity.tasks.list(),
    window.ducktivity.focusAreas.list(),
    window.ducktivity.pomodoro.list()
  ]);

  return {
    pages,
    journalEntries,
    tasks,
    focusAreas,
    sessions
  };
}

function resolveSelectedPageId(
  preferredId: string | null,
  pages: readonly DocumentPageContract[]
): string | null {
  if (preferredId && pages.some((page) => page.id === preferredId)) {
    return preferredId;
  }

  return pages[0]?.id ?? null;
}

function toggleSelection(ids: readonly string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC'
  }).format(new Date(value));
}

function formatFullDateTime(value: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC'
  }).format(new Date(value));
}
