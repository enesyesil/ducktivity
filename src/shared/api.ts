import type { AppSectionId } from './app.js';
import type { ShellBootstrapContract } from './contracts/app.js';
import type {
  AppHealthContract,
  DiagnosticsSnapshotContract,
  HomeSnapshotContract
} from './contracts/diagnostics.js';
import type {
  FocusAreaEditorInputContract,
  FocusAreaRecommendationContract
} from './contracts/focusAreas.js';
import type {
  MyDuckContextSummaryContract,
  MyDuckProposalActionResultContract,
  MyDuckPromptPresetContract,
  MyDuckRecommendationUpgradeContract,
  MyDuckRuntimeHealthContract,
  MyDuckSendPromptResultContract,
  ProviderCapabilityContract,
  ProviderEditorInputContract,
  ProviderValidationResultContract
} from './contracts/myduck.js';
import type {
  DocumentEditorInputContract,
  DocsRecommendationContract
} from './contracts/docs.js';
import type {
  JournalEditorInputContract,
  JournalRecommendationContract
} from './contracts/journal.js';
import type {
  PomodoroEditorInputContract,
  PomodoroRecommendationContract
} from './contracts/pomodoro.js';
import type { TaskEditorInputContract } from './contracts/tasks.js';
import type {
  DocumentPageContract,
  FocusAreaContract,
  JournalEntryContract,
  MyDuckMessageContract,
  PomodoroSessionContract,
  ProviderConfigContract,
  TaskItemContract
} from './contracts/models.js';

export interface DucktivityApi {
  app: {
    getBootstrap(): Promise<ShellBootstrapContract>;
    getHealth(): Promise<AppHealthContract>;
  };
  home: {
    getSnapshot(): Promise<HomeSnapshotContract>;
  };
  diagnostics: {
    getSnapshot(): Promise<DiagnosticsSnapshotContract>;
    seedEmpty(): Promise<DiagnosticsSnapshotContract>;
    seedPopulated(): Promise<DiagnosticsSnapshotContract>;
    reset(): Promise<DiagnosticsSnapshotContract>;
  };
  focusAreas: {
    list(): Promise<FocusAreaContract[]>;
    count(): Promise<number>;
    create(draft: FocusAreaEditorInputContract): Promise<FocusAreaContract>;
    update(id: string, draft: FocusAreaEditorInputContract): Promise<FocusAreaContract>;
    adjustPriority(id: string, delta: number): Promise<FocusAreaContract>;
    setStatus(id: string, status: FocusAreaContract['status']): Promise<FocusAreaContract>;
    setRole(id: string, focusRole: FocusAreaContract['focusRole']): Promise<FocusAreaContract>;
    delete(id: string): Promise<void>;
    getRecommendation(): Promise<FocusAreaRecommendationContract>;
  };
  tasks: {
    list(): Promise<TaskItemContract[]>;
    count(): Promise<number>;
    create(draft: TaskEditorInputContract): Promise<TaskItemContract>;
    update(id: string, draft: TaskEditorInputContract): Promise<TaskItemContract>;
    setCompleted(id: string, isCompleted: boolean): Promise<TaskItemContract>;
    delete(id: string): Promise<void>;
  };
  pomodoro: {
    list(): Promise<PomodoroSessionContract[]>;
    count(): Promise<number>;
    create(draft: PomodoroEditorInputContract): Promise<PomodoroSessionContract>;
    update(id: string, draft: PomodoroEditorInputContract): Promise<PomodoroSessionContract>;
    start(id: string): Promise<PomodoroSessionContract>;
    pause(id: string): Promise<PomodoroSessionContract>;
    resume(id: string): Promise<PomodoroSessionContract>;
    complete(id: string): Promise<PomodoroSessionContract>;
    cancel(id: string): Promise<PomodoroSessionContract>;
    delete(id: string): Promise<void>;
    getRecommendation(): Promise<PomodoroRecommendationContract>;
  };
  journal: {
    list(): Promise<JournalEntryContract[]>;
    count(): Promise<number>;
    create(draft: JournalEditorInputContract): Promise<JournalEntryContract>;
    update(id: string, draft: JournalEditorInputContract): Promise<JournalEntryContract>;
    delete(id: string): Promise<void>;
    generate(kind: Exclude<JournalEntryContract['kind'], 'Note'>): Promise<JournalEntryContract>;
    getRecommendation(): Promise<JournalRecommendationContract>;
  };
  docs: {
    list(): Promise<DocumentPageContract[]>;
    count(): Promise<number>;
    create(draft: DocumentEditorInputContract): Promise<DocumentPageContract>;
    update(id: string, draft: DocumentEditorInputContract): Promise<DocumentPageContract>;
    delete(id: string): Promise<void>;
    generate(kind: Exclude<DocumentPageContract['kind'], 'Note'>): Promise<DocumentPageContract>;
    getRecommendation(): Promise<DocsRecommendationContract>;
  };
  providers: {
    list(): Promise<ProviderConfigContract[]>;
    count(): Promise<number>;
    create(draft: ProviderEditorInputContract): Promise<ProviderConfigContract>;
    update(id: string, draft: ProviderEditorInputContract): Promise<ProviderConfigContract>;
    delete(id: string): Promise<void>;
    setEnabled(id: string, enabled: boolean): Promise<ProviderConfigContract>;
    validate(id: string): Promise<ProviderValidationResultContract>;
  };
  myduck: {
    list(): Promise<MyDuckMessageContract[]>;
    count(): Promise<number>;
    getHealth(): Promise<MyDuckRuntimeHealthContract>;
    getCapabilities(): Promise<ProviderCapabilityContract[]>;
    getContextSummary(section: AppSectionId): Promise<MyDuckContextSummaryContract>;
    getPromptPresets(): Promise<MyDuckPromptPresetContract[]>;
    sendPrompt(
      prompt: string,
      section: AppSectionId,
      providerId?: string | null
    ): Promise<MyDuckSendPromptResultContract>;
    applyProposal(messageId: string): Promise<MyDuckProposalActionResultContract>;
    dismissProposal(messageId: string): Promise<MyDuckProposalActionResultContract>;
    upgradeRecommendation(input: {
      section: AppSectionId;
      localTitle: string;
      localBody: string;
      actionTitle: string | null;
      contextSummary: string;
    }): Promise<MyDuckRecommendationUpgradeContract | null>;
  };
}
