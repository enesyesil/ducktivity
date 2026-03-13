import { useEffect, useRef, useState, type ReactNode } from 'react';
import { orderFocusAreas } from '@shared/focusAreas';
import type {
  DocumentPageContract,
  FocusAreaContract,
  JournalEntryContract,
  PomodoroSessionContract,
  TaskItemContract
} from '@shared/contracts/models';
import {
  JOURNAL_FILTER_SCOPES,
  buildSessionRelationLabel,
  createDefaultJournalEditorInput,
  createJournalEditorInput,
  filterJournalEntries,
  groupJournalEntries,
  makeJournalRecommendation,
  type JournalEditorInput,
  type JournalFilterScope,
  type JournalRecommendation
} from '@shared/journal';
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

type JournalViewProps = {
  createActionCounter: number;
};

type EditorState =
  | {
      mode: 'create';
      draft: JournalEditorInput;
    }
  | {
      mode: 'edit';
      entryId: string;
      draft: JournalEditorInput;
    };

type MutationKind = 'create' | 'update' | 'delete' | 'generate' | null;
type SurfaceMode = 'library' | 'page';

export function JournalView({ createActionCounter }: JournalViewProps) {
  const [entries, setEntries] = useState<JournalEntryContract[]>([]);
  const [pages, setPages] = useState<DocumentPageContract[]>([]);
  const [tasks, setTasks] = useState<TaskItemContract[]>([]);
  const [focusAreas, setFocusAreas] = useState<FocusAreaContract[]>([]);
  const [sessions, setSessions] = useState<PomodoroSessionContract[]>([]);
  const [searchText, setSearchText] = useState('');
  const [filterScope, setFilterScope] = useState<JournalFilterScope>('All');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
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
        const result = await fetchJournalData();

        if (cancelled) {
          return;
        }

        setEntries(result.entries);
        setPages(result.pages);
        setTasks(result.tasks);
        setFocusAreas(result.focusAreas);
        setSessions(result.sessions);
        setSelectedEntryId((current) => resolveSelectedEntryId(current, result.entries));
        setError(null);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : 'Failed to load journal data.');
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
        draft: createDefaultJournalEditorInput()
      });
      setSurfaceMode('page');
    }

    createActionCounterRef.current = createActionCounter;
  }, [createActionCounter]);

  const orderedTasks = [...tasks].sort(taskPlanningSort);
  const orderedFocusAreas = orderFocusAreas(focusAreas);
  const orderedSessions = getRecentPomodoroSessions(sessions);
  const filteredEntries = filterJournalEntries(entries, filterScope, searchText);
  const groupedEntries = groupJournalEntries(filteredEntries);
  const selectedEntry = entries.find((entry) => entry.id === selectedEntryId) ?? entries[0] ?? null;
  const relatedDocs = selectedEntry
    ? pages
        .filter((page) => page.relatedJournalEntryIds.includes(selectedEntry.id))
        .sort((lhs, rhs) => rhs.updatedAt.localeCompare(lhs.updatedAt))
    : [];
  const recommendation = makeJournalRecommendation({
    entries,
    tasks,
    focusAreas,
    sessions
  });

  async function refreshData(preferredSelectedEntryId?: string | null): Promise<void> {
    const result = await fetchJournalData();

    setEntries(result.entries);
    setPages(result.pages);
    setTasks(result.tasks);
    setFocusAreas(result.focusAreas);
    setSessions(result.sessions);
    setSelectedEntryId(resolveSelectedEntryId(preferredSelectedEntryId ?? selectedEntryId, result.entries));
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
      setError(mutationError instanceof Error ? mutationError.message : 'Journal action failed.');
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
          ? await window.ducktivity.journal.create(editorState.draft)
          : await window.ducktivity.journal.update(editorState.entryId, editorState.draft);

      setEditorState(null);
      setSurfaceMode('page');
      await refreshData(saved.id);
    });
  }

  async function deleteEntry(entry: JournalEntryContract): Promise<void> {
    await withMutation('delete', async () => {
      await window.ducktivity.journal.delete(entry.id);
      const nextEntryId =
        selectedEntryId === entry.id
          ? entries.find((item) => item.id !== entry.id)?.id ?? null
          : selectedEntryId;
      setSurfaceMode(nextEntryId ? 'page' : 'library');
      await refreshData(nextEntryId);
    });
  }

  async function generateEntry(kind: 'Daily Reflection' | 'Weekly Reflection'): Promise<void> {
    await withMutation('generate', async () => {
      const generated = await window.ducktivity.journal.generate(kind);
      setSurfaceMode('page');
      await refreshData(generated.id);
    });
  }

  function runRecommendationAction(actionId: JournalRecommendation['actionId']): void {
    if (actionId === 'newJournalEntry') {
      setEditorState({
        mode: 'create',
        draft: createDefaultJournalEditorInput()
      });
      setSurfaceMode('page');
      return;
    }

    if (actionId === 'generateDailyReflection') {
      void generateEntry('Daily Reflection');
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
          <span className="section-label">Journal</span>
          <CardTitle>Loading journal...</CardTitle>
          <CardDescription>The renderer is waiting for journal entries, relations, and generation inputs from the local store.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {editorState ? (
        <JournalEditorSurface
          draft={editorState.draft}
          focusAreas={orderedFocusAreas}
          tasks={orderedTasks}
          sessions={orderedSessions}
          isSaving={mutationKind === 'create' || mutationKind === 'update'}
          mode={editorState.mode}
          onChange={(draft) => {
            setEditorState((currentState) => (currentState ? { ...currentState, draft } : currentState));
          }}
          onClose={() => {
            setEditorState(null);
            if (!selectedEntry) {
              setSurfaceMode('library');
            }
          }}
          onSave={() => {
            void saveEditor();
          }}
        />
      ) : surfaceMode === 'page' && selectedEntry ? (
        <>
          <JournalEntrySurface
            entry={selectedEntry}
            focusAreas={orderedFocusAreas}
            tasks={orderedTasks}
            relatedDocs={relatedDocs}
            sessions={orderedSessions}
            isDeleting={mutationKind === 'delete'}
            onBack={() => {
              setSurfaceMode('library');
            }}
            onDelete={() => {
              void deleteEntry(selectedEntry);
            }}
            onEdit={() => {
              setEditorState({
                mode: 'edit',
                entryId: selectedEntry.id,
                draft: createJournalEditorInput(selectedEntry)
              });
            }}
          />
          {viewError}
        </>
      ) : (
        <>
          <KnowledgeRecommendationCard
            eyebrow="Journal guidance"
            recommendation={recommendation}
            onRunAction={runRecommendationAction}
          />

          <Card className="gap-5">
            <CardHeader className="gap-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                  <span className="section-label">Journal workspace</span>
                  <CardTitle>Notes, reflections, and small signals.</CardTitle>
                  <CardDescription>
                    Click an entry to open a calmer full-page surface that reads more like a page than a dashboard card.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={mutationKind === 'generate'}
                    onClick={() => {
                      void generateEntry('Daily Reflection');
                    }}
                  >
                    Daily reflection
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="border border-border/70 bg-white/70"
                    disabled={mutationKind === 'generate'}
                    onClick={() => {
                      void generateEntry('Weekly Reflection');
                    }}
                  >
                    Weekly reflection
                  </Button>
                  <Button
                    type="button"
                    variant="accent"
                    onClick={() => {
                      setEditorState({
                        mode: 'create',
                        draft: createDefaultJournalEditorInput()
                      });
                      setSurfaceMode('page');
                    }}
                  >
                    New entry
                  </Button>
                </div>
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

                <div className="flex flex-wrap gap-2">
                  {JOURNAL_FILTER_SCOPES.map((scope) => (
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
              </div>

              <div className="flex flex-wrap gap-2">
                <InfoBadge label="Entries" value={String(filteredEntries.length)} />
                <InfoBadge
                  label="Generated"
                  value={String(filteredEntries.filter((entry) => entry.kind !== 'Note').length)}
                />
              </div>
            </CardContent>
          </Card>

          {filteredEntries.length === 0 ? (
            <Card>
              <CardHeader>
                <h2 className="text-2xl font-semibold tracking-[-0.03em] text-foreground">
                  {entries.length === 0 ? 'No journal entries yet' : 'No entries match this view'}
                </h2>
                <CardDescription>
                  {entries.length === 0
                    ? 'Start with a manual note or generate a reflection from the current state of your tasks, focus areas, and sessions.'
                    : 'Change the search or filter, or create a fresh note for this day.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setEditorState({
                      mode: 'create',
                      draft: createDefaultJournalEditorInput()
                    });
                    setSurfaceMode('page');
                  }}
                >
                  New entry
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="border border-border/70 bg-white/70"
                  disabled={mutationKind === 'generate'}
                  onClick={() => {
                    void generateEntry('Daily Reflection');
                  }}
                >
                  Daily reflection
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card className="knowledge-list-panel gap-4">
              <CardHeader className="gap-2">
                <CardTitle>Entries</CardTitle>
                <CardDescription>Grouped by day so the archive stays scannable until you open one into a focused page.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-6">
                  {groupedEntries.map((group) => (
                    <section
                      key={group.dayIso}
                      className="grid gap-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                          {group.label}
                        </h3>
                        <Badge variant="outline">{group.items.length}</Badge>
                      </div>
                      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {group.items.map((entry) => (
                          <button
                            key={entry.id}
                            type="button"
                            className={cn(
                              'knowledge-row flex min-h-[220px] flex-col rounded-[24px] border px-5 py-5 text-left transition',
                              selectedEntry?.id === entry.id
                                ? 'border-[#d8c19c] bg-[#f6edde]'
                                : 'border-border bg-[#fcfaf6] hover:-translate-y-0.5 hover:bg-white'
                            )}
                            onClick={() => {
                              setSelectedEntryId(entry.id);
                              setSurfaceMode('page');
                            }}
                          >
                            <div className="mb-4 flex items-start justify-between gap-3">
                              {entry.kind !== 'Note' ? <Badge variant="outline">{entry.kind}</Badge> : <span />}
                              <span className="text-xs text-muted-foreground">{formatDateTime(entry.entryDate)}</span>
                            </div>
                            <h2 className="text-lg font-semibold tracking-[-0.03em] text-foreground">{entry.title}</h2>
                            <p className="mt-3 line-clamp-4 text-sm leading-7 text-muted-foreground">
                              {entry.bodyMarkdown || 'No body yet.'}
                            </p>
                            <div className="mt-auto flex flex-wrap gap-2 pt-4">
                              {entry.moodScore !== null ? (
                                <MiniPill label="Mood" value={String(entry.moodScore)} />
                              ) : null}
                              {entry.energyScore !== null ? (
                                <MiniPill label="Energy" value={String(entry.energyScore)} />
                              ) : null}
                              {entry.relatedTaskIds.length > 0 ? (
                                <MiniPill label="Tasks" value={String(entry.relatedTaskIds.length)} />
                              ) : null}
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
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

function JournalEditorSurface({
  mode,
  draft,
  tasks,
  focusAreas,
  sessions,
  isSaving,
  onChange,
  onClose,
  onSave
}: {
  mode: 'create' | 'edit';
  draft: JournalEditorInput;
  tasks: readonly TaskItemContract[];
  focusAreas: readonly FocusAreaContract[];
  sessions: readonly PomodoroSessionContract[];
  isSaving: boolean;
  onChange: (draft: JournalEditorInput) => void;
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
              <Badge variant="outline">{mode === 'create' ? 'New entry' : 'Edit entry'}</Badge>
            </div>
            <h2 className="text-[2.3rem] font-semibold tracking-[-0.06em] text-foreground">
              {mode === 'create' ? 'Write a journal entry' : 'Edit journal entry'}
            </h2>
            <p className="max-w-3xl text-sm leading-7 text-muted-foreground">
              Keep entries small, readable, and honest. The full-page editor is meant to reduce clutter while you write.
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

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_220px_220px]">
          <Field label="Title">
            <Input
              aria-label="Title"
              placeholder="Untitled entry"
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
                  kind: event.target.value as JournalEditorInput['kind']
                });
              }}
            >
              {['Note', 'Daily Reflection', 'Weekly Reflection'].map((kind) => (
                <option
                  key={kind}
                  value={kind}
                >
                  {kind}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Entry date">
            <Input
              aria-label="Entry date"
              type="datetime-local"
              value={toDateTimeInputValue(draft.entryDate)}
              onChange={(event) => {
                onChange({
                  ...draft,
                  entryDate: dateTimeInputValueToIso(event.target.value)
                });
              }}
            />
          </Field>
        </div>

        <MarkdownWorkbench
          bodyLabel="Body"
          helperText="Use light structure only: headings, bullets, checklists, quotes, or code blocks when they reduce cognitive load."
          placeholder="Write what actually happened, what felt hard, and what should stay small next."
          value={draft.bodyMarkdown}
          onChange={(bodyMarkdown) => {
            onChange({ ...draft, bodyMarkdown });
          }}
        />

        <div className="grid gap-4 lg:grid-cols-2">
          <ScoreToggle
            checked={draft.includeMood}
            label="Track mood"
            controlAriaLabel="Include mood"
            valueLabel="Mood score"
            valueAriaLabel="Mood score"
            value={draft.moodScore}
            onCheckedChange={(checked) => {
              onChange({ ...draft, includeMood: checked });
            }}
            onValueChange={(value) => {
              onChange({ ...draft, moodScore: value });
            }}
          />
          <ScoreToggle
            checked={draft.includeEnergy}
            label="Track energy"
            controlAriaLabel="Include energy"
            valueLabel="Energy score"
            valueAriaLabel="Energy score"
            value={draft.energyScore}
            onCheckedChange={(checked) => {
              onChange({ ...draft, includeEnergy: checked });
            }}
            onValueChange={(value) => {
              onChange({ ...draft, energyScore: value });
            }}
          />
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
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
            title="Sessions"
            items={sessions.map((session) => ({
              id: session.id,
              title: buildSessionRelationLabel(session),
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

function JournalEntrySurface({
  entry,
  tasks,
  focusAreas,
  sessions,
  relatedDocs,
  isDeleting,
  onBack,
  onDelete,
  onEdit
}: {
  entry: JournalEntryContract;
  tasks: readonly TaskItemContract[];
  focusAreas: readonly FocusAreaContract[];
  sessions: readonly PomodoroSessionContract[];
  relatedDocs: readonly DocumentPageContract[];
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
            <Badge variant="outline">{entry.kind}</Badge>
            <span className="text-sm text-muted-foreground">{formatFullDateTime(entry.entryDate)}</span>
          </div>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-4">
              <h2 className="text-[2.8rem] font-semibold tracking-[-0.07em] text-foreground">{entry.title}</h2>
              <div className="flex flex-wrap gap-2">
                <MiniPill label="Type" value={entry.kind} />
                {entry.moodScore !== null ? <MiniPill label="Mood" value={String(entry.moodScore)} /> : null}
                {entry.energyScore !== null ? (
                  <MiniPill label="Energy" value={String(entry.energyScore)} />
                ) : null}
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
              <span className="section-label">Entry body</span>
              <p className="text-sm leading-7 text-muted-foreground">
                Journal entries open as full pages so the note can breathe and feel closer to a calm writing surface.
              </p>
            </div>
            <MarkdownContent markdown={entry.bodyMarkdown} />
          </div>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <KnowledgeReferenceSection
            title="Related tasks"
            rows={tasks
              .filter((task) => entry.relatedTaskIds.includes(task.id))
              .map((task) => task.title)}
          />
          <KnowledgeReferenceSection
            title="Related focus areas"
            rows={focusAreas
              .filter((focusArea) => entry.relatedFocusAreaIds.includes(focusArea.id))
              .map((focusArea) => `${focusArea.title} - ${focusArea.focusRole}`)}
          />
          <KnowledgeReferenceSection
            title="Related sessions"
            rows={sessions
              .filter((session) => entry.relatedSessionIds.includes(session.id))
              .map(buildSessionRelationLabel)}
          />
          <KnowledgeReferenceSection
            title="Referenced in docs"
            rows={relatedDocs.map((page) => page.title)}
          />
        </div>
      </div>
    </Card>
  );
}

function ScoreToggle({
  checked,
  label,
  controlAriaLabel,
  valueLabel,
  valueAriaLabel,
  value,
  onCheckedChange,
  onValueChange
}: {
  checked: boolean;
  label: string;
  controlAriaLabel: string;
  valueLabel: string;
  valueAriaLabel: string;
  value: number;
  onCheckedChange: (checked: boolean) => void;
  onValueChange: (value: number) => void;
}) {
  return (
    <div className="rounded-[24px] border border-border bg-[#fcfaf6] p-5">
      <label className="flex cursor-pointer items-center gap-3">
        <input
          aria-label={controlAriaLabel}
          checked={checked}
          type="checkbox"
          className="size-4 rounded border-border accent-[#a77043]"
          onChange={(event) => {
            onCheckedChange(event.target.checked);
          }}
        />
        <span className="text-sm font-medium text-foreground">{label}</span>
      </label>

      <div className="mt-4 flex items-center gap-3">
        <span className="text-sm text-muted-foreground">{valueLabel}</span>
        <Select
          aria-label={valueAriaLabel}
          className="max-w-[120px]"
          disabled={!checked}
          value={String(value)}
          onChange={(event) => {
            onValueChange(Number(event.target.value));
          }}
        >
          {[1, 2, 3, 4, 5].map((score) => (
            <option
              key={score}
              value={score}
            >
              {score}
            </option>
          ))}
        </Select>
      </div>
    </div>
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
  recommendation: JournalRecommendation;
  onRunAction: (actionId: JournalRecommendation['actionId']) => void;
}) {
  return (
    <MyDuckRecommendationCard
      section="journal"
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

async function fetchJournalData(): Promise<{
  entries: JournalEntryContract[];
  pages: DocumentPageContract[];
  tasks: TaskItemContract[];
  focusAreas: FocusAreaContract[];
  sessions: PomodoroSessionContract[];
}> {
  const [entries, pages, tasks, focusAreas, sessions] = await Promise.all([
    window.ducktivity.journal.list(),
    window.ducktivity.docs.list(),
    window.ducktivity.tasks.list(),
    window.ducktivity.focusAreas.list(),
    window.ducktivity.pomodoro.list()
  ]);

  return {
    entries,
    pages,
    tasks,
    focusAreas,
    sessions
  };
}

function resolveSelectedEntryId(
  preferredId: string | null,
  entries: readonly JournalEntryContract[]
): string | null {
  if (preferredId && entries.some((entry) => entry.id === preferredId)) {
    return preferredId;
  }

  return entries[0]?.id ?? null;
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

function toDateTimeInputValue(isoDate: string): string {
  const date = new Date(isoDate);
  const year = date.getUTCFullYear();
  const month = `${date.getUTCMonth() + 1}`.padStart(2, '0');
  const day = `${date.getUTCDate()}`.padStart(2, '0');
  const hours = `${date.getUTCHours()}`.padStart(2, '0');
  const minutes = `${date.getUTCMinutes()}`.padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function dateTimeInputValueToIso(value: string): string {
  return new Date(`${value}:00.000Z`).toISOString();
}
