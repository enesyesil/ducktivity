import { useEffect, useMemo, useRef, useState } from 'react';
import { orderFocusAreas } from '@shared/focusAreas';
import type {
  FocusAreaContract,
  PomodoroSessionContract,
  TaskItemContract
} from '@shared/contracts/models';
import {
  canStartPomodoroSession,
  createDefaultPomodoroEditorInput,
  createPomodoroEditorInput,
  findActivePomodoroSession,
  formatPomodoroTime,
  getCompletedPomodoroSessionsCount,
  getPomodoroPhaseTitle,
  getPomodoroRemainingSeconds,
  getRecentPomodoroSessions,
  getTotalFocusedMinutes,
  isPomodoroRunning,
  isPomodoroSaveDisabled,
  makePomodoroRecommendation,
  type PomodoroEditorInput,
  type PomodoroRecommendation
} from '@shared/pomodoro';
import { getCompletedTasks, getOpenTasks, taskPlanningSort } from '@shared/tasks';
import { MyDuckRecommendationCard } from './MyDuckRecommendationCard';

type PomodoroViewProps = {
  createActionCounter: number;
  onOpenTasks: () => void;
};

type EditorState =
  | {
      mode: 'create';
      draft: PomodoroEditorInput;
    }
  | {
      mode: 'edit';
      sessionId: string;
      draft: PomodoroEditorInput;
    };

type MutationKind =
  | 'create'
  | 'update'
  | 'start'
  | 'pause'
  | 'resume'
  | 'complete'
  | 'cancel'
  | 'delete'
  | null;

