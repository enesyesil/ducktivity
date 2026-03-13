import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppHealthContract, DiagnosticsSnapshotContract } from '@shared/contracts/diagnostics';
import type { ProviderConfigContract } from '@shared/contracts/models';
import type {
  MyDuckRuntimeHealthContract,
  ProviderCapabilityContract,
  ProviderEditorInputContract,
  ProviderValidationResultContract
} from '@shared/contracts/myduck';
import {
  createDefaultProviderEditorInput,
  createProviderEditorInput,
  getProviderCapability,
  getProviderDefaultBaseUrl
} from '@shared/myduck';
import { cn } from '@renderer/lib/utils';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { Select } from './components/ui/select';
import { Textarea } from './components/ui/textarea';

type DiagnosticsAction = 'seedEmpty' | 'seedPopulated' | 'reset' | null;

type SettingsViewProps = {
  createActionCounter: number;
  appHealth: AppHealthContract | null;
  diagnostics: DiagnosticsSnapshotContract | null;
  diagnosticsError: string | null;
  diagnosticsActionInFlight: DiagnosticsAction;
  onRefreshDiagnostics: () => Promise<void>;
  onRunDiagnosticsAction: (action: DiagnosticsAction) => Promise<void>;
};

type EditorState =
  | {
      mode: 'create';
      draft: ProviderEditorInputContract;
    }
  | {
      mode: 'edit';
      providerId: string;
      draft: ProviderEditorInputContract;
    };

type MutationKind = 'create' | 'update' | 'delete' | 'toggle' | 'validate' | null;

