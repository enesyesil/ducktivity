import { z } from 'zod';

export const appSectionIdSchema = z.enum([
  'home',
  'tasks',
  'pomodoro',
  'journal',
  'docs',
  'focusAreas',
  'myDuck',
  'settings'
]);

export const appCategorySchema = z.enum(['ACTION', 'PLANNING', 'SETTINGS']);

export const sectionDefinitionSchema = z.object({
  id: appSectionIdSchema,
  label: z.string(),
  category: appCategorySchema,
  eyebrow: z.string(),
  title: z.string(),
  summary: z.string(),
  primaryActionLabel: z.string(),
  emptyTitle: z.string(),
  emptyBody: z.string()
});

export const shellBootstrapSchema = z.object({
  appName: z.string(),
  version: z.string(),
  platform: z.string(),
  theme: z.object({
    color: z.record(z.string(), z.string()),
    spacing: z.record(z.string(), z.number()),
    radius: z.record(z.string(), z.number()),
    contentMaxWidth: z.number(),
    sidebarWidth: z.number()
  }),
  sidebar: z.object({
    appName: z.string(),
    subtitle: z.string(),
    footerEyebrow: z.string(),
    footerBody: z.string()
  }),
  sections: z.array(sectionDefinitionSchema)
});

export const ipcErrorSchema = z.object({
  code: z.string(),
  message: z.string()
});

export type ShellBootstrapContract = z.infer<typeof shellBootstrapSchema>;
