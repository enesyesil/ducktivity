import { focusAreaNeedsSetup, getFocusAreaOpenTasksCount, orderFocusAreas } from './focusAreas.js';
import type {
  EntityCounts,
  FocusArea,
  JournalEntry,
  PomodoroSession,
  TaskItem
} from './models.js';
import { getPomodoroWorkSeconds } from './pomodoro.js';
import { getOpenTasks, isTaskOverdue } from './tasks.js';

export type HomeRecommendationActionId =
  | 'openTasks'
  | 'openFocusAreas'
  | 'openPomodoro'
  | 'openJournal'
  | 'openDocs'
  | null;

export type HomeRecommendation = {
  title: string;
  body: string;
  actionTitle: string | null;
  actionId: HomeRecommendationActionId;
};

export type HomeAnalyticsSnapshot = {
  openTasksCount: number;
  completedTasksCount: number;
  completedLast7Days: number;
  overdueTasksCount: number;
  activeFocusAreasCount: number;
  areasNeedingSetupCount: number;
  focusedMinutesLast7Days: number;
  journalEntriesLast7Days: number;
  journalStreakDays: number;
  completionRatePercent: number;
  moodAverage: number | null;
  energyAverage: number | null;
  statusTitle: string;
  statusBody: string;
};

export type HomeTaskPreview = {
  id: string;
  title: string;
  priority: TaskItem['priority'];
  targetDate: string | null;
  focusAreaTitle: string | null;
  focusAreaThemeHex: string | null;
  isOverdue: boolean;
};

export type HomeFocusAreaPreview = {
  id: string;
  title: string;
  subtitle: string;
  themeHex: string;
  priorityWeight: number;
  focusRole: FocusArea['focusRole'];
  openTasksCount: number;
  needsSetup: boolean;
};

export type HomeSignalTone = 'neutral' | 'positive' | 'warning';

export type HomeSignal = {
  id: 'taskPressure' | 'focusSetup' | 'reflection';
  title: string;
  body: string;
  tone: HomeSignalTone;
};

export type HomeSnapshot = {
  counts: EntityCounts;
  analytics: HomeAnalyticsSnapshot;
  recommendation: HomeRecommendation;
  nextUpTasks: HomeTaskPreview[];
  topFocusAreas: HomeFocusAreaPreview[];
  signals: HomeSignal[];
};

export function makeHomeSnapshot({
  tasks,
  focusAreas,
  sessions,
  journalEntries,
  counts = createCountsFromInputs({
    tasks,
    focusAreas,
    sessions,
    journalEntries
  }),
  now = new Date()
}: {
  tasks: readonly TaskItem[];
  focusAreas: readonly FocusArea[];
  sessions: readonly PomodoroSession[];
  journalEntries: readonly JournalEntry[];
  counts?: EntityCounts;
  now?: Date;
}): HomeSnapshot {
  const analytics = makeHomeAnalyticsSnapshot({
    tasks,
    focusAreas,
    sessions,
    journalEntries,
    now
  });

  return {
    counts,
    analytics,
    recommendation: makeHomeRecommendation(analytics),
    nextUpTasks: getHomeNextUpTasks(tasks, focusAreas, now),
    topFocusAreas: getHomeTopFocusAreas(focusAreas, tasks),
    signals: makeHomeSignals(analytics)
  };
}

