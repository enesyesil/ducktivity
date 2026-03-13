import type {
  FocusArea,
  JournalEntry,
  JournalKind,
  PomodoroSession,
  TaskItem
} from './models.js';
import { focusAreaNeedsSetup, orderFocusAreas } from './focusAreas.js';
import { getTotalFocusedMinutes, getPomodoroPhaseTitle } from './pomodoro.js';
import { getOpenTasks, taskCompletedSort, taskPlanningSort } from './tasks.js';

export const JOURNAL_FILTER_SCOPES = ['All', 'Notes', 'Daily', 'Weekly'] as const;
export type JournalFilterScope = (typeof JOURNAL_FILTER_SCOPES)[number];

export type JournalEditorInput = {
  title: string;
  entryDate: string;
  bodyMarkdown: string;
  kind: JournalKind;
  includeMood: boolean;
  moodScore: number;
  includeEnergy: boolean;
  energyScore: number;
  relatedTaskIds: string[];
  relatedFocusAreaIds: string[];
  relatedSessionIds: string[];
};

export type JournalRecommendation = {
  title: string;
  body: string;
  actionTitle: string | null;
  actionId: 'newJournalEntry' | 'generateDailyReflection' | null;
};

export type JournalGroup = {
  dayIso: string;
  label: string;
  items: JournalEntry[];
};

export function createDefaultJournalEditorInput(now: Date = new Date()): JournalEditorInput {
  return {
    title: '',
    entryDate: now.toISOString(),
    bodyMarkdown: '',
    kind: 'Note',
    includeMood: false,
    moodScore: 3,
    includeEnergy: false,
    energyScore: 3,
    relatedTaskIds: [],
    relatedFocusAreaIds: [],
    relatedSessionIds: []
  };
}

export function createJournalEditorInput(
  entry?: JournalEntry | null
): JournalEditorInput {
  if (!entry) {
    return createDefaultJournalEditorInput();
  }

  return {
    title: entry.title,
    entryDate: entry.entryDate,
    bodyMarkdown: entry.bodyMarkdown,
    kind: entry.kind,
    includeMood: entry.moodScore !== null,
    moodScore: entry.moodScore ?? 3,
    includeEnergy: entry.energyScore !== null,
    energyScore: entry.energyScore ?? 3,
    relatedTaskIds: [...entry.relatedTaskIds],
    relatedFocusAreaIds: [...entry.relatedFocusAreaIds],
    relatedSessionIds: [...entry.relatedSessionIds]
  };
}

export function normalizeJournalEditorInput(input: JournalEditorInput): JournalEditorInput {
  return {
    ...input,
    title: input.title.trim(),
    bodyMarkdown: input.bodyMarkdown.trim(),
    moodScore: clampScore(input.moodScore),
    energyScore: clampScore(input.energyScore),
    relatedTaskIds: [...new Set(input.relatedTaskIds)],
    relatedFocusAreaIds: [...new Set(input.relatedFocusAreaIds)],
    relatedSessionIds: [...new Set(input.relatedSessionIds)]
  };
}

export function makeJournalFallbackTitle(kind: JournalKind, entryDateIso: string): string {
  if (kind === 'Daily Reflection') {
    return `Daily Reflection - ${formatLongDate(entryDateIso)}`;
  }

  if (kind === 'Weekly Reflection') {
    return `Weekly Reflection - ${formatLongDate(entryDateIso)}`;
  }

  return 'Untitled entry';
}

export function makeJournalEntryFromInput(
  id: string,
  input: JournalEditorInput,
  createdAtIso: string,
  updatedAtIso: string,
  generatedByAI = false
): JournalEntry {
  const normalized = normalizeJournalEditorInput(input);

  return {
    id,
    entryDate: normalized.entryDate,
    createdAt: createdAtIso,
    updatedAt: updatedAtIso,
    title:
      normalized.title.length > 0
        ? normalized.title
        : makeJournalFallbackTitle(normalized.kind, normalized.entryDate),
    bodyMarkdown: normalized.bodyMarkdown,
    kind: normalized.kind,
    moodScore: normalized.includeMood ? normalized.moodScore : null,
    energyScore: normalized.includeEnergy ? normalized.energyScore : null,
    generatedByAI,
    relatedTaskIds: normalized.relatedTaskIds,
    relatedFocusAreaIds: normalized.relatedFocusAreaIds,
    relatedSessionIds: normalized.relatedSessionIds
  };
}

