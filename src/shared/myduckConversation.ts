import type { AppSectionId } from './app.js';
import {
  DOCUMENT_KINDS,
  FOCUS_AREA_STATUSES,
  FOCUS_ROLES,
  JOURNAL_KINDS,
  TASK_PRIORITIES,
  type DocumentKind,
  type DocumentPage,
  type FocusArea,
  type JournalEntry,
  type JournalKind,
  type MyDuckProposalKind,
  type PomodoroSession,
  type ProviderConfig,
  type TaskItem,
  type TaskPriority
} from './models.js';
import { orderDocumentPages } from './docs.js';
import { getFocusAreaOpenTasksCount, orderFocusAreas } from './focusAreas.js';
import { orderJournalEntries } from './journal.js';
import {
  getPomodoroPhaseTitle,
  getRecentPomodoroSessions,
  resolvePomodoroFocusAreaId
} from './pomodoro.js';
import { makeMyDuckContextSummary } from './myduck.js';
import { getNextTaskSortIndex, taskPlanningSort } from './tasks.js';

export type MyDuckContextEntity = {
  id: string;
  title: string;
  subtitle: string | null;
  metadata: Record<string, string>;
};

export type MyDuckContextPayload = {
  summary: string;
  tasks: MyDuckContextEntity[];
  focusAreas: MyDuckContextEntity[];
  journalEntries: MyDuckContextEntity[];
  documents: MyDuckContextEntity[];
  sessions: MyDuckContextEntity[];
};

export type MyDuckCreateTaskPayload = {
  title: string;
  notes: string;
  priorityRawValue: string;
  targetDateISO8601: string | null;
  focusAreaID: string | null;
};

export type MyDuckReprioritizeFocusAreaPayload = {
  focusAreaID: string;
  title: string;
  priorityWeight: number;
  statusRawValue: string;
  focusRoleRawValue: string;
};

export type MyDuckCreatePomodoroPayload = {
  plannedMinutes: number;
  breakMinutes: number;
  notes: string;
  linkedTaskID: string | null;
  linkedFocusAreaID: string | null;
};

export type MyDuckGenerateJournalPayload = {
  title: string;
  bodyMarkdown: string;
  kindRawValue: string;
  moodScore: number | null;
  energyScore: number | null;
  relatedTaskIDs: string[];
  relatedFocusAreaIDs: string[];
  relatedSessionIDs: string[];
  generatedByAI: boolean;
};

export type MyDuckGenerateDocumentPayload = {
  title: string;
  bodyMarkdown: string;
  kindRawValue: string;
  relatedTaskIDs: string[];
  relatedFocusAreaIDs: string[];
  relatedJournalEntryIDs: string[];
  relatedSessionIDs: string[];
  generatedByAI: boolean;
};

export type MyDuckProposalPayload =
  | MyDuckCreateTaskPayload
  | MyDuckReprioritizeFocusAreaPayload
  | MyDuckCreatePomodoroPayload
  | MyDuckGenerateJournalPayload
  | MyDuckGenerateDocumentPayload;

export type MyDuckProposal = {
  id: string;
  kind: MyDuckProposalKind;
  summary: string;
  payloadJSON: string;
};

export type MyDuckChatResponse = {
  assistantText: string;
  proposals: MyDuckProposal[];
  recommendations: string[];
  metadata: Record<string, string>;
};

export type MyDuckRecommendationUpgrade = {
  title: string;
  body: string;
  metadata: Record<string, string>;
};

