import { z } from 'zod';
import { focusAreaSchema, focusAreaStatusSchema, focusRoleSchema } from './models.js';

export const focusAreaEditorInputSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
  themeHex: z.string(),
  priorityWeight: z.number().int().min(0).max(100),
  status: focusAreaStatusSchema,
  focusRole: focusRoleSchema,
  longTermAims: z.string(),
  supportPatterns: z.string(),
  weeklyRhythmText: z.string(),
  adaptabilityNotes: z.string()
});

export const createFocusAreaInputSchema = focusAreaEditorInputSchema;

export const updateFocusAreaInputSchema = z.object({
  id: z.string(),
  draft: focusAreaEditorInputSchema
});

export const adjustFocusAreaPriorityInputSchema = z.object({
  id: z.string(),
  delta: z.number().int()
});

export const setFocusAreaStatusInputSchema = z.object({
  id: z.string(),
  status: focusAreaStatusSchema
});

export const setFocusAreaRoleInputSchema = z.object({
  id: z.string(),
  focusRole: focusRoleSchema
});

export const deleteFocusAreaInputSchema = z.object({
  id: z.string()
});

export const focusAreaRecommendationSchema = z.object({
  title: z.string(),
  body: z.string(),
  actionTitle: z.string().nullable(),
  actionId: z.enum(['openTasks']).nullable()
});

export const focusAreaListResponseSchema = z.array(focusAreaSchema);

export type FocusAreaEditorInputContract = z.infer<typeof focusAreaEditorInputSchema>;
export type FocusAreaRecommendationContract = z.infer<typeof focusAreaRecommendationSchema>;