export function journalEntrySort(lhs: JournalEntry, rhs: JournalEntry): number {
  if (lhs.entryDate !== rhs.entryDate) {
    return rhs.entryDate.localeCompare(lhs.entryDate);
  }

  return rhs.createdAt.localeCompare(lhs.createdAt);
}

export function orderJournalEntries(entries: readonly JournalEntry[]): JournalEntry[] {
  return [...entries].sort(journalEntrySort);
}

export function filterJournalEntries(
  entries: readonly JournalEntry[],
  scope: JournalFilterScope,
  query: string
): JournalEntry[] {
  const normalizedQuery = query.trim().toLowerCase();

  return orderJournalEntries(entries).filter((entry) => {
    if (scope === 'Notes' && entry.kind !== 'Note') {
      return false;
    }

    if (scope === 'Daily' && entry.kind !== 'Daily Reflection') {
      return false;
    }

    if (scope === 'Weekly' && entry.kind !== 'Weekly Reflection') {
      return false;
    }

    if (normalizedQuery.length === 0) {
      return true;
    }

    return (
      entry.title.toLowerCase().includes(normalizedQuery) ||
      entry.bodyMarkdown.toLowerCase().includes(normalizedQuery)
    );
  });
}

export function groupJournalEntries(entries: readonly JournalEntry[]): JournalGroup[] {
  const groups = new Map<string, JournalEntry[]>();

  for (const entry of orderJournalEntries(entries)) {
    const dayIso = startOfDayIso(new Date(entry.entryDate));
    const existing = groups.get(dayIso);

    if (existing) {
      existing.push(entry);
    } else {
      groups.set(dayIso, [entry]);
    }
  }

  return [...groups.entries()]
    .map(([dayIso, items]) => ({
      dayIso,
      label: formatFullDate(dayIso),
      items
    }))
    .sort((lhs, rhs) => rhs.dayIso.localeCompare(lhs.dayIso));
}

export function makeJournalRecommendation({
  entries,
  tasks,
  focusAreas,
  sessions,
  now = new Date()
}: {
  entries: readonly JournalEntry[];
  tasks: readonly TaskItem[];
  focusAreas: readonly FocusArea[];
  sessions: readonly PomodoroSession[];
  now?: Date;
}): JournalRecommendation {
  const recentEntries = entries.filter(
    (entry) => entry.entryDate >= trailingWindowStartIso(3, now)
  );
  const recentCompletions = tasks.filter((task) => {
    if (!task.completedAt) {
      return false;
    }

    return task.completedAt >= trailingWindowStartIso(3, now);
  }).length;
  const recentFocusedMinutes = sessions
    .filter((session) => sessionAnchorIso(session) >= trailingWindowStartIso(3, now))
    .reduce((total, session) => total + Math.floor(focusedSeconds(session, now) / 60), 0);
  const activeAreas = focusAreas.filter((area) => area.status === 'Active');

  if (entries.length === 0) {
    return {
      title: 'Start with a short manual note.',
      body: 'Manual entries keep this section useful even when you do not want a generated reflection.',
      actionTitle: 'New entry',
      actionId: 'newJournalEntry'
    };
  }

  if (recentEntries.length === 0 && (recentCompletions > 0 || recentFocusedMinutes > 0)) {
    return {
      title: 'Turn recent activity into a reflection.',
      body: 'You have enough work history for a useful daily journal entry, and that reflection can stay editable after generation.',
      actionTitle: 'Daily reflection',
      actionId: 'generateDailyReflection'
    };
  }

  if (activeAreas.some(focusAreaNeedsSetup)) {
    return {
      title: 'Write one note about what is slipping.',
      body: 'A manual journal entry can capture friction around an area before you change its structure or weight.',
      actionTitle: 'New entry',
      actionId: 'newJournalEntry'
    };
  }

  return {
    title: 'The journal cadence is steady enough.',
    body: 'Keep entries short and specific so reviews stay grounded in what actually happened.',
    actionTitle: null,
    actionId: null
  };
}