export function makeMyDuckContext({
  section,
  tasks,
  focusAreas,
  sessions,
  journalEntries,
  documents,
  now = new Date()
}: {
  section: AppSectionId;
  tasks: readonly TaskItem[];
  focusAreas: readonly FocusArea[];
  sessions: readonly PomodoroSession[];
  journalEntries: readonly JournalEntry[];
  documents: readonly DocumentPage[];
  now?: Date;
}): MyDuckContextPayload {
  const orderedTasks = [...tasks].sort(taskPlanningSort);
  const orderedFocusAreas = orderFocusAreas(focusAreas);
  const orderedSessions = getRecentPomodoroSessions(sessions);
  const orderedJournalEntries = orderJournalEntries(journalEntries);
  const orderedDocuments = orderDocumentPages(documents);

  return {
    summary: makeMyDuckContextSummary({
      section,
      tasks,
      focusAreas,
      sessions,
      journalEntries,
      documents,
      now
    }),
    tasks: orderedTasks.slice(0, 8).map((task) => ({
      id: task.id,
      title: task.title,
      subtitle: findFocusAreaTitle(focusAreas, task.focusAreaId),
      metadata: {
        isCompleted: task.isCompleted ? 'true' : 'false',
        priority: task.priority,
        focusAreaID: task.focusAreaId ?? '',
        targetDate: task.targetDate ?? ''
      }
    })),
    focusAreas: orderedFocusAreas.slice(0, 6).map((area) => ({
      id: area.id,
      title: area.title,
      subtitle: area.subtitle,
      metadata: {
        priorityWeight: String(area.priorityWeight),
        status: area.status,
        focusRole: area.focusRole,
        openTasksCount: String(getFocusAreaOpenTasksCount(area.id, tasks))
      }
    })),
    journalEntries: orderedJournalEntries.slice(0, 6).map((entry) => ({
      id: entry.id,
      title: entry.title,
      subtitle: entry.kind,
      metadata: {
        generatedByAI: entry.generatedByAI ? 'true' : 'false',
        entryDate: entry.entryDate
      }
    })),
    documents: orderedDocuments.slice(0, 6).map((page) => ({
      id: page.id,
      title: page.title,
      subtitle: page.kind,
      metadata: {
        generatedByAI: page.generatedByAI ? 'true' : 'false',
        updatedAt: page.updatedAt
      }
    })),
    sessions: orderedSessions.slice(0, 6).map((session) => ({
      id: session.id,
      title: `${session.plannedMinutes}m ${getPomodoroPhaseTitle(session)}`,
      subtitle: trimmedOrNull(session.notes),
      metadata: {
        state: session.state,
        plannedMinutes: String(session.plannedMinutes),
        breakMinutes: String(session.breakMinutes),
        linkedTaskID: session.linkedTaskId ?? '',
        linkedFocusAreaID: session.linkedFocusAreaId ?? ''
      }
    }))
  };
}

export function encodeMyDuckProposalPayload(payload: MyDuckProposalPayload): string {
  return JSON.stringify(payload);
}

export function decodeMyDuckProposalPayload<T>(payloadJSON: string | null): T | null {
  if (!payloadJSON) {
    return null;
  }

  try {
    return JSON.parse(payloadJSON) as T;
  } catch {
    return null;
  }
}

