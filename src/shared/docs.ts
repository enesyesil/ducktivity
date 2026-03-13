import type {
  DocumentKind,
  DocumentPage,
  FocusArea,
  JournalEntry,
  PomodoroSession,
  TaskItem
} from './models.js';
import { orderFocusAreas } from './focusAreas.js';
import { getTotalFocusedMinutes, getPomodoroPhaseTitle } from './pomodoro.js';
import { orderJournalEntries } from './journal.js';
import { getOpenTasks, taskCompletedSort, taskPlanningSort } from './tasks.js';

export const DOCUMENT_FILTER_SCOPES = ['All', 'Notes', 'Generated'] as const;
export type DocumentFilterScope = (typeof DOCUMENT_FILTER_SCOPES)[number];

export type DocumentEditorInput = {
  title: string;
  bodyMarkdown: string;
  kind: DocumentKind;
  relatedTaskIds: string[];
  relatedFocusAreaIds: string[];
  relatedJournalEntryIds: string[];
  relatedSessionIds: string[];
};

export type DocsRecommendation = {
  title: string;
  body: string;
  actionTitle: string | null;
  actionId: 'newDocument' | 'generateWeeklyReview' | null;
};

export function createDefaultDocumentEditorInput(): DocumentEditorInput {
  return {
    title: '',
    bodyMarkdown: '',
    kind: 'Note',
    relatedTaskIds: [],
    relatedFocusAreaIds: [],
    relatedJournalEntryIds: [],
    relatedSessionIds: []
  };
}

export function createDocumentEditorInput(page?: DocumentPage | null): DocumentEditorInput {
  if (!page) {
    return createDefaultDocumentEditorInput();
  }

  return {
    title: page.title,
    bodyMarkdown: page.bodyMarkdown,
    kind: page.kind,
    relatedTaskIds: [...page.relatedTaskIds],
    relatedFocusAreaIds: [...page.relatedFocusAreaIds],
    relatedJournalEntryIds: [...page.relatedJournalEntryIds],
    relatedSessionIds: [...page.relatedSessionIds]
  };
}

export function normalizeDocumentEditorInput(input: DocumentEditorInput): DocumentEditorInput {
  return {
    ...input,
    title: input.title.trim(),
    bodyMarkdown: input.bodyMarkdown.trim(),
    relatedTaskIds: [...new Set(input.relatedTaskIds)],
    relatedFocusAreaIds: [...new Set(input.relatedFocusAreaIds)],
    relatedJournalEntryIds: [...new Set(input.relatedJournalEntryIds)],
    relatedSessionIds: [...new Set(input.relatedSessionIds)]
  };
}

export function makeDocumentFallbackTitle(kind: DocumentKind): string {
  return kind === 'Note' ? 'Untitled document' : kind;
}

export function makeDocumentPageFromInput(
  id: string,
  input: DocumentEditorInput,
  createdAtIso: string,
  updatedAtIso: string,
  generatedByAI = false
): DocumentPage {
  const normalized = normalizeDocumentEditorInput(input);

  return {
    id,
    createdAt: createdAtIso,
    updatedAt: updatedAtIso,
    title:
      normalized.title.length > 0 ? normalized.title : makeDocumentFallbackTitle(normalized.kind),
    bodyMarkdown: normalized.bodyMarkdown,
    kind: normalized.kind,
    generatedByAI,
    relatedTaskIds: normalized.relatedTaskIds,
    relatedFocusAreaIds: normalized.relatedFocusAreaIds,
    relatedJournalEntryIds: normalized.relatedJournalEntryIds,
    relatedSessionIds: normalized.relatedSessionIds
  };
}

export function documentPageSort(lhs: DocumentPage, rhs: DocumentPage): number {
  if (lhs.updatedAt !== rhs.updatedAt) {
    return rhs.updatedAt.localeCompare(lhs.updatedAt);
  }

  return rhs.createdAt.localeCompare(lhs.createdAt);
}

