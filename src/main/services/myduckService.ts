import { randomUUID } from 'node:crypto';
import type { AppSectionId } from '../../shared/app.js';
import {
  myDuckCreatePomodoroPayloadSchema,
  myDuckCreateTaskPayloadSchema,
  myDuckGenerateDocumentPayloadSchema,
  myDuckGenerateJournalPayloadSchema,
  myDuckReprioritizeFocusAreaPayloadSchema
} from '../../shared/contracts/myduck.js';
import type { MyDuckMessage, ProviderConfig } from '../../shared/models.js';
import {
  applyMyDuckFocusAreaReprioritization,
  buildMyDuckChatResponse,
  buildMyDuckRecommendationUpgrade,
  decodeMyDuckProposalPayload,
  makeMyDuckContext,
  makeMyDuckDocumentPageFromProposal,
  makeMyDuckJournalEntryFromProposal,
  makeMyDuckPomodoroSessionFromProposal,
  makeMyDuckTaskFromProposal
} from '../../shared/myduckConversation.js';
import type { DucktivityRepositories } from '../persistence/repositories.js';
import type { MyDuckRuntimeService } from './myduckRuntime.js';

export class MyDuckService {
  constructor(
    private readonly repositories: DucktivityRepositories,
    private readonly runtime: MyDuckRuntimeService
  ) {}

  async sendPrompt({
    prompt,
    section,
    providerId
  }: {
    prompt: string;
    section: AppSectionId;
    providerId?: string | null;
  }): Promise<{ createdMessages: MyDuckMessage[] }> {
    const trimmedPrompt = prompt.trim();

    if (trimmedPrompt.length === 0) {
      throw new Error('Enter a prompt before sending it to MyDuck.');
    }

    const provider = this.resolvePromptProvider(providerId);
    const runtimeHealth = await this.runtime.getHealth();
    const context = makeMyDuckContext({
      section,
      tasks: this.repositories.tasks.list(),
      focusAreas: this.repositories.focusAreas.list(),
      sessions: this.repositories.pomodoro.list(),
      journalEntries: this.repositories.journal.list(),
      documents: this.repositories.docs.list()
    });
    const response = buildMyDuckChatResponse({
      prompt: trimmedPrompt,
      provider,
      context,
      runtimeState: runtimeHealth.state
    });
    const createdMessages = [
      this.makeMessage({
        createdAt: sequenceTimestamp(0),
        role: 'User',
        body: trimmedPrompt,
        relatedSectionId: section
      }),
      this.makeMessage({
        createdAt: sequenceTimestamp(1),
        role: 'Assistant',
        body: response.assistantText,
        relatedSectionId: section
      }),
      ...response.proposals.map((proposal, index) =>
        this.makeMessage({
          createdAt: sequenceTimestamp(index + 2),
          role: 'Assistant',
          body: proposal.summary,
          proposalKind: proposal.kind,
          proposalPayload: proposal.payloadJSON,
          relatedSectionId: section
        })
      )
    ];

    this.repositories.transaction(() => {
      for (const message of createdMessages) {
        this.repositories.myduck.create(message);
      }
    });

    return { createdMessages };
  }

  applyProposal(messageId: string): {
    updatedMessage: MyDuckMessage;
    systemMessage: MyDuckMessage;
    targetSectionId: AppSectionId | null;
  } {
    const message = this.repositories.myduck.getById(messageId);

    if (!message) {
      throw new Error(`MyDuck message not found: ${messageId}`);
    }

    if (!message.proposalKind) {
      throw new Error('Only proposal messages can be applied.');
    }

    if (message.appliedAt || message.dismissedAt) {
      throw new Error('This proposal is no longer pending.');
    }

    const baseTime = new Date();
    const appliedAtIso = sequenceTimestamp(0, baseTime);
    const systemCreatedAtIso = sequenceTimestamp(1, baseTime);
    const plannerData = this.repositories.listPlannerData();
    const originalSectionId = message.relatedSectionId;
    let targetSectionId: AppSectionId | null = null;
    let systemBody = '';
    let updatedMessage: MyDuckMessage | null = null;
    let systemMessage: MyDuckMessage | null = null;

    this.repositories.transaction(() => {
      switch (message.proposalKind) {
        case 'Create Task': {
          const payload = parsePayload(message.proposalPayload, myDuckCreateTaskPayloadSchema);
          const task = makeMyDuckTaskFromProposal({
            id: randomUUID(),
            payload,
            focusAreas: plannerData.focusAreas,
            existingTasks: plannerData.tasks,
            createdAtIso: appliedAtIso
          });

          this.repositories.tasks.create(task);
          targetSectionId = 'tasks';
          systemBody = `Applied task proposal: ${task.title}.`;
          break;
        }
        case 'Reprioritize Focus Area': {
          const payload = parsePayload(
            message.proposalPayload,
            myDuckReprioritizeFocusAreaPayloadSchema
          );
          const focusArea = applyMyDuckFocusAreaReprioritization({
            payload,
            focusAreas: plannerData.focusAreas,
            updatedAtIso: appliedAtIso
          });

          if (!focusArea) {
            throw new Error(`Focus area not found: ${payload.focusAreaID}`);
          }

          this.repositories.focusAreas.update(focusArea);
          targetSectionId = 'focusAreas';
          systemBody = `Applied focus reprioritization for ${payload.title}.`;
          break;
        }
        case 'Create Pomodoro Session': {
          const payload = parsePayload(message.proposalPayload, myDuckCreatePomodoroPayloadSchema);
          const session = makeMyDuckPomodoroSessionFromProposal({
            id: randomUUID(),
            payload,
            tasks: plannerData.tasks,
            createdAtIso: appliedAtIso
          });

          this.repositories.pomodoro.create(session);
          targetSectionId = 'pomodoro';
          systemBody = 'Applied pomodoro proposal.';
          break;
        }
        case 'Generate Journal Entry': {
          const payload = parsePayload(
            message.proposalPayload,
            myDuckGenerateJournalPayloadSchema
          );
          const entry = makeMyDuckJournalEntryFromProposal({
            id: randomUUID(),
            payload,
            createdAtIso: appliedAtIso,
            updatedAtIso: appliedAtIso
          });

          this.repositories.journal.create(entry);
          targetSectionId = 'journal';
          systemBody = `Applied journal draft proposal: ${entry.title}.`;
          break;
        }
        case 'Generate Document Page': {
          const payload = parsePayload(
            message.proposalPayload,
            myDuckGenerateDocumentPayloadSchema
          );
          const page = makeMyDuckDocumentPageFromProposal({
            id: randomUUID(),
            payload,
            createdAtIso: appliedAtIso,
            updatedAtIso: appliedAtIso
          });

          this.repositories.docs.create(page);
          targetSectionId = 'docs';
          systemBody = `Applied document proposal: ${page.title}.`;
          break;
        }
      }

      updatedMessage = this.repositories.myduck.update({
        ...message,
        appliedAt: appliedAtIso
      });
      systemMessage = this.repositories.myduck.create(
        this.makeMessage({
          createdAt: systemCreatedAtIso,
          role: 'System',
          body: systemBody,
          relatedSectionId: originalSectionId
        })
      );
    });

    if (!updatedMessage || !systemMessage) {
      throw new Error('Failed to apply the MyDuck proposal.');
    }

    return {
      updatedMessage,
      systemMessage,
      targetSectionId
    };
  }

