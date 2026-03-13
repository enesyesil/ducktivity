import { z } from 'zod';
import { appSectionIdSchema } from './app.js';
import {
  documentKindSchema,
  focusAreaStatusSchema,
  focusRoleSchema,
  journalKindSchema,
  myDuckMessageSchema,
  myDuckProposalKindSchema,
  providerConfigSchema,
  providerTypeSchema,
  taskPrioritySchema
} from './models.js';

export const providerCapabilitySchema = z.object({
  providerType: providerTypeSchema,
  displayName: z.string(),
  requiresBaseUrl: z.boolean(),
  requiresModelName: z.boolean(),
  supportsApiKey: z.boolean()
});

export const providerValidationIssueSchema = z.object({
  field: z.enum(['baseUrl', 'modelName', 'apiKey']),
  message: z.string()
});

export const providerValidationResultSchema = z.object({
  ok: z.boolean(),
  normalizedBaseUrl: z.string().nullable(),
  issues: z.array(providerValidationIssueSchema)
});

export const providerEditorInputSchema = z.object({
  displayName: z.string(),
  providerType: providerTypeSchema,
  baseUrl: z.string(),
  modelName: z.string(),
  apiKey: z.string(),
  headerLines: z.string(),
  enabled: z.boolean(),
  apiKeyReference: z.string(),
  clearStoredSecret: z.boolean()
});

export const createProviderInputSchema = providerEditorInputSchema;

export const updateProviderInputSchema = z.object({
  id: z.string(),
  draft: providerEditorInputSchema
});

export const deleteProviderInputSchema = z.object({
  id: z.string()
});

export const setProviderEnabledInputSchema = z.object({
  id: z.string(),
  enabled: z.boolean()
});

export const validateProviderInputSchema = z.object({
  id: z.string()
});

export const myDuckRuntimeHealthSchema = z.object({
  state: z.enum(['Idle', 'Starting', 'Healthy', 'Degraded']),
  statusMessage: z.string()
});

export const myDuckContextSummaryInputSchema = z.object({
  section: appSectionIdSchema
});

export const myDuckContextSummarySchema = z.object({
  section: appSectionIdSchema,
  summary: z.string()
});

export const myDuckPromptPresetSchema = z.object({
  title: z.string(),
  prompt: z.string(),
  section: appSectionIdSchema
});

export const myDuckCreateTaskPayloadSchema = z.object({
  title: z.string(),
  notes: z.string(),
  priorityRawValue: taskPrioritySchema,
  targetDateISO8601: z.string().nullable(),
  focusAreaID: z.string().nullable()
});

export const myDuckReprioritizeFocusAreaPayloadSchema = z.object({
  focusAreaID: z.string(),
  title: z.string(),
  priorityWeight: z.number().int(),
  statusRawValue: focusAreaStatusSchema,
  focusRoleRawValue: focusRoleSchema
});

export const myDuckCreatePomodoroPayloadSchema = z.object({
  plannedMinutes: z.number().int(),
  breakMinutes: z.number().int(),
  notes: z.string(),
  linkedTaskID: z.string().nullable(),
  linkedFocusAreaID: z.string().nullable()
});

export const myDuckGenerateJournalPayloadSchema = z.object({
  title: z.string(),
  bodyMarkdown: z.string(),
  kindRawValue: journalKindSchema,
  moodScore: z.number().int().nullable(),
  energyScore: z.number().int().nullable(),
  relatedTaskIDs: z.array(z.string()),
  relatedFocusAreaIDs: z.array(z.string()),
  relatedSessionIDs: z.array(z.string()),
  generatedByAI: z.boolean()
});

export const myDuckGenerateDocumentPayloadSchema = z.object({
  title: z.string(),
  bodyMarkdown: z.string(),
  kindRawValue: documentKindSchema,
  relatedTaskIDs: z.array(z.string()),
  relatedFocusAreaIDs: z.array(z.string()),
  relatedJournalEntryIDs: z.array(z.string()),
  relatedSessionIDs: z.array(z.string()),
  generatedByAI: z.boolean()
});

export const myDuckProposalSchema = z.object({
  id: z.string(),
  kind: myDuckProposalKindSchema,
  summary: z.string(),
  payloadJSON: z.string()
});

export const myDuckChatResponseSchema = z.object({
  assistantText: z.string(),
  proposals: z.array(myDuckProposalSchema),
  recommendations: z.array(z.string()),
  metadata: z.record(z.string(), z.string())
});

export const myDuckSendPromptInputSchema = z.object({
  prompt: z.string(),
  section: appSectionIdSchema,
  providerId: z.string().nullable().optional()
});

export const myDuckSendPromptResultSchema = z.object({
  createdMessages: z.array(myDuckMessageSchema)
});

export const myDuckProposalActionInputSchema = z.object({
  messageId: z.string()
});

export const myDuckProposalActionResultSchema = z.object({
  updatedMessage: myDuckMessageSchema,
  systemMessage: myDuckMessageSchema,
  targetSectionId: appSectionIdSchema.nullable()
});

export const myDuckRecommendationUpgradeInputSchema = z.object({
  section: appSectionIdSchema,
  localTitle: z.string(),
  localBody: z.string(),
  actionTitle: z.string().nullable(),
  contextSummary: z.string()
});

export const myDuckRecommendationUpgradeSchema = z.object({
  title: z.string(),
  body: z.string(),
  metadata: z.record(z.string(), z.string())
});

export type ProviderCapabilityContract = z.infer<typeof providerCapabilitySchema>;
export type ProviderValidationResultContract = z.infer<typeof providerValidationResultSchema>;
export type ProviderEditorInputContract = z.infer<typeof providerEditorInputSchema>;
export type MyDuckRuntimeHealthContract = z.infer<typeof myDuckRuntimeHealthSchema>;
export type MyDuckContextSummaryContract = z.infer<typeof myDuckContextSummarySchema>;
export type MyDuckPromptPresetContract = z.infer<typeof myDuckPromptPresetSchema>;
export type ProviderConfigContract = z.infer<typeof providerConfigSchema>;
export type MyDuckSendPromptResultContract = z.infer<typeof myDuckSendPromptResultSchema>;
export type MyDuckProposalActionResultContract = z.infer<typeof myDuckProposalActionResultSchema>;
export type MyDuckRecommendationUpgradeContract = z.infer<
  typeof myDuckRecommendationUpgradeSchema
>;