export function orderDocumentPages(pages: readonly DocumentPage[]): DocumentPage[] {
  return [...pages].sort(documentPageSort);
}

export function filterDocumentPages(
  pages: readonly DocumentPage[],
  scope: DocumentFilterScope,
  selectedKind: DocumentKind | null,
  query: string
): DocumentPage[] {
  const normalizedQuery = query.trim().toLowerCase();

  return orderDocumentPages(pages).filter((page) => {
    if (scope === 'Notes' && page.kind !== 'Note') {
      return false;
    }

    if (scope === 'Generated' && page.kind === 'Note') {
      return false;
    }

    if (selectedKind && page.kind !== selectedKind) {
      return false;
    }

    if (normalizedQuery.length === 0) {
      return true;
    }

    return (
      page.title.toLowerCase().includes(normalizedQuery) ||
      page.bodyMarkdown.toLowerCase().includes(normalizedQuery)
    );
  });
}

export function makeDocsRecommendation({
  pages,
  journalEntries,
  tasks,
  focusAreas,
  now = new Date()
}: {
  pages: readonly DocumentPage[];
  journalEntries: readonly JournalEntry[];
  tasks: readonly TaskItem[];
  focusAreas: readonly FocusArea[];
  now?: Date;
}): DocsRecommendation {
  const generatedPages = pages.filter((page) => page.kind !== 'Note');
  const completedLast7Days = tasks.filter(
    (task) => task.completedAt && task.completedAt >= trailingWindowStartIso(7, now)
  ).length;
  const recentJournalCount = journalEntries.filter(
    (entry) => entry.entryDate >= trailingWindowStartIso(7, now)
  ).length;
  const activeAreas = focusAreas.filter((area) => area.status === 'Active');

  if (pages.length === 0) {
    return {
      title: 'Create the first reference page.',
      body: 'A blank note is enough to make docs useful now, and generated reviews can layer on top once the archive starts growing.',
      actionTitle: 'New doc',
      actionId: 'newDocument'
    };
  }

  if (
    generatedPages.length === 0 &&
    (completedLast7Days > 0 || recentJournalCount > 0 || activeAreas.length > 0)
  ) {
    return {
      title: 'Generate one weekly review.',
      body: 'You already have enough source material for a structured document that ties tasks, reflections, and focus areas together.',
      actionTitle: 'Weekly review',
      actionId: 'generateWeeklyReview'
    };
  }

  return {
    title: 'The docs section is ready for synthesis.',
    body: 'Keep pages opinionated and specific so they support planning instead of turning into another dumping ground.',
    actionTitle: null,
    actionId: null
  };
}

export function generateDocumentPage({
  kind,
  referenceDate = new Date(),
  tasks,
  focusAreas,
  sessions,
  journalEntries
}: {
  kind: DocumentKind;
  referenceDate?: Date;
  tasks: readonly TaskItem[];
  focusAreas: readonly FocusArea[];
  sessions: readonly PomodoroSession[];
  journalEntries: readonly JournalEntry[];
}): Omit<DocumentPage, 'id' | 'createdAt' | 'updatedAt'> {
  switch (kind) {
    case 'Note':
      return {
        title: 'Untitled document',
        bodyMarkdown: '',
        kind: 'Note',
        generatedByAI: false,
        relatedTaskIds: [],
        relatedFocusAreaIds: [],
        relatedJournalEntryIds: [],
        relatedSessionIds: []
      };
    case 'Daily Summary':
      return generateDailySummary(referenceDate, tasks, focusAreas, sessions);
    case 'Weekly Review':
      return generateWeeklyReview(referenceDate, tasks, focusAreas, sessions, journalEntries);
    case 'Focus Brief':
      return generateFocusBrief(referenceDate, tasks, focusAreas);
    case 'Plan':
      return generatePlan(referenceDate, tasks, focusAreas, sessions);
    case 'Life Snapshot':
      return generateLifeSnapshot(referenceDate, tasks, focusAreas, sessions, journalEntries);
  }
}

