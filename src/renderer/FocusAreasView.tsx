import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  createDefaultFocusAreaEditorInput,
  createFocusAreaEditorInput,
  FOCUS_AREA_COLOR_OPTIONS,
  focusAreaNeedsSetup,
  getFocusAreaCompletedTasksCount,
  getFocusAreaOpenTasksCount,
  isFocusAreaSaveDisabled,
  makeFocusAreasRecommendation,
  orderFocusAreas,
  type FocusAreaEditorInput
} from '@shared/focusAreas';
import type { FocusAreaRecommendationContract } from '@shared/contracts/focusAreas';
import type { FocusAreaContract, TaskItemContract } from '@shared/contracts/models';
import { MyDuckRecommendationCard } from './MyDuckRecommendationCard';

const SELECTED_FOCUS_AREA_STORAGE_KEY = 'ducktivity:selectedFocusAreaId';

type FocusAreasViewProps = {
  createActionCounter: number;
  onOpenTasks: () => void;
};

type EditorState =
  | {
      mode: 'create';
      draft: FocusAreaEditorInput;
    }
  | {
      mode: 'edit';
      focusAreaId: string;
      draft: FocusAreaEditorInput;
    };

type MutationKind =
  | 'create'
  | 'update'
  | 'raise'
  | 'lower'
  | 'status'
  | 'role'
  | 'delete'
  | null;

const TASK_PRIORITY_RANK: Record<TaskItemContract['priority'], number> = {
  High: 0,
  Medium: 1,
  Low: 2
};

