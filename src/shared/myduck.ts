import type { AppSectionId } from './app.js';
import { makeHomeAnalyticsSnapshot } from './home.js';
import type {
  DocumentPage,
  FocusArea,
  JournalEntry,
  PomodoroSession,
  ProviderConfig,
  ProviderType,
  TaskItem
} from './models.js';
import { orderFocusAreas } from './focusAreas.js';
import { getTotalFocusedMinutes } from './pomodoro.js';
import { getOpenTasks } from './tasks.js';

export const MYDUCK_RUNTIME_STATES = ['Idle', 'Starting', 'Healthy', 'Degraded'] as const;
export type MyDuckRuntimeState = (typeof MYDUCK_RUNTIME_STATES)[number];

export type ProviderCapability = {
  providerType: ProviderType;
  displayName: string;
  requiresBaseUrl: boolean;
  requiresModelName: boolean;
  supportsApiKey: boolean;
};

export type ProviderValidationIssue = {
  field: 'baseUrl' | 'modelName' | 'apiKey';
  message: string;
};

export type ProviderValidationResult = {
  ok: boolean;
  normalizedBaseUrl: string | null;
  issues: ProviderValidationIssue[];
};

export type ProviderEditorInput = {
  displayName: string;
  providerType: ProviderType;
  baseUrl: string;
  modelName: string;
  apiKey: string;
  headerLines: string;
  enabled: boolean;
  apiKeyReference: string;
  clearStoredSecret: boolean;
};

export type MyDuckRuntimeHealth = {
  state: MyDuckRuntimeState;
  statusMessage: string;
};

export type MyDuckPromptPreset = {
  title: string;
  prompt: string;
  section: AppSectionId;
};

export type MyDuckContextSummary = {
  section: AppSectionId;
  summary: string;
};

export const PROVIDER_CAPABILITIES: readonly ProviderCapability[] = [
  {
    providerType: 'OpenAI Compatible',
    displayName: 'OpenAI Compatible',
    requiresBaseUrl: true,
    requiresModelName: true,
    supportsApiKey: true
  },
  {
    providerType: 'Anthropic',
    displayName: 'Anthropic',
    requiresBaseUrl: false,
    requiresModelName: true,
    supportsApiKey: true
  },
  {
    providerType: 'Google',
    displayName: 'Google',
    requiresBaseUrl: false,
    requiresModelName: true,
    supportsApiKey: true
  },
  {
    providerType: 'Ollama',
    displayName: 'Ollama',
    requiresBaseUrl: false,
    requiresModelName: true,
    supportsApiKey: false
  },
  {
    providerType: 'Bedrock',
    displayName: 'Bedrock',
    requiresBaseUrl: false,
    requiresModelName: true,
    supportsApiKey: false
  }
] as const;

export const MYDUCK_PROMPT_PRESETS: readonly MyDuckPromptPreset[] = [
  {
    title: 'Create tasks',
    prompt: 'Create task for my next smallest useful step.',
    section: 'tasks'
  },
  {
    title: 'How am I doing?',
    prompt: 'How am I doing based on my current planner state?',
    section: 'home'
  },
  {
    title: 'Reprioritize focus',
    prompt: 'Reprioritize my focus areas and promote the main one.',
    section: 'focusAreas'
  },
  {
    title: 'Plan pomodoro',
    prompt: 'Plan my next pomodoro session from the current tasks.',
    section: 'pomodoro'
  },
  {
    title: 'Generate journal',
    prompt: 'Generate a daily journal reflection from the current state.',
    section: 'journal'
  },
  {
    title: 'Generate weekly doc',
    prompt: 'Generate a weekly review doc from the current state.',
    section: 'docs'
  }
] as const;

export function createDefaultProviderEditorInput(): ProviderEditorInput {
  return {
    displayName: '',
    providerType: 'OpenAI Compatible',
    baseUrl: '',
    modelName: '',
    apiKey: '',
    headerLines: '',
    enabled: true,
    apiKeyReference: '',
    clearStoredSecret: false
  };
}

export function createProviderEditorInput(
  provider?: ProviderConfig | null
): ProviderEditorInput {
  if (!provider) {
    return createDefaultProviderEditorInput();
  }

  return {
    displayName: provider.displayName,
    providerType: provider.providerType,
    baseUrl: provider.baseUrl,
    modelName: provider.modelName,
    apiKey: '',
    headerLines: serializeProviderHeaders(provider.headersTemplate),
    enabled: provider.enabled,
    apiKeyReference: provider.apiKeyReference,
    clearStoredSecret: false
  };
}

