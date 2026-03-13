import type { TaskItem } from './models.js';
import type { FocusArea, FocusAreaStatus, FocusRole } from './models.js';

export const FOCUS_AREA_COLOR_OPTIONS = [
  '#34C759',
  '#FF9500',
  '#AF52DE',
  '#007AFF',
  '#FF2D55',
  '#5856D6',
  '#FFCC00'
] as const;

export const DEFAULT_FOCUS_AREA_COLOR = '#007AFF';

export type FocusAreaEditorInput = {
  title: string;
  subtitle: string;
  themeHex: string;
  priorityWeight: number;
  status: FocusAreaStatus;
  focusRole: FocusRole;
  longTermAims: string;
  supportPatterns: string;
  weeklyRhythmText: string;
  adaptabilityNotes: string;
};

export type FocusAreasRecommendation = {
  title: string;
  body: string;
  actionTitle: string | null;
  actionId: 'openTasks' | null;
};

const STATUS_SORT_RANK: Record<FocusAreaStatus, number> = {
  Active: 0,
  Paused: 1,
  Archived: 2
};

const ROLE_SORT_RANK: Record<FocusRole, number> = {
  Primary: 0,
  Secondary: 1,
  Supporting: 2
};

export function createDefaultFocusAreaEditorInput(): FocusAreaEditorInput {
  return {
    title: '',
    subtitle: '',
    themeHex: DEFAULT_FOCUS_AREA_COLOR,
    priorityWeight: 50,
    status: 'Active',
    focusRole: 'Primary',
    longTermAims: '',
    supportPatterns: '',
    weeklyRhythmText: '',
    adaptabilityNotes: ''
  };
}

export function createFocusAreaEditorInput(focusArea?: FocusArea | null): FocusAreaEditorInput {
  if (!focusArea) {
    return createDefaultFocusAreaEditorInput();
  }

  return {
    title: focusArea.title,
    subtitle: focusArea.subtitle,
    themeHex: focusArea.themeHex,
    priorityWeight: focusArea.priorityWeight,
    status: focusArea.status,
    focusRole: focusArea.focusRole,
    longTermAims: focusArea.longTermAims,
    supportPatterns: focusArea.supportPatterns,
    weeklyRhythmText: focusArea.weeklyRhythmText,
    adaptabilityNotes: focusArea.adaptabilityNotes
  };
}

export function isFocusAreaSaveDisabled(input: FocusAreaEditorInput): boolean {
  return input.title.trim().length === 0;
}

export function focusAreaNeedsSetup(focusArea: Pick<FocusArea, 'longTermAims' | 'weeklyRhythmText'>): boolean {
  return focusArea.longTermAims.trim().length === 0 || focusArea.weeklyRhythmText.trim().length === 0;
}

export function focusAreaPlanningSort(lhs: FocusArea, rhs: FocusArea): number {
  const statusDelta = STATUS_SORT_RANK[lhs.status] - STATUS_SORT_RANK[rhs.status];

  if (statusDelta !== 0) {
    return statusDelta;
  }

  if (lhs.priorityWeight !== rhs.priorityWeight) {
    return rhs.priorityWeight - lhs.priorityWeight;
  }

  const roleDelta = ROLE_SORT_RANK[lhs.focusRole] - ROLE_SORT_RANK[rhs.focusRole];

  if (roleDelta !== 0) {
    return roleDelta;
  }

  if (lhs.lastPrioritizedAt !== rhs.lastPrioritizedAt) {
    return rhs.lastPrioritizedAt.localeCompare(lhs.lastPrioritizedAt);
  }

  return lhs.title.localeCompare(rhs.title, undefined, { sensitivity: 'accent' });
}

export function orderFocusAreas(focusAreas: readonly FocusArea[]): FocusArea[] {
  return [...focusAreas].sort(focusAreaPlanningSort);
}

export function getFocusAreaOpenTasksCount(
  focusAreaId: string,
  tasks: readonly Pick<TaskItem, 'focusAreaId' | 'isCompleted'>[]
): number {
  return tasks.filter((task) => task.focusAreaId === focusAreaId && !task.isCompleted).length;
}

export function getFocusAreaCompletedTasksCount(
  focusAreaId: string,
  tasks: readonly Pick<TaskItem, 'focusAreaId' | 'isCompleted'>[]
): number {
  return tasks.filter((task) => task.focusAreaId === focusAreaId && task.isCompleted).length;
}

export function makeFocusAreasRecommendation(
  focusAreas: readonly FocusArea[]
): FocusAreasRecommendation {
  const activeAreas = focusAreas.filter((area) => area.status === 'Active');
  const needsSetupCount = activeAreas.filter(focusAreaNeedsSetup).length;
  const primaryCount = activeAreas.filter((area) => area.focusRole === 'Primary').length;

  if (activeAreas.length === 0) {
    return {
      title: 'Bring one life area into focus.',
      body: 'Start with a single active area that protects the part of life most likely to drift this week.',
      actionTitle: null,
      actionId: null
    };
  }

  if (activeAreas.length > 3) {
    return {
      title: 'Too many areas are active at once.',
      body: 'Promoting every area to active makes prioritization less trustworthy. Pause or archive one lower-value area.',
      actionTitle: null,
      actionId: null
    };
  }

  if (primaryCount === 0) {
    return {
      title: 'Choose one primary area.',
      body: 'A visible primary area gives tasks and timers a better default home than a flat list of equally important goals.',
      actionTitle: null,
      actionId: null
    };
  }

  if (needsSetupCount > 0) {
    return {
      title: 'Finish one active area’s scaffolding.',
      body: 'Add an aim or weekly rhythm to the loosest area so it stays easier to re-enter when energy is low.',
      actionTitle: 'Open tasks',
      actionId: 'openTasks'
    };
  }

  return {
    title: 'Priorities are readable.',
    body: 'The current stack is small enough to trust. Keep weight changes intentional and avoid making every area primary.',
    actionTitle: null,
    actionId: null
  };
}
