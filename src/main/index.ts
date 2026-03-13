import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { app, BrowserWindow, ipcMain } from 'electron';
import { createShellBootstrap } from '../shared/app.js';
import { shellBootstrapSchema } from '../shared/contracts/app.js';
import {
  appHealthSchema,
  diagnosticsSnapshotSchema,
  homeSnapshotSchema
} from '../shared/contracts/diagnostics.js';
import {
  adjustFocusAreaPriorityInputSchema,
  createFocusAreaInputSchema,
  deleteFocusAreaInputSchema,
  focusAreaEditorInputSchema,
  focusAreaListResponseSchema,
  focusAreaRecommendationSchema,
  setFocusAreaRoleInputSchema,
  setFocusAreaStatusInputSchema,
  updateFocusAreaInputSchema
} from '../shared/contracts/focusAreas.js';
import {
  createPomodoroInputSchema,
  pomodoroListResponseSchema,
  pomodoroRecommendationSchema,
  pomodoroSessionActionInputSchema,
  updatePomodoroInputSchema
} from '../shared/contracts/pomodoro.js';
import {
  createJournalInputSchema,
  deleteJournalInputSchema,
  generateJournalInputSchema,
  journalListResponseSchema,
  journalRecommendationSchema,
  updateJournalInputSchema
} from '../shared/contracts/journal.js';
import {
  createDocumentInputSchema,
  deleteDocumentInputSchema,
  documentListResponseSchema,
  docsRecommendationSchema,
  generateDocumentInputSchema,
  updateDocumentInputSchema
} from '../shared/contracts/docs.js';
import {
  createTaskInputSchema,
  deleteTaskInputSchema,
  setTaskCompletedInputSchema,
  taskListResponseSchema,
  updateTaskInputSchema
} from '../shared/contracts/tasks.js';
import {
  createProviderInputSchema,
  deleteProviderInputSchema,
  myDuckProposalActionInputSchema,
  myDuckProposalActionResultSchema,
  myDuckRecommendationUpgradeInputSchema,
  myDuckRecommendationUpgradeSchema,
  myDuckContextSummaryInputSchema,
  myDuckContextSummarySchema,
  myDuckPromptPresetSchema,
  myDuckRuntimeHealthSchema,
  myDuckSendPromptInputSchema,
  myDuckSendPromptResultSchema,
  providerCapabilitySchema,
  providerValidationResultSchema,
  setProviderEnabledInputSchema,
  updateProviderInputSchema,
  validateProviderInputSchema
} from '../shared/contracts/myduck.js';
import {
  documentPageSchema,
  focusAreaSchema,
  journalEntrySchema,
  myDuckMessageSchema,
  plannerDataSchema,
  pomodoroSessionSchema,
  providerConfigSchema,
  taskItemSchema
} from '../shared/contracts/models.js';
import {
  makeFocusAreasRecommendation,
  orderFocusAreas
} from '../shared/focusAreas.js';
import {
  generateDocumentPage,
  makeDocumentPageFromInput,
  makeDocsRecommendation
} from '../shared/docs.js';
import { makeHomeSnapshot } from '../shared/home.js';
import {
  generateJournalEntry,
  makeJournalEntryFromInput,
  makeJournalRecommendation
} from '../shared/journal.js';
import { getNextTaskSortIndex, normalizeTaskEditorInput } from '../shared/tasks.js';
import { PomodoroRuntimeService } from './services/pomodoroRuntime.js';
import { configureAutoUpdates } from './services/appUpdates.js';
import { MyDuckService } from './services/myduckService.js';
import { MyDuckRuntimeService } from './services/myduckRuntime.js';
import { createProviderSecretStore } from './services/providerSecrets.js';
import {
  emptyPlannerFixture,
  populatedPlannerFixture
} from '../shared/fixtures/plannerFixtures.js';
import {
  createDucktivityPersistence,
  type DucktivityPersistence
} from './persistence/database.js';
import { isPlannerDataEmpty } from '../shared/models.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

function resolveUserDataPath(): string {
  return process.env.DUCKTIVITY_USER_DATA_PATH ?? app.getPath('userData');
}