export function normalizeProviderEditorInput(input: ProviderEditorInput): ProviderEditorInput {
  return {
    ...input,
    displayName: input.displayName.trim(),
    baseUrl: input.baseUrl.trim(),
    modelName: input.modelName.trim(),
    apiKey: input.apiKey.trim(),
    headerLines: input.headerLines
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .join('\n'),
    apiKeyReference: input.apiKeyReference.trim()
  };
}

export function getProviderCapability(providerType: ProviderType): ProviderCapability {
  return PROVIDER_CAPABILITIES.find((capability) => capability.providerType === providerType)
    ?? PROVIDER_CAPABILITIES[0]!;
}

export function getProviderDefaultBaseUrl(providerType: ProviderType): string | null {
  switch (providerType) {
    case 'OpenAI Compatible':
      return null;
    case 'Anthropic':
      return 'https://api.anthropic.com';
    case 'Google':
      return 'https://generativelanguage.googleapis.com';
    case 'Ollama':
      return 'http://127.0.0.1:11434';
    case 'Bedrock':
      return 'https://bedrock-runtime.{region}.amazonaws.com';
  }
}

export function getNormalizedProviderBaseUrl(
  providerType: ProviderType,
  baseUrl: string
): string | null {
  const trimmed = baseUrl.trim();
  if (trimmed.length > 0) {
    return trimmed;
  }

  return getProviderDefaultBaseUrl(providerType);
}

export function validateProviderConfig({
  providerType,
  baseUrl,
  modelName,
  secretPresent
}: {
  providerType: ProviderType;
  baseUrl: string;
  modelName: string;
  secretPresent: boolean;
}): ProviderValidationResult {
  const capability = getProviderCapability(providerType);
  const normalizedBaseUrl = getNormalizedProviderBaseUrl(providerType, baseUrl);
  const issues: ProviderValidationIssue[] = [];

  if (capability.requiresBaseUrl && normalizedBaseUrl === null) {
    issues.push({
      field: 'baseUrl',
      message: 'A base URL is required for this provider.'
    });
  }

  if (normalizedBaseUrl !== null) {
    try {
      new URL(normalizedBaseUrl);
    } catch {
      issues.push({
        field: 'baseUrl',
        message: 'The base URL must be a valid absolute URL.'
      });
    }
  }

  if (capability.requiresModelName && modelName.trim().length === 0) {
    issues.push({
      field: 'modelName',
      message: 'Pick a model name before using this provider.'
    });
  }

  if (capability.supportsApiKey && !secretPresent) {
    issues.push({
      field: 'apiKey',
      message: 'Store an API key in Keychain before validating this provider.'
    });
  }

  return {
    ok: issues.length === 0,
    normalizedBaseUrl,
    issues
  };
}

export function parseProviderHeaders(headerLines: string): Record<string, string> {
  return headerLines
    .split(/\r?\n/)
    .reduce<Record<string, string>>((headers, line) => {
      const parts = line.split(':', 2);

      if (parts.length < 2) {
        return headers;
      }

      const key = parts[0]?.trim() ?? '';
      const value = parts[1]?.trim() ?? '';

      if (!key || !value) {
        return headers;
      }

      headers[key] = value;
      return headers;
    }, {});
}

export function serializeProviderHeaders(headersTemplate: Record<string, string>): string {
  return Object.entries(headersTemplate)
    .sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey, undefined, { sensitivity: 'base' }))
    .map(([key, value]) => `${key}: ${value}`)
    .join('\n');
}

export function resolveProviderApiKeyReference(
  input: ProviderEditorInput,
  existingProvider?: ProviderConfig | null
): string {
  if (existingProvider?.apiKeyReference) {
    return existingProvider.apiKeyReference;
  }

  if (input.apiKeyReference.trim().length > 0) {
    return input.apiKeyReference.trim();
  }

  return `provider.${cryptoRandomString()}`;
}

export function createProviderConfig(
  id: string,
  input: ProviderEditorInput,
  createdAt: string,
  updatedAt: string,
  apiKeyReference: string
): ProviderConfig {
  const normalized = normalizeProviderEditorInput(input);

  return {
    id,
    createdAt,
    updatedAt,
    displayName: normalized.displayName || normalized.providerType,
    providerType: normalized.providerType,
    baseUrl: normalized.baseUrl,
    modelName: normalized.modelName,
    headersTemplate: parseProviderHeaders(normalized.headerLines),
    enabled: normalized.enabled,
    apiKeyReference
  };
}

export function updateProviderConfig(
  provider: ProviderConfig,
  input: ProviderEditorInput,
  updatedAt: string,
  apiKeyReference: string
): ProviderConfig {
  const normalized = normalizeProviderEditorInput(input);

  return {
    ...provider,
    updatedAt,
    displayName: normalized.displayName || normalized.providerType,
    providerType: normalized.providerType,
    baseUrl: normalized.baseUrl,
    modelName: normalized.modelName,
    headersTemplate: parseProviderHeaders(normalized.headerLines),
    enabled: normalized.enabled,
    apiKeyReference
  };
}

