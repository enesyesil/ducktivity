import type { FocusArea, TaskItem, TaskPriority } from './models.js';

export const TASK_LIST_MODES = ['Ready', 'All', 'Done'] as const;
export type TaskListMode = (typeof TASK_LIST_MODES)[number];
export const TASK_DISPLAY_MODES = ['Day', 'Week', 'Month'] as const;
export type TaskDisplayMode = (typeof TASK_DISPLAY_MODES)[number];
export const TASK_STATUS_FILTERS = ['All', 'Open', 'Completed'] as const;
export type TaskStatusFilter = (typeof TASK_STATUS_FILTERS)[number];

export type TaskCalendarBucket = {
  id: string;
  dateIso: string;
  items: TaskItem[];
  isToday: boolean;
  isCurrentMonth: boolean;
};

export type TaskEditorInput = {
  title: string;
  notes: string;
  priority: TaskPriority;
  hasDueDate: boolean;
  targetDate: string;
  selectedFocusAreaId: string | null;
};

export type TaskSectionDescriptor = {
  id: string;
  title: string;
  note: string;
  items: TaskItem[];
};

export type TasksRecommendation = {
  title: string;
  body: string;
  actionTitle: string | null;
  actionId: 'newTask' | 'openFocusAreas' | 'openPomodoro' | null;
};

const TASK_PRIORITY_RANK: Record<TaskPriority, number> = {
  High: 0,
  Medium: 1,
  Low: 2
};

export function createDefaultTaskEditorInput(now: Date = new Date()): TaskEditorInput {
  return {
    title: '',
    notes: '',
    priority: 'Medium',
    hasDueDate: false,
    targetDate: startOfDayIso(now),
    selectedFocusAreaId: null
  };
}

export function createTaskEditorInput(task?: TaskItem | null, now: Date = new Date()): TaskEditorInput {
  if (!task) {
    return createDefaultTaskEditorInput(now);
  }

  return {
    title: task.title,
    notes: task.notes,
    priority: task.priority,
    hasDueDate: task.targetDate !== null,
    targetDate: task.targetDate ?? startOfDayIso(now),
    selectedFocusAreaId: task.focusAreaId
  };
}

export function isTaskEditorSaveDisabled(input: TaskEditorInput): boolean {
  return input.title.trim().length === 0;
}

export function normalizeTaskEditorInput(input: TaskEditorInput): TaskEditorInput {
  return {
    ...input,
    title: input.title.trim(),
    notes: input.notes.trim()
  };
}

export function taskPlanningSort(lhs: TaskItem, rhs: TaskItem): number {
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
}

export function taskCompletedSort(lhs: TaskItem, rhs: TaskItem): number {
  const leftDate = lhs.completedAt ?? lhs.createdAt;
  const rightDate = rhs.completedAt ?? rhs.createdAt;

  if (leftDate !== rightDate) {
    return rightDate.localeCompare(leftDate);
  }

  return lhs.title.localeCompare(rhs.title, undefined, { sensitivity: 'base' });
}

export function isTaskOverdue(task: Pick<TaskItem, 'isCompleted' | 'targetDate'>, now: Date = new Date()): boolean {
  if (task.isCompleted || !task.targetDate) {
    return false;
  }

  return task.targetDate < startOfDayIso(now);
}

export function getNextTaskSortIndex(tasks: readonly Pick<TaskItem, 'sortIndex'>[]): number {
  return Math.max(...tasks.map((task) => task.sortIndex), -1) + 1;
}

export function getFilteredTasks(
  tasks: readonly TaskItem[],
  selectedFocusAreaId: string | null
): TaskItem[] {
  if (!selectedFocusAreaId) {
    return [...tasks];
  }

  return tasks.filter((task) => task.focusAreaId === selectedFocusAreaId);
}

export function getOpenTasks(tasks: readonly TaskItem[]): TaskItem[] {
  return tasks.filter((task) => !task.isCompleted).sort(taskPlanningSort);
}