export function buildDocumentSessionRelationLabel(session: PomodoroSession): string {
  return `${session.plannedMinutes}m ${getPomodoroPhaseTitle(session)}`;
}

function generateDailySummary(
  referenceDate: Date,
  tasks: readonly TaskItem[],
  focusAreas: readonly FocusArea[],
  sessions: readonly PomodoroSession[]
): Omit<DocumentPage, 'id' | 'createdAt' | 'updatedAt'> {
  const interval = dayInterval(referenceDate);
  const completed = tasks
    .filter((task) => task.completedAt && intervalContains(interval, task.completedAt))
    .sort(taskCompletedSort);
  const openDue = tasks
    .filter((task) => task.targetDate && !task.isCompleted && intervalContains(interval, task.targetDate))
    .sort(taskPlanningSort);
  const sessionSlice = sessions.filter((session) =>
    intervalContains(interval, session.startedAt ?? session.createdAt)
  );
  const activeAreas = orderFocusAreas(focusAreas).filter((area) => area.status === 'Active');

  return {
    title: `Daily Summary - ${formatLongDate(referenceDate.toISOString())}`,
    bodyMarkdown: [
      '# Daily Summary',
      `- Date: ${formatLongDate(referenceDate.toISOString())}`,
      `- Completed tasks: ${completed.length}`,
      `- Open tasks due today: ${openDue.length}`,
      `- Focus minutes: ${getTotalFocusedMinutes(sessionSlice, referenceDate)}`,
      '',
      '## What shipped',
      bulletList(completed.slice(0, 5).map((task) => task.title), 'Nothing marked done yet.'),
      '',
      '## Needs attention',
      bulletList(openDue.slice(0, 5).map((task) => task.title), 'No due tasks are waiting today.'),
      '',
      '## Focus anchors',
      bulletList(
        activeAreas.slice(0, 3).map((area) => `${area.title} - ${area.focusRole}`),
        'No active focus areas yet.'
      )
    ].join('\n'),
    kind: 'Daily Summary',
    generatedByAI: false,
    relatedTaskIds: uniqueIds([
      ...completed.slice(0, 5).map((task) => task.id),
      ...openDue.slice(0, 5).map((task) => task.id)
    ]),
    relatedFocusAreaIds: activeAreas.slice(0, 3).map((area) => area.id),
    relatedJournalEntryIds: [],
    relatedSessionIds: sessionSlice.slice(0, 5).map((session) => session.id)
  };
}

