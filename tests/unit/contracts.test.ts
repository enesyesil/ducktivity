import {
  createDocumentInputSchema,
  docsRecommendationSchema
} from '@shared/contracts/docs';
import {
  appHealthSchema,
  diagnosticsSnapshotSchema,
  homeSnapshotSchema
} from '@shared/contracts/diagnostics';
import {
  createJournalInputSchema,
  journalRecommendationSchema
} from '@shared/contracts/journal';
import { entityCountsSchema, plannerDataSchema, providerConfigSchema } from '@shared/contracts/models';
import {
  pomodoroEditorInputSchema,
  pomodoroRecommendationSchema,
  pomodoroSessionActionInputSchema
} from '@shared/contracts/pomodoro';
import {
  myDuckCreateTaskPayloadSchema,
  myDuckGenerateDocumentPayloadSchema,
  myDuckProposalActionResultSchema,
  myDuckContextSummarySchema,
  myDuckPromptPresetSchema,
  myDuckRecommendationUpgradeSchema,
  myDuckRuntimeHealthSchema,
  myDuckSendPromptResultSchema,
  providerEditorInputSchema,
  providerValidationResultSchema
} from '@shared/contracts/myduck';
import {
  setTaskCompletedInputSchema,
  taskEditorInputSchema,
  taskRecommendationSchema
} from '@shared/contracts/tasks';
import { populatedPlannerFixture } from '@shared/fixtures/plannerFixtures';

