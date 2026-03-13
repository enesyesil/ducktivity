export const APP_CATEGORIES = ['ACTION', 'PLANNING', 'SETTINGS'] as const;

export type AppCategory = (typeof APP_CATEGORIES)[number];

export const APP_SECTION_IDS = [
  'home',
  'tasks',
  'pomodoro',
  'journal',
  'docs',
  'focusAreas',
  'myDuck',
  'settings'
] as const;

export type AppSectionId = (typeof APP_SECTION_IDS)[number];

export type SectionDefinition = {
  id: AppSectionId;
  label: string;
  category: AppCategory;
  eyebrow: string;
  title: string;
  summary: string;
  primaryActionLabel: string;
  emptyTitle: string;
  emptyBody: string;
};

export const DUCKTIVITY_THEME = {
  color: {
    bgBase: '#F8F5EF',
    bgSidebar: '#F3EFE7',
    surfaceWhite: '#FFFDFC',
    surfaceOffWhite: '#FCFAF6',
    accentOrange: '#EBDDCB',
    accentGreen: '#E5EEE1',
    accentBlue: '#E8EEF5',
    accentPurple: '#F0EAF3',
    accentYellow: '#F5ECCD',
    accentBronze: '#8D6543',
    accentMoss: '#4E6852',
    selectionFill: '#EEE6DA',
    selectionBorder: '#DCCEBE',
    textDark: '#1E1D1A',
    textMuted: '#67635B',
    textLight: '#9B958A',
    borderLight: '#E6E0D5',
    borderMedium: '#D9D1C4'
  },
  spacing: {
    tiny: 4,
    small: 8,
    medium: 16,
    large: 24,
    xLarge: 32,
    hero: 40
  },
  radius: {
    pill: 8,
    badge: 8,
    card: 10,
    window: 12
  },
  contentMaxWidth: 1220,
  sidebarWidth: 288
} as const;

export type DucktivityTheme = typeof DUCKTIVITY_THEME;

export const SIDEBAR_COPY = {
  appName: 'Ducktivity',
  subtitle: 'Calm planner',
  footerEyebrow: 'LOCAL FIRST',
  footerBody: 'Clear, quiet planning with lower visual noise.'
} as const;

export const SECTION_DEFINITIONS: readonly SectionDefinition[] = [
  {
    id: 'home',
    label: 'Home',
    category: 'ACTION',
    eyebrow: 'OVERVIEW',
    title: 'Today',
    summary:
      'A calmer overview of task load, focus balance, recent rhythm, and the next small adjustment worth making.',
    primaryActionLabel: 'Open tasks',
    emptyTitle: 'Nothing here yet',
    emptyBody:
      'Start by adding a task or a focus area. Small steps keep the planner quiet.'
  },
  {
    id: 'tasks',
    label: 'Tasks',
    category: 'ACTION',
    eyebrow: 'ACTION',
    title: 'Tasks',
    summary:
      'Capture what needs doing before it turns into overhead. Keep filters quiet and linking optional.',
    primaryActionLabel: 'New task',
    emptyTitle: 'No tasks yet',
    emptyBody: 'Add one concrete next step instead of building a backlog all at once.'
  },
  {
    id: 'pomodoro',
    label: 'Pomodoro',
    category: 'ACTION',
    eyebrow: 'TIMER',
    title: 'Pomodoro',
    summary:
      'Run one focus block at a time, keep sessions linked to real work, and let breaks resolve automatically.',
    primaryActionLabel: 'New session',
    emptyTitle: 'No sessions yet',
    emptyBody: 'Create a short focus block and keep it grounded in a real task.'
  },
  {
    id: 'journal',
    label: 'Journal',
    category: 'ACTION',
    eyebrow: 'ARCHIVE',
    title: 'Journal',
    summary:
      'Keep manual notes and generated reflections in the same calm place so review stays grounded in real work.',
    primaryActionLabel: 'New entry',
    emptyTitle: 'No entries yet',
    emptyBody: 'Write a short reflection now and layer on generated prompts later.'
  },
  {
    id: 'docs',
    label: 'Docs',
    category: 'ACTION',
    eyebrow: 'RESOURCES',
    title: 'Docs',
    summary:
      'Keep structured summaries, plans, and reviews close to the underlying tasks, focus areas, journals, and sessions.',
    primaryActionLabel: 'New doc',
    emptyTitle: 'No documents yet',
    emptyBody: 'Start with one page so later summaries and reviews have a stable place to live.'
  },
  {
    id: 'focusAreas',
    label: 'Focus areas',
    category: 'PLANNING',
    eyebrow: 'PLANNER',
    title: 'Focus areas',
    summary:
      'Keep the important areas of life visible without making the planner louder than the work.',
    primaryActionLabel: 'New area',
    emptyTitle: 'No focus areas yet',
    emptyBody:
      'Start with one area that needs the most protection this week. Keep it small and editable.'
  },
  {
    id: 'myDuck',
    label: 'MyDuck',
    category: 'ACTION',
    eyebrow: 'ASSISTANT',
    title: 'MyDuck',
    summary:
      'Talk through the current planner state, stage proposal-based changes, and keep AI help separate from configuration.',
    primaryActionLabel: 'New prompt',
    emptyTitle: 'No messages yet',
    emptyBody:
      'Use a preset or a short prompt to stage the first proposal. Nothing changes until you apply it.'
  },
  {
    id: 'settings',
    label: 'Settings',
    category: 'SETTINGS',
    eyebrow: 'SYSTEM',
    title: 'Settings',
    summary:
      'Keep storage tools, provider setup, and desktop runtime details in one place so the working surfaces stay quieter.',
    primaryActionLabel: 'Add provider',
    emptyTitle: 'No settings loaded',
    emptyBody:
      'This surface keeps storage, local diagnostics, and AI provider setup out of the planning views.'
  }
] as const;

export type ShellBootstrap = {
  appName: string;
  version: string;
  platform: string;
  theme: DucktivityTheme;
  sidebar: typeof SIDEBAR_COPY;
  sections: readonly SectionDefinition[];
};

export function groupSectionsByCategory(
  sections: readonly SectionDefinition[]
): Record<AppCategory, SectionDefinition[]> {
  return {
    ACTION: sections.filter((section) => section.category === 'ACTION'),
    PLANNING: sections.filter((section) => section.category === 'PLANNING'),
    SETTINGS: sections.filter((section) => section.category === 'SETTINGS')
  };
}

export function getSectionDefinition(sectionId: AppSectionId): SectionDefinition {
  const section = SECTION_DEFINITIONS.find((item) => item.id === sectionId);

  if (!section) {
    throw new Error(`Unknown section: ${sectionId}`);
  }

  return section;
}

export function createShellBootstrap(version: string, platform: string): ShellBootstrap {
  return {
    appName: SIDEBAR_COPY.appName,
    version,
    platform,
    theme: DUCKTIVITY_THEME,
    sidebar: SIDEBAR_COPY,
    sections: SECTION_DEFINITIONS
  };
}
