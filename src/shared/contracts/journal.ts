import { z } from 'zod';
import { journalEntrySchema, journalKindSchema } from './models.js';

export const journalFilterScopeSchema = z.enum(['All', 'Notes', 'Daily', 'Weekly']);

export const journalEditorInputSchema = z.object({
  title: z.string(),
  entryDate: z.string(),
  bodyMarkdown: z.string(),
  kind: journalKindSchema,
  includeMood: z.boolean(),
  moodScore: z.number().int().min(1).max(5),
  includeEnergy: z.boolean(),
  energyScore: z.number().int().min(1).max(5),
  relatedTaskIds: z.array(z.string()),
  relatedFocusAreaIds: z.array(z.string()),
  relatedSessionIds: z.array(z.string())
});

export const createJournalInputSchema = journalEditorInputSchema;

export const updateJournalInputSchema = z.object({
  id: z.string(),
  draft: journalEditorInputSchema
});

export const deleteJournalInputSchema = z.object({
  id: z.string()
});

export const generateJournalInputSchema = z.object({
  kind: journalKindSchema.refine((kind) => kind !== 'Note', {
    message: 'Generated journal entries must be reflections.'
  })
});

export const journalRecommendationSchema = z.object({
  title: z.string(),
  body: z.string(),
  actionTitle: z.string().nullable(),
  actionId: z.enum(['newJournalEntry', 'generateDailyReflection']).nullable()
});

export const journalListResponseSchema = z.array(journalEntrySchema);

export type JournalFilterScopeContract = z.infer<typeof journalFilterScopeSchema>;
export type JournalEditorInputContract = z.infer<typeof journalEditorInputSchema>;
export type JournalRecommendationContract = z.infer<typeof journalRecommendationSchema>;