export function FocusAreasView({ createActionCounter, onOpenTasks }: FocusAreasViewProps) {
  const [focusAreas, setFocusAreas] = useState<FocusAreaContract[]>([]);
  const [tasks, setTasks] = useState<TaskItemContract[]>([]);
  const [recommendation, setRecommendation] = useState<FocusAreaRecommendationContract>(
    makeFocusAreasRecommendation([])
  );
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null);
  const [editorState, setEditorState] = useState<EditorState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [mutationKind, setMutationKind] = useState<MutationKind>(null);
  const createActionCounterRef = useRef(createActionCounter);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const nextSelectedAreaId = getStoredSelectedFocusAreaId();
        const result = await fetchFocusAreaData();

        if (cancelled) {
          return;
        }

        setFocusAreas(result.focusAreas);
        setTasks(result.tasks);
        setRecommendation(result.recommendation);
        setSelectedAreaId(resolveSelectedAreaId(nextSelectedAreaId, result.focusAreas));
        setError(null);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : 'Failed to load focus areas.');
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
        draft: createDefaultFocusAreaEditorInput()
      });
    }

    createActionCounterRef.current = createActionCounter;
  }, [createActionCounter]);

  useEffect(() => {
    persistSelectedFocusAreaId(selectedAreaId);
  }, [selectedAreaId]);

  const orderedFocusAreas = orderFocusAreas(focusAreas);
  const selectedArea = orderedFocusAreas.find((area) => area.id === selectedAreaId) ?? null;
  const activeAreasCount = orderedFocusAreas.filter((area) => area.status === 'Active').length;
  const primaryAreasCount = orderedFocusAreas.filter(
    (area) => area.status === 'Active' && area.focusRole === 'Primary'
  ).length;
  const areasNeedingSetupCount = orderedFocusAreas.filter(focusAreaNeedsSetup).length;
  const openTasks = selectedArea
    ? orderTasksForFocusArea(selectedArea.id, tasks).filter((task) => !task.isCompleted)
    : [];
  const completedTasksCount = selectedArea
    ? getFocusAreaCompletedTasksCount(selectedArea.id, tasks)
    : 0;

  async function refreshData(preferredSelectedAreaId?: string | null): Promise<void> {
    const result = await fetchFocusAreaData();

    setFocusAreas(result.focusAreas);
    setTasks(result.tasks);
    setRecommendation(result.recommendation);
    setSelectedAreaId((currentSelectedAreaId) =>
      resolveSelectedAreaId(preferredSelectedAreaId ?? currentSelectedAreaId, result.focusAreas)
    );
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
      setError(
        mutationError instanceof Error ? mutationError.message : 'Focus area action failed.'
      );
    } finally {
      setMutationKind(null);
    }
  }

  async function saveEditor(): Promise<void> {
    if (!editorState || isFocusAreaSaveDisabled(editorState.draft)) {
      return;
    }

    await withMutation(editorState.mode === 'create' ? 'create' : 'update', async () => {
      if (editorState.mode === 'create') {
        const created = await window.ducktivity.focusAreas.create(editorState.draft);
        setEditorState(null);
        await refreshData(created.id);
        return;
      }

      const updated = await window.ducktivity.focusAreas.update(
        editorState.focusAreaId,
        editorState.draft
      );
      setEditorState(null);
      await refreshData(updated.id);
    });
  }

  async function adjustPriority(delta: number): Promise<void> {
    if (!selectedArea) {
      return;
    }

    await withMutation(delta > 0 ? 'raise' : 'lower', async () => {
      const updated = await window.ducktivity.focusAreas.adjustPriority(selectedArea.id, delta);
      await refreshData(updated.id);
    });
  }

  async function changeStatus(event: ChangeEvent<HTMLSelectElement>): Promise<void> {
    if (!selectedArea) {
      return;
    }

    await withMutation('status', async () => {
      const updated = await window.ducktivity.focusAreas.setStatus(
        selectedArea.id,
        event.target.value as FocusAreaContract['status']
      );
      await refreshData(updated.id);
    });
  }

  async function changeRole(event: ChangeEvent<HTMLSelectElement>): Promise<void> {
    if (!selectedArea) {
      return;
    }

    await withMutation('role', async () => {
      const updated = await window.ducktivity.focusAreas.setRole(
        selectedArea.id,
        event.target.value as FocusAreaContract['focusRole']
      );
      await refreshData(updated.id);
    });
  }

  async function deleteSelectedArea(): Promise<void> {
    if (!selectedArea) {
      return;
    }

    const fallbackSelection = orderedFocusAreas.find((area) => area.id !== selectedArea.id)?.id ?? null;

    await withMutation('delete', async () => {
      await window.ducktivity.focusAreas.delete(selectedArea.id);
      await refreshData(fallbackSelection);
    });
  }

  if (isLoading) {
    return (
      <section className="preview-card focus-areas-shell-card">
        <h2>Loading focus areas…</h2>
        <p>The renderer is waiting for the local store to return the ranked focus-area list.</p>
      </section>
    );
  }

  return (
    <div className="section-stack">
      <RecommendationCard
        recommendation={recommendation}
        onOpenTasks={onOpenTasks}
      />

      {orderedFocusAreas.length === 0 ? (
        <section className="preview-card focus-empty-card">
          <h2>No focus areas yet</h2>
          <p>
            Start with one area that needs the most protection this week. Keep the title plain, the aim
            short, and the rhythm gentle.
          </p>
          <button
            type="button"
            className="secondary-action"
            onClick={() => {
              setEditorState({
                mode: 'create',
                draft: createDefaultFocusAreaEditorInput()
              });
            }}
          >
            Create your first area
          </button>
        </section>
      ) : (
        <div className="focus-layout">
          <section className="preview-card focus-list-panel">
            <div className="focus-list-header">
              <div>
                <h2>All areas</h2>
                <p>Rank what matters. Keep the stack small enough to trust.</p>
              </div>
              <button
                type="button"
                className="secondary-action"
                onClick={() => {
                  setEditorState({
                    mode: 'create',
                    draft: createDefaultFocusAreaEditorInput()
                  });
                }}
              >
                New area
              </button>
            </div>

            <div className="stat-row">
              <StatChip label="Active" value={String(activeAreasCount)} />
              <StatChip label="Primary" value={String(primaryAreasCount)} />
              <StatChip label="Needs setup" value={String(areasNeedingSetupCount)} />
            </div>

            <div
              aria-label="Focus area list"
              className="focus-list"
            >
              {orderedFocusAreas.map((area, index) => (
                <button
                  key={area.id}
                  type="button"
                  className={`focus-list-item${selectedAreaId === area.id ? ' is-selected' : ''}`}
                  data-testid={`focus-area-row-${area.id}`}
                  onClick={() => {
                    setSelectedAreaId(area.id);
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="focus-dot"
                    style={{ backgroundColor: area.themeHex }}
                  />
                  <div className="focus-list-content">
                    <div className="focus-list-title-row">
                      <div>
                        <div className="focus-list-title">{area.title}</div>
                        <div className="focus-list-subtitle">
                          {area.subtitle.trim() || 'Add a short summary for this area.'}
                        </div>
                      </div>
                      <InlineMeta
                        label="Rank"
                        value={String(index + 1)}
                      />
                    </div>

                    <div className="focus-metadata">
                      <InlineMeta
                        label="Weight"
                        value={String(area.priorityWeight)}
                      />
                      <InlineMeta
                        label="Role"
                        value={area.focusRole}
                      />
                      {area.status !== 'Active' ? (
                        <InlineMeta
                          label="State"
                          value={area.status}
                        />
                      ) : null}
                      {focusAreaNeedsSetup(area) ? (
                        <InlineMeta
                          label="Setup"
                          value="Needed"
                        />
                      ) : null}
                      <InlineMeta
                        label="Open"
                        value={String(getFocusAreaOpenTasksCount(area.id, tasks))}
                      />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="preview-card focus-detail-panel">
            {selectedArea ? (
              <>
                <div className="focus-detail-header">
                    <div>
                      <span className="section-eyebrow">Selected area</span>
                    <h2 data-testid="focus-detail-title">{selectedArea.title}</h2>
                    <p>
                      {selectedArea.subtitle.trim() ||
                        'Use this area to hold the why, rhythm, and tasks for one part of life.'}
                    </p>
                  </div>
                  <div className="focus-detail-actions">
                    <button
                      type="button"
                      className="secondary-action"
                      onClick={() => {
                        setEditorState({
                          mode: 'edit',
                          focusAreaId: selectedArea.id,
                          draft: createFocusAreaEditorInput(selectedArea)
                        });
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="secondary-action"
                      disabled={mutationKind !== null}
                      onClick={() => {
                        void adjustPriority(5);
                      }}
                    >
                      Raise priority
                    </button>
                    <button
                      type="button"
                      className="secondary-action"
                      disabled={mutationKind !== null}
                      onClick={() => {
                        void adjustPriority(-5);
                      }}
                    >
                      Lower priority
                    </button>
                    <button
                      type="button"
                      className="secondary-action destructive-action"
                      disabled={mutationKind !== null}
                      onClick={() => {
                        void deleteSelectedArea();
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="stat-row">
                  <StatChip
                    label="Open tasks"
                    value={String(openTasks.length)}
                  />
                  <StatChip
                    label="Priority"
                    value={String(selectedArea.priorityWeight)}
                    testId="focus-detail-priority"
                  />
                  <StatChip
                    label="Role"
                    value={selectedArea.focusRole}
                  />
                  <StatChip
                    label="State"
                    value={selectedArea.status}
                  />
                  <StatChip
                    label="Setup"
                    value={focusAreaNeedsSetup(selectedArea) ? 'Needed' : 'Ready'}
                  />
                </div>

                <div className="focus-detail-controls">
                  <label className="focus-control">
                    <span>Role</span>
                    <select
                      aria-label="Focus area role"
                      className="field select-field"
                      value={selectedArea.focusRole}
                      onChange={(event) => {
                        void changeRole(event);
                      }}
                    >
                      {['Primary', 'Secondary', 'Supporting'].map((role) => (
                        <option
                          key={role}
                          value={role}
                        >
                          {role}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="focus-control">
                    <span>State</span>
                    <select
                      aria-label="Focus area state"
                      className="field select-field"
                      value={selectedArea.status}
                      onChange={(event) => {
                        void changeStatus(event);
                      }}
                    >
                      {['Active', 'Paused', 'Archived'].map((status) => (
                        <option
                          key={status}
                          value={status}
                        >
                          {status}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="focus-copy-panel">
                  <h3>Planning order</h3>
                  <p>
                    Higher weights rise first. Primary areas should be the few parts of life that most
                    need protection right now.
                  </p>
                </div>

                <DetailSection
                  title="Long-term aim"
                  body={
                    selectedArea.longTermAims.trim() ||
                    'Write one short sentence that explains what this area protects.'
                  }
                  isPlaceholder={selectedArea.longTermAims.trim().length === 0}
                />

                <DetailSection
                  title="Weekly rhythm"
                  body={
                    selectedArea.weeklyRhythmText.trim() ||
                    'Add when or how often this area usually gets attention.'
                  }
                  isPlaceholder={selectedArea.weeklyRhythmText.trim().length === 0}
                />

                <DetailSection
                  title="Support patterns"
                  body={
                    selectedArea.supportPatterns.trim() ||
                    'List cues, rituals, or conditions that help you re-enter this area.'
                  }
                  isPlaceholder={selectedArea.supportPatterns.trim().length === 0}
                />

                <DetailSection
                  title="Adaptability notes"
                  body={
                    selectedArea.adaptabilityNotes.trim() ||
                    'Describe how this area can shrink or pause without disappearing.'
                  }
                  isPlaceholder={selectedArea.adaptabilityNotes.trim().length === 0}
                />

                <section className="focus-linked-tasks">
                  <div className="focus-linked-header">
                    <h3>Linked tasks</h3>
                    <button
                      type="button"
                      className="secondary-action"
                      onClick={onOpenTasks}
                    >
                      Open tasks
                    </button>
                  </div>

                  {openTasks.length === 0 && completedTasksCount === 0 ? (
                    <p className="muted-copy">
                      No tasks linked yet. Use the tasks view when you want action tied directly to this
                      area.
                    </p>
                  ) : (
                    <div className="focus-linked-list">
                      {openTasks.slice(0, 5).map((task) => (
                        <div
                          key={task.id}
                          className="focus-linked-row"
                        >
                          <span aria-hidden="true">○</span>
                          <span>{task.title}</span>
                        </div>
                      ))}

                      {completedTasksCount > 0 ? (
                        <div className="focus-linked-done">
                          Done: {completedTasksCount}
                        </div>
                      ) : null}
                    </div>
                  )}
                </section>
              </>
            ) : (
              <div className="focus-empty-selection">
                <h2>Select a focus area</h2>
                <p>Choose an area on the left to review the aim, rhythm, and linked tasks.</p>
              </div>
            )}
          </section>
        </div>
      )}

      {error ? <div className="diagnostics-message is-error">{error}</div> : null}

      {editorState ? (
        <FocusAreaEditorModal
          draft={editorState.draft}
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
    </div>
  );
}

function RecommendationCard({
  recommendation,
  onOpenTasks
}: {
  recommendation: FocusAreaRecommendationContract;
  onOpenTasks: () => void;
}) {
  return (
    <MyDuckRecommendationCard
      section="focusAreas"
      eyebrow="Focus guidance"
      className="focus-recommendation-card"
      localRecommendation={recommendation}
      onAction={recommendation.actionId === 'openTasks' ? onOpenTasks : undefined}
    />
  );
}

function FocusAreaEditorModal({
  mode,
  draft,
  isSaving,
  onChange,
  onClose,
  onSave
}: {
  mode: 'create' | 'edit';
  draft: FocusAreaEditorInput;
  isSaving: boolean;
  onChange: (draft: FocusAreaEditorInput) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <div
      aria-modal="true"
      className="modal-backdrop"
      role="dialog"
    >
      <div className="modal-panel focus-editor-modal">
        <div className="focus-detail-header">
          <div>
            <span className="section-eyebrow">{mode === 'create' ? 'New area' : 'Edit area'}</span>
            <h2>{mode === 'create' ? 'New focus area' : 'Edit focus area'}</h2>
            <p>
              Keep the area short, plain, and easy to re-enter. The aim and weekly rhythm are the
              minimum useful structure.
            </p>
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
              disabled={isSaving || isFocusAreaSaveDisabled(draft)}
              onClick={onSave}
            >
              {isSaving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>

        <div className="focus-editor-grid">
          <label className="focus-control">
            <span>Title</span>
            <input
              aria-label="Title"
              className="field"
              value={draft.title}
              onChange={(event) => {
                onChange({ ...draft, title: event.target.value });
              }}
              placeholder="Work, health, home, learning..."
            />
          </label>

          <label className="focus-control">
            <span>Subtitle</span>
            <input
              aria-label="Subtitle"
              className="field"
              value={draft.subtitle}
              onChange={(event) => {
                onChange({ ...draft, subtitle: event.target.value });
              }}
              placeholder="One short line that makes the scope obvious"
            />
          </label>
        </div>

        <div className="focus-editor-grid">
          <label className="focus-control">
            <span>Priority weight</span>
            <input
              aria-label="Priority weight"
              className="range-field"
              max={100}
              min={0}
              step={5}
              type="range"
              value={draft.priorityWeight}
              onChange={(event) => {
                onChange({ ...draft, priorityWeight: Number(event.target.value) });
              }}
            />
            <div className="muted-copy">Weight: {draft.priorityWeight}</div>
          </label>

          <label className="focus-control">
            <span>Role</span>
            <select
              aria-label="Role"
              className="field select-field"
              value={draft.focusRole}
              onChange={(event) => {
                onChange({
                  ...draft,
                  focusRole: event.target.value as FocusAreaEditorInput['focusRole']
                });
              }}
            >
              {['Primary', 'Secondary', 'Supporting'].map((role) => (
                <option
                  key={role}
                  value={role}
                >
                  {role}
                </option>
              ))}
            </select>
          </label>

          <label className="focus-control">
            <span>State</span>
            <select
              aria-label="State"
              className="field select-field"
              value={draft.status}
              onChange={(event) => {
                onChange({
                  ...draft,
                  status: event.target.value as FocusAreaEditorInput['status']
                });
              }}
            >
              {['Active', 'Paused', 'Archived'].map((status) => (
                <option
                  key={status}
                  value={status}
                >
                  {status}
                </option>
              ))}
            </select>
          </label>
        </div>

        <section className="focus-editor-section">
          <h3>Theme</h3>
          <p className="muted-copy">Use color as a quiet cue, not a category system.</p>
          <div className="focus-color-grid">
            {FOCUS_AREA_COLOR_OPTIONS.map((hex) => (
              <button
                key={hex}
                aria-label={`Color ${hex}`}
                className={`focus-color-option${draft.themeHex === hex ? ' is-selected' : ''}`}
                type="button"
                onClick={() => {
                  onChange({ ...draft, themeHex: hex });
                }}
              >
                <span
                  className="focus-color-swatch"
                  style={{ backgroundColor: hex }}
                />
              </button>
            ))}
          </div>
        </section>

        <div className="focus-editor-copy-grid">
          <EditorSection
            label="Long-term aim"
            prompt="What does this area protect over time?"
            value={draft.longTermAims}
            onChange={(value) => {
              onChange({ ...draft, longTermAims: value });
            }}
          />
          <EditorSection
            label="Weekly rhythm"
            prompt="How often or when does this area usually get attention?"
            value={draft.weeklyRhythmText}
            onChange={(value) => {
              onChange({ ...draft, weeklyRhythmText: value });
            }}
          />
          <EditorSection
            label="Support patterns"
            prompt="What conditions, rituals, or cues help you come back to this area?"
            value={draft.supportPatterns}
            onChange={(value) => {
              onChange({ ...draft, supportPatterns: value });
            }}
          />
          <EditorSection
            label="Adaptability notes"
            prompt="How can this area shrink, pause, or recover without feeling dropped?"
            value={draft.adaptabilityNotes}
            onChange={(value) => {
              onChange({ ...draft, adaptabilityNotes: value });
            }}
          />
        </div>
      </div>
    </div>
  );
}

function EditorSection({
  label,
  prompt,
  value,
  onChange
}: {
  label: string;
  prompt: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="focus-editor-section">
      <h3>{label}</h3>
      <p className="muted-copy">{prompt}</p>
      <textarea
        aria-label={label}
        className="journal-field"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </label>
  );
}

function DetailSection({
  title,
  body,
  isPlaceholder
}: {
  title: string;
  body: string;
  isPlaceholder?: boolean;
}) {
  return (
    <section className="focus-detail-section">
      <h3>{title}</h3>
      <p className={isPlaceholder ? 'muted-copy' : undefined}>{body}</p>
    </section>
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

function StatChip({
  label,
  value,
  testId
}: {
  label: string;
  value: string;
  testId?: string;
}) {
  return (
    <span
      className="stat-chip"
      data-testid={testId}
    >
      <strong>{label}</strong>
      <span>{value}</span>
    </span>
  );
}

async function fetchFocusAreaData(): Promise<{
  focusAreas: FocusAreaContract[];
  tasks: TaskItemContract[];
  recommendation: FocusAreaRecommendationContract;
}> {
  const [focusAreas, tasks, recommendation] = await Promise.all([
    window.ducktivity.focusAreas.list(),
    window.ducktivity.tasks.list(),
    window.ducktivity.focusAreas.getRecommendation()
  ]);

  return {
    focusAreas,
    tasks,
    recommendation
  };
}

function resolveSelectedAreaId(
  preferredSelectedAreaId: string | null,
  focusAreas: readonly FocusAreaContract[]
): string | null {
  if (preferredSelectedAreaId && focusAreas.some((area) => area.id === preferredSelectedAreaId)) {
    return preferredSelectedAreaId;
  }

  return focusAreas[0]?.id ?? null;
}

function getStoredSelectedFocusAreaId(): string | null {
  return window.localStorage.getItem(SELECTED_FOCUS_AREA_STORAGE_KEY);
}

function persistSelectedFocusAreaId(selectedAreaId: string | null): void {
  if (selectedAreaId) {
    window.localStorage.setItem(SELECTED_FOCUS_AREA_STORAGE_KEY, selectedAreaId);
    return;
  }

  window.localStorage.removeItem(SELECTED_FOCUS_AREA_STORAGE_KEY);
}

function orderTasksForFocusArea(
  focusAreaId: string,
  tasks: readonly TaskItemContract[]
): TaskItemContract[] {
  return tasks
    .filter((task) => task.focusAreaId === focusAreaId)
    .sort((lhs, rhs) => {
      if (lhs.isCompleted !== rhs.isCompleted) {
        return lhs.isCompleted ? 1 : -1;
      }

      if (lhs.targetDate && rhs.targetDate && lhs.targetDate !== rhs.targetDate) {
        return lhs.targetDate.localeCompare(rhs.targetDate);
      }

      if (lhs.targetDate && !rhs.targetDate) {
        return -1;
      }

      if (!lhs.targetDate && rhs.targetDate) {
        return 1;
      }

      if (TASK_PRIORITY_RANK[lhs.priority] !== TASK_PRIORITY_RANK[rhs.priority]) {
        return TASK_PRIORITY_RANK[lhs.priority] - TASK_PRIORITY_RANK[rhs.priority];
      }

      if (lhs.sortIndex !== rhs.sortIndex) {
        return lhs.sortIndex - rhs.sortIndex;
      }

      return lhs.title.localeCompare(rhs.title, undefined, { sensitivity: 'base' });
    });
}
