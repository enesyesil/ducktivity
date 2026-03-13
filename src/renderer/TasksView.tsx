import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type ReactNode,
  type SetStateAction
} from 'react';
import { orderFocusAreas } from '@shared/focusAreas';
import type { FocusAreaContract, TaskItemContract } from '@shared/contracts/models';
import {
  TASK_DISPLAY_MODES,
  TASK_STATUS_FILTERS,
  buildTaskCalendarDay,
  buildTaskCalendarMonth,
  buildTaskCalendarWeek,
  createDefaultTaskEditorInput,
  createTaskEditorInput,
  findFocusAreaById,
  getCompletedTasks,
  getOpenTasks,
  getTemporalUnscheduledTasks,
  isTaskEditorSaveDisabled,
  isTaskOverdue,
  type TaskCalendarBucket,
  type TaskDisplayMode,
  type TaskEditorInput,
  type TaskStatusFilter
} from '@shared/tasks';
import { cn } from '@renderer/lib/utils';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { Select } from './components/ui/select';
import { Textarea } from './components/ui/textarea';

type TasksViewProps = {
  createActionCounter: number;
  onOpenPomodoro: () => void;
};

type EditorState =
  | {
      mode: 'create';
      draft: TaskEditorInput;
    }
  | {
      mode: 'edit';
      taskId: string;
      draft: TaskEditorInput;
    };

type MutationKind = 'create' | 'update' | 'complete' | 'delete' | null;