export function buildMyDuckChatResponse({
  prompt,
  provider,
  context,
  runtimeState = 'Idle'
}: {
  prompt: string;
  provider: ProviderConfig | null;
  context: MyDuckContextPayload;
  runtimeState?: string;
}): MyDuckChatResponse {
  const trimmedPrompt = prompt.trim();
  const lowered = trimmedPrompt.toLowerCase();
  const proposals: MyDuckProposal[] = [];

  if (lowered.includes('task') || lowered.includes('todo')) {
    const title = makeSuggestedTaskTitle(trimmedPrompt);
    const linkedArea =
      findMatchedFocusArea(context.focusAreas, trimmedPrompt) ?? context.focusAreas[0] ?? null;
    const payload: MyDuckCreateTaskPayload = {
      title,
      notes: `Created from MyDuck: ${trimmedPrompt}`,
      priorityRawValue:
        lowered.includes('urgent') || lowered.includes('high') ? 'High' : 'Medium',
      targetDateISO8601: lowered.includes('today') ? new Date().toISOString() : null,
      focusAreaID: linkedArea?.id ?? null
    };

    proposals.push({
      id: makeTransientId(),
      kind: 'Create Task',
      summary: linkedArea
        ? `Create task "${title}" and link it to ${linkedArea.title}.`
        : `Create task "${title}".`,
      payloadJSON: encodeMyDuckProposalPayload(payload)
    });
  }

  if (lowered.includes('focus') || lowered.includes('priorit')) {
    const area = findMatchedFocusArea(context.focusAreas, trimmedPrompt) ?? context.focusAreas[0] ?? null;

    if (area) {
      const currentWeight = Number.parseInt(area.metadata.priorityWeight ?? '50', 10);
      const payload: MyDuckReprioritizeFocusAreaPayload = {
        focusAreaID: area.id,
        title: area.title,
        priorityWeight: Math.min(100, Math.max(currentWeight + 10, 65)),
        statusRawValue: 'Active',
        focusRoleRawValue: 'Primary'
      };

      proposals.push({
        id: makeTransientId(),
        kind: 'Reprioritize Focus Area',
        summary: `Promote ${area.title} higher in the stack and keep it active as a primary focus area.`,
        payloadJSON: encodeMyDuckProposalPayload(payload)
      });
    }
  }

  if (
    lowered.includes('pomodoro') ||
    lowered.includes('timer') ||
    lowered.includes('focus block')
  ) {
    const linkedTask = findFirstOpenTask(context);
    const payload: MyDuckCreatePomodoroPayload = {
      plannedMinutes: lowered.includes('short') ? 15 : 25,
      breakMinutes: lowered.includes('no break') ? 0 : 5,
      notes: linkedTask ? `Focus block for ${linkedTask.title}` : 'MyDuck planned focus block',
      linkedTaskID: linkedTask?.id ?? null,
      linkedFocusAreaID:
        linkedTask?.metadata.focusAreaID || context.focusAreas[0]?.id || null
    };

    proposals.push({
      id: makeTransientId(),
      kind: 'Create Pomodoro Session',
      summary: linkedTask
        ? `Create a pomodoro session linked to ${linkedTask.title}.`
        : 'Create a fresh pomodoro session.',
      payloadJSON: encodeMyDuckProposalPayload(payload)
    });
  }

  if (lowered.includes('journal') || lowered.includes('reflect')) {
    const isWeekly = lowered.includes('week');
    const payload: MyDuckGenerateJournalPayload = {
      title: isWeekly ? 'AI Reflection - Weekly Check-in' : 'AI Reflection - Daily Check-in',
      bodyMarkdown: buildFallbackJournalBody(
        isWeekly ? 'Weekly Reflection' : 'Daily Reflection',
        context.summary
      ),
      kindRawValue: isWeekly ? 'Weekly Reflection' : 'Daily Reflection',
      moodScore: null,
      energyScore: null,
      relatedTaskIDs: context.tasks.slice(0, 3).map((task) => task.id),
      relatedFocusAreaIDs: context.focusAreas.slice(0, 3).map((area) => area.id),
      relatedSessionIDs: context.sessions.slice(0, 2).map((session) => session.id),
      generatedByAI: false
    };

    proposals.push({
      id: makeTransientId(),
      kind: 'Generate Journal Entry',
      summary: `Generate a ${isWeekly ? 'weekly' : 'daily'} journal draft from the current planner state.`,
      payloadJSON: encodeMyDuckProposalPayload(payload)
    });
  }

  if (
    lowered.includes('doc') ||
    lowered.includes('review') ||
    lowered.includes('plan') ||
    lowered.includes('summary')
  ) {
    const wantsPlan = lowered.includes('plan');
    const payload: MyDuckGenerateDocumentPayload = {
      title: wantsPlan ? 'AI Plan' : 'AI Weekly Review',
      bodyMarkdown: buildFallbackDocumentBody(
        wantsPlan ? 'Plan' : 'Weekly Review',
        context.summary,
        context
      ),
      kindRawValue: wantsPlan ? 'Plan' : 'Weekly Review',
      relatedTaskIDs: context.tasks.slice(0, 5).map((task) => task.id),
      relatedFocusAreaIDs: context.focusAreas.slice(0, 3).map((area) => area.id),
      relatedJournalEntryIDs: context.journalEntries.slice(0, 2).map((entry) => entry.id),
      relatedSessionIDs: context.sessions.slice(0, 2).map((session) => session.id),
      generatedByAI: false
    };

    proposals.push({
      id: makeTransientId(),
      kind: 'Generate Document Page',
      summary: `Generate a ${wantsPlan ? 'plan' : 'weekly review'} doc from the current planner state.`,
      payloadJSON: encodeMyDuckProposalPayload(payload)
    });
  }

  let assistantText: string;

  if (proposals.length > 0) {
    assistantText = `I drafted ${proposals.length} proposal${proposals.length === 1 ? '' : 's'} from the current app state. Review and apply the one that actually reduces friction.`;
  } else if (!provider) {
    assistantText =
      'MyDuck is running locally. Add a provider to validate a real model connection, or keep using this fallback mode while provider setup is incomplete.';
  } else if (lowered.includes('provider') || lowered.includes('health')) {
    assistantText = `The current provider is ${provider.displayName}. I can keep validating its local configuration and storing the secret in Keychain. Live remote inference comes through the local runtime when it is healthy.`;
  } else {
    assistantText =
      'MyDuck is online with local reasoning. Ask for a task, a focus reprioritization, a pomodoro session, or generated journal/docs and I will stage a proposal instead of writing directly.';
  }

  return {
    assistantText,
    proposals,
    recommendations: provider
      ? [`Validate ${provider.displayName} after changing its model or endpoint.`]
      : ['Add a provider profile or keep using local fallback.'],
    metadata: {
      mode: provider ? 'provider-aware' : 'local-fallback',
      sidecarState: runtimeState
    }
  };
}