describe('shared contracts', () => {
  it('accepts the seeded planner data fixture', () => {
    expect(plannerDataSchema.parse(populatedPlannerFixture())).toEqual(populatedPlannerFixture());
  });

  it('rejects invalid counts and malformed provider configs', () => {
    const provider = populatedPlannerFixture().providerConfigs[0];

    if (!provider) {
      throw new Error('Expected the populated fixture to include a provider config.');
    }

    expect(() =>
      entityCountsSchema.parse({
        focusAreas: 0,
        tasks: -1,
        pomodoroSessions: 0,
        journalEntries: 0,
        documentPages: 0,
        providerConfigs: 0,
        myDuckMessages: 0
      })
    ).toThrow();

    expect(() =>
      providerConfigSchema.parse({
        ...provider,
        enabled: 'yes'
      })
    ).toThrow();
  });

  it('accepts health, home, and diagnostics payloads', () => {
    const counts = entityCountsSchema.parse({
      focusAreas: 2,
      tasks: 2,
      pomodoroSessions: 1,
      journalEntries: 1,
      documentPages: 1,
      providerConfigs: 1,
      myDuckMessages: 1
    });

    expect(
      appHealthSchema.parse({
        appName: 'Ducktivity',
        version: '0.1.0',
        platform: 'darwin',
        databasePath: '/tmp/ducktivity.sqlite',
        userDataPath: '/tmp',
        schemaVersion: 1,
        ready: true
      })
    ).toMatchObject({ ready: true, schemaVersion: 1 });

    expect(
      homeSnapshotSchema.parse({
        counts,
        analytics: {
          openTasksCount: 1,
          completedTasksCount: 1,
          completedLast7Days: 1,
          overdueTasksCount: 0,
          activeFocusAreasCount: 2,
          areasNeedingSetupCount: 0,
          focusedMinutesLast7Days: 25,
          journalEntriesLast7Days: 1,
          journalStreakDays: 1,
          completionRatePercent: 33,
          moodAverage: 4,
          energyAverage: 3,
          statusTitle: 'The system is stable enough.',
          statusBody: 'The planner is calm enough to keep moving.'
        },
        recommendation: {
          title: 'Keep the next step concrete.',
          body: 'The healthiest move right now is to keep work grounded in a small, visible task instead of widening the system.',
          actionTitle: 'Open tasks',
          actionId: 'openTasks'
        },
        nextUpTasks: [
          {
            id: 'task-1',
            title: 'Refine the planner shell',
            priority: 'High',
            targetDate: '2026-03-11T09:00:00.000Z',
            focusAreaTitle: 'Deep work',
            focusAreaThemeHex: '#D7C1A6',
            isOverdue: false
          }
        ],
        topFocusAreas: [
          {
            id: 'focus-1',
            title: 'Deep work',
            subtitle: 'Protect strategic time.',
            themeHex: '#D7C1A6',
            priorityWeight: 72,
            focusRole: 'Secondary',
            openTasksCount: 1,
            needsSetup: false
          }
        ],
        signals: [
          {
            id: 'taskPressure',
            title: 'Task pressure is contained',
            body: 'Nothing is overdue right now, which means task dates are still believable.',
            tone: 'positive'
          }
        ]
      })
    ).toMatchObject({
      counts,
      recommendation: { actionId: 'openTasks' }
    });
    expect(
      diagnosticsSnapshotSchema.parse({
        databasePath: '/tmp/ducktivity.sqlite',
        userDataPath: '/tmp',
        schemaVersion: 1,
        counts,
        isEmpty: false
      })
    ).toMatchObject({
      schemaVersion: 1,
      isEmpty: false
    });
  });

  it('accepts valid task payloads and rejects malformed ones', () => {
    expect(
      taskEditorInputSchema.parse({
        title: 'Refine the planner shell',
        notes: '',
        priority: 'Medium',
        hasDueDate: false,
        targetDate: '2026-03-10T05:00:00.000Z',
        selectedFocusAreaId: null
      })
    ).toMatchObject({
      title: 'Refine the planner shell',
      priority: 'Medium'
    });

    expect(
      taskRecommendationSchema.parse({
        title: 'Capture the next concrete step.',
        body: 'The task list is empty.',
        actionTitle: 'New task',
        actionId: 'newTask'
      })
    ).toMatchObject({
      actionId: 'newTask'
    });

    expect(() =>
      setTaskCompletedInputSchema.parse({
        id: 'task-1',
        isCompleted: 'yes'
      })
    ).toThrow();
  });

  it('accepts valid pomodoro payloads and rejects malformed ones', () => {
    expect(
      pomodoroEditorInputSchema.parse({
        plannedMinutes: 25,
        breakMinutes: 5,
        notes: 'Stay with the current shell pass.',
        selectedTaskId: null,
        selectedFocusAreaId: null
      })
    ).toMatchObject({
      plannedMinutes: 25,
      breakMinutes: 5
    });

    expect(
      pomodoroRecommendationSchema.parse({
        title: 'Start one short work block.',
        body: 'A single 25 minute session is enough to turn planning into momentum.',
        actionTitle: 'New session',
        actionId: 'newPomodoroSession'
      })
    ).toMatchObject({
      actionId: 'newPomodoroSession'
    });

    expect(
      pomodoroSessionActionInputSchema.parse({
        id: 'pomodoro-1'
      })
    ).toEqual({ id: 'pomodoro-1' });

    expect(() =>
      pomodoroEditorInputSchema.parse({
        plannedMinutes: 2,
        breakMinutes: 5,
        notes: '',
        selectedTaskId: null,
        selectedFocusAreaId: null
      })
    ).toThrow();
  });

  it('accepts valid journal and docs payloads', () => {
    expect(
      createJournalInputSchema.parse({
        title: '',
        entryDate: '2026-03-11T12:00:00.000Z',
        bodyMarkdown: 'Quick note',
        kind: 'Note',
        includeMood: true,
        moodScore: 4,
        includeEnergy: false,
        energyScore: 3,
        relatedTaskIds: [],
        relatedFocusAreaIds: [],
        relatedSessionIds: []
      })
    ).toMatchObject({
      kind: 'Note'
    });

    expect(
      journalRecommendationSchema.parse({
        title: 'Start with a short manual note.',
        body: 'Manual entries keep this section useful.',
        actionTitle: 'New entry',
        actionId: 'newJournalEntry'
      })
    ).toMatchObject({
      actionId: 'newJournalEntry'
    });

    expect(
      createDocumentInputSchema.parse({
        title: '',
        bodyMarkdown: '# Plan',
        kind: 'Plan',
        relatedTaskIds: [],
        relatedFocusAreaIds: [],
        relatedJournalEntryIds: [],
        relatedSessionIds: []
      })
    ).toMatchObject({
      kind: 'Plan'
    });

    expect(
      docsRecommendationSchema.parse({
        title: 'Generate one weekly review.',
        body: 'You already have enough source material.',
        actionTitle: 'Weekly review',
        actionId: 'generateWeeklyReview'
      })
    ).toMatchObject({
      actionId: 'generateWeeklyReview'
    });
  });

  it('accepts valid MyDuck payloads and rejects malformed ones', () => {
    expect(
      providerEditorInputSchema.parse({
        displayName: 'Anthropic work',
        providerType: 'Anthropic',
        baseUrl: '',
        modelName: 'claude-3-7-sonnet',
        apiKey: 'secret',
        headerLines: 'X-Team: Focus',
        enabled: true,
        apiKeyReference: 'provider.anthropic',
        clearStoredSecret: false
      })
    ).toMatchObject({
      providerType: 'Anthropic',
      enabled: true
    });

    expect(
      providerValidationResultSchema.parse({
        ok: false,
        normalizedBaseUrl: 'https://api.anthropic.com',
        issues: [
          {
            field: 'apiKey',
            message: 'Store an API key in Keychain before validating this provider.'
          }
        ]
      })
    ).toMatchObject({
      ok: false
    });

    expect(
      myDuckRuntimeHealthSchema.parse({
        state: 'Healthy',
        statusMessage: 'MyDuck runtime is healthy.'
      })
    ).toMatchObject({
      state: 'Healthy'
    });

    expect(
      myDuckContextSummarySchema.parse({
        section: 'tasks',
        summary: 'Tasks summary.'
      })
    ).toMatchObject({
      section: 'tasks'
    });

    expect(
      myDuckPromptPresetSchema.parse({
        title: 'Create tasks',
        prompt: 'Create task for my next smallest useful step.',
        section: 'tasks'
      })
    ).toMatchObject({
      title: 'Create tasks'
    });

    expect(
      myDuckCreateTaskPayloadSchema.parse({
        title: 'Book labs',
        notes: 'Created from MyDuck',
        priorityRawValue: 'High',
        targetDateISO8601: '2026-03-11T12:00:00.000Z',
        focusAreaID: 'focus-health'
      })
    ).toMatchObject({
      priorityRawValue: 'High'
    });

    expect(
      myDuckGenerateDocumentPayloadSchema.parse({
        title: 'AI Weekly Review',
        bodyMarkdown: '# Weekly Review',
        kindRawValue: 'Weekly Review',
        relatedTaskIDs: ['task-1'],
        relatedFocusAreaIDs: ['focus-1'],
        relatedJournalEntryIDs: ['journal-1'],
        relatedSessionIDs: ['session-1'],
        generatedByAI: false
      })
    ).toMatchObject({
      kindRawValue: 'Weekly Review'
    });

    expect(
      myDuckSendPromptResultSchema.parse({
        createdMessages: [
          {
            id: 'message-1',
            createdAt: '2026-03-11T12:00:00.000Z',
            role: 'User',
            body: 'Create task',
            proposalKind: null,
            proposalPayload: null,
            appliedAt: null,
            dismissedAt: null,
            relatedSectionId: 'tasks'
          }
        ]
      })
    ).toMatchObject({
      createdMessages: [{ role: 'User' }]
    });

    expect(
      myDuckProposalActionResultSchema.parse({
        updatedMessage: {
          id: 'message-2',
          createdAt: '2026-03-11T12:00:00.000Z',
          role: 'Assistant',
          body: 'Create a task',
          proposalKind: 'Create Task',
          proposalPayload: '{"title":"Book labs"}',
          appliedAt: '2026-03-11T12:01:00.000Z',
          dismissedAt: null,
          relatedSectionId: 'tasks'
        },
        systemMessage: {
          id: 'message-3',
          createdAt: '2026-03-11T12:01:01.000Z',
          role: 'System',
          body: 'Applied task proposal: Book labs.',
          proposalKind: null,
          proposalPayload: null,
          appliedAt: null,
          dismissedAt: null,
          relatedSectionId: 'tasks'
        },
        targetSectionId: 'tasks'
      })
    ).toMatchObject({
      targetSectionId: 'tasks'
    });

    expect(
      myDuckRecommendationUpgradeSchema.parse({
        title: 'MyDuck: Keep the next step concrete.',
        body: 'Provider context: Local Ollama.',
        metadata: {
          mode: 'provider-aware'
        }
      })
    ).toMatchObject({
      metadata: { mode: 'provider-aware' }
    });

    expect(() =>
      providerValidationResultSchema.parse({
        ok: true,
        normalizedBaseUrl: null,
        issues: [
          {
            field: 'secret',
            message: 'Nope'
          }
        ]
      })
    ).toThrow();
  });
});
