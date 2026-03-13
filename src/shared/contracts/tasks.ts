import { z } from 'zod';
import { taskItemSchema, taskPrioritySchema } from './models.js';

export const taskListModeSchema = z.enum(['Ready', 'All', 'Done']);

export const taskEditorInputSchema = z.object({
  title: z.string(),
  notes: z.string(),
  priority: taskPrioritySchema,
  hasDueDate: z.boolean(),
  targetDate: z.string(),
  selectedFocusAreaId: z.string().nullable()
});

export const createTaskInputSchema = taskEditorInputSchema;

export const updateTaskInputSchema = z.object({
  id: z.string(),
  draft: taskEditorInputSchema
});

export const setTaskCompletedInputSchema = z.object({
  id: z.string(),
  isCompleted: z.boolean()
});

export const deleteTaskInputSchema = z.object({
  id: z.string()
});

export const taskRecommendationSchema = z.object({
  title: z.string(),
  body: z.string(),
  actionTitle: z.string().nullable(),
  actionId: z.enum(['newTask', 'openFocusAreas', 'openPomodoro']).nullable()
});

export const taskListResponseSchema = z.array(taskItemSchema);

export type TaskEditorInputContract = z.infer<typeof taskEditorInputSchema>;
export type TaskListModeContract = z.infer<typeof taskListModeSchema>;
export type TaskRecommendationContract = z.infer<typeof taskRecommendationSchema>;
