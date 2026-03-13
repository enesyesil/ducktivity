import type { AppSectionId } from './app.js';

export const FOCUS_AREA_STATUSES = ['Active', 'Paused', 'Archived'] as const;
export type FocusAreaStatus = (typeof FOCUS_AREA_STATUSES)[number];

export const FOCUS_ROLES = ['Primary', 'Secondary', 'Supporting'] as const;
export type FocusRole = (typeof FOCUS_ROLES)[number];

export const TASK_PRIORITIES = ['Low', 'Medium', 'High'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const POMODORO_STATES = [
  'Idle',
  'Running Work',
  'Paused Work',
  'Running Break',
  'Paused Break',
  'Completed',
  'Cancelled'
] as const;
export type PomodoroState = (typeof POMODORO_STATES)[number];

export const JOURNAL_KINDS = ['Note', 'Daily Reflection', 'Weekly Reflection'] as const;
export type JournalKind = (typeof JOURNAL_KINDS)[number];

export const DOCUMENT_KINDS = [
  'Note',
  'Daily Summary',
  'Weekly Review',
  'Focus Brief',
  'Plan',
  'Life Snapshot'
] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const PROVIDER_TYPES = [
  'OpenAI Compatible',
  'Anthropic',
  'Google',
  'Ollama',
  'Bedrock'
] as const;
export type ProviderType = (typeof PROVIDER_TYPES)[number];

export const MYDUCK_MESSAGE_ROLES = ['System', 'User', 'Assistant'] as const;
export type MyDuckMessageRole = (typeof MYDUCK_MESSAGE_ROLES)[number];

export const MYDUCK_PROPOSAL_KINDS = [
  'Create Task',
  'Reprioritize Focus Area',
  'Create Pomodoro Session',
  'Generate Journal Entry',
  'Generate Document Page'
] as const;
export type MyDuckProposalKind = (typeof MYDUCK_PROPOSAL_KINDS)[number];

export type FocusArea = {
  id: string;
  title: string;
  subtitle: string;
  themeHex: string;
  longTermAims: string;
  supportPatterns: string;
  weeklyRhythmText: string;
  adaptabilityNotes: string;
  priorityWeight: number;
  status: FocusAreaStatus;
  focusRole: FocusRole;
  lastPrioritizedAt: string;
};

export type TaskItem = {
  id: string;
  title: string;
  isCompleted: boolean;
  targetDate: string | null;
  focusAreaId: string | null;
  createdAt: string;
  completedAt: string | null;
  notes: string;
  priority: TaskPriority;
  sortIndex: number;
};

export type PomodoroSession = {
  id: string;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
  phaseStartedAt: string | null;
  plannedMinutes: number;
  breakMinutes: number;
  workSecondsCompleted: number;
  breakSecondsCompleted: number;
  state: PomodoroState;
  notes: string;
  linkedTaskId: string | null;
  linkedFocusAreaId: string | null;
};

export type JournalEntry = {
  id: string;
  entryDate: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  bodyMarkdown: string;
  kind: JournalKind;
  moodScore: number | null;
  energyScore: number | null;
  generatedByAI: boolean;
  relatedTaskIds: string[];
  relatedFocusAreaIds: string[];
  relatedSessionIds: string[];
};

export type DocumentPage = {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  bodyMarkdown: string;
  kind: DocumentKind;
  generatedByAI: boolean;
  relatedTaskIds: string[];
  relatedFocusAreaIds: string[];
  relatedJournalEntryIds: string[];
  relatedSessionIds: string[];
};

export type ProviderConfig = {
  id: string;
  createdAt: string;
  updatedAt: string;
  displayName: string;
  providerType: ProviderType;
  baseUrl: string;
  modelName: string;
  headersTemplate: Record<string, string>;
  enabled: boolean;
  apiKeyReference: string;
};

export type MyDuckMessage = {
  id: string;
  createdAt: string;
  role: MyDuckMessageRole;
  body: string;
  proposalKind: MyDuckProposalKind | null;
  proposalPayload: string | null;
  appliedAt: string | null;
  dismissedAt: string | null;
  relatedSectionId: AppSectionId | null;
};

export type PlannerData = {
  focusAreas: FocusArea[];
  tasks: TaskItem[];
  pomodoroSessions: PomodoroSession[];
  journalEntries: JournalEntry[];
  documentPages: DocumentPage[];
  providerConfigs: ProviderConfig[];
  myDuckMessages: MyDuckMessage[];
};

export const PLANNER_ENTITY_NAMES = [
  'focusAreas',
  'tasks',
  'pomodoroSessions',
  'journalEntries',
  'documentPages',
  'providerConfigs',
  'myDuckMessages'
] as const;

export type PlannerEntityName = (typeof PLANNER_ENTITY_NAMES)[number];

export type EntityCounts = Record<PlannerEntityName, number>;

export function createEmptyPlannerData(): PlannerData {
  return {
    focusAreas: [],
    tasks: [],
    pomodoroSessions: [],
    journalEntries: [],
    documentPages: [],
    providerConfigs: [],
    myDuckMessages: []
  };
}

export function createEmptyEntityCounts(): EntityCounts {
  return {
    focusAreas: 0,
    tasks: 0,
    pomodoroSessions: 0,
    journalEntries: 0,
    documentPages: 0,
    providerConfigs: 0,
    myDuckMessages: 0
  };
}

export function isPlannerDataEmpty(counts: EntityCounts): boolean {
  return Object.values(counts).every((count) => count === 0);
}
