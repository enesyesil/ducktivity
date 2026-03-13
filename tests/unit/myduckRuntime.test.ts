import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDucktivityPersistence } from '@main/persistence/database';
import { MyDuckRuntimeService } from '@main/services/myduckRuntime';
import { InMemoryProviderSecretStore } from '@main/services/providerSecrets';

function createTempUserDataPath(): string {
  return mkdtempSync(join(tmpdir(), 'ducktivity-myduck-runtime-'));
}

describe('MyDuck runtime service', () => {
  const createdPaths: string[] = [];

  afterEach(() => {
    for (const directory of createdPaths.splice(0)) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('reports idle, degraded, and healthy states based on enabled providers', async () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    const secretStore = new InMemoryProviderSecretStore();
    const runtime = new MyDuckRuntimeService(persistence.repositories, secretStore);

    expect(await runtime.getHealth()).toEqual({
      state: 'Idle',
      statusMessage:
        'MyDuck is running locally. Add a provider if you want remote model access, or keep using fallback mode.'
    });

    const created = await runtime.createProvider({
      displayName: 'Draft OpenAI',
      providerType: 'OpenAI Compatible',
      baseUrl: '',
      modelName: '',
      apiKey: '',
      headerLines: '',
      enabled: true,
      apiKeyReference: '',
      clearStoredSecret: false
    });

    expect(await runtime.validateProviderById(created.id)).toMatchObject({
      ok: false
    });
    expect(await runtime.getHealth()).toMatchObject({
      state: 'Degraded'
    });

    const updated = await runtime.updateProvider(created.id, {
      displayName: 'Local Ollama',
      providerType: 'Ollama',
      baseUrl: '',
      modelName: 'qwen2.5:latest',
      apiKey: '',
      headerLines: '',
      enabled: true,
      apiKeyReference: created.apiKeyReference,
      clearStoredSecret: true
    });

    expect(await runtime.validateProviderById(updated.id)).toEqual({
      ok: true,
      normalizedBaseUrl: 'http://127.0.0.1:11434',
      issues: []
    });
    expect(await runtime.getHealth()).toEqual({
      state: 'Healthy',
      statusMessage:
        'MyDuck runtime is healthy. 1 enabled provider is ready for validation and later provider-backed flows.'
    });

    persistence.close();
  });

  it('stores secrets outside SQLite and deletes them with the provider', async () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    const secretStore = new InMemoryProviderSecretStore();
    const runtime = new MyDuckRuntimeService(persistence.repositories, secretStore);

    const provider = await runtime.createProvider({
      displayName: 'Anthropic work',
      providerType: 'Anthropic',
      baseUrl: '',
      modelName: 'claude-3-7-sonnet',
      apiKey: 'super-secret-token',
      headerLines: 'X-Team: Focus',
      enabled: true,
      apiKeyReference: '',
      clearStoredSecret: false
    });

    expect(await secretStore.readSecret(provider.apiKeyReference)).toBe('super-secret-token');

    const providerRows = persistence.database
      .prepare('SELECT * FROM provider_configs WHERE id = ?')
      .all(provider.id) as Array<Record<string, unknown>>;
    const headerRows = persistence.database
      .prepare('SELECT * FROM provider_headers WHERE provider_config_id = ?')
      .all(provider.id) as Array<Record<string, unknown>>;

    expect(JSON.stringify(providerRows)).not.toContain('super-secret-token');
    expect(JSON.stringify(headerRows)).not.toContain('super-secret-token');
    expect(providerRows[0]).toMatchObject({
      display_name: 'Anthropic work',
      api_key_reference: provider.apiKeyReference
    });

    await runtime.deleteProvider(provider.id);

    expect(persistence.repositories.providers.getById(provider.id)).toBeNull();
    expect(await secretStore.readSecret(provider.apiKeyReference)).toBeNull();

    persistence.close();
  });
});