export function orderProviderConfigs(providers: readonly ProviderConfig[]): ProviderConfig[] {
  return [...providers].sort((left, right) => {
    if (left.enabled !== right.enabled) {
      return left.enabled ? -1 : 1;
    }

    if (left.updatedAt !== right.updatedAt) {
      return right.updatedAt.localeCompare(left.updatedAt);
    }

    return left.displayName.localeCompare(right.displayName, undefined, { sensitivity: 'base' });
  });
}

export function makeMyDuckRuntimeHealth(
  state: MyDuckRuntimeState,
  statusMessage: string
): MyDuckRuntimeHealth {
  return { state, statusMessage };
}

export function makeMyDuckContextSummary({
  section,
  tasks,
  focusAreas,
  sessions,
  journalEntries,
  documents,
  now = new Date()
}: {
  section: AppSectionId;
  tasks: readonly TaskItem[];
  focusAreas: readonly FocusArea[];
  sessions: readonly PomodoroSession[];
  journalEntries: readonly JournalEntry[];
  documents: readonly DocumentPage[];
  now?: Date;
}): string {
  const orderedTasks = getOpenTasks(tasks);
  const orderedFocusAreas = orderFocusAreas(focusAreas).filter((area) => area.status === 'Active');
  const orderedSessions = [...sessions].sort((left, right) =>
    (right.startedAt ?? right.createdAt).localeCompare(left.startedAt ?? left.createdAt)
  );
  const orderedJournalEntries = [...journalEntries].sort((left, right) => right.entryDate.localeCompare(left.entryDate));
  const orderedDocuments = [...documents].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  const topTaskTitles = orderedTasks.slice(0, 3).map((task) => task.title).join(', ') || 'none';
  const topAreaTitles = orderedFocusAreas.slice(0, 3).map((area) => area.title).join(', ') || 'none';
  const focusedMinutes = getTotalFocusedMinutes(orderedSessions, now);

  switch (section) {
    case 'home': {
      const snapshot = makeHomeAnalyticsSnapshot({
        tasks,
        focusAreas,
        sessions,
        journalEntries,
        now
      });

      return `Home summary. Open tasks: ${snapshot.openTasksCount}. Overdue: ${snapshot.overdueTasksCount}. Active focus areas: ${snapshot.activeFocusAreasCount}. Focused minutes last 7 days: ${snapshot.focusedMinutesLast7Days}. Journal streak: ${snapshot.journalStreakDays}. Status: ${snapshot.statusTitle}`;
    }
    case 'tasks':
      return `Tasks summary. Open tasks: ${orderedTasks.length}. Completed tasks: ${tasks.filter((task) => task.isCompleted).length}. Top open tasks: ${topTaskTitles}. Active focus areas: ${topAreaTitles}.`;
    case 'focusAreas':
      return `Focus area summary. Active: ${orderedFocusAreas.length}. Total focus areas: ${focusAreas.length}. Top areas: ${topAreaTitles}.`;
    case 'pomodoro':
      return `Pomodoro summary. Active sessions: ${sessions.filter((session) => session.state === 'Running Work' || session.state === 'Paused Work' || session.state === 'Running Break' || session.state === 'Paused Break').length}. Completed sessions: ${sessions.filter((session) => session.state === 'Completed').length}. Total focus minutes: ${focusedMinutes}.`;
    case 'journal':
      return `Journal summary. Entries: ${journalEntries.length}. Recent titles: ${orderedJournalEntries.slice(0, 3).map((entry) => entry.title).join(', ') || 'none'}. Open tasks: ${orderedTasks.length}.`;
    case 'docs':
      return `Docs summary. Pages: ${documents.length}. Generated pages: ${documents.filter((page) => page.generatedByAI).length}. Recent pages: ${orderedDocuments.slice(0, 3).map((page) => page.title).join(', ') || 'none'}.`;
    case 'myDuck':
      return `MyDuck summary. Open tasks: ${orderedTasks.length}. Active focus areas: ${orderedFocusAreas.length}. Focus minutes: ${focusedMinutes}. Journal entries: ${journalEntries.length}. Docs: ${documents.length}.`;
    case 'settings':
      return `Settings summary. Open tasks: ${orderedTasks.length}. Active focus areas: ${orderedFocusAreas.length}. Journal entries: ${journalEntries.length}. Docs: ${documents.length}. Storage and provider setup live outside the planner surfaces.`;
  }
}

function cryptoRandomString(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}