export function makeHomeAnalyticsSnapshot({
  tasks,
  focusAreas,
  sessions,
  journalEntries,
  now = new Date()
}: {
  tasks: readonly TaskItem[];
  focusAreas: readonly FocusArea[];
  sessions: readonly PomodoroSession[];
  journalEntries: readonly JournalEntry[];
  now?: Date;
}): HomeAnalyticsSnapshot {
  const openTasks = tasks.filter((task) => !task.isCompleted);
  const completedTasks = tasks.filter((task) => task.isCompleted);
  const activeAreas = focusAreas.filter((area) => area.status === 'Active');
  const areasNeedingSetup = focusAreas.filter(focusAreaNeedsSetup);
  const windowStart = trailingWindowStartIso(7, now);
  const completedLast7Days = completedTasks.filter(
    (task) => task.completedAt !== null && task.completedAt >= windowStart
  ).length;
  const overdueTasksCount = openTasks.filter((task) => isTaskOverdue(task, now)).length;
  const focusedMinutesLast7Days = sessions
    .filter((session) => getSessionAnchor(session) >= windowStart)
    .reduce((total, session) => total + Math.floor(getPomodoroWorkSeconds(session, now) / 60), 0);
  const journalEntriesLast7Days = journalEntries.filter(
    (entry) => entry.entryDate >= windowStart
  ).length;
  const journalStreakDays = getJournalStreakDays(journalEntries, now);
  const completionRatePercent = getCompletionRatePercent(tasks, completedLast7Days, now);
  const moodAverage = getAverageJournalScore(journalEntries, now, 'moodScore');
  const energyAverage = getAverageJournalScore(journalEntries, now, 'energyScore');

  let statusTitle: string;
  let statusBody: string;

  if (overdueTasksCount > 0) {
    statusTitle = 'A few tasks are dragging behind.';
    statusBody = `${overdueTasksCount} overdue task${
      overdueTasksCount === 1 ? '' : 's'
    } need a smaller next step or a cleaner date.`;
  } else if (activeAreas.length > 3) {
    statusTitle = 'Your attention is spread thin.';
    statusBody = `${activeAreas.length} active focus areas is workable, but bringing that closer to three will make planning calmer.`;
  } else if (focusedMinutesLast7Days === 0 && openTasks.length > 0) {
    statusTitle = 'You have work queued but no recent focus blocks.';
    statusBody =
      'Start one short pomodoro from a real task so the planner becomes action instead of inventory.';
  } else if (completionRatePercent >= 55 && journalStreakDays >= 2) {
    statusTitle = 'Your rhythm looks steady.';
    statusBody =
      'You are closing tasks, checking in consistently, and keeping the system light enough to revisit.';
  } else if (openTasks.length === 0 && focusAreas.length > 0) {
    statusTitle = 'The surface is clear.';
    statusBody =
      'There are no open tasks right now, so this is a good moment to capture the next useful move without over-planning.';
  } else {
    statusTitle = 'The system is stable enough.';
    statusBody =
      'You have a usable mix of tasks, focus areas, and reflections. Tighten only the noisiest part instead of redesigning everything.';
  }

  return {
    openTasksCount: openTasks.length,
    completedTasksCount: completedTasks.length,
    completedLast7Days,
    overdueTasksCount,
    activeFocusAreasCount: activeAreas.length,
    areasNeedingSetupCount: areasNeedingSetup.length,
    focusedMinutesLast7Days,
    journalEntriesLast7Days,
    journalStreakDays,
    completionRatePercent,
    moodAverage,
    energyAverage,
    statusTitle,
    statusBody
  };
}

export function makeHomeRecommendation(
  snapshot: HomeAnalyticsSnapshot
): HomeRecommendation {
  if (snapshot.overdueTasksCount > 0) {
    return {
      title: 'Clear one overdue task before adding more.',
      body: 'Reducing the oldest open item will improve the rest of the planner more than capturing extra work right now.',
      actionTitle: 'Open tasks',
      actionId: 'openTasks'
    };
  }

  if (snapshot.activeFocusAreasCount > 3) {
    return {
      title: 'Re-rank your focus areas.',
      body: 'A smaller active stack makes everything else easier to trust, especially when attention is already split.',
      actionTitle: 'Open focus areas',
      actionId: 'openFocusAreas'
    };
  }

  if (snapshot.focusedMinutesLast7Days === 0 && snapshot.openTasksCount > 0) {
    return {
      title: 'Convert the task list into one focus block.',
      body: 'You already know what is open. A short timed session will make that list feel less abstract.',
      actionTitle: 'Open pomodoro',
      actionId: 'openPomodoro'
    };
  }

  if (snapshot.journalEntriesLast7Days === 0 && snapshot.completedLast7Days > 0) {
    return {
      title: 'Record one short reflection.',
      body: 'A quick journal entry will make it easier to notice what is actually working instead of only tracking output.',
      actionTitle: 'Open journal',
      actionId: 'openJournal'
    };
  }

  return {
    title: 'Keep the next step concrete.',
    body: 'The healthiest move right now is to keep work grounded in a small, visible task instead of widening the system.',
    actionTitle: 'Open tasks',
    actionId: 'openTasks'
  };
}

export function makeHomeSignals(
  snapshot: HomeAnalyticsSnapshot
): HomeSignal[] {
  return [
    {
      id: 'taskPressure',
      title:
        snapshot.overdueTasksCount === 0
          ? 'Task pressure is contained'
          : `${snapshot.overdueTasksCount} overdue task${
              snapshot.overdueTasksCount === 1 ? '' : 's'
            } need attention`,
      body:
        snapshot.overdueTasksCount === 0
          ? 'Nothing is overdue right now, which means task dates are still believable.'
          : 'Clear or rescope the oldest task first so the rest of the list becomes easier to trust.',
      tone: snapshot.overdueTasksCount === 0 ? 'positive' : 'warning'
    },
    {
      id: 'focusSetup',
      title:
        snapshot.areasNeedingSetupCount === 0
          ? 'Focus areas have enough structure'
          : `${snapshot.areasNeedingSetupCount} area${
              snapshot.areasNeedingSetupCount === 1 ? '' : 's'
            } still need setup`,
      body:
        snapshot.areasNeedingSetupCount === 0
          ? 'The active areas already have enough aim and rhythm text to stay re-enterable.'
          : 'The loosest area is usually the right place to add one aim or weekly rhythm next.',
      tone: snapshot.areasNeedingSetupCount === 0 ? 'positive' : 'warning'
    },
    {
      id: 'reflection',
      title:
        snapshot.journalEntriesLast7Days === 0 ? 'No recent reflection' : 'Reflection is present',
      body:
        snapshot.journalEntriesLast7Days === 0
          ? 'A short note or generated reflection would make the last week easier to learn from.'
          : `${snapshot.journalEntriesLast7Days} journal entr${
              snapshot.journalEntriesLast7Days === 1 ? 'y' : 'ies'
            } were added in the last 7 days.`,
      tone: snapshot.journalEntriesLast7Days === 0 ? 'neutral' : 'positive'
    }
  ];
}

