import { z } from 'zod';
import { pomodoroSessionSchema } from './models.js';

export const pomodoroEditorInputSchema = z.object({
  plannedMinutes: z.number().int().min(5).max(120),
  breakMinutes: z.number().int().min(0).max(30),
  notes: z.string(),
  selectedTaskId: z.string().nullable(),
  selectedFocusAreaId: z.string().nullable()
});

export const createPomodoroInputSchema = pomodoroEditorInputSchema;

export const updatePomodoroInputSchema = z.object({
  id: z.string(),
  draft: pomodoroEditorInputSchema
});

export const pomodoroSessionActionInputSchema = z.object({
  id: z.string()
});

export const pomodoroRecommendationSchema = z.object({
  title: z.string(),
  body: z.string(),
  actionTitle: z.string().nullable(),
  actionId: z.enum(['openTasks', 'newPomodoroSession']).nullable()
});

export const pomodoroListResponseSchema = z.array(pomodoroSessionSchema);

export type PomodoroEditorInputContract = z.infer<typeof pomodoroEditorInputSchema>;
export type PomodoroRecommendationContract = z.infer<typeof pomodoroRecommendationSchema>;