function generateWeeklyReview(
  referenceDate: Date,
  tasks: readonly TaskItem[],
  focusAreas: readonly FocusArea[],
  sessions: readonly PomodoroSession[],
  journalEntries: readonly JournalEntry[]
): Omit<DocumentPage, 'id' | 'createdAt' | 'updatedAt'> {
  const interval = trailingInterval(referenceDate, 7);
  const completed = tasks
    .filter((task) => task.completedAt && intervalContains(interval, task.completedAt))
    .sort(taskCompletedSort);
  const openTasks = getOpenTasks(tasks);
  const recentEntries = orderJournalEntries(
    journalEntries.filter((entry) => intervalContains(interval, entry.entryDate))
  );
  const sessionSlice = sessions.filter((session) =>
    intervalContains(interval, session.startedAt ?? session.createdAt)
  );
  const topAreas = orderFocusAreas(focusAreas).slice(0, 3);

  return {
    title: `Weekly Review - ${formatLongDate(referenceDate.toISOString())}`,
    bodyMarkdown: [
      '# Weekly Review',
      `- Week ending: ${formatLongDate(referenceDate.toISOString())}`,
      `- Completed tasks: ${completed.length}`,
      `- Open tasks: ${openTasks.length}`,
      `- Focus minutes: ${getTotalFocusedMinutes(sessionSlice, referenceDate)}`,
      '',
      '## Wins',
      bulletList(
        completed.slice(0, 5).map((task) => task.title),
        'Capture one win even if the week felt noisy.'
      ),
      '',
      '## Drift',
      bulletList(openTasks.slice(0, 5).map((task) => task.title), 'No open backlog is carrying over.'),
      '',
      '## Journal signals',
      bulletList(
        recentEntries.slice(0, 3).map((entry) => entry.title),
        'No journal entries landed this week.'
      ),
      '',
      '## Focus balance',
      bulletList(
        topAreas.map((area) => `${area.title} - weight ${area.priorityWeight}`),
        'No ranked focus areas yet.'
      )
    ].join('\n'),
    kind: 'Weekly Review',
    generatedByAI: false,
    relatedTaskIds: uniqueIds([
      ...completed.slice(0, 5).map((task) => task.id),
      ...openTasks.slice(0, 3).map((task) => task.id)
    ]),
    relatedFocusAreaIds: topAreas.map((area) => area.id),
    relatedJournalEntryIds: recentEntries.slice(0, 3).map((entry) => entry.id),
    relatedSessionIds: sessionSlice.slice(0, 5).map((session) => session.id)
  };
}

function generateFocusBrief(
  _referenceDate: Date,
  tasks: readonly TaskItem[],
  focusAreas: readonly FocusArea[]
): Omit<DocumentPage, 'id' | 'createdAt' | 'updatedAt'> {
  const chosenArea = orderFocusAreas(focusAreas)[0] ?? null;
  const relatedTasks = tasks
    .filter((task) => task.focusAreaId === chosenArea?.id && !task.isCompleted)
    .sort(taskPlanningSort);

  return {
    title: chosenArea ? `Focus Brief - ${chosenArea.title}` : 'Focus Brief',
    bodyMarkdown: [
      '# Focus Brief',
      chosenArea ? `- Area: ${chosenArea.title}` : '- Area: none selected',
      '',
      '## Why it matters',
      chosenArea?.longTermAims.trim() || '- Add a long-term aim to make this brief more useful.',
      '',
      '## Weekly rhythm',
      chosenArea?.weeklyRhythmText.trim() || '- Add a weekly rhythm for this area.',
      '',
      '## Support patterns',
      chosenArea?.supportPatterns.trim() || '- No support patterns saved yet.',
      '',
      '## Open tasks',
      bulletList(
        relatedTasks.slice(0, 5).map((task) => task.title),
        'No open tasks are linked to this focus area.'
      )
    ].join('\n'),
    kind: 'Focus Brief',
    generatedByAI: false,
    relatedTaskIds: relatedTasks.slice(0, 5).map((task) => task.id),
    relatedFocusAreaIds: chosenArea ? [chosenArea.id] : [],
    relatedJournalEntryIds: [],
    relatedSessionIds: []
  };
}

function generatePlan(
  referenceDate: Date,
  tasks: readonly TaskItem[],
  focusAreas: readonly FocusArea[],
  sessions: readonly PomodoroSession[]
): Omit<DocumentPage, 'id' | 'createdAt' | 'updatedAt'> {
  const activeAreas = orderFocusAreas(focusAreas).filter((area) => area.status === 'Active');
  const openTasks = getOpenTasks(tasks);
  const interval = trailingInterval(referenceDate, 3);
  const recentFocusMinutes = getTotalFocusedMinutes(
    sessions.filter((session) => intervalContains(interval, session.startedAt ?? session.createdAt)),
    referenceDate
  );

  return {
    title: `Plan - ${formatLongDate(referenceDate.toISOString())}`,
    bodyMarkdown: [
      '# Plan',
      `- Created: ${formatLongDate(referenceDate.toISOString())}`,
      `- Recent focus minutes: ${recentFocusMinutes}`,
      '',
      '## Active focus order',
      bulletList(
        activeAreas.slice(0, 3).map((area) => `${area.title} - weight ${area.priorityWeight}`),
        'No active focus areas yet.'
      ),
      '',
      '## Next tasks',
      bulletList(openTasks.slice(0, 5).map((task) => task.title), 'No open tasks are waiting.'),
      '',
      '## Guardrails',
      '- Finish one main task before adding side work.',
      '- Use a pomodoro block when the next step feels too wide.'
    ].join('\n'),
    kind: 'Plan',
    generatedByAI: false,
    relatedTaskIds: openTasks.slice(0, 5).map((task) => task.id),
    relatedFocusAreaIds: activeAreas.slice(0, 3).map((area) => area.id),
    relatedJournalEntryIds: [],
    relatedSessionIds: []
  };
}