export function buildMyDuckRecommendationUpgrade({
  localTitle,
  localBody,
  provider,
  contextSummary
}: {
  localTitle: string;
  localBody: string;
  provider: ProviderConfig | null;
  contextSummary: string;
}): MyDuckRecommendationUpgrade | null {
  if (!provider) {
    return null;
  }

  return {
    title: `MyDuck: ${localTitle}`,
    body: `${localBody} Provider context: ${provider.displayName}. ${contextSummary}`.trim(),
    metadata: {
      mode: 'provider-aware'
    }
  };
}

export function makeMyDuckTaskFromProposal({
  id,
  payload,
  focusAreas,
  existingTasks,
  createdAtIso
}: {
  id: string;
  payload: MyDuckCreateTaskPayload;
  focusAreas: readonly FocusArea[];
  existingTasks: readonly TaskItem[];
  createdAtIso: string;
}): TaskItem {
  return {
    id,
    title: payload.title,
    isCompleted: false,
    targetDate: payload.targetDateISO8601,
    focusAreaId:
      focusAreas.find((area) => area.id === payload.focusAreaID)?.id ?? null,
    createdAt: createdAtIso,
    completedAt: null,
    notes: payload.notes,
    priority: normalizeTaskPriority(payload.priorityRawValue),
    sortIndex: getNextTaskSortIndex(existingTasks)
  };
}

export function applyMyDuckFocusAreaReprioritization({
  payload,
  focusAreas,
  updatedAtIso
}: {
  payload: MyDuckReprioritizeFocusAreaPayload;
  focusAreas: readonly FocusArea[];
  updatedAtIso: string;
}): FocusArea | null {
  const area = focusAreas.find((item) => item.id === payload.focusAreaID);

  if (!area) {
    return null;
  }

  return {
    ...area,
    priorityWeight: Math.max(0, Math.min(payload.priorityWeight, 100)),
    status: normalizeFocusAreaStatus(payload.statusRawValue, area.status),
    focusRole: normalizeFocusRole(payload.focusRoleRawValue, area.focusRole),
    lastPrioritizedAt: updatedAtIso
  };
}

export function makeMyDuckPomodoroSessionFromProposal({
  id,
  payload,
  tasks,
  createdAtIso
}: {
  id: string;
  payload: MyDuckCreatePomodoroPayload;
  tasks: readonly TaskItem[];
  createdAtIso: string;
}): PomodoroSession {
  return {
    id,
    createdAt: createdAtIso,
    startedAt: null,
    endedAt: null,
    phaseStartedAt: null,
    plannedMinutes: Math.max(5, payload.plannedMinutes),
    breakMinutes: Math.max(0, payload.breakMinutes),
    workSecondsCompleted: 0,
    breakSecondsCompleted: 0,
    state: 'Idle',
    notes: payload.notes,
    linkedTaskId: payload.linkedTaskID,
    linkedFocusAreaId: resolvePomodoroFocusAreaId(
      {
        selectedTaskId: payload.linkedTaskID,
        selectedFocusAreaId: payload.linkedFocusAreaID
      },
      tasks
    )
  };
}

export function makeMyDuckJournalEntryFromProposal({
  id,
  payload,
  createdAtIso,
  updatedAtIso
}: {
  id: string;
  payload: MyDuckGenerateJournalPayload;
  createdAtIso: string;
  updatedAtIso: string;
}): JournalEntry {
  return {
    id,
    entryDate: createdAtIso,
    createdAt: createdAtIso,
    updatedAt: updatedAtIso,
    title: payload.title,
    bodyMarkdown: payload.bodyMarkdown,
    kind: normalizeJournalKind(payload.kindRawValue),
    moodScore: payload.moodScore,
    energyScore: payload.energyScore,
    generatedByAI: payload.generatedByAI,
    relatedTaskIds: [...new Set(payload.relatedTaskIDs)],
    relatedFocusAreaIds: [...new Set(payload.relatedFocusAreaIDs)],
    relatedSessionIds: [...new Set(payload.relatedSessionIDs)]
  };
}

