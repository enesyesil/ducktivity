import type { AppSectionId } from '@shared/app';
import type { HomeSnapshotContract } from '@shared/contracts/diagnostics';
import { MyDuckRecommendationCard } from './MyDuckRecommendationCard';

type HomeViewProps = {
  snapshot: HomeSnapshotContract | null;
  onSelectSection: (section: AppSectionId) => void;
};

export function HomeView({ snapshot, onSelectSection }: HomeViewProps) {
  if (!snapshot) {
    return (
      <section className="preview-card home-panel">
        <h2>Loading overview...</h2>
        <p>The renderer is waiting for analytics, recent rhythm, and the next-up previews from the local store.</p>
      </section>
    );
  }

  const { analytics, recommendation, nextUpTasks, topFocusAreas, signals } = snapshot;
  const recommendationActionId = recommendation.actionId;

  return (
    <div className="section-stack">
      <div className="home-summary-row">
        <SummaryPill label="Open" value={String(analytics.openTasksCount)} />
        <SummaryPill label="7d complete" value={String(analytics.completedLast7Days)} tone="positive" />
        <SummaryPill label="Focus" value={`${analytics.focusedMinutesLast7Days}m`} />
        <SummaryPill label="Journal streak" value={`${analytics.journalStreakDays}d`} tone="positive" />
        {analytics.overdueTasksCount > 0 ? (
          <SummaryPill label="Overdue" value={String(analytics.overdueTasksCount)} tone="warning" />
        ) : null}
      </div>

      <MyDuckRecommendationCard
        section="home"
        eyebrow="Local recommendation"
        localRecommendation={recommendation}
        onAction={
          recommendationActionId
            ? () => {
                onSelectSection(actionIdToSection(recommendationActionId));
              }
            : undefined
        }
      />

      <div className="home-layout">
        <div className="home-column">
          <section className="preview-card home-panel home-pulse-panel">
            <h2>How you are doing</h2>
            <div className="home-panel-callout">
              <h3>{analytics.statusTitle}</h3>
              <p>{analytics.statusBody}</p>
            </div>
            <div className="home-inline-stats">
              <SummaryPill label="Completion" value={`${analytics.completionRatePercent}%`} />
              {analytics.moodAverage !== null ? (
                <SummaryPill label="Mood" value={analytics.moodAverage.toFixed(1)} />
              ) : null}
              {analytics.energyAverage !== null ? (
                <SummaryPill label="Energy" value={analytics.energyAverage.toFixed(1)} tone="positive" />
              ) : null}
            </div>
          </section>

          <section className="preview-card home-panel home-next-up-panel">
            <div className="focus-list-header">
              <div>
                <h2>Next up</h2>
                <p className="muted-copy">Keep the next few tasks visible, but do not widen the list from here.</p>
              </div>
              <button
                type="button"
                className="secondary-action home-panel-action"
                onClick={() => {
                  onSelectSection('tasks');
                }}
              >
                Tasks
              </button>
            </div>

            {nextUpTasks.length === 0 ? (
              <HomeEmptyPanel
                title="No open tasks"
                body="Capture one concrete next step in the tasks view, then come back here for a quieter overview."
              />
            ) : (
              <div className="home-list">
                {nextUpTasks.map((task) => (
                  <article
                    key={task.id}
                    className="home-row"
                  >
                    <div className="home-row-leading">
                      <span className="home-row-mark" aria-hidden="true" />
                      <div className="home-row-copy">
                        <h3>{task.title}</h3>
                        {task.focusAreaTitle ? (
                          <div className="home-row-subtle">
                            <span
                              className="home-color-dot"
                              style={{ backgroundColor: task.focusAreaThemeHex ?? '#D8CCBD' }}
                            />
                            <span>{task.focusAreaTitle}</span>
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <div className="home-row-meta">
                      <span className={`task-status-pill${task.isOverdue ? ' is-overdue' : ''}`}>{task.priority}</span>
                      {task.targetDate ? <span>{formatShortDate(task.targetDate)}</span> : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="home-column home-column-narrow">
          <section className="preview-card home-panel home-focus-panel">
            <div className="focus-list-header">
              <div>
                <h2>Focus areas</h2>
                <p className="muted-copy">Keep the active stack small enough to trust.</p>
              </div>
              <button
                type="button"
                className="secondary-action home-panel-action"
                onClick={() => {
                  onSelectSection('focusAreas');
                }}
              >
                Open focus areas
              </button>
            </div>

            {topFocusAreas.length === 0 ? (
              <HomeEmptyPanel
                title="No areas yet"
                body="Start with one area that needs the most protection this week. Keep it small and editable."
              />
            ) : (
              <div className="home-list">
                {topFocusAreas.map((area) => (
                  <article
                    key={area.id}
                    className="home-row"
                  >
                    <div className="home-row-leading">
                      <span
                        className="home-color-dot home-color-dot-large"
                        style={{ backgroundColor: area.themeHex }}
                        aria-hidden="true"
                      />
                      <div className="home-row-copy">
                        <h3>{area.title}</h3>
                        <p>{area.subtitle.trim().length > 0 ? area.subtitle : 'Add a short summary for this area.'}</p>
                      </div>
                    </div>
                    <div className="home-row-meta">
                      <span className="task-status-pill">Weight {area.priorityWeight}</span>
                      <span>{`${area.focusRole} · ${area.openTasksCount} open`}</span>
                      <span className={area.needsSetup ? 'home-warning-text' : 'home-positive-text'}>
                        {area.needsSetup ? 'Needs setup' : 'Ready'}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="preview-card home-panel home-signals-panel">
            <h2>Signals</h2>
            <div className="home-signals">
              {signals.map((signal) => (
                <section
                  key={signal.id}
                  className={`home-signal-card is-${signal.tone}`}
                >
                  <h3>{signal.title}</h3>
                  <p>{signal.body}</p>
                </section>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function HomeEmptyPanel({
  title,
  body
}: {
  title: string;
  body: string;
}) {
  return (
    <div className="home-panel-callout is-placeholder">
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );
}

function SummaryPill({
  label,
  value,
  tone = 'neutral'
}: {
  label: string;
  value: string;
  tone?: 'neutral' | 'positive' | 'warning';
}) {
  return (
    <span className={`home-summary-pill is-${tone}`}>
      <strong>{label}</strong>
      <span>{value}</span>
    </span>
  );
}

function actionIdToSection(actionId: NonNullable<HomeSnapshotContract['recommendation']['actionId']>): AppSectionId {
  switch (actionId) {
    case 'openTasks':
      return 'tasks';
    case 'openFocusAreas':
      return 'focusAreas';
    case 'openPomodoro':
      return 'pomodoro';
    case 'openJournal':
      return 'journal';
    case 'openDocs':
      return 'docs';
  }
}

function formatShortDate(valueIso: string): string {
  return new Date(valueIso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric'
  });
}
