import { z } from 'zod';
import { appSectionIdSchema } from './app.js';

export const focusAreaStatusSchema = z.enum(['Active', 'Paused', 'Archived']);
export const focusRoleSchema = z.enum(['Primary', 'Secondary', 'Supporting']);
export const taskPrioritySchema = z.enum(['Low', 'Medium', 'High']);
export const pomodoroStateSchema = z.enum([
  'Idle',
  'Running Work',
  'Paused Work',
  'Running Break',
  'Paused Break',
  'Completed',
  'Cancelled'
]);
export const journalKindSchema = z.enum(['Note', 'Daily Reflection', 'Weekly Reflection']);
export const documentKindSchema = z.enum([
  'Note',
  'Daily Summary',
  'Weekly Review',
  'Focus Brief',
  'Plan',
  'Life Snapshot'
]);
export const providerTypeSchema = z.enum([
  'OpenAI Compatible',
  'Anthropic',
  'Google',
  'Ollama',
  'Bedrock'
]);
export const myDuckMessageRoleSchema = z.enum(['System', 'User', 'Assistant']);
export const myDuckProposalKindSchema = z.enum([
  'Create Task',
  'Reprioritize Focus Area',
  'Create Pomodoro Session',
  'Generate Journal Entry',
  'Generate Document Page'
]);

export const focusAreaSchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string(),
  themeHex: z.string(),
  longTermAims: z.string(),
  supportPatterns: z.string(),
  weeklyRhythmText: z.string(),
  adaptabilityNotes: z.string(),
  priorityWeight: z.number().int(),
  status: focusAreaStatusSchema,
  focusRole: focusRoleSchema,
  lastPrioritizedAt: z.string()
});

export const taskItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  isCompleted: z.boolean(),
  targetDate: z.string().nullable(),
  focusAreaId: z.string().nullable(),
  createdAt: z.string(),
  completedAt: z.string().nullable(),
  notes: z.string(),
  priority: taskPrioritySchema,
  sortIndex: z.number().int()
});

export const pomodoroSessionSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  phaseStartedAt: z.string().nullable(),
  plannedMinutes: z.number().int(),
  breakMinutes: z.number().int(),
  workSecondsCompleted: z.number().int(),
  breakSecondsCompleted: z.number().int(),
  state: pomodoroStateSchema,
  notes: z.string(),
  linkedTaskId: z.string().nullable(),
  linkedFocusAreaId: z.string().nullable()
});

export const journalEntrySchema = z.object({
  id: z.string(),
  entryDate: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  title: z.string(),
  bodyMarkdown: z.string(),
  kind: journalKindSchema,
  moodScore: z.number().int().nullable(),
  energyScore: z.number().int().nullable(),
  generatedByAI: z.boolean(),
  relatedTaskIds: z.array(z.string()),
  relatedFocusAreaIds: z.array(z.string()),
  relatedSessionIds: z.array(z.string())
});

export const documentPageSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  title: z.string(),
  bodyMarkdown: z.string(),
  kind: documentKindSchema,
  generatedByAI: z.boolean(),
  relatedTaskIds: z.array(z.string()),
  relatedFocusAreaIds: z.array(z.string()),
  relatedJournalEntryIds: z.array(z.string()),
  relatedSessionIds: z.array(z.string())
});

export const providerConfigSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  displayName: z.string(),
  providerType: providerTypeSchema,
  baseUrl: z.string(),
  modelName: z.string(),
  headersTemplate: z.record(z.string(), z.string()),
  enabled: z.boolean(),
  apiKeyReference: z.string()
});

export const myDuckMessageSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  role: myDuckMessageRoleSchema,
  body: z.string(),
  proposalKind: myDuckProposalKindSchema.nullable(),
  proposalPayload: z.string().nullable(),
  appliedAt: z.string().nullable(),
  dismissedAt: z.string().nullable(),
  relatedSectionId: appSectionIdSchema.nullable()
});

export const plannerDataSchema = z.object({
  focusAreas: z.array(focusAreaSchema),
  tasks: z.array(taskItemSchema),
  pomodoroSessions: z.array(pomodoroSessionSchema),
  journalEntries: z.array(journalEntrySchema),
  documentPages: z.array(documentPageSchema),
  providerConfigs: z.array(providerConfigSchema),
  myDuckMessages: z.array(myDuckMessageSchema)
});

export const entityCountsSchema = z.object({
  focusAreas: z.number().int().nonnegative(),
  tasks: z.number().int().nonnegative(),
  pomodoroSessions: z.number().int().nonnegative(),
  journalEntries: z.number().int().nonnegative(),
  documentPages: z.number().int().nonnegative(),
  providerConfigs: z.number().int().nonnegative(),
  myDuckMessages: z.number().int().nonnegative()
});

export type FocusAreaContract = z.infer<typeof focusAreaSchema>;
export type TaskItemContract = z.infer<typeof taskItemSchema>;
export type PomodoroSessionContract = z.infer<typeof pomodoroSessionSchema>;
export type JournalEntryContract = z.infer<typeof journalEntrySchema>;
export type DocumentPageContract = z.infer<typeof documentPageSchema>;
export type ProviderConfigContract = z.infer<typeof providerConfigSchema>;
export type MyDuckMessageContract = z.infer<typeof myDuckMessageSchema>;
export type PlannerDataContract = z.infer<typeof plannerDataSchema>;
export type EntityCountsContract = z.infer<typeof entityCountsSchema>;