  dismissProposal(messageId: string): {
    updatedMessage: MyDuckMessage;
    systemMessage: MyDuckMessage;
    targetSectionId: AppSectionId | null;
  } {
    const message = this.repositories.myduck.getById(messageId);

    if (!message) {
      throw new Error(`MyDuck message not found: ${messageId}`);
    }

    if (!message.proposalKind) {
      throw new Error('Only proposal messages can be dismissed.');
    }

    if (message.appliedAt || message.dismissedAt) {
      throw new Error('This proposal is no longer pending.');
    }

    const baseTime = new Date();
    const dismissedAtIso = sequenceTimestamp(0, baseTime);
    const systemCreatedAtIso = sequenceTimestamp(1, baseTime);
    let updatedMessage: MyDuckMessage | null = null;
    let systemMessage: MyDuckMessage | null = null;

    this.repositories.transaction(() => {
      updatedMessage = this.repositories.myduck.update({
        ...message,
        dismissedAt: dismissedAtIso
      });
      systemMessage = this.repositories.myduck.create(
        this.makeMessage({
          createdAt: systemCreatedAtIso,
          role: 'System',
          body: `Dismissed proposal: ${message.body}`,
          relatedSectionId: message.relatedSectionId
        })
      );
    });

    if (!updatedMessage || !systemMessage) {
      throw new Error('Failed to dismiss the MyDuck proposal.');
    }

    return {
      updatedMessage,
      systemMessage,
      targetSectionId: null
    };
  }

  upgradeRecommendation({
    section,
    localTitle,
    localBody,
    contextSummary
  }: {
    section: AppSectionId;
    localTitle: string;
    localBody: string;
    actionTitle: string | null;
    contextSummary: string;
  }) {
    void section;
    const provider = this.runtime.listProviders().find((item) => item.enabled) ?? null;

    return buildMyDuckRecommendationUpgrade({
      localTitle,
      localBody,
      provider,
      contextSummary
    });
  }

  private makeMessage({
    createdAt,
    role,
    body,
    proposalKind = null,
    proposalPayload = null,
    relatedSectionId
  }: {
    createdAt: string;
    role: MyDuckMessage['role'];
    body: string;
    proposalKind?: MyDuckMessage['proposalKind'];
    proposalPayload?: string | null;
    relatedSectionId: AppSectionId | null;
  }): MyDuckMessage {
    return {
      id: randomUUID(),
      createdAt,
      role,
      body,
      proposalKind,
      proposalPayload,
      appliedAt: null,
      dismissedAt: null,
      relatedSectionId
    };
  }

  private resolvePromptProvider(providerId?: string | null): ProviderConfig | null {
    if (providerId) {
      return this.repositories.providers.getById(providerId);
    }

    return this.runtime.listProviders().find((provider) => provider.enabled) ?? null;
  }
}

function sequenceTimestamp(index: number, baseTime = new Date()): string {
  return new Date(baseTime.getTime() + index).toISOString();
}

function parsePayload<T>(
  payloadJSON: string | null,
  schema: { parse: (value: unknown) => T }
): T {
  const decoded = decodeMyDuckProposalPayload<unknown>(payloadJSON);

  try {
    return schema.parse(decoded);
  } catch {
    throw new Error('Malformed MyDuck proposal payload.');
  }
}
