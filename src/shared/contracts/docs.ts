import { z } from 'zod';
import { documentKindSchema, documentPageSchema } from './models.js';

export const documentFilterScopeSchema = z.enum(['All', 'Notes', 'Generated']);

export const documentEditorInputSchema = z.object({
  title: z.string(),
  bodyMarkdown: z.string(),
  kind: documentKindSchema,
  relatedTaskIds: z.array(z.string()),
  relatedFocusAreaIds: z.array(z.string()),
  relatedJournalEntryIds: z.array(z.string()),
  relatedSessionIds: z.array(z.string())
});

export const createDocumentInputSchema = documentEditorInputSchema;

export const updateDocumentInputSchema = z.object({
  id: z.string(),
  draft: documentEditorInputSchema
});

export const deleteDocumentInputSchema = z.object({
  id: z.string()
});

export const generateDocumentInputSchema = z.object({
  kind: documentKindSchema.refine((kind) => kind !== 'Note', {
    message: 'Generated documents must use a generated document kind.'
  })
});

export const docsRecommendationSchema = z.object({
  title: z.string(),
  body: z.string(),
  actionTitle: z.string().nullable(),
  actionId: z.enum(['newDocument', 'generateWeeklyReview']).nullable()
});

export const documentListResponseSchema = z.array(documentPageSchema);

export type DocumentFilterScopeContract = z.infer<typeof documentFilterScopeSchema>;
export type DocumentEditorInputContract = z.infer<typeof documentEditorInputSchema>;
export type DocsRecommendationContract = z.infer<typeof docsRecommendationSchema>;