export function PomodoroView({ createActionCounter, onOpenTasks }: PomodoroViewProps) {
  const [sessions, setSessions] = useState<PomodoroSessionContract[]>([]);
  const [tasks, setTasks] = useState<TaskItemContract[]>([]);
  const [focusAreas, setFocusAreas] = useState<FocusAreaContract[]>([]);
  const [editorState, setEditorState] = useState<EditorState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [mutationKind, setMutationKind] = useState<MutationKind>(null);
  const [clock, setClock] = useState(() => new Date());
  const createActionCounterRef = useRef(createActionCounter);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const result = await fetchPomodoroData();

        if (cancelled) {
          return;
        }

        setSessions(result.sessions);
        setTasks(result.tasks);
        setFocusAreas(result.focusAreas);
        setError(null);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : 'Failed to load pomodoro data.');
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
        draft: createDefaultPomodoroEditorInput()
      });
    }

    createActionCounterRef.current = createActionCounter;
  }, [createActionCounter]);

  const orderedFocusAreas = useMemo(() => orderFocusAreas(focusAreas), [focusAreas]);
  const orderedTaskOptions = useMemo(() => {
    const openTasks = getOpenTasks(tasks);
    const completedTasks = getCompletedTasks(tasks);
    return [...openTasks, ...completedTasks];
  }, [tasks]);
  const activeSession = useMemo(() => findActivePomodoroSession(sessions), [sessions]);
  const recentSessions = useMemo(() => getRecentPomodoroSessions(sessions), [sessions]);
  const completedSessionsCount = getCompletedPomodoroSessionsCount(sessions);
  const focusedMinutes = getTotalFocusedMinutes(sessions, clock);
  const focusedMinutesToday = getFocusedMinutesToday(sessions, clock);
  const openTasksCount = tasks.filter((task) => !task.isCompleted).length;
  const recommendation = makePomodoroRecommendation({
    sessions,
    tasks,
    focusAreas: orderedFocusAreas,
    now: clock
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setClock(new Date());

      if (activeSession && isPomodoroRunning(activeSession)) {
        void refreshData(setSessions, setTasks, setFocusAreas, setError);
      }
    }, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [activeSession]);

  async function withMutation(
    kind: Exclude<MutationKind, null>,
    operation: () => Promise<void>
  ): Promise<void> {
    setMutationKind(kind);
    setError(null);

    try {
      await operation();
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : 'Pomodoro action failed.');
    } finally {
      setMutationKind(null);
    }
  }

  async function saveEditor(): Promise<void> {
    if (!editorState || isPomodoroSaveDisabled(editorState.draft)) {
      return;
    }

    await withMutation(editorState.mode === 'create' ? 'create' : 'update', async () => {
      if (editorState.mode === 'create') {
        await window.ducktivity.pomodoro.create(editorState.draft);
      } else {
        await window.ducktivity.pomodoro.update(editorState.sessionId, editorState.draft);
      }

      setEditorState(null);
      await refreshData(setSessions, setTasks, setFocusAreas, setError);
    });
  }

  async function runSessionAction(
    session: PomodoroSessionContract,
    action: 'start' | 'pause' | 'resume' | 'complete' | 'cancel' | 'delete'
  ): Promise<void> {
    await withMutation(action, async () => {
      if (action === 'start') {
        await window.ducktivity.pomodoro.start(session.id);
      } else if (action === 'pause') {
        await window.ducktivity.pomodoro.pause(session.id);
      } else if (action === 'resume') {
        await window.ducktivity.pomodoro.resume(session.id);
      } else if (action === 'complete') {
        await window.ducktivity.pomodoro.complete(session.id);
      } else if (action === 'cancel') {
        await window.ducktivity.pomodoro.cancel(session.id);
      } else {
        await window.ducktivity.pomodoro.delete(session.id);
      }

      await refreshData(setSessions, setTasks, setFocusAreas, setError);
    });
  }

  function openCreateSession(): void {
    setEditorState({
      mode: 'create',
      draft: createDefaultPomodoroEditorInput()
    });
  }

  function runRecommendationAction(actionId: PomodoroRecommendation['actionId']): void {
    if (actionId === 'openTasks') {
      onOpenTasks();
      return;
    }

    if (actionId === 'newPomodoroSession') {
      openCreateSession();
    }
  }

  if (isLoading) {
    return (
      <section className="preview-card pomodoro-shell-card">
        <h2>Loading pomodoro...</h2>
        <p>The renderer is waiting for the main-process timer state and session history.</p>
      </section>
    );
  }

  return (
    <>
      <div className="pomodoro-layout">
        <div className="section-stack">
          <PomodoroRecommendationCard
            recommendation={recommendation}
            onRunAction={runRecommendationAction}
          />

          <section className="preview-card pomodoro-summary-card">
            <div className="stat-row">
              <StatChip label="Sessions" value={String(sessions.length)} />
              <StatChip label="Completed" value={String(completedSessionsCount)} />
              <StatChip label="Focus today" value={`${focusedMinutesToday}m`} />
              <StatChip label="Open tasks" value={String(openTasksCount)} />
            </div>
            <p className="muted-copy">
              {activeSession
                ? 'One session is currently active. Keep the timer attached to one real task.'
                : 'No timer is active right now. Create a short session when the next block is clear.'}
            </p>
          </section>

          <section className="preview-card pomodoro-history-card">
            <div className="focus-list-header">
              <div>
                <h2>Recent sessions</h2>
                <p className="muted-copy">
                  {recentSessions.length === 0
                    ? 'No session history yet.'
                    : `${recentSessions.length} session${recentSessions.length === 1 ? '' : 's'} recorded locally.`}
                </p>
              </div>
              <button
                type="button"
                className="secondary-action"
                onClick={openCreateSession}
              >
                New session
              </button>
            </div>

            {recentSessions.length === 0 ? (
              <div className="pomodoro-history-empty">
                <h3>No sessions yet</h3>
                <p>Create a short focus block and keep it grounded in a real task.</p>
              </div>
            ) : (
              <div className="pomodoro-history-list">
                {recentSessions.map((session) => {
                  const linkedTask = orderedTaskOptions.find((task) => task.id === session.linkedTaskId) ?? null;
                  const linkedFocusArea =
                    orderedFocusAreas.find((focusArea) => focusArea.id === session.linkedFocusAreaId) ?? null;
                  const startActionLabel = getSessionStartActionLabel(session);
                  const canStart = canStartPomodoroSession(session.id, sessions);

                  return (
                    <article
                      key={session.id}
                      className={`pomodoro-history-row${activeSession?.id === session.id ? ' is-active' : ''}`}
                    >
                      <div className="pomodoro-history-copy">
                        <div className="pomodoro-history-title-row">
                          <h3>{linkedTask?.title ?? (session.notes || 'Untitled session')}</h3>
                          <span className={`task-status-pill${session.state === 'Cancelled' ? ' is-overdue' : ''}`}>
                            {session.state}
                          </span>
                        </div>
                        <p>{session.notes.trim().length > 0 ? session.notes : 'No notes captured for this block.'}</p>
                        <div className="focus-metadata">
                          <InlineMeta label="Work" value={`${session.plannedMinutes}m`} />
                          <InlineMeta label="Break" value={`${session.breakMinutes}m`} />
                          <InlineMeta
                            label="Focus"
                            value={linkedFocusArea?.title ?? 'No area'}
                          />
                          <InlineMeta
                            label="When"
                            value={formatSessionDate(session.endedAt ?? session.startedAt ?? session.createdAt)}
                          />
                        </div>
                      </div>

                      <div className="pomodoro-history-actions">
                        {startActionLabel ? (
                          <button
                            type="button"
                            className="secondary-action"
                            disabled={!canStart || mutationKind === 'start' || mutationKind === 'resume'}
                            onClick={() => {
                              void runSessionAction(
                                session,
                                session.state === 'Paused Work' || session.state === 'Paused Break'
                                  ? 'resume'
                                  : 'start'
                              );
                            }}
                          >
                            {startActionLabel}
                          </button>
                        ) : null}
                        {session.state === 'Running Work' || session.state === 'Running Break' ? (
                          <button
                            type="button"
                            className="secondary-action"
                            disabled={mutationKind === 'pause'}
                            onClick={() => {
                              void runSessionAction(session, 'pause');
                            }}
                          >
                            Pause
                          </button>
                        ) : null}
                        {session.state !== 'Completed' && session.state !== 'Cancelled' ? (
                          <>
                            <button
                              type="button"
                              className="secondary-action"
                              disabled={mutationKind === 'complete'}
                              onClick={() => {
                                void runSessionAction(session, 'complete');
                              }}
                            >
                              Complete
                            </button>
                            <button
                              type="button"
                              className="secondary-action destructive-action"
                              disabled={mutationKind === 'cancel'}
                              onClick={() => {
                                void runSessionAction(session, 'cancel');
                              }}
                            >
                              Cancel
                            </button>
                          </>
                        ) : null}
                        <button
                          type="button"
                          className="secondary-action"
                          onClick={() => {
                            setEditorState({
                              mode: 'edit',
                              sessionId: session.id,
                              draft: createPomodoroEditorInput(session)
                            });
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="secondary-action destructive-action"
                          disabled={mutationKind === 'delete'}
                          onClick={() => {
                            void runSessionAction(session, 'delete');
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="section-stack">
          <section className="timer-card">
            <div className="timer-ring">
              <div>
                <div className="timer-value">
                  {activeSession
                    ? formatPomodoroTime(getPomodoroRemainingSeconds(activeSession, clock))
                    : formatPomodoroTime(createDefaultPomodoroEditorInput().plannedMinutes * 60)}
                </div>
                <div className="timer-status">
                  {activeSession ? getPomodoroPhaseTitle(activeSession) : 'Ready'}
                </div>
              </div>
            </div>

            <div className="focus-metadata pomodoro-badges">
              {activeSession ? (
                <>
                  <InlineMeta label="Work" value={`${activeSession.plannedMinutes}m`} />
                  <InlineMeta label="Break" value={`${activeSession.breakMinutes}m`} />
                  <InlineMeta
                    label="Task"
                    value={
                      orderedTaskOptions.find((task) => task.id === activeSession.linkedTaskId)?.title ??
                      'No task'
                    }
                  />
                  <InlineMeta
                    label="Focus"
                    value={
                      orderedFocusAreas.find((focusArea) => focusArea.id === activeSession.linkedFocusAreaId)?.title ??
                      'No area'
                    }
                  />
                </>
              ) : (
                <>
                  <InlineMeta label="Total focus" value={`${focusedMinutes}m`} />
                  <InlineMeta label="Status" value="No active timer" />
                </>
              )}
            </div>

            {activeSession ? (
              <div className="pomodoro-primary-actions">
                {isPomodoroRunning(activeSession) ? (
                  <button
                    type="button"
                    className="cta-button"
                    disabled={mutationKind === 'pause'}
                    onClick={() => {
                      void runSessionAction(activeSession, 'pause');
                    }}
                  >
                    Pause
                  </button>
                ) : (
                  <button
                    type="button"
                    className="cta-button"
                    disabled={mutationKind === 'resume'}
                    onClick={() => {
                      void runSessionAction(activeSession, 'resume');
                    }}
                  >
                    Resume
                  </button>
                )}

                <div className="task-button-row">
                  <button
                    type="button"
                    className="secondary-action"
                    disabled={mutationKind === 'complete'}
                    onClick={() => {
                      void runSessionAction(activeSession, 'complete');
                    }}
                  >
                    Complete
                  </button>
                  <button
                    type="button"
                    className="secondary-action destructive-action"
                    disabled={mutationKind === 'cancel'}
                    onClick={() => {
                      void runSessionAction(activeSession, 'cancel');
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="cta-button"
                onClick={openCreateSession}
              >
                New session
              </button>
            )}
          </section>

          <section className="preview-card empty-state-card pomodoro-empty-card">
            <h2>{sessions.length === 0 ? 'No sessions yet' : 'No active timer'}</h2>
            <p>
              {sessions.length === 0
                ? 'Create a short focus block and keep it grounded in a real task.'
                : 'Your session history is intact. Start or resume one block instead of opening several timers.'}
            </p>
          </section>
        </div>
      </div>

      {error ? <div className="diagnostics-message is-error">{error}</div> : null}

      {editorState ? (
        <PomodoroEditorModal
          draft={editorState.draft}
          focusAreas={orderedFocusAreas}
          tasks={orderedTaskOptions}
          isSaving={mutationKind === 'create' || mutationKind === 'update'}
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
          onSave={() => {
            void saveEditor();
          }}
        />
      ) : null}
    </>
  );
}

function PomodoroRecommendationCard({
  recommendation,
  onRunAction
}: {
  recommendation: PomodoroRecommendation;
  onRunAction: (actionId: PomodoroRecommendation['actionId']) => void;
}) {
  return (
    <MyDuckRecommendationCard
      section="pomodoro"
      eyebrow="Timer guidance"
      className="pomodoro-recommendation-card"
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

function PomodoroEditorModal({
  mode,
  draft,
  tasks,
  focusAreas,
  isSaving,
  onChange,
  onClose,
  onSave
}: {
  mode: 'create' | 'edit';
  draft: PomodoroEditorInput;
  tasks: readonly TaskItemContract[];
  focusAreas: readonly FocusAreaContract[];
  isSaving: boolean;
  onChange: (draft: PomodoroEditorInput) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <div
      aria-modal="true"
      className="modal-backdrop"
      role="dialog"
    >
      <div className="modal-panel pomodoro-editor-modal">
        <div className="focus-detail-header">
          <div>
            <span className="section-eyebrow">{mode === 'create' ? 'New session' : 'Edit session'}</span>
            <h2>{mode === 'create' ? 'New session' : 'Edit session'}</h2>
            <p>Keep the block short, attach it to a real task when possible, and let the break stay modest.</p>
          </div>
          <div className="focus-detail-actions">
            <button
              type="button"
              className="secondary-action"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="primary-action"
              disabled={isSaving || isPomodoroSaveDisabled(draft)}
              onClick={onSave}
            >
              {isSaving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>

        <div className="pomodoro-editor-grid">
          <label className="focus-control">
            <span>Task</span>
            <select
              aria-label="Task"
              className="field select-field"
              value={draft.selectedTaskId ?? 'none'}
              onChange={(event) => {
                onChange({
                  ...draft,
                  selectedTaskId: event.target.value === 'none' ? null : event.target.value
                });
              }}
            >
              <option value="none">No specific task</option>
              {tasks.map((task) => (
                <option
                  key={task.id}
                  value={task.id}
                >
                  {task.title}
                </option>
              ))}
            </select>
          </label>

          <label className="focus-control">
            <span>Focus area</span>
            <select
              aria-label="Focus area"
              className="field select-field"
              value={draft.selectedFocusAreaId ?? 'auto'}
              onChange={(event) => {
                onChange({
                  ...draft,
                  selectedFocusAreaId: event.target.value === 'auto' ? null : event.target.value
                });
              }}
            >
              <option value="auto">Use the linked task area</option>
              {focusAreas.map((focusArea) => (
                <option
                  key={focusArea.id}
                  value={focusArea.id}
                >
                  {focusArea.title}
                </option>
              ))}
            </select>
          </label>

          <label className="focus-control">
            <span>Planned minutes</span>
            <select
              aria-label="Planned minutes"
              className="field select-field"
              value={String(draft.plannedMinutes)}
              onChange={(event) => {
                onChange({
                  ...draft,
                  plannedMinutes: Number(event.target.value)
                });
              }}
            >
              {createMinuteOptions(5, 120).map((minutes) => (
                <option
                  key={minutes}
                  value={minutes}
                >
                  {minutes} min
                </option>
              ))}
            </select>
          </label>

          <label className="focus-control">
            <span>Break minutes</span>
            <select
              aria-label="Break minutes"
              className="field select-field"
              value={String(draft.breakMinutes)}
              onChange={(event) => {
                onChange({
                  ...draft,
                  breakMinutes: Number(event.target.value)
                });
              }}
            >
              {createMinuteOptions(0, 30).map((minutes) => (
                <option
                  key={minutes}
                  value={minutes}
                >
                  {minutes} min
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="focus-editor-section">
          <h3>Notes</h3>
          <p className="muted-copy">
            Optional. Capture enough context to re-enter the block quickly, not to manage the whole task from here.
          </p>
          <textarea
            aria-label="Notes"
            className="journal-field"
            value={draft.notes}
            onChange={(event) => {
              onChange({
                ...draft,
                notes: event.target.value
              });
            }}
          />
        </label>
      </div>
    </div>
  );
}

function InlineMeta({ label, value }: { label: string; value: string }) {
  return (
    <span className="focus-inline-meta">
      <strong>{label}</strong>
      <span>{value}</span>
    </span>
  );
}

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="stat-chip">
      <strong>{label}</strong>
      <span>{value}</span>
    </span>
  );
}

async function fetchPomodoroData(): Promise<{
  sessions: PomodoroSessionContract[];
  tasks: TaskItemContract[];
  focusAreas: FocusAreaContract[];
}> {
  const [sessions, tasks, focusAreas] = await Promise.all([
    window.ducktivity.pomodoro.list(),
    window.ducktivity.tasks.list(),
    window.ducktivity.focusAreas.list()
  ]);

  return {
    sessions,
    tasks,
    focusAreas
  };
}

async function refreshData(
  setSessions: (sessions: PomodoroSessionContract[]) => void,
  setTasks: (tasks: TaskItemContract[]) => void,
  setFocusAreas: (focusAreas: FocusAreaContract[]) => void,
  setError: (message: string | null) => void
): Promise<void> {
  const result = await fetchPomodoroData();
  setSessions(result.sessions);
  setTasks(result.tasks.sort(taskPlanningSort));
  setFocusAreas(result.focusAreas);
  setError(null);
}

function createMinuteOptions(min: number, max: number): number[] {
  const options: number[] = [];

  for (let minutes = min; minutes <= max; minutes += 5) {
    options.push(minutes);
  }

  return options;
}

function getSessionStartActionLabel(session: PomodoroSessionContract): string | null {
  if (session.state === 'Paused Work' || session.state === 'Paused Break') {
    return 'Resume';
  }

  if (session.state === 'Idle') {
    return 'Start';
  }

  if (session.state === 'Completed' || session.state === 'Cancelled') {
    return 'Restart';
  }

  return null;
}

function getFocusedMinutesToday(
  sessions: readonly PomodoroSessionContract[],
  now: Date
): number {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const threshold = startOfToday.toISOString();

  return Math.floor(
    sessions
      .filter((session) => (session.endedAt ?? session.startedAt ?? session.createdAt) >= threshold)
      .reduce((total, session) => total + session.workSecondsCompleted, 0) / 60
  );
}

function formatSessionDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(new Date(value));
}
