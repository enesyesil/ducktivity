import { useEffect, useRef, useState } from 'react';
import { getSectionDefinition, type AppSectionId } from '@shared/app';
import type { MyDuckMessageContract, ProviderConfigContract } from '@shared/contracts/models';
import type {
  MyDuckContextSummaryContract,
  MyDuckPromptPresetContract,
  MyDuckRuntimeHealthContract
} from '@shared/contracts/myduck';
import { cn } from '@renderer/lib/utils';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Textarea } from './components/ui/textarea';

type MyDuckViewProps = {
  createActionCounter: number;
  onDataChanged?: (() => void | Promise<void>) | undefined;
  onSelectSection?: ((section: AppSectionId) => void) | undefined;
  onOpenSettings?: (() => void) | undefined;
};

type MutationKind = 'send' | 'apply' | 'dismiss' | null;

const CONTEXT_SECTIONS: AppSectionId[] = ['home', 'tasks', 'focusAreas', 'pomodoro', 'journal', 'docs'];

export function MyDuckView({
  createActionCounter,
  onDataChanged,
  onSelectSection,
  onOpenSettings
}: MyDuckViewProps) {
  const [providers, setProviders] = useState<ProviderConfigContract[]>([]);
  const [messages, setMessages] = useState<MyDuckMessageContract[]>([]);
  const [health, setHealth] = useState<MyDuckRuntimeHealthContract | null>(null);
  const [promptPresets, setPromptPresets] = useState<MyDuckPromptPresetContract[]>([]);
  const [selectedContextSection, setSelectedContextSection] = useState<AppSectionId>('home');
  const [contextSummary, setContextSummary] = useState<MyDuckContextSummaryContract | null>(null);
  const [promptText, setPromptText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [mutationKind, setMutationKind] = useState<MutationKind>(null);
  const createActionCounterRef = useRef(createActionCounter);
  const promptRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const payload = await fetchMyDuckData('home');

        if (cancelled) {
          return;
        }

        setProviders(payload.providers);
        setMessages(payload.messages);
        setHealth(payload.health);
        setPromptPresets(payload.promptPresets);
        setContextSummary(payload.contextSummary);
        setError(null);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : 'Failed to load MyDuck.');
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
      setPromptText('');

      requestAnimationFrame(() => {
        promptRef.current?.focus();
      });
    }

    createActionCounterRef.current = createActionCounter;
  }, [createActionCounter]);

  useEffect(() => {
    let cancelled = false;

    async function loadContextSummary(): Promise<void> {
      try {
        const summary = await window.ducktivity.myduck.getContextSummary(selectedContextSection);

        if (!cancelled) {
          setContextSummary(summary);
        }
      } catch (summaryError) {
        if (!cancelled) {
          setError(
            summaryError instanceof Error ? summaryError.message : 'Failed to load the current context summary.'
          );
        }
      }
    }

    void loadContextSummary();

    return () => {
      cancelled = true;
    };
  }, [selectedContextSection]);

  const enabledProviders = providers.filter((provider) => provider.enabled);
  const activeProvider = enabledProviders[0] ?? null;
  const isSendingPrompt = mutationKind === 'send';

  async function refreshAll(preferredSection: AppSectionId = selectedContextSection): Promise<void> {
    const payload = await fetchMyDuckData(preferredSection);

    setProviders(payload.providers);
    setMessages(payload.messages);
    setHealth(payload.health);
    setPromptPresets(payload.promptPresets);
    setContextSummary(payload.contextSummary);
    setSelectedContextSection(preferredSection);
    await Promise.resolve(onDataChanged?.());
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
      setError(mutationError instanceof Error ? mutationError.message : 'MyDuck action failed.');
    } finally {
      setMutationKind(null);
    }
  }

  function applyPromptPreset(preset: MyDuckPromptPresetContract): void {
    void sendPrompt(preset.prompt, preset.section);
  }

  async function sendPrompt(overridePrompt?: string, overrideSection?: AppSectionId): Promise<void> {
    const nextPrompt = (overridePrompt ?? promptText).trim();
    const nextSection = overrideSection ?? selectedContextSection;

    if (nextPrompt.length === 0) {
      return;
    }

    await withMutation('send', async () => {
      await window.ducktivity.myduck.sendPrompt(nextPrompt, nextSection, null);

      if (!overridePrompt) {
        setPromptText('');
      }

      await refreshAll(nextSection);
    });
  }

  async function applyProposal(messageId: string): Promise<void> {
    await withMutation('apply', async () => {
      const result = await window.ducktivity.myduck.applyProposal(messageId);

      await refreshAll(selectedContextSection);

      if (result.targetSectionId) {
        onSelectSection?.(result.targetSectionId);
      }
    });
  }

  async function dismissProposal(messageId: string): Promise<void> {
    await withMutation('dismiss', async () => {
      await window.ducktivity.myduck.dismissProposal(messageId);
      await refreshAll(selectedContextSection);
    });
  }

  if (isLoading) {
    return (
      <Card className="gap-2">
        <CardHeader>
          <span className="section-label">MyDuck</span>
          <CardTitle>Loading assistant workspace...</CardTitle>
          <CardDescription>The renderer is loading provider state, prompt presets, and local message history.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Card className="gap-5">
          <CardHeader className="gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <span className="section-label">Assistant mode</span>
                <CardTitle>{activeProvider ? 'Provider-assisted' : 'Local fallback'}</CardTitle>
                <CardDescription>
                  {activeProvider
                    ? `Using ${activeProvider.displayName} for recommendation upgrades and prompt responses when it is available.`
                    : 'MyDuck is running locally. Add a provider in Settings if you want remote model access, or keep using fallback mode.'}
                </CardDescription>
              </div>
              <Badge variant={health?.state === 'Healthy' ? 'positive' : health?.state === 'Degraded' ? 'warning' : 'outline'}>
                {health?.state ?? 'Idle'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="gap-4">
            <div
              className={cn(
                'rounded-[22px] border px-5 py-4',
                health?.state === 'Healthy'
                  ? 'border-[#d4e2d0] bg-[#eef5ea]'
                  : health?.state === 'Degraded'
                    ? 'border-[#efdbcc] bg-[#fbf1e7]'
                    : 'border-border bg-[#fcfaf6]'
              )}
            >
              <p className="text-sm font-medium text-foreground">{health?.statusMessage ?? 'Waiting for runtime health.'}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <InfoBadge label="Enabled providers" value={String(enabledProviders.length)} />
              <InfoBadge label="Messages" value={String(messages.length)} />
              <InfoBadge label="Target section" value={getSectionDefinition(selectedContextSection).label} />
            </div>

            <Button
              type="button"
              variant="secondary"
              className="self-start"
              onClick={() => {
                onOpenSettings?.();
              }}
            >
              Open settings
            </Button>
          </CardContent>
        </Card>

        <Card className="gap-5">
          <CardHeader className="gap-3">
            <span className="section-label">Context</span>
            <CardTitle>Keep prompts grounded in one surface at a time.</CardTitle>
            <CardDescription>Choose the planner area MyDuck should summarize before you ask for suggestions or proposals.</CardDescription>
          </CardHeader>
          <CardContent className="gap-4">
            <div className="flex flex-wrap gap-2">
              {CONTEXT_SECTIONS.map((sectionId) => (
                <PillButton
                  key={sectionId}
                  active={selectedContextSection === sectionId}
                  ariaLabel={`Use ${getSectionDefinition(sectionId).label} context`}
                  onClick={() => {
                    setSelectedContextSection(sectionId);
                  }}
                >
                  {getSectionDefinition(sectionId).label}
                </PillButton>
              ))}
            </div>

            <div className="rounded-[24px] border border-border bg-[#fcfaf6] px-5 py-5">
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-foreground">
                  {getSectionDefinition(selectedContextSection).label} context
                </span>
                <Badge variant="outline">Current scope</Badge>
              </div>
              <p className="quiet-copy">{contextSummary?.summary ?? 'Loading context summary...'}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="gap-5">
        <CardHeader className="gap-3">
          <span className="section-label">Prompts</span>
          <CardTitle>Compose quietly and apply changes deliberately.</CardTitle>
          <CardDescription>Presets send immediately. Manual prompts stay proposal-based until you explicitly apply them.</CardDescription>
        </CardHeader>
        <CardContent className="gap-5">
          <div className="flex flex-wrap gap-2">
            {promptPresets.map((preset) => (
              <PillButton
                key={preset.title}
                active={selectedContextSection === preset.section}
                ariaLabel={`Use ${preset.title} preset`}
                onClick={() => {
                  applyPromptPreset(preset);
                }}
              >
                {preset.title}
              </PillButton>
            ))}
          </div>

          <div className="surface-panel flex flex-col gap-4 p-4">
            <Textarea
              ref={promptRef}
              aria-label="Prompt draft"
              className="min-h-[180px] resize-none border-0 bg-transparent px-2 py-1 text-[15px] leading-8 shadow-none focus-visible:ring-0"
              placeholder="Ask for a task, a reflection, or a proposal tied to the selected context."
              value={promptText}
              onChange={(event) => {
                setPromptText(event.target.value);
              }}
            />

            <div className="flex flex-col gap-3 border-t border-border/70 pt-4 lg:flex-row lg:items-center lg:justify-between">
              <p className="quiet-copy">
                {activeProvider
                  ? `Provider context: ${activeProvider.displayName}.`
                  : `No provider selected. Prompts currently target ${getSectionDefinition(selectedContextSection).label} in local fallback mode.`}
              </p>
              <Button
                type="button"
                variant="accent"
                disabled={isSendingPrompt || promptText.trim().length === 0}
                onClick={() => {
                  void sendPrompt();
                }}
              >
                {isSendingPrompt ? 'Sending...' : 'Send'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-5">
        <CardHeader className="gap-3">
          <span className="section-label">Transcript</span>
          <CardTitle>Proposal history</CardTitle>
          <CardDescription>Planner data only changes after apply. Dismissed and applied proposals stay visible for trust and review.</CardDescription>
        </CardHeader>
        <CardContent>
          {messages.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-border bg-[#fcfaf6] px-6 py-10 text-center">
              <h3 className="text-lg font-semibold tracking-[-0.02em] text-foreground">No messages yet</h3>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                Send a preset or write a prompt to stage the first proposal.
              </p>
            </div>
          ) : (
            <div className="myduck-message-list grid gap-3">
              {messages.map((message) => (
                <MyDuckMessageCard
                  key={message.id}
                  message={message}
                  isBusy={mutationKind === 'apply' || mutationKind === 'dismiss'}
                  onApply={
                    message.proposalKind
                      ? () => {
                          void applyProposal(message.id);
                        }
                      : undefined
                  }
                  onDismiss={
                    message.proposalKind
                      ? () => {
                          void dismissProposal(message.id);
                        }
                      : undefined
                  }
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {error ? (
        <div className="rounded-[20px] border border-[#e6c9b4] bg-[#fbf1e8] px-4 py-3 text-sm text-[#8c5031]">
          {error}
        </div>
      ) : null}
    </div>
  );
}

function MyDuckMessageCard({
  message,
  isBusy,
  onApply,
  onDismiss
}: {
  message: MyDuckMessageContract;
  isBusy: boolean;
  onApply?: (() => void) | undefined;
  onDismiss?: (() => void) | undefined;
}) {
  const proposalState = getProposalStateLabel(message);
  const actionsDisabled = isBusy || message.appliedAt !== null || message.dismissedAt !== null;

  return (
    <article
      className={cn(
        'myduck-message-row rounded-[24px] border px-5 py-5',
        message.role === 'User'
          ? 'border-[#e3d6c7] bg-[#fdf8f1]'
          : message.role === 'Assistant'
            ? 'border-[#dadfd2] bg-[#f7faf4]'
            : 'border-[#e4ddd3] bg-[#faf7f1]'
      )}
      data-testid={`myduck-message-${message.id}`}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge variant="outline">{message.role}</Badge>
        {message.relatedSectionId ? (
          <Badge variant="outline">{getSectionDefinition(message.relatedSectionId).label}</Badge>
        ) : null}
        {message.proposalKind ? <Badge variant="default">{message.proposalKind}</Badge> : null}
        {proposalState ? (
          <Badge
            variant={
              proposalState === 'Applied' ? 'positive' : proposalState === 'Dismissed' ? 'warning' : 'outline'
            }
          >
            {proposalState}
          </Badge>
        ) : null}
      </div>

      <p className="text-sm leading-7 text-foreground">{message.body}</p>

      {message.proposalKind ? (
        <div className="mt-4 flex flex-wrap gap-3">
          {onApply ? (
            <Button
              type="button"
              variant="secondary"
              disabled={actionsDisabled}
              onClick={onApply}
            >
              Apply
            </Button>
          ) : null}
          {onDismiss ? (
            <Button
              type="button"
              variant="ghost"
              disabled={actionsDisabled}
              className="border border-border/70 bg-white/70"
              onClick={onDismiss}
            >
              Dismiss
            </Button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

function PillButton({
  active,
  ariaLabel,
  children,
  onClick
}: {
  active?: boolean;
  ariaLabel: string;
  children: string;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      aria-label={ariaLabel}
      variant={active ? 'secondary' : 'ghost'}
      size="sm"
      className={cn(
        'rounded-full border px-4 text-xs uppercase tracking-[0.08em]',
        active
          ? 'border-[#c98b2f] bg-[linear-gradient(180deg,#efc26b_0%,#dfa245_100%)] text-[#5a3814]'
          : 'border-[#d4c7b6] bg-[#f8f2ea] text-[#5a5145]'
      )}
      onClick={onClick}
    >
      {children}
    </Button>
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

async function fetchMyDuckData(section: AppSectionId): Promise<{
  providers: ProviderConfigContract[];
  messages: MyDuckMessageContract[];
  health: MyDuckRuntimeHealthContract;
  promptPresets: MyDuckPromptPresetContract[];
  contextSummary: MyDuckContextSummaryContract;
}> {
  const [providers, messages, health, promptPresets, contextSummary] = await Promise.all([
    window.ducktivity.providers.list(),
    window.ducktivity.myduck.list(),
    window.ducktivity.myduck.getHealth(),
    window.ducktivity.myduck.getPromptPresets(),
    window.ducktivity.myduck.getContextSummary(section)
  ]);

  return {
    providers,
    messages,
    health,
    promptPresets,
    contextSummary
  };
}

function getProposalStateLabel(message: MyDuckMessageContract): string | null {
  if (message.appliedAt) {
    return 'Applied';
  }

  if (message.dismissedAt) {
    return 'Dismissed';
  }

  if (message.proposalKind) {
    return 'Pending';
  }

  return null;
}