function createDiagnosticsSnapshot(persistence: DucktivityPersistence) {
  const counts = persistence.repositories.countEntities();

  return diagnosticsSnapshotSchema.parse({
    databasePath: persistence.databasePath,
    userDataPath: persistence.userDataPath,
    schemaVersion: persistence.schemaVersion,
    counts,
    isEmpty: isPlannerDataEmpty(counts)
  });
}

function registerIpcHandlers(
  persistence: DucktivityPersistence,
  pomodoroRuntime: PomodoroRuntimeService,
  myDuckRuntime: MyDuckRuntimeService,
  myDuckService: MyDuckService
): void {
  ipcMain.handle('app:getBootstrap', () => {
    return shellBootstrapSchema.parse(createShellBootstrap(app.getVersion(), process.platform));
  });

  ipcMain.handle('app:getHealth', () => {
    return appHealthSchema.parse({
      appName: app.getName(),
      version: app.getVersion(),
      platform: process.platform,
      databasePath: persistence.databasePath,
      userDataPath: persistence.userDataPath,
      schemaVersion: persistence.schemaVersion,
      ready: true
    });
  });

  ipcMain.handle('home:getSnapshot', () => {
    const counts = persistence.repositories.countEntities();

    return homeSnapshotSchema.parse(
      makeHomeSnapshot({
        counts,
        tasks: persistence.repositories.tasks.list(),
        focusAreas: persistence.repositories.focusAreas.list(),
        sessions: pomodoroRuntime.list(),
        journalEntries: persistence.repositories.journal.list()
      })
    );
  });

  ipcMain.handle('diagnostics:getSnapshot', () => {
    return createDiagnosticsSnapshot(persistence);
  });

  ipcMain.handle('diagnostics:seedEmpty', () => {
    persistence.repositories.replacePlannerData(plannerDataSchema.parse(emptyPlannerFixture()));

    return createDiagnosticsSnapshot(persistence);
  });

  ipcMain.handle('diagnostics:seedPopulated', () => {
    persistence.repositories.replacePlannerData(plannerDataSchema.parse(populatedPlannerFixture()));

    return createDiagnosticsSnapshot(persistence);
  });

  ipcMain.handle('diagnostics:reset', () => {
    persistence.repositories.clearAll();

    return createDiagnosticsSnapshot(persistence);
  });

  ipcMain.handle('focusAreas:list', () => {
    return focusAreaListResponseSchema.parse(
      orderFocusAreas(persistence.repositories.focusAreas.list())
    );
  });

  ipcMain.handle('focusAreas:count', () => {
    return persistence.repositories.focusAreas.count();
  });

  ipcMain.handle('focusAreas:create', (_, input: unknown) => {
    const draft = createFocusAreaInputSchema.parse(input);
    const now = new Date().toISOString();
    const focusArea = persistence.repositories.focusAreas.create(
      focusAreaSchema.parse({
        id: randomUUID(),
        ...focusAreaEditorInputSchema.parse(draft),
        lastPrioritizedAt: now
      })
    );

    return focusAreaSchema.parse(focusArea);
  });

  ipcMain.handle('focusAreas:update', (_, input: unknown) => {
    const payload = updateFocusAreaInputSchema.parse(input);
    const existing = persistence.repositories.focusAreas.getById(payload.id);

    if (!existing) {
      throw new Error(`Focus area not found: ${payload.id}`);
    }

    const prioritizationChanged =
      existing.priorityWeight !== payload.draft.priorityWeight ||
      existing.status !== payload.draft.status ||
      existing.focusRole !== payload.draft.focusRole;

    const focusArea = persistence.repositories.focusAreas.update(
      focusAreaSchema.parse({
        ...existing,
        ...payload.draft,
        lastPrioritizedAt: prioritizationChanged ? new Date().toISOString() : existing.lastPrioritizedAt
      })
    );

    return focusAreaSchema.parse(focusArea);
  });

  ipcMain.handle('focusAreas:adjustPriority', (_, input: unknown) => {
    const payload = adjustFocusAreaPriorityInputSchema.parse(input);
    const existing = persistence.repositories.focusAreas.getById(payload.id);

    if (!existing) {
      throw new Error(`Focus area not found: ${payload.id}`);
    }

    const focusArea = persistence.repositories.focusAreas.update(
      focusAreaSchema.parse({
        ...existing,
        priorityWeight: Math.max(0, Math.min(100, existing.priorityWeight + payload.delta)),
        lastPrioritizedAt: new Date().toISOString()
      })
    );

    return focusAreaSchema.parse(focusArea);
  });

  ipcMain.handle('focusAreas:setStatus', (_, input: unknown) => {
    const payload = setFocusAreaStatusInputSchema.parse(input);
    const existing = persistence.repositories.focusAreas.getById(payload.id);

    if (!existing) {
      throw new Error(`Focus area not found: ${payload.id}`);
    }

    const focusArea = persistence.repositories.focusAreas.update(
      focusAreaSchema.parse({
        ...existing,
        status: payload.status,
        lastPrioritizedAt: new Date().toISOString()
      })
    );

    return focusAreaSchema.parse(focusArea);
  });

  ipcMain.handle('focusAreas:setRole', (_, input: unknown) => {
    const payload = setFocusAreaRoleInputSchema.parse(input);
    const existing = persistence.repositories.focusAreas.getById(payload.id);

    if (!existing) {
      throw new Error(`Focus area not found: ${payload.id}`);
    }

    const focusArea = persistence.repositories.focusAreas.update(
      focusAreaSchema.parse({
        ...existing,
        focusRole: payload.focusRole,
        lastPrioritizedAt: new Date().toISOString()
      })
    );

    return focusAreaSchema.parse(focusArea);
  });

  ipcMain.handle('focusAreas:delete', (_, input: unknown) => {
    const payload = deleteFocusAreaInputSchema.parse(input);
    persistence.repositories.focusAreas.delete(payload.id);
  });

  ipcMain.handle('focusAreas:getRecommendation', () => {
    return focusAreaRecommendationSchema.parse(
      makeFocusAreasRecommendation(orderFocusAreas(persistence.repositories.focusAreas.list()))
    );
  });

  ipcMain.handle('tasks:list', () => {
    return taskListResponseSchema.parse(persistence.repositories.tasks.list());
  });

  ipcMain.handle('tasks:count', () => {
    return persistence.repositories.tasks.count();
  });

  ipcMain.handle('tasks:create', (_, input: unknown) => {
    const draft = normalizeTaskEditorInput(createTaskInputSchema.parse(input));
    const task = persistence.repositories.tasks.create(
      taskItemSchema.parse({
        id: randomUUID(),
        title: draft.title,
        isCompleted: false,
        targetDate: draft.hasDueDate ? draft.targetDate : null,
        focusAreaId: draft.selectedFocusAreaId,
        createdAt: new Date().toISOString(),
        completedAt: null,
        notes: draft.notes,
        priority: draft.priority,
        sortIndex: getNextTaskSortIndex(persistence.repositories.tasks.list())
      })
    );

    return taskItemSchema.parse(task);
  });

  ipcMain.handle('tasks:update', (_, input: unknown) => {
    const payload = updateTaskInputSchema.parse(input);
    const existing = persistence.repositories.tasks.getById(payload.id);

    if (!existing) {
      throw new Error(`Task not found: ${payload.id}`);
    }

    const draft = normalizeTaskEditorInput(payload.draft);
    const task = persistence.repositories.tasks.update(
      taskItemSchema.parse({
        ...existing,
        title: draft.title,
        targetDate: draft.hasDueDate ? draft.targetDate : null,
        focusAreaId: draft.selectedFocusAreaId,
        notes: draft.notes,
        priority: draft.priority
      })
    );

    return taskItemSchema.parse(task);
  });

  ipcMain.handle('tasks:setCompleted', (_, input: unknown) => {
    const payload = setTaskCompletedInputSchema.parse(input);
    const existing = persistence.repositories.tasks.getById(payload.id);

    if (!existing) {
      throw new Error(`Task not found: ${payload.id}`);
    }

    const task = persistence.repositories.tasks.update(
      taskItemSchema.parse({
        ...existing,
        isCompleted: payload.isCompleted,
        completedAt: payload.isCompleted ? new Date().toISOString() : null
      })
    );

    return taskItemSchema.parse(task);
  });

  ipcMain.handle('tasks:delete', (_, input: unknown) => {
    const payload = deleteTaskInputSchema.parse(input);
    persistence.repositories.tasks.delete(payload.id);
  });

  ipcMain.handle('pomodoro:list', () => {
    return pomodoroListResponseSchema.parse(pomodoroRuntime.list());
  });

  ipcMain.handle('pomodoro:count', () => {
    return pomodoroRuntime.count();
  });

  ipcMain.handle('pomodoro:create', (_, input: unknown) => {
    const draft = createPomodoroInputSchema.parse(input);

    return pomodoroSessionSchema.parse(pomodoroRuntime.createSession(draft));
  });

  ipcMain.handle('pomodoro:update', (_, input: unknown) => {
    const payload = updatePomodoroInputSchema.parse(input);

    return pomodoroSessionSchema.parse(pomodoroRuntime.updateSession(payload.id, payload.draft));
  });

  ipcMain.handle('pomodoro:start', (_, input: unknown) => {
    const payload = pomodoroSessionActionInputSchema.parse(input);

    return pomodoroSessionSchema.parse(pomodoroRuntime.startSession(payload.id));
  });

  ipcMain.handle('pomodoro:pause', (_, input: unknown) => {
    const payload = pomodoroSessionActionInputSchema.parse(input);

    return pomodoroSessionSchema.parse(pomodoroRuntime.pauseSession(payload.id));
  });

  ipcMain.handle('pomodoro:resume', (_, input: unknown) => {
    const payload = pomodoroSessionActionInputSchema.parse(input);

    return pomodoroSessionSchema.parse(pomodoroRuntime.resumeSession(payload.id));
  });

  ipcMain.handle('pomodoro:complete', (_, input: unknown) => {
    const payload = pomodoroSessionActionInputSchema.parse(input);

    return pomodoroSessionSchema.parse(pomodoroRuntime.completeSession(payload.id));
  });

  ipcMain.handle('pomodoro:cancel', (_, input: unknown) => {
    const payload = pomodoroSessionActionInputSchema.parse(input);

    return pomodoroSessionSchema.parse(pomodoroRuntime.cancelSession(payload.id));
  });

  ipcMain.handle('pomodoro:delete', (_, input: unknown) => {
    const payload = pomodoroSessionActionInputSchema.parse(input);

    pomodoroRuntime.deleteSession(payload.id);
  });

  ipcMain.handle('pomodoro:getRecommendation', () => {
    return pomodoroRecommendationSchema.parse(pomodoroRuntime.getRecommendation());
  });

  ipcMain.handle('journal:list', () => {
    return journalListResponseSchema.parse(persistence.repositories.journal.list());
  });

  ipcMain.handle('journal:count', () => {
    return persistence.repositories.journal.count();
  });

  ipcMain.handle('journal:create', (_, input: unknown) => {
    const draft = createJournalInputSchema.parse(input);
    const nowIso = new Date().toISOString();
    const entry = persistence.repositories.journal.create(
      journalEntrySchema.parse(
        makeJournalEntryFromInput(randomUUID(), draft, nowIso, nowIso)
      )
    );

    return journalEntrySchema.parse(entry);
  });

  ipcMain.handle('journal:update', (_, input: unknown) => {
    const payload = updateJournalInputSchema.parse(input);
    const existing = persistence.repositories.journal.getById(payload.id);

    if (!existing) {
      throw new Error(`Journal entry not found: ${payload.id}`);
    }

    const entry = persistence.repositories.journal.update(
      journalEntrySchema.parse(
        makeJournalEntryFromInput(
          existing.id,
          payload.draft,
          existing.createdAt,
          new Date().toISOString(),
          existing.generatedByAI
        )
      )
    );

    return journalEntrySchema.parse(entry);
  });

  ipcMain.handle('journal:delete', (_, input: unknown) => {
    const payload = deleteJournalInputSchema.parse(input);
    persistence.repositories.journal.delete(payload.id);
  });

  ipcMain.handle('journal:generate', (_, input: unknown) => {
    const payload = generateJournalInputSchema.parse(input);
    const generated = generateJournalEntry({
      kind: payload.kind,
      referenceDate: new Date(),
      tasks: persistence.repositories.tasks.list(),
      focusAreas: persistence.repositories.focusAreas.list(),
      sessions: pomodoroRuntime.list(),
    });
    const nowIso = new Date().toISOString();
    const entry = persistence.repositories.journal.create(
      journalEntrySchema.parse({
        id: randomUUID(),
        createdAt: nowIso,
        updatedAt: nowIso,
        ...generated
      })
    );

    return journalEntrySchema.parse(entry);
  });

  ipcMain.handle('journal:getRecommendation', () => {
    return journalRecommendationSchema.parse(
      makeJournalRecommendation({
        entries: persistence.repositories.journal.list(),
        tasks: persistence.repositories.tasks.list(),
        focusAreas: persistence.repositories.focusAreas.list(),
        sessions: pomodoroRuntime.list()
      })
    );
  });

  ipcMain.handle('docs:list', () => {
    return documentListResponseSchema.parse(persistence.repositories.docs.list());
  });

  ipcMain.handle('docs:count', () => {
    return persistence.repositories.docs.count();
  });

  ipcMain.handle('docs:create', (_, input: unknown) => {
    const draft = createDocumentInputSchema.parse(input);
    const nowIso = new Date().toISOString();
    const page = persistence.repositories.docs.create(
      documentPageSchema.parse(
        makeDocumentPageFromInput(randomUUID(), draft, nowIso, nowIso)
      )
    );

    return documentPageSchema.parse(page);
  });

  ipcMain.handle('docs:update', (_, input: unknown) => {
    const payload = updateDocumentInputSchema.parse(input);
    const existing = persistence.repositories.docs.getById(payload.id);

    if (!existing) {
      throw new Error(`Document page not found: ${payload.id}`);
    }

    const page = persistence.repositories.docs.update(
      documentPageSchema.parse(
        makeDocumentPageFromInput(
          existing.id,
          payload.draft,
          existing.createdAt,
          new Date().toISOString(),
          existing.generatedByAI
        )
      )
    );

    return documentPageSchema.parse(page);
  });

  ipcMain.handle('docs:delete', (_, input: unknown) => {
    const payload = deleteDocumentInputSchema.parse(input);
    persistence.repositories.docs.delete(payload.id);
  });

  ipcMain.handle('docs:generate', (_, input: unknown) => {
    const payload = generateDocumentInputSchema.parse(input);
    const generated = generateDocumentPage({
      kind: payload.kind,
      referenceDate: new Date(),
      tasks: persistence.repositories.tasks.list(),
      focusAreas: persistence.repositories.focusAreas.list(),
      sessions: pomodoroRuntime.list(),
      journalEntries: persistence.repositories.journal.list()
    });
    const nowIso = new Date().toISOString();
    const page = persistence.repositories.docs.create(
      documentPageSchema.parse({
        id: randomUUID(),
        createdAt: nowIso,
        updatedAt: nowIso,
        ...generated
      })
    );

    return documentPageSchema.parse(page);
  });

  ipcMain.handle('docs:getRecommendation', () => {
    return docsRecommendationSchema.parse(
      makeDocsRecommendation({
        pages: persistence.repositories.docs.list(),
        journalEntries: persistence.repositories.journal.list(),
        tasks: persistence.repositories.tasks.list(),
        focusAreas: persistence.repositories.focusAreas.list()
      })
    );
  });

  ipcMain.handle('providers:list', () => {
    return providerConfigSchema.array().parse(myDuckRuntime.listProviders());
  });

  ipcMain.handle('providers:count', () => {
    return myDuckRuntime.countProviders();
  });

  ipcMain.handle('providers:create', async (_, input: unknown) => {
    const draft = createProviderInputSchema.parse(input);

    return providerConfigSchema.parse(await myDuckRuntime.createProvider(draft));
  });

  ipcMain.handle('providers:update', async (_, input: unknown) => {
    const payload = updateProviderInputSchema.parse(input);

    return providerConfigSchema.parse(await myDuckRuntime.updateProvider(payload.id, payload.draft));
  });

  ipcMain.handle('providers:delete', async (_, input: unknown) => {
    const payload = deleteProviderInputSchema.parse(input);

    await myDuckRuntime.deleteProvider(payload.id);
  });

  ipcMain.handle('providers:setEnabled', async (_, input: unknown) => {
    const payload = setProviderEnabledInputSchema.parse(input);

    return providerConfigSchema.parse(
      await myDuckRuntime.setProviderEnabled(payload.id, payload.enabled)
    );
  });

  ipcMain.handle('providers:validate', async (_, input: unknown) => {
    const payload = validateProviderInputSchema.parse(input);

    return providerValidationResultSchema.parse(await myDuckRuntime.validateProviderById(payload.id));
  });

  ipcMain.handle('myduck:list', () => {
    return myDuckMessageSchema.array().parse(persistence.repositories.myduck.list());
  });

  ipcMain.handle('myduck:count', () => {
    return persistence.repositories.myduck.count();
  });

  ipcMain.handle('myduck:getHealth', async () => {
    return myDuckRuntimeHealthSchema.parse(await myDuckRuntime.getHealth());
  });

  ipcMain.handle('myduck:getCapabilities', () => {
    return providerCapabilitySchema.array().parse(myDuckRuntime.getCapabilities());
  });

  ipcMain.handle('myduck:getContextSummary', (_, input: unknown) => {
    const payload = myDuckContextSummaryInputSchema.parse(input);

    return myDuckContextSummarySchema.parse(myDuckRuntime.getContextSummary(payload.section));
  });

  ipcMain.handle('myduck:getPromptPresets', () => {
    return myDuckPromptPresetSchema.array().parse(myDuckRuntime.getPromptPresets());
  });

  ipcMain.handle('myduck:sendPrompt', async (_, input: unknown) => {
    const payload = myDuckSendPromptInputSchema.parse(input);

    return myDuckSendPromptResultSchema.parse(
      await myDuckService.sendPrompt({
        prompt: payload.prompt,
        section: payload.section,
        providerId: payload.providerId ?? null
      })
    );
  });

  ipcMain.handle('myduck:applyProposal', (_, input: unknown) => {
    const payload = myDuckProposalActionInputSchema.parse(input);

    return myDuckProposalActionResultSchema.parse(myDuckService.applyProposal(payload.messageId));
  });

  ipcMain.handle('myduck:dismissProposal', (_, input: unknown) => {
    const payload = myDuckProposalActionInputSchema.parse(input);

    return myDuckProposalActionResultSchema.parse(myDuckService.dismissProposal(payload.messageId));
  });

  ipcMain.handle('myduck:upgradeRecommendation', (_, input: unknown) => {
    const payload = myDuckRecommendationUpgradeInputSchema.parse(input);
    const upgraded = myDuckService.upgradeRecommendation(payload);

    return upgraded ? myDuckRecommendationUpgradeSchema.parse(upgraded) : null;
  });
}

function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: '#F6F5F2',
    title: 'Ducktivity',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  });

  const rendererUrl = process.env.ELECTRON_RENDERER_URL;

  if (rendererUrl) {
    void window.loadURL(rendererUrl);
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'));
  }

  return window;
}

let persistence: DucktivityPersistence | null = null;
let pomodoroRuntime: PomodoroRuntimeService | null = null;
let myDuckRuntime: MyDuckRuntimeService | null = null;
let myDuckService: MyDuckService | null = null;

app.whenReady().then(() => {
  persistence = createDucktivityPersistence(resolveUserDataPath());
  pomodoroRuntime = new PomodoroRuntimeService(persistence.repositories);
  myDuckRuntime = new MyDuckRuntimeService(
    persistence.repositories,
    createProviderSecretStore()
  );
  myDuckService = new MyDuckService(persistence.repositories, myDuckRuntime);
  configureAutoUpdates();
  pomodoroRuntime.start();
  registerIpcHandlers(persistence, pomodoroRuntime, myDuckRuntime, myDuckService);
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  pomodoroRuntime?.stop();
  pomodoroRuntime = null;
  myDuckRuntime = null;
  myDuckService = null;
  persistence?.close();
  persistence = null;
});