export function generateJournalEntry({
  kind,
  referenceDate = new Date(),
  tasks,
  focusAreas,
  sessions
}: {
  kind: JournalKind;
  referenceDate?: Date;
  tasks: readonly TaskItem[];
  focusAreas: readonly FocusArea[];
  sessions: readonly PomodoroSession[];
}): Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'> {
  if (kind === 'Note') {
    return {
      entryDate: referenceDate.toISOString(),
      title: 'Untitled note',
      bodyMarkdown: '',
      kind: 'Note',
      moodScore: null,
      energyScore: null,
      generatedByAI: false,
      relatedTaskIds: [],
      relatedFocusAreaIds: [],
      relatedSessionIds: []
    };
  }

  if (kind === 'Daily Reflection') {
    return generateDailyReflection(referenceDate, tasks, focusAreas, sessions);
  }

  return generateWeeklyReflection(referenceDate, tasks, focusAreas, sessions);
}

export function buildSessionRelationLabel(session: PomodoroSession): string {
  return `${session.plannedMinutes}m ${getPomodoroPhaseTitle(session)}`;
}

function generateDailyReflection(
  referenceDate: Date,
  tasks: readonly TaskItem[],
  focusAreas: readonly FocusArea[],
  sessions: readonly PomodoroSession[]
): Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'> {
  const interval = dayInterval(referenceDate);
  const completedToday = tasks
    .filter((task) => task.completedAt && intervalContains(interval, task.completedAt))
    .sort(taskCompletedSort);
  const dueToday = tasks
    .filter((task) => task.targetDate && intervalContains(interval, task.targetDate))
    .sort(taskPlanningSort);
  const sessionsToday = sessions
    .filter((session) => intervalContains(interval, session.startedAt ?? session.createdAt))
    .sort((lhs, rhs) => (rhs.startedAt ?? rhs.createdAt).localeCompare(lhs.startedAt ?? lhs.createdAt));
  const activeAreas = orderFocusAreas(focusAreas).filter((area) => area.status === 'Active');
  const focusMinutes = getTotalFocusedMinutes(sessionsToday, referenceDate);
  const moodScore = clampScore(
    3 + Math.min(2, completedToday.length) - (dueToday.filter((task) => !task.isCompleted).length === 0 ? 0 : 1)
  );
  const energyScore = clampScore(2 + Math.min(3, Math.floor(focusMinutes / 25)));

  return {
    entryDate: referenceDate.toISOString(),
    title: `Daily Reflection - ${formatLongDate(referenceDate.toISOString())}`,
    bodyMarkdown: [
      '# Today',
      `- Date: ${formatLongDate(referenceDate.toISOString())}`,
      `- Completed tasks: ${completedToday.length}`,
      `- Focus minutes: ${focusMinutes}`,
      '',
      '## What moved',
      bulletList(
        completedToday.slice(0, 3).map((task) => task.title),
        'Nothing completed yet. Protect a smaller next step.'
      ),
      '',
      '## What still needs attention',
      bulletList(
        dueToday.filter((task) => !task.isCompleted).slice(0, 3).map((task) => task.title),
        'No task is due today. Keep the pace gentle.'
      ),
      '',
      '## Focus anchors',
      bulletList(
        activeAreas.slice(0, 3).map((area) => `${area.title} (${area.focusRole.toLowerCase()})`),
        'No active focus areas yet.'
      ),
      '',
      '## Tiny reset',
      '- Keep the next block concrete and short.',
      '- If energy is low, finish one task before expanding scope.'
    ].join('\n'),
    kind: 'Daily Reflection',
    moodScore,
    energyScore,
    generatedByAI: false,
    relatedTaskIds: uniqueIds([
      ...completedToday.slice(0, 3).map((task) => task.id),
      ...dueToday.filter((task) => !task.isCompleted).slice(0, 3).map((task) => task.id)
    ]),
    relatedFocusAreaIds: activeAreas.slice(0, 3).map((area) => area.id),
    relatedSessionIds: sessionsToday.slice(0, 3).map((session) => session.id)
  };
}