export function getHomeNextUpTasks(
  tasks: readonly TaskItem[],
  focusAreas: readonly FocusArea[],
  now: Date = new Date()
): HomeTaskPreview[] {
  return getOpenTasks(tasks)
    .slice(0, 5)
    .map((task) => {
      const focusArea = focusAreas.find((area) => area.id === task.focusAreaId) ?? null;

      return {
        id: task.id,
        title: task.title,
        priority: task.priority,
        targetDate: task.targetDate,
        focusAreaTitle: focusArea?.title ?? null,
        focusAreaThemeHex: focusArea?.themeHex ?? null,
        isOverdue: isTaskOverdue(task, now)
      };
    });
}

export function getHomeTopFocusAreas(
  focusAreas: readonly FocusArea[],
  tasks: readonly TaskItem[]
): HomeFocusAreaPreview[] {
  return orderFocusAreas(focusAreas)
    .filter((area) => area.status === 'Active')
    .slice(0, 3)
    .map((area) => ({
      id: area.id,
      title: area.title,
      subtitle: area.subtitle,
      themeHex: area.themeHex,
      priorityWeight: area.priorityWeight,
      focusRole: area.focusRole,
      openTasksCount: getFocusAreaOpenTasksCount(area.id, tasks),
      needsSetup: focusAreaNeedsSetup(area)
    }));
}

function createCountsFromInputs({
  tasks,
  focusAreas,
  sessions,
  journalEntries
}: {
  tasks: readonly TaskItem[];
  focusAreas: readonly FocusArea[];
  sessions: readonly PomodoroSession[];
  journalEntries: readonly JournalEntry[];
}): EntityCounts {
  return {
    focusAreas: focusAreas.length,
    tasks: tasks.length,
    pomodoroSessions: sessions.length,
    journalEntries: journalEntries.length,
    documentPages: 0,
    providerConfigs: 0,
    myDuckMessages: 0
  };
}

function trailingWindowStartIso(days: number, now: Date): string {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  startOfToday.setDate(startOfToday.getDate() - (days - 1));
  return startOfToday.toISOString();
}

function getSessionAnchor(session: PomodoroSession): string {
  return session.endedAt ?? session.startedAt ?? session.createdAt;
}

function getCompletionRatePercent(
  tasks: readonly TaskItem[],
  completedLast7Days: number,
  now: Date
): number {
  const openTasksCount = tasks.filter((task) => !task.isCompleted).length;
  const recentCreatedCount = tasks.filter(
    (task) => task.createdAt >= trailingWindowStartIso(7, now)
  ).length;
  const denominator = Math.max(completedLast7Days + Math.max(openTasksCount, recentCreatedCount), 1);
  return Math.round((completedLast7Days / denominator) * 100);
}

function getJournalStreakDays(
  entries: readonly JournalEntry[],
  now: Date
): number {
  const days = new Set(entries.map((entry) => startOfDayIso(entry.entryDate)));
  const latest = [...days].sort((lhs, rhs) => rhs.localeCompare(lhs))[0];

  if (!latest) {
    return 0;
  }

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const latestDate = new Date(latest);
  const daysSinceLatest = Math.round((today.getTime() - latestDate.getTime()) / (1000 * 60 * 60 * 24));

  if (daysSinceLatest > 1) {
    return 0;
  }

  let streak = 0;
  let currentIso = latest;

  while (days.has(currentIso)) {
    streak += 1;
    const previous = new Date(currentIso);
    previous.setDate(previous.getDate() - 1);
    currentIso = previous.toISOString();
  }

  return streak;
}

function getAverageJournalScore(
  entries: readonly JournalEntry[],
  now: Date,
  key: 'moodScore' | 'energyScore'
): number | null {
  const windowStart = trailingWindowStartIso(14, now);
  const recentValues = entries
    .filter((entry) => entry.entryDate >= windowStart)
    .map((entry) => entry[key])
    .filter((value): value is number => value !== null);
  const source =
    recentValues.length > 0
      ? recentValues
      : entries.map((entry) => entry[key]).filter((value): value is number => value !== null);

  if (source.length === 0) {
    return null;
  }

  return source.reduce((total, value) => total + value, 0) / source.length;
}

function startOfDayIso(valueIso: string): string {
  const date = new Date(valueIso);
  date.setHours(0, 0, 0, 0);
  return date.toISOString();
}
