import { randomUUID } from 'node:crypto';
import type { AppSectionId } from '../../shared/app.js';
import type {
  MyDuckContextSummary,
  MyDuckPromptPreset,
  MyDuckRuntimeHealth,
  ProviderCapability,
  ProviderEditorInput,
  ProviderValidationResult
} from '../../shared/myduck.js';
import {
  MYDUCK_PROMPT_PRESETS,
  PROVIDER_CAPABILITIES,
  createProviderConfig,
  makeMyDuckContextSummary,
  makeMyDuckRuntimeHealth,
  orderProviderConfigs,
  resolveProviderApiKeyReference,
  updateProviderConfig,
  validateProviderConfig
} from '../../shared/myduck.js';
import type { ProviderConfig } from '../../shared/models.js';
import type { DucktivityRepositories } from '../persistence/repositories.js';
import type { ProviderSecretStore } from './providerSecrets.js';

export class MyDuckRuntimeService {
  constructor(
    private readonly repositories: DucktivityRepositories,
    private readonly secretStore: ProviderSecretStore
  ) {}

  listProviders(): ProviderConfig[] {
    return orderProviderConfigs(this.repositories.providers.list());
  }

  countProviders(): number {
    return this.repositories.providers.count();
  }

  getCapabilities(): readonly ProviderCapability[] {
    return PROVIDER_CAPABILITIES;
  }

  getPromptPresets(): readonly MyDuckPromptPreset[] {
    return MYDUCK_PROMPT_PRESETS;
  }

  async getHealth(): Promise<MyDuckRuntimeHealth> {
    const providers = this.listProviders();

    if (providers.length === 0) {
      return makeMyDuckRuntimeHealth(
        'Idle',
        'MyDuck is running locally. Add a provider if you want remote model access, or keep using fallback mode.'
      );
    }

    const enabledProviders = providers.filter((provider) => provider.enabled);

    if (enabledProviders.length === 0) {
      return makeMyDuckRuntimeHealth(
        'Idle',
        `${providers.length} provider profile${providers.length === 1 ? '' : 's'} stored locally. Enable one to validate it in context, or keep using fallback mode.`
      );
    }

    const validations = await Promise.all(
      enabledProviders.map(async (provider) => ({
        provider,
        validation: await this.validateProviderById(provider.id)
      }))
    );
    const invalidProviders = validations.filter(({ validation }) => !validation.ok);

    if (invalidProviders.length > 0) {
      return makeMyDuckRuntimeHealth(
        'Degraded',
        invalidProviders
          .map(({ provider, validation }) => `${provider.displayName}: ${validation.issues.map((issue) => issue.message).join(' ')}`)
          .join(' ')
      );
    }

    return makeMyDuckRuntimeHealth(
      'Healthy',
      `MyDuck runtime is healthy. ${enabledProviders.length} enabled provider${enabledProviders.length === 1 ? '' : 's'} ${enabledProviders.length === 1 ? 'is' : 'are'} ready for validation and later provider-backed flows.`
    );
  }

  getContextSummary(section: AppSectionId): MyDuckContextSummary {
    return {
      section,
      summary: makeMyDuckContextSummary({
        section,
        tasks: this.repositories.tasks.list(),
        focusAreas: this.repositories.focusAreas.list(),
        sessions: this.repositories.pomodoro.list(),
        journalEntries: this.repositories.journal.list(),
        documents: this.repositories.docs.list()
      })
    };
  }

  async createProvider(draft: ProviderEditorInput): Promise<ProviderConfig> {
    const now = new Date().toISOString();
    const apiKeyReference = resolveProviderApiKeyReference(draft);
    const provider = createProviderConfig(randomUUID(), draft, now, now, apiKeyReference);

    this.repositories.providers.create(provider);
    await this.persistProviderSecret(draft, apiKeyReference);

    return provider;
  }

  async updateProvider(id: string, draft: ProviderEditorInput): Promise<ProviderConfig> {
    const existing = this.repositories.providers.getById(id);

    if (!existing) {
      throw new Error(`Provider not found: ${id}`);
    }

    const apiKeyReference = resolveProviderApiKeyReference(draft, existing);
    const provider = updateProviderConfig(existing, draft, new Date().toISOString(), apiKeyReference);

    this.repositories.providers.update(provider);
    await this.persistProviderSecret(draft, apiKeyReference);

    return provider;
  }

  async setProviderEnabled(id: string, enabled: boolean): Promise<ProviderConfig> {
    const existing = this.repositories.providers.getById(id);

    if (!existing) {
      throw new Error(`Provider not found: ${id}`);
    }

    const provider = this.repositories.providers.update({
      ...existing,
      enabled,
      updatedAt: new Date().toISOString()
    });

    return provider;
  }

  async deleteProvider(id: string): Promise<void> {
    const existing = this.repositories.providers.getById(id);

    if (!existing) {
      return;
    }

    this.repositories.providers.delete(id);
    await this.secretStore.deleteSecret(existing.apiKeyReference);
  }

  async validateProviderById(id: string): Promise<ProviderValidationResult> {
    const provider = this.repositories.providers.getById(id);

    if (!provider) {
      throw new Error(`Provider not found: ${id}`);
    }

    return this.validateProvider(provider);
  }

  async validateProvider(provider: ProviderConfig): Promise<ProviderValidationResult> {
    const secret = await this.secretStore.readSecret(provider.apiKeyReference);

    return validateProviderConfig({
      providerType: provider.providerType,
      baseUrl: provider.baseUrl,
      modelName: provider.modelName,
      secretPresent: Boolean(secret && secret.trim().length > 0)
    });
  }

  private async persistProviderSecret(
    draft: ProviderEditorInput,
    apiKeyReference: string
  ): Promise<void> {
    if (draft.clearStoredSecret) {
      await this.secretStore.deleteSecret(apiKeyReference);
    }

    const normalizedApiKey = draft.apiKey.trim();

    if (normalizedApiKey.length > 0) {
      await this.secretStore.saveSecret(normalizedApiKey, apiKeyReference);
    }
  }
}