export function makeMyDuckDocumentPageFromProposal({
  id,
  payload,
  createdAtIso,
  updatedAtIso
}: {
  id: string;
  payload: MyDuckGenerateDocumentPayload;
  createdAtIso: string;
  updatedAtIso: string;
}): DocumentPage {
  return {
    id,
    createdAt: createdAtIso,
    updatedAt: updatedAtIso,
    title: payload.title,
    bodyMarkdown: payload.bodyMarkdown,
    kind: normalizeDocumentKind(payload.kindRawValue),
    generatedByAI: payload.generatedByAI,
    relatedTaskIds: [...new Set(payload.relatedTaskIDs)],
    relatedFocusAreaIds: [...new Set(payload.relatedFocusAreaIDs)],
    relatedJournalEntryIds: [...new Set(payload.relatedJournalEntryIDs)],
    relatedSessionIds: [...new Set(payload.relatedSessionIDs)]
  };
}

function findFocusAreaTitle(
  focusAreas: readonly FocusArea[],
  focusAreaId: string | null
): string | null {
  if (!focusAreaId) {
    return null;
  }

  return focusAreas.find((area) => area.id === focusAreaId)?.title ?? null;
}

function findMatchedFocusArea(
  focusAreas: readonly MyDuckContextEntity[],
  prompt: string
): MyDuckContextEntity | null {
  const loweredPrompt = prompt.toLowerCase();

  return (
    focusAreas.find((area) => loweredPrompt.includes(area.title.toLowerCase())) ?? null
  );
}

function findFirstOpenTask(context: MyDuckContextPayload): MyDuckContextEntity | null {
  return context.tasks.find((task) => task.metadata.isCompleted !== 'true') ?? null;
}

function makeSuggestedTaskTitle(prompt: string): string {
  const stripped = prompt
    .replace(/create/gi, '')
    .replace(/task/gi, '')
    .replace(/todo/gi, '')
    .trim();

  return stripped.length > 0 ? stripped : 'Follow up next step';
}

function buildFallbackJournalBody(kind: Exclude<JournalKind, 'Note'>, summary: string): string {
  return [
    kind === 'Weekly Reflection' ? '# Weekly Reflection' : '# Daily Reflection',
    '',
    summary || 'No planner context was provided.',
    '',
    '## Suggested reflection',
    '- Name one thing that moved.',
    '- Name one thing that still feels noisy.',
    '- Pick the next smallest useful step.'
  ].join('\n');
}

function buildFallbackDocumentBody(
  kind: Extract<DocumentKind, 'Plan' | 'Weekly Review'>,
  summary: string,
  context: MyDuckContextPayload
): string {
  const focusLines =
    context.focusAreas.slice(0, 3).map((area) => `- ${area.title}`).join('\n') ||
    '- No focus areas are ranked yet.';
  const taskLines =
    context.tasks.slice(0, 5).map((task) => `- ${task.title}`).join('\n') ||
    '- No tasks are available yet.';

  return [
    kind === 'Plan' ? '# Plan' : '# Weekly Review',
    '',
    summary || 'No planner context was provided.',
    '',
    '## Focus areas',
    focusLines,
    '',
    '## Tasks',
    taskLines
  ].join('\n');
}

function normalizeTaskPriority(value: string): TaskPriority {
  return TASK_PRIORITIES.includes(value as TaskPriority)
    ? (value as TaskPriority)
    : 'Medium';
}

function normalizeFocusAreaStatus(
  value: string,
  fallback: FocusArea['status']
): FocusArea['status'] {
  return FOCUS_AREA_STATUSES.includes(value as FocusArea['status'])
    ? (value as FocusArea['status'])
    : fallback;
}

function normalizeFocusRole(value: string, fallback: FocusArea['focusRole']): FocusArea['focusRole'] {
  return FOCUS_ROLES.includes(value as FocusArea['focusRole'])
    ? (value as FocusArea['focusRole'])
    : fallback;
}

function normalizeJournalKind(value: string): JournalEntry['kind'] {
  return JOURNAL_KINDS.includes(value as JournalEntry['kind'])
    ? (value as JournalEntry['kind'])
    : 'Note';
}

function normalizeDocumentKind(value: string): DocumentPage['kind'] {
  return DOCUMENT_KINDS.includes(value as DocumentPage['kind'])
    ? (value as DocumentPage['kind'])
    : 'Note';
}

function trimmedOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function makeTransientId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}
