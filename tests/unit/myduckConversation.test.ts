import { populatedPlannerFixture } from '@shared/fixtures/plannerFixtures';
import {
  applyMyDuckFocusAreaReprioritization,
  buildMyDuckChatResponse,
  buildMyDuckRecommendationUpgrade,
  decodeMyDuckProposalPayload,
  makeMyDuckContext,
  makeMyDuckDocumentPageFromProposal,
  makeMyDuckJournalEntryFromProposal,
  makeMyDuckPomodoroSessionFromProposal,
  makeMyDuckTaskFromProposal,
  type MyDuckCreateTaskPayload
} from '@shared/myduckConversation';

describe('shared MyDuck conversation helpers', () => {
  it('builds deterministic context payloads from planner state', () => {
    const fixture = populatedPlannerFixture();
    const context = makeMyDuckContext({
      section: 'tasks',
      tasks: fixture.tasks,
      focusAreas: fixture.focusAreas,
      sessions: fixture.pomodoroSessions,
      journalEntries: fixture.journalEntries,
      documents: fixture.documentPages,
      now: new Date('2026-03-11T12:00:00.000Z')
    });

    expect(context.summary).toBe(
      'Tasks summary. Open tasks: 1. Completed tasks: 1. Top open tasks: Refine the planner shell. Active focus areas: Health, Deep work.'
    );
    expect(context.tasks[0]).toMatchObject({
      id: '9277e33b-694e-4f95-87ef-0c8d54ca0f51',
      title: 'Refine the planner shell',
      subtitle: 'Deep work',
      metadata: {
        isCompleted: 'false',
        priority: 'High',
        focusAreaID: '5a70d925-e978-4fbb-a9b9-baf74ddaa274'
      }
    });
    expect(context.focusAreas[0]).toMatchObject({
      title: 'Health',
      metadata: {
        openTasksCount: '0'
      }
    });
    expect(context.sessions[0]?.title).toBe('25m Completed');
  });

  it('builds deterministic fallback chat replies and recommendation upgrades', () => {
    const fixture = populatedPlannerFixture();
    const context = makeMyDuckContext({
      section: 'home',
      tasks: fixture.tasks,
      focusAreas: fixture.focusAreas,
      sessions: fixture.pomodoroSessions,
      journalEntries: fixture.journalEntries,
      documents: fixture.documentPages,
      now: new Date('2026-03-11T12:00:00.000Z')
    });

    const taskReply = buildMyDuckChatResponse({
      prompt: 'Create task to book my labs today for Health',
      provider: null,
      context,
      runtimeState: 'Idle'
    });

    expect(taskReply.assistantText).toBe(
      'I drafted 1 proposal from the current app state. Review and apply the one that actually reduces friction.'
    );
    expect(taskReply.metadata).toEqual({
      mode: 'local-fallback',
      sidecarState: 'Idle'
    });
    expect(taskReply.proposals[0]).toMatchObject({
      kind: 'Create Task',
      summary: 'Create task "to book my labs today for Health" and link it to Health.'
    });
    expect(
      decodeMyDuckProposalPayload<MyDuckCreateTaskPayload>(
        taskReply.proposals[0]?.payloadJSON ?? null
      )
    ).toMatchObject({
      title: 'to book my labs today for Health',
      priorityRawValue: 'Medium'
    });

    const reviewReply = buildMyDuckChatResponse({
      prompt: 'Generate a weekly review doc from the current state.',
      provider: fixture.providerConfigs[0] ?? null,
      context,
      runtimeState: 'Healthy'
    });

    expect(reviewReply.proposals[0]?.kind).toBe('Generate Document Page');
    expect(reviewReply.recommendations).toEqual([
      'Validate Local Fallback after changing its model or endpoint.'
    ]);

    expect(
      buildMyDuckRecommendationUpgrade({
        localTitle: 'Keep the next step concrete.',
        localBody: 'Stay grounded in one task.',
        provider: fixture.providerConfigs[0] ?? null,
        contextSummary: context.summary
      })
    ).toEqual({
      title: 'MyDuck: Keep the next step concrete.',
      body: `Stay grounded in one task. Provider context: Local Fallback. ${context.summary}`,
      metadata: {
        mode: 'provider-aware'
      }
    });
  });

  it('applies proposal payloads into planner entities deterministically', () => {
    const fixture = populatedPlannerFixture();

    expect(
      makeMyDuckTaskFromProposal({
        id: 'task-created',
        payload: {
          title: 'Follow up next step',
          notes: 'Created from MyDuck: create task',
          priorityRawValue: 'High',
          targetDateISO8601: '2026-03-11T12:00:00.000Z',
          focusAreaID: fixture.focusAreas[0]?.id ?? null
        },
        focusAreas: fixture.focusAreas,
        existingTasks: fixture.tasks,
        createdAtIso: '2026-03-11T12:00:00.000Z'
      })
    ).toMatchObject({
      title: 'Follow up next step',
      priority: 'High',
      sortIndex: 2
    });

    expect(
      applyMyDuckFocusAreaReprioritization({
        payload: {
          focusAreaID: fixture.focusAreas[1]!.id,
          title: fixture.focusAreas[1]!.title,
          priorityWeight: 99,
          statusRawValue: 'Active',
          focusRoleRawValue: 'Primary'
        },
        focusAreas: fixture.focusAreas,
        updatedAtIso: '2026-03-11T12:00:00.000Z'
      })
    ).toMatchObject({
      id: fixture.focusAreas[1]?.id,
      priorityWeight: 99,
      focusRole: 'Primary'
    });

    expect(
      makeMyDuckPomodoroSessionFromProposal({
        id: 'session-created',
        payload: {
          plannedMinutes: 15,
          breakMinutes: 0,
          notes: 'Focus block for Refine the planner shell',
          linkedTaskID: fixture.tasks[0]!.id,
          linkedFocusAreaID: null
        },
        tasks: fixture.tasks,
        createdAtIso: '2026-03-11T12:00:00.000Z'
      })
    ).toMatchObject({
      state: 'Idle',
      plannedMinutes: 15,
      linkedFocusAreaId: fixture.tasks[0]?.focusAreaId
    });

    expect(
      makeMyDuckJournalEntryFromProposal({
        id: 'journal-created',
        payload: {
          title: 'AI Reflection - Daily Check-in',
          bodyMarkdown: '# Daily Reflection',
          kindRawValue: 'Daily Reflection',
          moodScore: null,
          energyScore: null,
          relatedTaskIDs: [fixture.tasks[0]!.id],
          relatedFocusAreaIDs: [fixture.focusAreas[0]!.id],
          relatedSessionIDs: [fixture.pomodoroSessions[0]!.id],
          generatedByAI: false
        },
        createdAtIso: '2026-03-11T12:00:00.000Z',
        updatedAtIso: '2026-03-11T12:00:00.000Z'
      })
    ).toMatchObject({
      kind: 'Daily Reflection',
      relatedTaskIds: [fixture.tasks[0]?.id]
    });

    expect(
      makeMyDuckDocumentPageFromProposal({
        id: 'doc-created',
        payload: {
          title: 'AI Weekly Review',
          bodyMarkdown: '# Weekly Review',
          kindRawValue: 'Weekly Review',
          relatedTaskIDs: [fixture.tasks[0]!.id],
          relatedFocusAreaIDs: [fixture.focusAreas[0]!.id],
          relatedJournalEntryIDs: [fixture.journalEntries[0]!.id],
          relatedSessionIDs: [fixture.pomodoroSessions[0]!.id],
          generatedByAI: false
        },
        createdAtIso: '2026-03-11T12:00:00.000Z',
        updatedAtIso: '2026-03-11T12:00:00.000Z'
      })
    ).toMatchObject({
      kind: 'Weekly Review',
      relatedJournalEntryIds: [fixture.journalEntries[0]?.id]
    });
  });
});