function generateLifeSnapshot(
  referenceDate: Date,
  tasks: readonly TaskItem[],
  focusAreas: readonly FocusArea[],
  sessions: readonly PomodoroSession[],
  journalEntries: readonly JournalEntry[]
): Omit<DocumentPage, 'id' | 'createdAt' | 'updatedAt'> {
  const interval = trailingInterval(referenceDate, 14);
  const activeAreas = focusAreas.filter((area) => area.status === 'Active');
  const openTasks = tasks.filter((task) => !task.isCompleted);
  const completedTasks = tasks.filter((task) => task.isCompleted);
  const recentEntries = orderJournalEntries(
    journalEntries.filter((entry) => intervalContains(interval, entry.entryDate))
  );
  const recentSessions = sessions
    .filter((session) => intervalContains(interval, session.startedAt ?? session.createdAt))
    .sort((lhs, rhs) => (rhs.startedAt ?? rhs.createdAt).localeCompare(lhs.startedAt ?? lhs.createdAt));

  return {
    title: `Life Snapshot - ${formatLongDate(referenceDate.toISOString())}`,
    bodyMarkdown: [
      '# Life Snapshot',
      `- Captured: ${formatLongDate(referenceDate.toISOString())}`,
      '',
      '## Focus areas',
      `- Active: ${activeAreas.length}`,
      `- Paused: ${focusAreas.filter((area) => area.status === 'Paused').length}`,
      `- Archived: ${focusAreas.filter((area) => area.status === 'Archived').length}`,
      '',
      '## Tasks',
      `- Open: ${openTasks.length}`,
      `- Completed: ${completedTasks.length}`,
      '',
      '## Focus time',
      `- Minutes in last 14 days: ${getTotalFocusedMinutes(recentSessions, referenceDate)}`,
      '',
      '## Journal rhythm',
      `- Entries in last 14 days: ${recentEntries.length}`
    ].join('\n'),
    kind: 'Life Snapshot',
    generatedByAI: false,
    relatedTaskIds: getOpenTasks(tasks).slice(0, 5).map((task) => task.id),
    relatedFocusAreaIds: orderFocusAreas(activeAreas).slice(0, 3).map((area) => area.id),
    relatedJournalEntryIds: recentEntries.slice(0, 3).map((entry) => entry.id),
    relatedSessionIds: recentSessions.slice(0, 5).map((session) => session.id)
  };
}

function intervalContains(interval: { startIso: string; endIso: string }, valueIso: string): boolean {
  return valueIso >= interval.startIso && valueIso < interval.endIso;
}

function dayInterval(referenceDate: Date): { startIso: string; endIso: string } {
  const start = new Date(referenceDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(referenceDate);
  end.setHours(24, 0, 0, 0);

  return {
    startIso: start.toISOString(),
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

function bulletList(items: readonly string[], fallback: string): string {
  if (items.length === 0) {
    return `- ${fallback}`;
  }

  return items.map((item) => `- ${item}`).join('\n');
}

function uniqueIds(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

function formatLongDate(isoDate: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(isoDate));
}
