import {
  MYDUCK_PROMPT_PRESETS,
  PROVIDER_CAPABILITIES,
  createProviderConfig,
  getProviderDefaultBaseUrl,
  makeMyDuckContextSummary,
  orderProviderConfigs,
  parseProviderHeaders,
  serializeProviderHeaders,
  updateProviderConfig,
  validateProviderConfig
} from '@shared/myduck';
import { populatedPlannerFixture } from '@shared/fixtures/plannerFixtures';

describe('shared MyDuck helpers', () => {
  it('keeps the provider catalog, prompt presets, and default base URLs stable', () => {
    expect(PROVIDER_CAPABILITIES.map((capability) => capability.providerType)).toEqual([
      'OpenAI Compatible',
      'Anthropic',
      'Google',
      'Ollama',
      'Bedrock'
    ]);
    expect(MYDUCK_PROMPT_PRESETS.map((preset) => preset.title)).toEqual([
      'Create tasks',
      'How am I doing?',
      'Reprioritize focus',
      'Plan pomodoro',
      'Generate journal',
      'Generate weekly doc'
    ]);
    expect(getProviderDefaultBaseUrl('Anthropic')).toBe('https://api.anthropic.com');
    expect(getProviderDefaultBaseUrl('Ollama')).toBe('http://127.0.0.1:11434');
    expect(getProviderDefaultBaseUrl('OpenAI Compatible')).toBeNull();
  });

  it('validates provider requirements deterministically', () => {
    expect(
      validateProviderConfig({
        providerType: 'OpenAI Compatible',
        baseUrl: '',
        modelName: '',
        secretPresent: false
      })
    ).toEqual({
      ok: false,
      normalizedBaseUrl: null,
      issues: [
        {
          field: 'baseUrl',
          message: 'A base URL is required for this provider.'
        },
        {
          field: 'modelName',
          message: 'Pick a model name before using this provider.'
        },
        {
          field: 'apiKey',
          message: 'Store an API key in Keychain before validating this provider.'
        }
      ]
    });

    expect(
      validateProviderConfig({
        providerType: 'Ollama',
        baseUrl: '',
        modelName: 'qwen2.5:latest',
        secretPresent: false
      })
    ).toEqual({
      ok: true,
      normalizedBaseUrl: 'http://127.0.0.1:11434',
      issues: []
    });
  });

  it('parses provider headers and round-trips config updates', () => {
    expect(
      parseProviderHeaders('Authorization: Bearer token\nX-Feature: calm')
    ).toEqual({
      Authorization: 'Bearer token',
      'X-Feature': 'calm'
    });
    expect(
      serializeProviderHeaders({
        'X-Feature': 'calm',
        Authorization: 'Bearer token'
      })
    ).toBe('Authorization: Bearer token\nX-Feature: calm');

    const created = createProviderConfig(
      'provider-1',
      {
        displayName: '',
        providerType: 'Anthropic',
        baseUrl: '',
        modelName: 'claude-3-7-sonnet',
        apiKey: 'secret',
        headerLines: 'X-Team: Planner',
        enabled: true,
        apiKeyReference: 'provider.anthropic',
        clearStoredSecret: false
      },
      '2026-03-11T12:00:00.000Z',
      '2026-03-11T12:00:00.000Z',
      'provider.anthropic'
    );

    expect(created).toMatchObject({
      displayName: 'Anthropic',
      providerType: 'Anthropic',
      headersTemplate: {
        'X-Team': 'Planner'
      },
      enabled: true
    });

    expect(
      updateProviderConfig(
        created,
        {
          displayName: 'Anthropic work',
          providerType: 'Anthropic',
          baseUrl: 'https://api.anthropic.com',
          modelName: 'claude-3-7-sonnet',
          apiKey: '',
          headerLines: '',
          enabled: false,
          apiKeyReference: '',
          clearStoredSecret: false
        },
        '2026-03-11T13:00:00.000Z',
        'provider.anthropic'
      )
    ).toMatchObject({
      displayName: 'Anthropic work',
      enabled: false,
      updatedAt: '2026-03-11T13:00:00.000Z'
    });
  });

  it('orders providers and builds section summaries from planner data', () => {
    const fixture = populatedPlannerFixture();
    const providers = orderProviderConfigs([
      {
        ...fixture.providerConfigs[0]!,
        id: 'disabled-provider',
        displayName: 'Disabled provider',
        enabled: false,
        updatedAt: '2026-03-11T11:00:00.000Z'
      },
      {
        ...fixture.providerConfigs[0]!,
        id: 'enabled-provider',
        displayName: 'Enabled provider',
        enabled: true,
        updatedAt: '2026-03-11T10:00:00.000Z'
      }
    ]);

    expect(providers.map((provider) => provider.id)).toEqual([
      'enabled-provider',
      'disabled-provider'
    ]);

    expect(
      makeMyDuckContextSummary({
        section: 'tasks',
        tasks: fixture.tasks,
        focusAreas: fixture.focusAreas,
        sessions: fixture.pomodoroSessions,
        journalEntries: fixture.journalEntries,
        documents: fixture.documentPages,
        now: new Date('2026-03-11T12:00:00.000Z')
      })
    ).toBe(
      'Tasks summary. Open tasks: 1. Completed tasks: 1. Top open tasks: Refine the planner shell. Active focus areas: Health, Deep work.'
    );
  });
});