export function getCompletedTasks(tasks: readonly TaskItem[]): TaskItem[] {
  return tasks.filter((task) => task.isCompleted).sort(taskCompletedSort);
}

export function getUnlinkedOpenTasksCount(tasks: readonly TaskItem[]): number {
  return tasks.filter((task) => !task.isCompleted && task.focusAreaId === null).length;
}

export function getTaskSections(tasks: readonly TaskItem[], listMode: TaskListMode): TaskSectionDescriptor[] {
  const openTasks = getOpenTasks(tasks);
  const completedTasks = getCompletedTasks(tasks);

  if (listMode === 'Ready') {
    return openTasks.length === 0
      ? []
      : [
          {
            id: 'ready',
            title: 'Ready',
            note: `${openTasks.length} open task${openTasks.length === 1 ? '' : 's'}`,
            items: openTasks
          }
        ];
  }

  if (listMode === 'Done') {
    return completedTasks.length === 0
      ? []
      : [
          {
            id: 'done',
            title: 'Done',
            note: `${completedTasks.length} completed task${completedTasks.length === 1 ? '' : 's'}`,
            items: completedTasks
          }
        ];
  }

  return [
    {
      id: 'ready',
      title: 'Ready',
      note: `${openTasks.length} open task${openTasks.length === 1 ? '' : 's'}`,
      items: openTasks
    },
    {
      id: 'done',
      title: 'Done',
      note: `${completedTasks.length} completed task${completedTasks.length === 1 ? '' : 's'}`,
      items: completedTasks
    }
  ].filter((section) => section.items.length > 0);
}

export function getScheduledOpenTasks(tasks: readonly TaskItem[]): TaskItem[] {
  return getOpenTasks(tasks).filter((task) => task.targetDate !== null);
}

export function getUnscheduledOpenTasks(tasks: readonly TaskItem[]): TaskItem[] {
  return getOpenTasks(tasks).filter((task) => task.targetDate === null);
}

export function getTemporalUnscheduledTasks(
  tasks: readonly TaskItem[],
  statusFilter: TaskStatusFilter
): TaskItem[] {
  if (statusFilter === 'Completed') {
    return [];
  }

  return getUnscheduledOpenTasks(tasks);
}

export function buildTaskCalendarDay(
  tasks: readonly TaskItem[],
  anchorDate: Date,
  statusFilter: TaskStatusFilter = 'Open',
  now: Date = new Date()
): TaskCalendarBucket {
  const day = startOfLocalDay(anchorDate);
  const dayIso = day.toISOString();

  return {
    id: dayIso,
    dateIso: dayIso,
    items: getBucketItemsForDate(tasks, day, statusFilter),
    isToday: isSameLocalDay(day, now),
    isCurrentMonth: true
  };
}

export function buildTaskCalendarWeek(
  tasks: readonly TaskItem[],
  anchorDate: Date,
  statusFilter: TaskStatusFilter = 'Open',
  now: Date = new Date()
): TaskCalendarBucket[] {
  const weekStart = startOfWeek(anchorDate);

  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart, index);
    const dateIso = date.toISOString();

    return {
      id: dateIso,
      dateIso,
      items: getBucketItemsForDate(tasks, date, statusFilter),
      isToday: isSameLocalDay(date, now),
      isCurrentMonth: true
    };
  });
}

export function buildTaskCalendarMonth(
  tasks: readonly TaskItem[],
  anchorDate: Date,
  statusFilter: TaskStatusFilter = 'Open',
  now: Date = new Date()
): TaskCalendarBucket[] {
  const monthStart = startOfMonth(anchorDate);
  const gridStart = startOfWeek(monthStart);

  return Array.from({ length: 42 }, (_, index) => {
    const date = addDays(gridStart, index);
    const dateIso = date.toISOString();

    return {
      id: dateIso,
      dateIso,
      items: getBucketItemsForDate(tasks, date, statusFilter),
      isToday: isSameLocalDay(date, now),
      isCurrentMonth: date.getMonth() === monthStart.getMonth() && date.getFullYear() === monthStart.getFullYear()
    };
  });
}