export function SettingsView({
  createActionCounter,
  appHealth,
  diagnostics,
  diagnosticsError,
  diagnosticsActionInFlight,
  onRefreshDiagnostics,
  onRunDiagnosticsAction
}: SettingsViewProps) {
  const [providers, setProviders] = useState<ProviderConfigContract[]>([]);
  const [runtimeHealth, setRuntimeHealth] = useState<MyDuckRuntimeHealthContract | null>(null);
  const [capabilities, setCapabilities] = useState<ProviderCapabilityContract[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [validationResults, setValidationResults] = useState<
    Record<string, ProviderValidationResultContract | undefined>
  >({});
  const [editorState, setEditorState] = useState<EditorState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mutationKind, setMutationKind] = useState<MutationKind>(null);
  const createActionCounterRef = useRef(createActionCounter);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const payload = await fetchSettingsData();

        if (cancelled) {
          return;
        }

        setProviders(payload.providers);
        setRuntimeHealth(payload.runtimeHealth);
        setCapabilities(payload.capabilities);
        setSelectedProviderId((currentId) => resolveSelectedProviderId(currentId, payload.providers));
        setError(null);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : 'Failed to load settings.');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (createActionCounter > createActionCounterRef.current) {
      setEditorState({
        mode: 'create',
        draft: createDefaultProviderEditorInput()
      });
    }

    createActionCounterRef.current = createActionCounter;
  }, [createActionCounter]);

  useEffect(() => {
    const selectedProvider = providers.find((provider) => provider.id === selectedProviderId);
    const existingValidation = selectedProvider ? validationResults[selectedProvider.id] : null;

    if (!selectedProvider || existingValidation) {
      return;
    }

    let cancelled = false;
    const providerId = selectedProvider.id;

    async function loadValidation(): Promise<void> {
      try {
        const validation = await window.ducktivity.providers.validate(providerId);

        if (!cancelled) {
          setValidationResults((current) => ({
            ...current,
            [providerId]: validation
          }));
        }
      } catch (validationError) {
        if (!cancelled) {
          setError(
            validationError instanceof Error
              ? validationError.message
              : 'Failed to validate the selected provider.'
          );
        }
      }
    }

    void loadValidation();

    return () => {
      cancelled = true;
    };
  }, [providers, selectedProviderId, validationResults]);

  const selectedProvider = useMemo(
    () => providers.find((provider) => provider.id === selectedProviderId) ?? null,
    [providers, selectedProviderId]
  );
  const selectedValidation = selectedProvider ? validationResults[selectedProvider.id] ?? null : null;
  const enabledProviders = providers.filter((provider) => provider.enabled);

  async function refreshProviders(preferredProviderId?: string | null): Promise<void> {
    const payload = await fetchSettingsData();

    setProviders(payload.providers);
    setRuntimeHealth(payload.runtimeHealth);
    setCapabilities(payload.capabilities);
    setSelectedProviderId(resolveSelectedProviderId(preferredProviderId ?? selectedProviderId, payload.providers));
    setValidationResults((currentResults) =>
      Object.fromEntries(
        Object.entries(currentResults).filter(([providerId]) =>
          payload.providers.some((provider) => provider.id === providerId)
        )
      )
    );
  }

  async function withMutation(
    kind: Exclude<MutationKind, null>,
    operation: () => Promise<void>
  ): Promise<void> {
    setMutationKind(kind);
    setError(null);

    try {
      await operation();
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : 'Settings action failed.');
    } finally {
      setMutationKind(null);
    }
  }

  async function refreshValidation(providerId: string): Promise<void> {
    await withMutation('validate', async () => {
      const validation = await window.ducktivity.providers.validate(providerId);

      setValidationResults((currentResults) => ({
        ...currentResults,
        [providerId]: validation
      }));
      setRuntimeHealth(await window.ducktivity.myduck.getHealth());
    });
  }

  async function saveProvider(): Promise<void> {
    if (!editorState) {
      return;
    }

    await withMutation(editorState.mode === 'create' ? 'create' : 'update', async () => {
      const provider =
        editorState.mode === 'create'
          ? await window.ducktivity.providers.create(editorState.draft)
          : await window.ducktivity.providers.update(editorState.providerId, editorState.draft);

      setEditorState(null);
      setValidationResults((currentResults) => ({
        ...currentResults,
        [provider.id]: undefined
      }));
      await refreshProviders(provider.id);
      await refreshValidation(provider.id);
    });
  }

  async function toggleProviderEnabled(provider: ProviderConfigContract): Promise<void> {
    await withMutation('toggle', async () => {
      const updated = await window.ducktivity.providers.setEnabled(provider.id, !provider.enabled);

      setValidationResults((currentResults) => ({
        ...currentResults,
        [updated.id]: undefined
      }));
      await refreshProviders(updated.id);
      await refreshValidation(updated.id);
    });
  }

  async function deleteProvider(provider: ProviderConfigContract): Promise<void> {
    await withMutation('delete', async () => {
      await window.ducktivity.providers.delete(provider.id);

      setValidationResults((currentResults) => {
        const nextResults = { ...currentResults };
        delete nextResults[provider.id];
        return nextResults;
      });
      await refreshProviders(selectedProviderId === provider.id ? null : selectedProviderId);
    });
  }

  if (isLoading) {
    return (
      <Card className="gap-2">
        <CardHeader>
          <span className="section-label">Settings</span>
          <CardTitle>Loading settings...</CardTitle>
          <CardDescription>The renderer is loading storage diagnostics, runtime health, and provider metadata.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <Card className="gap-5">
          <CardHeader className="gap-3">
            <span className="section-label">Calm defaults</span>
            <CardTitle>Keep setup away from the work.</CardTitle>
            <CardDescription>
              Storage tools and provider credentials live here so Tasks, Journal, Docs, and MyDuck stay lighter and easier to parse.
            </CardDescription>
          </CardHeader>
          <CardContent className="gap-4">
            <div className="flex flex-wrap gap-2">
              <InfoBadge label="Store" value={appHealth?.ready ? 'Ready' : 'Booting'} />
              <InfoBadge label="Providers" value={String(providers.length)} />
              <InfoBadge label="Assistant" value={runtimeHealth?.state ?? 'Idle'} />
            </div>
            <div className="rounded-[24px] border border-border bg-[#fcfaf6] px-5 py-5">
              <p className="text-sm leading-7 text-muted-foreground">
                The planner stays fully usable with no provider configured. Remote models are optional upgrades, not dependencies.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="gap-5">
          <CardHeader className="gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <span className="section-label">Assistant runtime</span>
                <CardTitle>Runtime health</CardTitle>
                <CardDescription>
                  Provider-backed upgrades are optional. The planner still works with no remote provider configured.
                </CardDescription>
              </div>
              <Badge variant={runtimeHealth?.state === 'Healthy' ? 'positive' : runtimeHealth?.state === 'Degraded' ? 'warning' : 'outline'}>
                {runtimeHealth?.state ?? 'Idle'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="gap-4">
            <div
              className={cn(
                'rounded-[22px] border px-5 py-4',
                runtimeHealth?.state === 'Healthy'
                  ? 'border-[#d4e2d0] bg-[#eef5ea]'
                  : runtimeHealth?.state === 'Degraded'
                    ? 'border-[#efdbcc] bg-[#fbf1e7]'
                    : 'border-border bg-[#fcfaf6]'
              )}
            >
              <p className="text-sm font-medium text-foreground">
                {runtimeHealth?.statusMessage ?? 'Waiting for runtime health.'}
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {capabilities.map((capability) => (
                <div
                  key={capability.providerType}
                  className="rounded-[22px] border border-border bg-[#fcfaf6] px-4 py-4"
                >
                  <p className="text-sm font-semibold text-foreground">{capability.displayName}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <MiniPill label="Base URL" value={capability.requiresBaseUrl ? 'Required' : 'Defaulted'} />
                    <MiniPill label="Model" value={capability.requiresModelName ? 'Required' : 'Optional'} />
                    <MiniPill label="API key" value={capability.supportsApiKey ? 'Supported' : 'Not used'} />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="gap-5">
        <CardHeader className="gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <span className="section-label">Providers</span>
              <CardTitle>AI keys and provider profiles</CardTitle>
              <CardDescription>
                Config metadata stays in SQLite. API keys stay in Keychain and are never written into the local database.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="accent"
              onClick={() => {
                setEditorState({
                  mode: 'create',
                  draft: createDefaultProviderEditorInput()
                });
              }}
            >
              Add provider
            </Button>
          </div>
        </CardHeader>
        <CardContent className="gap-5">
          {selectedProvider ? (
            <div
              className={cn(
                'myduck-validation-card rounded-[24px] border px-5 py-5',
                selectedValidation?.ok
                  ? 'border-[#d4e2d0] bg-[#eef5ea]'
                  : selectedValidation
                    ? 'border-[#efdbcc] bg-[#fbf1e7]'
                    : 'border-border bg-[#fcfaf6]'
              )}
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-semibold tracking-[-0.02em] text-foreground">
                      {selectedProvider.displayName}
                    </h3>
                    <Badge variant={selectedProvider.enabled ? 'positive' : 'warning'}>
                      {selectedProvider.enabled ? 'Enabled' : 'Disabled'}
                    </Badge>
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">
                    {selectedValidation
                      ? selectedValidation.ok
                        ? 'Endpoint, model, and secret checks are passing.'
                        : selectedValidation.issues.map((issue) => issue.message).join(' ')
                      : 'Validation has not been run for this provider yet.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <MiniPill
                      label="Endpoint"
                      value={selectedProvider.baseUrl || getProviderDefaultBaseUrl(selectedProvider.providerType) || 'Unset'}
                    />
                    <MiniPill label="Model" value={selectedProvider.modelName || 'Unset'} />
                    <MiniPill
                      label="Stored secret"
                      value={selectedProvider.apiKeyReference || 'Local reference not set'}
                    />
                  </div>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    void refreshValidation(selectedProvider.id);
                  }}
                >
                  Validate provider
                </Button>
              </div>
            </div>
          ) : (
            <div className="rounded-[24px] border border-dashed border-border bg-[#fcfaf6] px-6 py-8 text-center">
              <h3 className="text-lg font-semibold tracking-[-0.02em] text-foreground">No providers configured</h3>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                Add a provider here if you want recommendation upgrades or remote model access in MyDuck.
              </p>
            </div>
          )}

          <div className="grid gap-4">
            {providers.map((provider) => {
              const validation = validationResults[provider.id];
              const isSelected = selectedProviderId === provider.id;

              return (
                <article
                  key={provider.id}
                  className={cn(
                    'rounded-[24px] border px-5 py-5 transition',
                    isSelected ? 'border-[#d8c19c] bg-[#f6edde]' : 'border-border bg-[#fcfaf6]'
                  )}
                  data-testid={`provider-row-${provider.id}`}
                >
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold tracking-[-0.02em] text-foreground">
                          {provider.displayName}
                        </h3>
                        <Badge variant={provider.enabled ? 'positive' : 'warning'}>
                          {provider.enabled ? 'Enabled' : 'Disabled'}
                        </Badge>
                        {validation ? (
                          <Badge variant={validation.ok ? 'positive' : 'warning'}>
                            {validation.ok ? 'Passing' : 'Needs fixes'}
                          </Badge>
                        ) : (
                          <Badge variant="outline">Unchecked</Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {provider.providerType} · {provider.modelName || 'Model not set'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <MiniPill
                          label="Endpoint"
                          value={provider.baseUrl || getProviderDefaultBaseUrl(provider.providerType) || 'Unset'}
                        />
                        <MiniPill label="Selected" value={isSelected ? 'Yes' : 'No'} />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 xl:max-w-[460px] xl:justify-end">
                      <Button
                        type="button"
                        variant={isSelected ? 'default' : 'secondary'}
                        onClick={() => {
                          setSelectedProviderId(provider.id);
                        }}
                      >
                        {isSelected ? 'Selected' : 'Select'}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          void refreshValidation(provider.id);
                        }}
                      >
                        Validate
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setEditorState({
                            mode: 'edit',
                            providerId: provider.id,
                            draft: createProviderEditorInput(provider)
                          });
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="border border-border/70 bg-white/70"
                        onClick={() => {
                          void toggleProviderEnabled(provider);
                        }}
                      >
                        {provider.enabled ? 'Disable' : 'Enable'}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="border border-[#ebd1bd] bg-[#fff7f2] text-[#8c5031]"
                        onClick={() => {
                          void deleteProvider(provider);
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {providers.length > 0 && enabledProviders.length === 0 ? (
            <div className="rounded-[20px] border border-border bg-[#fcfaf6] px-4 py-3 text-sm text-muted-foreground">
              {providers.length} provider profile{providers.length === 1 ? '' : 's'} stored locally. Enable one to validate it in context, or keep using fallback mode.
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="gap-5">
        <CardHeader className="gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <span className="section-label">Storage</span>
              <h2 className="text-[1.65rem] font-semibold tracking-[-0.04em] text-foreground">
                Local store
              </h2>
              <CardDescription>
                Seed, reset, and inspect the planner database here instead of pinning storage controls under every work surface.
              </CardDescription>
            </div>
            <Badge variant={appHealth?.ready ? 'positive' : 'outline'}>
              {appHealth?.ready ? 'Ready' : 'Booting'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="gap-5">
          <div className="grid gap-3 lg:grid-cols-3">
            <MetaBlock label="Schema" value={String(diagnostics?.schemaVersion ?? 0)} />
            <MetaBlock label="DB" value={diagnostics?.databasePath ?? 'Waiting for bootstrap...'} />
            <MetaBlock label="User data" value={diagnostics?.userDataPath ?? 'Waiting for bootstrap...'} />
          </div>

          <div
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
            data-testid="diagnostics-count-grid"
          >
            {(
              [
                ['focusAreas', 'Focus areas'],
                ['tasks', 'Tasks'],
                ['pomodoroSessions', 'Pomodoro sessions'],
                ['journalEntries', 'Journal entries'],
                ['documentPages', 'Document pages'],
                ['providerConfigs', 'Provider configs'],
                ['myDuckMessages', 'MyDuck messages']
              ] as const
            ).map(([key, label]) => (
              <div
                key={key}
                className="rounded-[22px] border border-border bg-[#fcfaf6] px-4 py-4"
                data-testid={`diagnostics-count-${key}`}
              >
                <strong className="block text-2xl font-semibold tracking-[-0.03em] text-foreground">
                  {diagnostics?.counts[key] ?? 0}
                </strong>
                <span className="mt-1 block text-sm text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="secondary"
              disabled={diagnosticsActionInFlight !== null}
              onClick={() => {
                void onRefreshDiagnostics();
              }}
            >
              Refresh counts
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={diagnosticsActionInFlight !== null}
              onClick={() => {
                void onRunDiagnosticsAction('seedEmpty');
              }}
            >
              {diagnosticsActionInFlight === 'seedEmpty' ? 'Seeding empty fixture...' : 'Seed empty fixture'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={diagnosticsActionInFlight !== null}
              onClick={() => {
                void onRunDiagnosticsAction('seedPopulated');
              }}
            >
              {diagnosticsActionInFlight === 'seedPopulated' ? 'Seeding populated data...' : 'Seed populated data'}
            </Button>
            <Button
              type="button"
              variant="accent"
              disabled={diagnosticsActionInFlight !== null}
              onClick={() => {
                void onRunDiagnosticsAction('reset');
              }}
            >
              {diagnosticsActionInFlight === 'reset' ? 'Resetting database...' : 'Reset database'}
            </Button>
          </div>

          <div
            aria-live="polite"
            className={cn(
              'rounded-[20px] border px-4 py-3 text-sm',
              diagnosticsError || error
                ? 'border-[#e6c9b4] bg-[#fbf1e8] text-[#8c5031]'
                : 'border-border bg-[#fcfaf6] text-muted-foreground'
            )}
          >
            {diagnosticsError || error
              ? diagnosticsError ?? error
              : diagnostics?.isEmpty
                ? 'The local database is empty and ready for deterministic seeding.'
                : 'The local database contains persisted planner data and will survive relaunches.'}
          </div>
        </CardContent>
      </Card>

      {editorState ? (
        <ProviderEditorModal
          draft={editorState.draft}
          isSaving={mutationKind === 'create' || mutationKind === 'update'}
          mode={editorState.mode}
          onChange={(draft) => {
            setEditorState((currentState) => {
              if (!currentState) {
                return currentState;
              }

              return {
                ...currentState,
                draft
              };
            });
          }}
          onClose={() => {
            setEditorState(null);
          }}
          onSave={() => {
            void saveProvider();
          }}
        />
      ) : null}
    </div>
  );
}

function ProviderEditorModal({
  mode,
  draft,
  isSaving,
  onChange,
  onClose,
  onSave
}: {
  mode: 'create' | 'edit';
  draft: ProviderEditorInputContract;
  isSaving: boolean;
  onChange: (draft: ProviderEditorInputContract) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const capability = getProviderCapability(draft.providerType);

  function changeProviderType(nextProviderType: ProviderEditorInputContract['providerType']): void {
    const previousDefaultBaseUrl = getProviderDefaultBaseUrl(draft.providerType) ?? '';
    const nextDefaultBaseUrl = getProviderDefaultBaseUrl(nextProviderType) ?? '';
    const shouldReplaceBaseUrl =
      draft.baseUrl.trim().length === 0 || draft.baseUrl.trim() === previousDefaultBaseUrl;

    onChange({
      ...draft,
      providerType: nextProviderType,
      baseUrl: shouldReplaceBaseUrl ? nextDefaultBaseUrl : draft.baseUrl
    });
  }

  return (
    <div
      aria-modal="true"
      className="modal-backdrop"
      role="dialog"
    >
      <div className="modal-panel w-full max-w-[1120px] rounded-[32px] border border-border bg-[linear-gradient(180deg,rgba(255,253,250,0.98)_0%,rgba(248,245,239,0.98)_100%)] p-8 shadow-[0_32px_80px_rgba(46,39,31,0.14)]">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2">
              <span className="section-label">{mode === 'create' ? 'New provider' : 'Edit provider'}</span>
              <h2 className="text-[2rem] font-semibold tracking-[-0.05em] text-foreground">
                {mode === 'create' ? 'New provider' : 'Edit provider'}
              </h2>
              <p className="max-w-2xl text-sm leading-7 text-muted-foreground">
                Keep metadata local and let the actual API key live in Keychain.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="accent"
                disabled={isSaving}
                onClick={onSave}
              >
                {isSaving ? 'Saving...' : 'Save provider'}
              </Button>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Field label="Display name">
              <Input
                aria-label="Display name"
                placeholder="Anthropic work profile"
                value={draft.displayName}
                onChange={(event) => {
                  onChange({ ...draft, displayName: event.target.value });
                }}
              />
            </Field>

            <Field label="Provider type">
              <Select
                aria-label="Provider type"
                value={draft.providerType}
                onChange={(event) => {
                  changeProviderType(event.target.value as ProviderEditorInputContract['providerType']);
                }}
              >
                {['OpenAI Compatible', 'Anthropic', 'Google', 'Ollama', 'Bedrock'].map((providerType) => (
                  <option
                    key={providerType}
                    value={providerType}
                  >
                    {providerType}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Base URL">
              <Input
                aria-label="Base URL"
                placeholder={getProviderDefaultBaseUrl(draft.providerType) ?? 'https://api.example.com'}
                value={draft.baseUrl}
                onChange={(event) => {
                  onChange({ ...draft, baseUrl: event.target.value });
                }}
              />
            </Field>

            <Field label="Model name">
              <Input
                aria-label="Model name"
                placeholder="claude-3-7-sonnet"
                value={draft.modelName}
                onChange={(event) => {
                  onChange({ ...draft, modelName: event.target.value });
                }}
              />
            </Field>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Field label="API key">
              <Input
                aria-label="API key"
                disabled={!capability.supportsApiKey}
                placeholder={capability.supportsApiKey ? 'Stored into Keychain on save' : 'Not used by this provider'}
                type="password"
                value={draft.apiKey}
                onChange={(event) => {
                  onChange({ ...draft, apiKey: event.target.value });
                }}
              />
            </Field>

            <Field label="API key reference">
              <Input
                aria-label="API key reference"
                placeholder="provider.work-anthropic"
                value={draft.apiKeyReference}
                onChange={(event) => {
                  onChange({ ...draft, apiKeyReference: event.target.value });
                }}
              />
            </Field>
          </div>

          <Field label="Header template" helper="One `Header-Name: value` entry per line.">
            <Textarea
              aria-label="Header template"
              className="min-h-[140px]"
              value={draft.headerLines}
              onChange={(event) => {
                onChange({ ...draft, headerLines: event.target.value });
              }}
            />
          </Field>

          <div className="grid gap-3 md:grid-cols-2">
            <ToggleCard
              checked={draft.enabled}
              label="Enable provider after save"
              ariaLabel="Provider enabled"
              onChange={(checked) => {
                onChange({ ...draft, enabled: checked });
              }}
            />
            <ToggleCard
              checked={draft.clearStoredSecret}
              label="Clear the stored Keychain secret"
              ariaLabel="Clear stored secret"
              onChange={(checked) => {
                onChange({ ...draft, clearStoredSecret: checked });
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  helper,
  children
}: {
  label: string;
  helper?: string | undefined;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
      {helper ? <span className="text-xs text-muted-foreground">{helper}</span> : null}
    </label>
  );
}

function ToggleCard({
  checked,
  label,
  ariaLabel,
  onChange
}: {
  checked: boolean;
  label: string;
  ariaLabel: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-[22px] border border-border bg-[#fcfaf6] px-4 py-4">
      <input
        aria-label={ariaLabel}
        checked={checked}
        type="checkbox"
        className="size-4 rounded border-border accent-[#a77043]"
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
      <span className="text-sm font-medium text-foreground">{label}</span>
    </label>
  );
}

function MiniPill({ label, value }: { label: string; value: string }) {
  return (
    <span className="rounded-full border border-border/70 bg-white/75 px-3 py-2 text-xs text-muted-foreground">
      <strong className="mr-1 font-semibold text-foreground">{label}</strong>
      {value}
    </span>
  );
}

function MetaBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[22px] border border-border bg-[#fcfaf6] px-4 py-4">
      <span className="section-label">{label}</span>
      <p className="mt-2 break-all text-sm leading-6 text-foreground">{value}</p>
    </div>
  );
}

function InfoBadge({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-full border border-border/70 bg-white/75 px-4 py-2">
      <span className="mr-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </span>
      <span className="text-sm font-medium text-foreground">{value}</span>
    </div>
  );
}

async function fetchSettingsData(): Promise<{
  providers: ProviderConfigContract[];
  runtimeHealth: MyDuckRuntimeHealthContract;
  capabilities: ProviderCapabilityContract[];
}> {
  const [providers, runtimeHealth, capabilities] = await Promise.all([
    window.ducktivity.providers.list(),
    window.ducktivity.myduck.getHealth(),
    window.ducktivity.myduck.getCapabilities()
  ]);

  return {
    providers,
    runtimeHealth,
    capabilities
  };
}

function resolveSelectedProviderId(
  preferredId: string | null,
  providers: readonly ProviderConfigContract[]
): string | null {
  if (preferredId && providers.some((provider) => provider.id === preferredId)) {
    return preferredId;
  }

  return providers[0]?.id ?? null;
}