export function TasksView({ createActionCounter, onOpenPomodoro }: TasksViewProps) {
  const [tasks, setTasks] = useState<TaskItemContract[]>([]);
  const [focusAreas, setFocusAreas] = useState<FocusAreaContract[]>([]);
  const [displayMode, setDisplayMode] = useState<TaskDisplayMode>('Day');
  const [statusFilter, setStatusFilter] = useState<TaskStatusFilter>('All');
  const [calendarAnchorDate, setCalendarAnchorDate] = useState(startOfToday());
  const [quickCaptureTitle, setQuickCaptureTitle] = useState('');
  const [quickCapturePriority, setQuickCapturePriority] = useState<TaskEditorInput['priority']>('Medium');
  const [editorState, setEditorState] = useState<EditorState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [mutationKind, setMutationKind] = useState<MutationKind>(null);
  const createActionCounterRef = useRef(createActionCounter);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const result = await fetchTasksData();

        if (cancelled) {
          return;
        }

        setTasks(result.tasks);
        setFocusAreas(result.focusAreas);
        setError(null);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : 'Failed to load tasks.');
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
        draft: createDefaultTaskEditorInput()
      });
    }

    createActionCounterRef.current = createActionCounter;
  }, [createActionCounter]);

  const orderedFocusAreas = orderFocusAreas(focusAreas);
  const openTasks = getOpenTasks(tasks);
  const completedTasks = getCompletedTasks(tasks);
  const unscheduledOpenTasks = getTemporalUnscheduledTasks(tasks, statusFilter);
  const dayBucket = buildTaskCalendarDay(tasks, calendarAnchorDate, statusFilter);
  const weekBuckets = buildTaskCalendarWeek(tasks, calendarAnchorDate, statusFilter);
  const monthBuckets = buildTaskCalendarMonth(tasks, calendarAnchorDate, statusFilter);

  async function refreshData(): Promise<void> {
    const result = await fetchTasksData();
    setTasks(result.tasks);
    setFocusAreas(result.focusAreas);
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
      setError(mutationError instanceof Error ? mutationError.message : 'Task action failed.');
    } finally {
      setMutationKind(null);
    }
  }

  async function createQuickTask(): Promise<void> {
    const title = quickCaptureTitle.trim();

    if (title.length === 0) {
      return;
    }

    await withMutation('create', async () => {
      await window.ducktivity.tasks.create({
        ...createDefaultTaskEditorInput(),
        title,
        priority: quickCapturePriority
      });
      setQuickCaptureTitle('');
      await refreshData();
    });
  }

  async function saveEditor(): Promise<void> {
    if (!editorState || isTaskEditorSaveDisabled(editorState.draft)) {
      return;
    }

    await withMutation(editorState.mode === 'create' ? 'create' : 'update', async () => {
      if (editorState.mode === 'create') {
        await window.ducktivity.tasks.create(editorState.draft);
      } else {
        await window.ducktivity.tasks.update(editorState.taskId, editorState.draft);
      }

      setEditorState(null);
      await refreshData();
    });
  }

  async function toggleTaskCompletion(task: TaskItemContract, isCompleted: boolean): Promise<void> {
    await withMutation('complete', async () => {
      await window.ducktivity.tasks.setCompleted(task.id, isCompleted);
      await refreshData();
    });
  }

  async function deleteTask(taskId: string): Promise<void> {
    await withMutation('delete', async () => {
      await window.ducktivity.tasks.delete(taskId);
      setEditorState(null);
      await refreshData();
    });
  }

  function openTaskEditor(task: TaskItemContract): void {
    setEditorState({
      mode: 'edit',
      taskId: task.id,
      draft: createTaskEditorInput(task)
    });
  }

  if (isLoading) {
    return (
      <Card className="gap-2">
        <CardHeader>
          <span className="section-label">Tasks</span>
          <CardTitle>Loading tasks...</CardTitle>
          <CardDescription>The renderer is waiting for the local store to return the current task list.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <span className="section-label">Tasks</span>
        <h1 className="text-[clamp(42px,5vw,60px)] font-semibold tracking-[-0.06em] text-foreground">
          {openTasks.length} open • {completedTasks.length} done
        </h1>
      </header>

      <Card className="gap-6">
        <CardContent className="gap-6 pt-1">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap gap-2">
              {TASK_DISPLAY_MODES.map((mode) => (
                <SegmentButton
                  key={mode}
                  active={displayMode === mode}
                  ariaLabel={`Show ${mode.toLowerCase()} task view`}
                  onClick={() => {
                    setDisplayMode(mode);
                  }}
                >
                  {mode}
                </SegmentButton>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-full px-4"
                aria-label="Previous date range"
                onClick={() => {
                  moveCalendar(displayMode, -1, setCalendarAnchorDate);
                }}
              >
                ‹
              </Button>
              <div className="min-w-[220px] text-center text-lg font-medium tracking-[-0.03em] text-foreground">
                {formatCalendarRangeLabel(displayMode, calendarAnchorDate)}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-full px-4"
                aria-label="Next date range"
                onClick={() => {
                  moveCalendar(displayMode, 1, setCalendarAnchorDate);
                }}
              >
                ›
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="rounded-full"
                onClick={() => {
                  setCalendarAnchorDate(startOfToday());
                }}
              >
                Today
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {TASK_STATUS_FILTERS.map((filter) => (
              <FilterPill
                key={filter}
                active={statusFilter === filter}
                ariaLabel={`Show ${filter.toLowerCase()} tasks`}
                onClick={() => {
                  setStatusFilter(filter);
                }}
              >
                {filter}
              </FilterPill>
            ))}
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_180px_86px]">
            <Input
              aria-label="What needs doing?"
              placeholder="What needs doing?"
              value={quickCaptureTitle}
              onChange={(event) => {
                setQuickCaptureTitle(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void createQuickTask();
                }
              }}
            />
            <Select
              aria-label="Quick capture priority"
              value={quickCapturePriority}
              onChange={(event) => {
                setQuickCapturePriority(event.target.value as TaskEditorInput['priority']);
              }}
            >
              {['High', 'Medium', 'Low'].map((priority) => (
                <option
                  key={priority}
                  value={priority}
                >
                  {priority}
                </option>
              ))}
            </Select>
            <Button
              type="button"
              variant="accent"
              disabled={mutationKind === 'create' || quickCaptureTitle.trim().length === 0}
              onClick={() => {
                void createQuickTask();
              }}
            >
              +
            </Button>
          </div>

          {tasks.length === 0 ? (
            <div className="rounded-[30px] border border-dashed border-border bg-[#fcfaf6] px-6 py-10 text-center">
              <h2 className="text-2xl font-semibold tracking-[-0.03em] text-foreground">No tasks yet</h2>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                Add one concrete next step instead of trying to reconstruct the whole backlog at once.
              </p>
            </div>
          ) : (
            <>
              <TaskCalendarView
                mode={displayMode}
                dayBucket={dayBucket}
                weekBuckets={weekBuckets}
                monthBuckets={monthBuckets}
                statusFilter={statusFilter}
                focusAreas={orderedFocusAreas}
                onEditTask={openTaskEditor}
                onToggleCompletion={toggleTaskCompletion}
              />

              {statusFilter !== 'Completed' ? (
                <section className="rounded-[30px] border border-border bg-[#fdfaf5] px-5 py-5">
                  <div className="mb-4 space-y-1">
                    <span className="section-label">Open tasks</span>
                    <h2 className="text-2xl font-semibold tracking-[-0.03em] text-foreground">Unscheduled</h2>
                  </div>

                  {unscheduledOpenTasks.length === 0 ? (
                    <BucketEmptyState statusFilter="Open" copy="Every open task is either scheduled or complete right now." />
                  ) : (
                    <div className="grid gap-3">
                      {unscheduledOpenTasks.map((task) => (
                        <TaskSurfaceRow
                          key={task.id}
                          task={task}
                          focusAreas={orderedFocusAreas}
                          onEditTask={openTaskEditor}
                          onToggleCompletion={toggleTaskCompletion}
                        />
                      ))}
                    </div>
                  )}
                </section>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      {error ? (
        <div className="rounded-[20px] border border-[#e6c9b4] bg-[#fbf1e8] px-4 py-3 text-sm text-[#8c5031]">
          {error}
        </div>
      ) : null}

      {editorState ? (
        <TaskEditorModal
          draft={editorState.draft}
          focusAreas={orderedFocusAreas}
          isSaving={mutationKind === 'create' || mutationKind === 'update'}
          isDeleting={mutationKind === 'delete'}
          mode={editorState.mode}
          onChange={(draft) => {
            setEditorState((currentState) => {
              if (!currentState) {
                return currentState;
              }

              return {
                ...currentState,
                draft
              };
            });
          }}
          onClose={() => {
            setEditorState(null);
          }}
          onDelete={
            editorState.mode === 'edit'
              ? () => {
                  void deleteTask(editorState.taskId);
                }
              : undefined
          }
          onOpenPomodoro={
            editorState.mode === 'edit'
              ? () => {
                  setEditorState(null);
                  onOpenPomodoro();
                }
              : undefined
          }
          onSave={() => {
            void saveEditor();
          }}
        />
      ) : null}
    </div>
  );
}

function TaskCalendarView({
  mode,
  dayBucket,
  weekBuckets,
  monthBuckets,
  statusFilter,
  focusAreas,
  onEditTask,
  onToggleCompletion
}: {
  mode: TaskDisplayMode;
  dayBucket: TaskCalendarBucket;
  weekBuckets: TaskCalendarBucket[];
  monthBuckets: TaskCalendarBucket[];
  statusFilter: TaskStatusFilter;
  focusAreas: readonly FocusAreaContract[];
  onEditTask: (task: TaskItemContract) => void;
  onToggleCompletion: (task: TaskItemContract, isCompleted: boolean) => Promise<void>;
}) {
  if (mode === 'Day') {
    return (
      <CalendarBucketPanel
        bucket={dayBucket}
        statusFilter={statusFilter}
        focusAreas={focusAreas}
        onEditTask={onEditTask}
        onToggleCompletion={onToggleCompletion}
        variant="day"
      />
    );
  }

  if (mode === 'Week') {
    return (
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
        {weekBuckets.map((bucket) => (
          <CalendarBucketPanel
            key={bucket.id}
            bucket={bucket}
            statusFilter={statusFilter}
            focusAreas={focusAreas}
            onEditTask={onEditTask}
            onToggleCompletion={onToggleCompletion}
            variant="week"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <div className="hidden grid-cols-7 gap-3 xl:grid">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
          <span
            key={day}
            className="px-3 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground"
          >
            {day}
          </span>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
        {monthBuckets.map((bucket) => (
          <CalendarBucketPanel
            key={bucket.id}
            bucket={bucket}
            statusFilter={statusFilter}
            focusAreas={focusAreas}
            onEditTask={onEditTask}
            onToggleCompletion={onToggleCompletion}
            variant="month"
          />
        ))}
      </div>
    </div>
  );
}

function CalendarBucketPanel({
  bucket,
  statusFilter,
  focusAreas,
  onEditTask,
  onToggleCompletion,
  variant
}: {
  bucket: TaskCalendarBucket;
  statusFilter: TaskStatusFilter;
  focusAreas: readonly FocusAreaContract[];
  onEditTask: (task: TaskItemContract) => void;
  onToggleCompletion: (task: TaskItemContract, isCompleted: boolean) => Promise<void>;
  variant: 'day' | 'week' | 'month';
}) {
  const date = new Date(bucket.dateIso);
  const visibleItems = variant === 'month' ? bucket.items.slice(0, 3) : bucket.items;

  return (
    <section
      className={cn(
        'rounded-[28px] border bg-[#fcfaf6] px-4 py-4',
        bucket.isToday ? 'border-[#d9bf97] bg-[#f7edde]' : 'border-border',
        !bucket.isCurrentMonth && variant === 'month' && 'opacity-55',
        variant === 'day' && 'min-h-[320px] px-5 py-5',
        variant === 'week' && 'min-h-[280px]',
        variant === 'month' && 'min-h-[240px]'
      )}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            className={cn(
              'font-semibold tracking-[-0.03em] text-foreground',
              variant === 'day' ? 'text-2xl' : 'text-lg'
            )}
          >
            {formatBucketHeading(date, variant)}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{formatBucketSubheading(date, variant)}</p>
        </div>
        {bucket.isToday ? (
          <span className="rounded-full border border-[#dcccb6] bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#8f724f]">
            Today
          </span>
        ) : null}
      </div>

      {visibleItems.length === 0 ? (
        <BucketEmptyState statusFilter={statusFilter} />
      ) : (
        <div className="grid gap-3">
          {visibleItems.map((task) => (
            <TaskSurfaceRow
              key={task.id}
              task={task}
              compact={variant === 'month'}
              focusAreas={focusAreas}
              onEditTask={onEditTask}
              onToggleCompletion={onToggleCompletion}
            />
          ))}
        </div>
      )}

      {variant === 'month' && bucket.items.length > 3 ? (
        <div className="mt-3 px-1 text-sm font-medium text-muted-foreground">+{bucket.items.length - 3} more</div>
      ) : null}
    </section>
  );
}

function TaskSurfaceRow({
  task,
  focusAreas,
  onEditTask,
  onToggleCompletion,
  compact = false
}: {
  task: TaskItemContract;
  focusAreas: readonly FocusAreaContract[];
  onEditTask: (task: TaskItemContract) => void;
  onToggleCompletion: (task: TaskItemContract, isCompleted: boolean) => Promise<void>;
  compact?: boolean;
}) {
  const linkedArea = findFocusAreaById(focusAreas, task.focusAreaId);

  function openEditor(): void {
    onEditTask(task);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openEditor();
    }
  }

  return (
    <article
      role="button"
      tabIndex={0}
      data-testid={`task-row-${task.id}`}
      aria-label={`Edit ${task.title}`}
      className={cn(
        'rounded-[22px] border border-border bg-white/82 text-left transition hover:-translate-y-0.5 hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--ring)]',
        compact ? 'px-3 py-3' : 'px-4 py-4',
        task.isCompleted && 'bg-[#f5efe5]'
      )}
      onClick={openEditor}
      onKeyDown={handleKeyDown}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={task.isCompleted}
          className="mt-1 size-5 rounded border-border accent-[#a77043]"
          aria-label={task.isCompleted ? `Reopen ${task.title}` : `Complete ${task.title}`}
          onClick={(event) => {
            event.stopPropagation();
          }}
          onChange={(event) => {
            event.stopPropagation();
            void onToggleCompletion(task, event.target.checked);
          }}
        />

        <div className="min-w-0 flex-1">
          <h3
            className={cn(
              'text-sm font-medium leading-6 text-foreground',
              !compact && 'text-base',
              task.isCompleted && 'line-through opacity-70'
            )}
          >
            {task.title}
          </h3>
          <div className="mt-2 flex flex-wrap gap-2">
            <TaskMetaPill>{task.priority}</TaskMetaPill>
            <TaskMetaPill>{linkedArea?.title ?? 'Unlinked'}</TaskMetaPill>
            {isTaskOverdue(task) && !task.isCompleted ? <TaskMetaPill accent>Overdue</TaskMetaPill> : null}
          </div>
        </div>
      </div>
    </article>
  );
}

function BucketEmptyState({
  statusFilter,
  copy
}: {
  statusFilter: TaskStatusFilter;
  copy?: string | undefined;
}) {
  const fallbackCopy =
    statusFilter === 'Completed'
      ? 'No completed tasks here.'
      : statusFilter === 'All'
        ? 'Nothing scheduled here yet.'
        : 'No open tasks here.';

  return (
    <div className="rounded-[20px] border border-dashed border-border bg-white/55 px-4 py-5 text-sm text-muted-foreground">
      {copy ?? fallbackCopy}
    </div>
  );
}

function TaskEditorModal({
  mode,
  draft,
  focusAreas,
  isSaving,
  isDeleting,
  onChange,
  onClose,
  onDelete,
  onOpenPomodoro,
  onSave
}: {
  mode: 'create' | 'edit';
  draft: TaskEditorInput;
  focusAreas: readonly FocusAreaContract[];
  isSaving: boolean;
  isDeleting: boolean;
  onChange: (draft: TaskEditorInput) => void;
  onClose: () => void;
  onDelete?: (() => void) | undefined;
  onOpenPomodoro?: (() => void) | undefined;
  onSave: () => void;
}) {
  const isBusy = isSaving || isDeleting;

  return (
    <div
      aria-modal="true"
      className="modal-backdrop"
      role="dialog"
    >
      <div className="modal-panel w-full max-w-[920px] rounded-[32px] border border-border bg-[linear-gradient(180deg,rgba(255,253,250,0.98)_0%,rgba(248,245,239,0.98)_100%)] p-8 shadow-[0_32px_80px_rgba(46,39,31,0.14)]">
        <div className="flex flex-col gap-6">
          <div className="space-y-2">
            <span className="section-label">{mode === 'create' ? 'New task' : 'Edit task'}</span>
            <h2 className="text-[2rem] font-semibold tracking-[-0.05em] text-foreground">
              {mode === 'create' ? 'New task' : 'Edit task'}
            </h2>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground">
              Keep the title concrete, then add notes, dates, and focus context only when they make the task easier to trust.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_220px_240px]">
            <Field label="Title">
              <Input
                aria-label="Title"
                placeholder="Refine the planner shell"
                value={draft.title}
                onChange={(event) => {
                  onChange({ ...draft, title: event.target.value });
                }}
              />
            </Field>

            <Field label="Priority">
              <Select
                aria-label="Priority"
                value={draft.priority}
                onChange={(event) => {
                  onChange({
                    ...draft,
                    priority: event.target.value as TaskEditorInput['priority']
                  });
                }}
              >
                {['High', 'Medium', 'Low'].map((priority) => (
                  <option
                    key={priority}
                    value={priority}
                  >
                    {priority}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Focus area">
              <Select
                aria-label="Focus area"
                value={draft.selectedFocusAreaId ?? 'none'}
                onChange={(event) => {
                  onChange({
                    ...draft,
                    selectedFocusAreaId: event.target.value === 'none' ? null : event.target.value
                  });
                }}
              >
                <option value="none">No area</option>
                {focusAreas.map((focusArea) => (
                  <option
                    key={focusArea.id}
                    value={focusArea.id}
                  >
                    {focusArea.title}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
            <label className="flex items-center gap-3 rounded-[22px] border border-border bg-[#fcfaf6] px-4 py-4">
              <input
                aria-label="Has due date"
                checked={draft.hasDueDate}
                type="checkbox"
                className="size-4 rounded border-border accent-[#a77043]"
                onChange={(event) => {
                  onChange({ ...draft, hasDueDate: event.target.checked });
                }}
              />
              <span className="text-sm font-medium text-foreground">Add due date</span>
            </label>

            <Field label="Due date">
              <Input
                aria-label="Due date"
                disabled={!draft.hasDueDate}
                type="date"
                value={toDateInputValue(draft.targetDate)}
                onChange={(event) => {
                  onChange({
                    ...draft,
                    targetDate: dateInputValueToIso(event.target.value)
                  });
                }}
              />
            </Field>
          </div>

          <Field label="Notes" helper="Optional. Keep enough detail to resume, not to over-specify.">
            <Textarea
              aria-label="Notes"
              className="min-h-[180px]"
              value={draft.notes}
              onChange={(event) => {
                onChange({ ...draft, notes: event.target.value });
              }}
            />
          </Field>

          <div className="flex flex-col gap-3 border-t border-border pt-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-3">
              {mode === 'edit' ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={isBusy}
                    onClick={onOpenPomodoro}
                  >
                    Open pomodoro
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={isBusy}
                    className="border border-[#ebd1bd] bg-[#fff7f2] text-[#8c5031]"
                    onClick={onDelete}
                  >
                    {isDeleting ? 'Deleting...' : 'Delete'}
                  </Button>
                </>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="secondary"
                disabled={isBusy}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="accent"
                disabled={isBusy || isTaskEditorSaveDisabled(draft)}
                onClick={onSave}
              >
                {isSaving ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SegmentButton({
  active,
  ariaLabel,
  children,
  onClick
}: {
  active?: boolean;
  ariaLabel?: string | undefined;
  children: string;
  onClick?: (() => void) | undefined;
}) {
  return (
    <Button
      aria-label={ariaLabel}
      type="button"
      variant={active ? 'secondary' : 'ghost'}
      size="sm"
      className={cn(
        'rounded-full border px-5 text-xs uppercase tracking-[0.08em]',
        active
          ? 'border-[#ddc29c] bg-[#f1dfc6] text-[#8f5b21]'
          : 'border-[#d6c9b8] bg-[#f9f3ea] text-[#756a5d]'
      )}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function FilterPill({
  active,
  ariaLabel,
  children,
  onClick
}: {
  active?: boolean;
  ariaLabel?: string | undefined;
  children: string;
  onClick?: (() => void) | undefined;
}) {
  return (
    <Button
      aria-label={ariaLabel}
      type="button"
      variant={active ? 'secondary' : 'ghost'}
      size="sm"
      className={cn(
        'rounded-full border px-4',
        active
          ? 'border-[#ddc29c] bg-[#f1dfc6] text-[#8f5b21]'
          : 'border-[#d9d0c4] bg-[#fdf8f0] text-[#7a7065]'
      )}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function TaskMetaPill({
  accent = false,
  children
}: {
  accent?: boolean | undefined;
  children: string;
}) {
  return (
    <span
      className={cn(
        'rounded-full border px-3 py-1 text-xs font-medium',
        accent
          ? 'border-[#e4c9a9] bg-[#faecd9] text-[#8b5b20]'
          : 'border-border/70 bg-[#f8f3ec] text-muted-foreground'
      )}
    >
      {children}
    </span>
  );
}

function Field({
  label,
  helper,
  children
}: {
  label: string;
  helper?: string | undefined;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
      {helper ? <span className="text-xs text-muted-foreground">{helper}</span> : null}
    </label>
  );
}

async function fetchTasksData(): Promise<{
  tasks: TaskItemContract[];
  focusAreas: FocusAreaContract[];
}> {
  const [tasks, focusAreas] = await Promise.all([
    window.ducktivity.tasks.list(),
    window.ducktivity.focusAreas.list()
  ]);

  return {
    tasks,
    focusAreas
  };
}

function toDateInputValue(isoDate: string): string {
  const date = new Date(isoDate);
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateInputValueToIso(value: string): string {
  const [year = 1970, month = 1, day = 1] = value.split('-').map((part) => Number(part));
  return new Date(year, month - 1, day).toISOString();
}

function startOfToday(): Date {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
}

function moveCalendar(
  mode: TaskDisplayMode,
  offset: number,
  setCalendarAnchorDate: Dispatch<SetStateAction<Date>>
): void {
  setCalendarAnchorDate((current) => shiftCalendarDate(current, mode, offset));
}

function shiftCalendarDate(current: Date, mode: TaskDisplayMode, offset: number): Date {
  const next = new Date(current);

  if (mode === 'Day') {
    next.setDate(next.getDate() + offset);
    return next;
  }

  if (mode === 'Week') {
    next.setDate(next.getDate() + offset * 7);
    return next;
  }

  next.setMonth(next.getMonth() + offset);
  return next;
}

function formatCalendarRangeLabel(mode: TaskDisplayMode, anchorDate: Date): string {
  if (mode === 'Day') {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric'
    }).format(anchorDate);
  }

  if (mode === 'Week') {
    const weekBuckets = buildTaskCalendarWeek([], anchorDate, 'Open');
    const weekStart = weekBuckets[0];
    const weekEnd = weekBuckets[6];

    if (!weekStart || !weekEnd) {
      return '';
    }

    return `${formatShortDate(new Date(weekStart.dateIso))} - ${formatShortDate(new Date(weekEnd.dateIso))}`;
  }

  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric'
  }).format(anchorDate);
}

function formatBucketHeading(date: Date, variant: 'day' | 'week' | 'month'): string {
  if (variant === 'day') {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric'
    }).format(date);
  }

  if (variant === 'week') {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'short',
      day: 'numeric'
    }).format(date);
  }

  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric'
  }).format(date);
}

function formatBucketSubheading(date: Date, variant: 'day' | 'week' | 'month'): string {
  if (variant === 'day') {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      year: 'numeric'
    }).format(date);
  }

  if (variant === 'week') {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short'
    }).format(date);
  }

  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short'
  }).format(date);
}

function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric'
  }).format(date);
}