export function makeTasksRecommendation({
  tasks,
  selectedFocusAreaId,
  hasActivePomodoro,
  now = new Date()
}: {
  tasks: readonly TaskItem[];
  selectedFocusAreaId: string | null;
  hasActivePomodoro: boolean;
  now?: Date;
}): TasksRecommendation {
  const openTasks = tasks.filter((task) => !task.isCompleted);
  const overdueCount = openTasks.filter((task) => isTaskOverdue(task, now)).length;
  const unlinkedCount = openTasks.filter((task) => task.focusAreaId === null).length;

  if (openTasks.length === 0) {
    return {
      title: 'Capture the next concrete step.',
      body: 'The task list is empty, which is a good chance to add only the next visible action instead of a full backlog.',
      actionTitle: 'New task',
      actionId: 'newTask'
    };
  }

  if (overdueCount > 0) {
    return {
      title: 'Reset the overdue queue first.',
      body: `${overdueCount} task${overdueCount === 1 ? '' : 's'} are overdue. Rewriting one into a smaller action will usually unlock the rest.`,
      actionTitle: null,
      actionId: null
    };
  }

  if (selectedFocusAreaId === null && unlinkedCount >= 3) {
    return {
      title: 'Too many tasks are floating loose.',
      body: 'Linking a few tasks to focus areas will make prioritization clearer without turning every task into taxonomy.',
      actionTitle: 'Open focus areas',
      actionId: 'openFocusAreas'
    };
  }

  if (!hasActivePomodoro) {
    return {
      title: 'Use the list as input for a timer.',
      body: 'Pick one open task and give it a short focus block before reorganizing the rest of the list.',
      actionTitle: 'Open pomodoro',
      actionId: 'openPomodoro'
    };
  }

  return {
    title: 'The task flow is healthy.',
    body: 'Keep the active list short and avoid linking or scheduling more than the next few items really need.',
    actionTitle: null,
    actionId: null
  };
}

export function findFocusAreaById(
  focusAreas: readonly FocusArea[],
  focusAreaId: string | null
): FocusArea | null {
  if (!focusAreaId) {
    return null;
  }

  return focusAreas.find((focusArea) => focusArea.id === focusAreaId) ?? null;
}

function startOfDayIso(date: Date): string {
  return startOfLocalDay(date).toISOString();
}

function getCompletedReferenceDate(task: Pick<TaskItem, 'completedAt' | 'createdAt'>): string {
  return task.completedAt ?? task.createdAt;
}

function getBucketItemsForDate(
  tasks: readonly TaskItem[],
  date: Date,
  statusFilter: TaskStatusFilter
): TaskItem[] {
  const openItems =
    statusFilter === 'Completed'
      ? []
      : getScheduledOpenTasks(tasks).filter((task) =>
          task.targetDate ? isSameLocalDay(new Date(task.targetDate), date) : false
        );
  const completedItems =
    statusFilter === 'Open'
      ? []
      : getCompletedTasks(tasks).filter((task) =>
          isSameLocalDay(new Date(getCompletedReferenceDate(task)), date)
        );

  if (statusFilter === 'Open') {
    return openItems;
  }

  if (statusFilter === 'Completed') {
    return completedItems;
  }

  return [...openItems, ...completedItems];
}

function startOfLocalDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);

  return copy;
}

function startOfWeek(date: Date): Date {
  const copy = startOfLocalDay(date);
  const dayOfWeek = copy.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  copy.setDate(copy.getDate() + mondayOffset);
  return copy;
}

function startOfMonth(date: Date): Date {
  const copy = startOfLocalDay(date);
  copy.setDate(1);
  return copy;
}

function addDays(date: Date, amount: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + amount);
  return copy;
}

function isSameLocalDay(lhs: Date, rhs: Date): boolean {
  return lhs.getFullYear() === rhs.getFullYear() && lhs.getMonth() === rhs.getMonth() && lhs.getDate() === rhs.getDate();
}