function generateWeeklyReflection(
  referenceDate: Date,
  tasks: readonly TaskItem[],
  focusAreas: readonly FocusArea[],
  sessions: readonly PomodoroSession[]
): Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'> {
  const interval = trailingInterval(referenceDate, 7);
  const completed = tasks
    .filter((task) => task.completedAt && intervalContains(interval, task.completedAt))
    .sort(taskCompletedSort);
  const openTasks = getOpenTasks(tasks);
  const sessionSlice = sessions
    .filter((session) => intervalContains(interval, session.startedAt ?? session.createdAt))
    .sort((lhs, rhs) => (rhs.startedAt ?? rhs.createdAt).localeCompare(lhs.startedAt ?? lhs.createdAt));
  const focusMinutes = getTotalFocusedMinutes(sessionSlice, referenceDate);
  const topAreas = orderFocusAreas(focusAreas).slice(0, 3);
  const moodScore = clampScore(3 + Math.min(2, Math.floor(completed.length / 2)));
  const energyScore = clampScore(2 + Math.min(3, Math.floor(focusMinutes / 90)));

  return {
    entryDate: referenceDate.toISOString(),
    title: `Weekly Reflection - ${formatLongDate(referenceDate.toISOString())}`,
    bodyMarkdown: [
      '# Weekly Reflection',
      `- Week ending: ${formatLongDate(referenceDate.toISOString())}`,
      `- Completed tasks: ${completed.length}`,
      `- Focus minutes: ${focusMinutes}`,
      '',
      '## Wins',
      bulletList(
        completed.slice(0, 5).map((task) => task.title),
        'Name one win, even if it was mostly staying steady.'
      ),
      '',
      '## Friction',
      bulletList(
        openTasks.slice(0, 5).map((task) => task.title),
        'There is no open backlog right now.'
      ),
      '',
      '## Focus balance',
      bulletList(
        topAreas.map((area) => `${area.title} - weight ${area.priorityWeight}`),
        'No ranked focus areas yet.'
      ),
      '',
      '## Next week',
      '- Protect one main focus area before adding side work.',
      '- Pick two concrete tasks to carry forward first.'
    ].join('\n'),
    kind: 'Weekly Reflection',
    moodScore,
    energyScore,
    generatedByAI: false,
    relatedTaskIds: uniqueIds([
      ...completed.slice(0, 5).map((task) => task.id),
      ...openTasks.slice(0, 3).map((task) => task.id)
    ]),
    relatedFocusAreaIds: topAreas.map((area) => area.id),
    relatedSessionIds: sessionSlice.slice(0, 5).map((session) => session.id)
  };
}

function intervalContains(interval: { startIso: string; endIso: string }, valueIso: string): boolean {
  return valueIso >= interval.startIso && valueIso < interval.endIso;
}

function dayInterval(referenceDate: Date): { startIso: string; endIso: string } {
  const start = startOfDayIso(referenceDate);
  const end = new Date(referenceDate);
  end.setHours(24, 0, 0, 0);

  return {
    startIso: start,
    endIso: end.toISOString()
  };
}

function trailingInterval(referenceDate: Date, days: number): { startIso: string; endIso: string } {
  const end = new Date(referenceDate);
  end.setHours(24, 0, 0, 0);
  const start = new Date(referenceDate);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - Math.max(0, days - 1));

  return {
    startIso: start.toISOString(),
    endIso: end.toISOString()
  };
}

function trailingWindowStartIso(days: number, now: Date): string {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return start.toISOString();
}

function sessionAnchorIso(session: Pick<PomodoroSession, 'endedAt' | 'startedAt' | 'createdAt'>): string {
  return session.endedAt ?? session.startedAt ?? session.createdAt;
}

function focusedSeconds(session: PomodoroSession, now: Date): number {
  let seconds = session.workSecondsCompleted;

  if (session.state === 'Running Work' && session.phaseStartedAt) {
    seconds += Math.max(0, Math.floor((now.getTime() - new Date(session.phaseStartedAt).getTime()) / 1000));
  }

  return Math.min(seconds, session.plannedMinutes * 60);
}

function bulletList(items: readonly string[], fallback: string): string {
  if (items.length === 0) {
    return `- ${fallback}`;
  }

  return items.map((item) => `- ${item}`).join('\n');
}

function clampScore(value: number): number {
  return Math.max(1, Math.min(5, Math.round(value)));
}

function uniqueIds(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

function startOfDayIso(date: Date): string {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy.toISOString();
}

function formatLongDate(isoDate: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(isoDate));
}

function formatFullDate(isoDate: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(isoDate));
}
