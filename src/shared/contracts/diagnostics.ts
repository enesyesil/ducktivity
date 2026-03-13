import { z } from 'zod';
import { entityCountsSchema } from './models.js';

export const appHealthSchema = z.object({
  appName: z.string(),
  version: z.string(),
  platform: z.string(),
  databasePath: z.string(),
  userDataPath: z.string(),
  schemaVersion: z.number().int().nonnegative(),
  ready: z.boolean()
});

export const diagnosticsSnapshotSchema = z.object({
  databasePath: z.string(),
  userDataPath: z.string(),
  schemaVersion: z.number().int().nonnegative(),
  counts: entityCountsSchema,
  isEmpty: z.boolean()
});

export const homeRecommendationSchema = z.object({
  title: z.string(),
  body: z.string(),
  actionTitle: z.string().nullable(),
  actionId: z
    .enum(['openTasks', 'openFocusAreas', 'openPomodoro', 'openJournal', 'openDocs'])
    .nullable()
});

export const homeAnalyticsSnapshotSchema = z.object({
  openTasksCount: z.number().int().nonnegative(),
  completedTasksCount: z.number().int().nonnegative(),
  completedLast7Days: z.number().int().nonnegative(),
  overdueTasksCount: z.number().int().nonnegative(),
  activeFocusAreasCount: z.number().int().nonnegative(),
  areasNeedingSetupCount: z.number().int().nonnegative(),
  focusedMinutesLast7Days: z.number().int().nonnegative(),
  journalEntriesLast7Days: z.number().int().nonnegative(),
  journalStreakDays: z.number().int().nonnegative(),
  completionRatePercent: z.number().int().nonnegative(),
  moodAverage: z.number().nullable(),
  energyAverage: z.number().nullable(),
  statusTitle: z.string(),
  statusBody: z.string()
});

export const homeTaskPreviewSchema = z.object({
  id: z.string(),
  title: z.string(),
  priority: z.enum(['Low', 'Medium', 'High']),
  targetDate: z.string().nullable(),
  focusAreaTitle: z.string().nullable(),
  focusAreaThemeHex: z.string().nullable(),
  isOverdue: z.boolean()
});

export const homeFocusAreaPreviewSchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string(),
  themeHex: z.string(),
  priorityWeight: z.number().int(),
  focusRole: z.enum(['Primary', 'Secondary', 'Supporting']),
  openTasksCount: z.number().int().nonnegative(),
  needsSetup: z.boolean()
});

export const homeSignalSchema = z.object({
  id: z.enum(['taskPressure', 'focusSetup', 'reflection']),
  title: z.string(),
  body: z.string(),
  tone: z.enum(['neutral', 'positive', 'warning'])
});

export const homeSnapshotSchema = z.object({
  counts: entityCountsSchema,
  analytics: homeAnalyticsSnapshotSchema,
  recommendation: homeRecommendationSchema,
  nextUpTasks: z.array(homeTaskPreviewSchema),
  topFocusAreas: z.array(homeFocusAreaPreviewSchema),
  signals: z.array(homeSignalSchema)
});

export type AppHealthContract = z.infer<typeof appHealthSchema>;
export type DiagnosticsSnapshotContract = z.infer<typeof diagnosticsSnapshotSchema>;
export type HomeSnapshotContract = z.infer<typeof homeSnapshotSchema>;
