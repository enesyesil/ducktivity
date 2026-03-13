import { useEffect, useState } from 'react';
import { Settings, Sparkles } from 'lucide-react';
import {
  APP_CATEGORIES,
  type AppCategory,
  type AppSectionId,
  getSectionDefinition,
  groupSectionsByCategory,
  type SectionDefinition
} from '@shared/app';
import type { ShellBootstrapContract } from '@shared/contracts/app';
import type {
  AppHealthContract,
  DiagnosticsSnapshotContract,
  HomeSnapshotContract
} from '@shared/contracts/diagnostics';
import { FocusAreasView } from './FocusAreasView';
import { DocsView } from './DocsView';
import { HomeView } from './HomeView';
import { JournalView } from './JournalView';
import { MyDuckView } from './MyDuckView';
import { PomodoroView } from './PomodoroView';
import { SettingsView } from './SettingsView';
import { TasksView } from './TasksView';
import { Button } from './components/ui/button';
import { cn } from './lib/utils';

type DiagnosticsAction = 'seedEmpty' | 'seedPopulated' | 'reset' | null;

function App() {
  const [bootstrap, setBootstrap] = useState<ShellBootstrapContract | null>(null);
  const [health, setHealth] = useState<AppHealthContract | null>(null);
  const [homeSnapshot, setHomeSnapshot] = useState<HomeSnapshotContract | null>(null);
  const [diagnostics, setDiagnostics] = useState<DiagnosticsSnapshotContract | null>(null);
  const [selectedSection, setSelectedSection] = useState<AppSectionId>('home');
  const [taskCreateActionCounter] = useState(0);
  const [focusAreaCreateActionCounter, setFocusAreaCreateActionCounter] = useState(0);
  const [pomodoroCreateActionCounter, setPomodoroCreateActionCounter] = useState(0);
  const [journalCreateActionCounter, setJournalCreateActionCounter] = useState(0);
  const [docsCreateActionCounter, setDocsCreateActionCounter] = useState(0);
  const [myDuckCreateActionCounter, setMyDuckCreateActionCounter] = useState(0);
  const [settingsCreateActionCounter, setSettingsCreateActionCounter] = useState(0);
  const [actionInFlight, setActionInFlight] = useState<DiagnosticsAction>(null);
  const [diagnosticsError, setDiagnosticsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadShell(): Promise<void> {
      try {
        const [bootstrapPayload, healthPayload, homePayload, diagnosticsPayload] =
          await Promise.all([
            window.ducktivity.app.getBootstrap(),
            window.ducktivity.app.getHealth(),
            window.ducktivity.home.getSnapshot(),
            window.ducktivity.diagnostics.getSnapshot()
          ]);

        if (cancelled) {
          return;
        }

        setBootstrap(bootstrapPayload);
        setHealth(healthPayload);
        setHomeSnapshot(homePayload);
        setDiagnostics(diagnosticsPayload);
        setDiagnosticsError(null);
      } catch (error) {
        if (cancelled) {
          return;
        }

        setDiagnosticsError(error instanceof Error ? error.message : 'Failed to load local data.');
      }
    }

    void loadShell();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (selectedSection === 'home' || selectedSection === 'settings') {
      void refreshShellState();
    }
  }, [selectedSection]);

  async function refreshShellState(): Promise<void> {
    try {
      const [healthPayload, homePayload, diagnosticsPayload] = await Promise.all([
        window.ducktivity.app.getHealth(),
        window.ducktivity.home.getSnapshot(),
        window.ducktivity.diagnostics.getSnapshot()
      ]);

      setHealth(healthPayload);
      setHomeSnapshot(homePayload);
      setDiagnostics(diagnosticsPayload);
      setDiagnosticsError(null);
    } catch (error) {
      setDiagnosticsError(error instanceof Error ? error.message : 'Failed to refresh diagnostics.');
    }
  }

  async function runDiagnosticsAction(action: DiagnosticsAction): Promise<void> {
    if (!action) {
      return;
    }

    setActionInFlight(action);
    setDiagnosticsError(null);

    try {
      const nextDiagnostics =
        action === 'seedEmpty'
          ? await window.ducktivity.diagnostics.seedEmpty()
          : action === 'seedPopulated'
            ? await window.ducktivity.diagnostics.seedPopulated()
            : await window.ducktivity.diagnostics.reset();

      setDiagnostics(nextDiagnostics);
      setHealth(await window.ducktivity.app.getHealth());
      setHomeSnapshot(await window.ducktivity.home.getSnapshot());
    } catch (error) {
      setDiagnosticsError(error instanceof Error ? error.message : 'Diagnostics action failed.');
    } finally {
      setActionInFlight(null);
    }
  }

  if (!bootstrap) {
    return (
      <div className="loading-shell">
        <div className="loading-card">
          <span className="loading-eyebrow">DUCKTIVITY</span>
          <h1>Loading calm productivity...</h1>
          <p>The Electron shell is waiting for the main process bootstrap.</p>
        </div>
      </div>
    );
  }

  const sectionsByCategory = groupSectionsByCategory(bootstrap.sections);
  const selectedDefinition = getSectionDefinition(selectedSection);
  return (
    <div className="grid min-h-screen bg-background max-[980px]:grid-cols-1 min-[981px]:h-screen min-[981px]:grid-cols-[296px_minmax(0,1fr)] min-[981px]:overflow-hidden">
      <aside className="flex flex-col gap-7 border-r border-border bg-muted/90 px-5 py-7 max-[980px]:border-r-0 max-[980px]:border-b min-[981px]:sticky min-[981px]:top-0 min-[981px]:h-screen min-[981px]:overflow-y-auto">
        <header className="flex items-center gap-4 px-2 pb-1">
          <div
            className="grid size-11 place-items-center rounded-[14px] border border-[rgba(167,112,67,0.08)] bg-[linear-gradient(180deg,#f7e9d9_0%,#ead7c1_100%)] text-[18px] font-bold text-primary"
            aria-hidden="true"
          >
            D
          </div>
          <div>
            <div className="text-[25px] font-semibold tracking-[-0.04em] text-foreground">
              {bootstrap.sidebar.appName}
            </div>
            <div className="text-sm text-[#9b958a]">{bootstrap.sidebar.subtitle}</div>
          </div>
        </header>

        <nav
          aria-label="Ducktivity sections"
          className="flex flex-1 flex-col gap-5"
        >
          {APP_CATEGORIES.map((category) => (
            <SidebarCategory
              key={category}
              category={category}
              sections={sectionsByCategory[category]}
              selectedSection={selectedSection}
              onSelect={setSelectedSection}
            />
          ))}
        </nav>

        <footer className="mt-auto border-t border-border px-3 pt-5">
          <span className="section-label">{bootstrap.sidebar.footerEyebrow}</span>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{bootstrap.sidebar.footerBody}</p>
        </footer>
      </aside>

      <main className="max-[980px]:px-6 max-[980px]:py-7 min-[981px]:h-screen min-[981px]:overflow-y-auto">
        <div className="px-10 py-9">
          {selectedSection === 'tasks' ? null : (
            <SectionHeader
              section={selectedDefinition}
              onPrimaryAction={
                selectedSection === 'home'
                  ? () => {
                      setSelectedSection('tasks');
                    }
                  : selectedSection === 'focusAreas'
                  ? () => {
                      setFocusAreaCreateActionCounter((count) => count + 1);
                    }
                  : selectedSection === 'pomodoro'
                  ? () => {
                      setPomodoroCreateActionCounter((count) => count + 1);
                    }
                  : selectedSection === 'journal'
                  ? () => {
                      setJournalCreateActionCounter((count) => count + 1);
                    }
                  : selectedSection === 'docs'
                  ? () => {
                      setDocsCreateActionCounter((count) => count + 1);
                    }
                  : selectedSection === 'myDuck'
                  ? () => {
                      setMyDuckCreateActionCounter((count) => count + 1);
                    }
                  : selectedSection === 'settings'
                  ? () => {
                      setSettingsCreateActionCounter((count) => count + 1);
                    }
                  : undefined
              }
            />
          )}
          <SectionPreview
            section={selectedDefinition}
            homeSnapshot={homeSnapshot}
            onSelectSection={setSelectedSection}
            taskCreateActionCounter={taskCreateActionCounter}
            focusAreaCreateActionCounter={focusAreaCreateActionCounter}
            pomodoroCreateActionCounter={pomodoroCreateActionCounter}
            journalCreateActionCounter={journalCreateActionCounter}
            docsCreateActionCounter={docsCreateActionCounter}
            myDuckCreateActionCounter={myDuckCreateActionCounter}
            settingsCreateActionCounter={settingsCreateActionCounter}
            health={health}
            diagnostics={diagnostics}
            diagnosticsError={diagnosticsError}
            actionInFlight={actionInFlight}
            onRefreshShellState={refreshShellState}
            onRunDiagnosticsAction={runDiagnosticsAction}
          />
        </div>
      </main>
    </div>
  );
}

type SidebarCategoryProps = {
  category: AppCategory;
  sections: SectionDefinition[];
  selectedSection: AppSectionId;
  onSelect: (section: AppSectionId) => void;
};

function SidebarCategory({
  category,
  sections,
  selectedSection,
  onSelect
}: SidebarCategoryProps) {
  if (sections.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="section-label px-3">{category}</h2>
      <div className="flex flex-col gap-1.5">
        {sections.map((section) => {
          const isSelected = selectedSection === section.id;
          const isSettings = section.id === 'settings';
          const isMyDuck = section.id === 'myDuck';

          return (
            <button
              key={section.id}
              type="button"
              className={cn(
                'flex w-full items-center gap-3 rounded-2xl border border-transparent px-4 py-3.5 text-left text-[15px] text-muted-foreground transition-all hover:border-border hover:bg-white/45',
                isSelected && 'border-[var(--border-strong)] bg-secondary text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]'
              )}
              aria-current={isSelected ? 'page' : undefined}
              onClick={() => onSelect(section.id)}
            >
              <span
                className={cn(
                  'grid size-8 place-items-center rounded-xl border border-border bg-white/75 text-muted-foreground',
                  isSelected && 'border-transparent bg-white text-foreground'
                )}
                aria-hidden="true"
              >
                {isSettings ? <Settings className="size-4" /> : isMyDuck ? <Sparkles className="size-4" /> : <span className="size-2 rounded-full bg-current" />}
              </span>
              <span className="font-medium">{section.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function SectionHeader({
  section,
  onPrimaryAction
}: {
  section: SectionDefinition;
  onPrimaryAction?: (() => void) | undefined;
}) {
  return (
    <header className="section-header mx-auto mb-7 flex w-full max-w-[1220px] items-start justify-between gap-6 max-[1180px]:flex-col max-[1180px]:items-start">
      <div className="max-w-[760px]">
        <span className="section-label">{section.eyebrow}</span>
        <h1 className="mt-2 text-[clamp(40px,5vw,54px)] font-semibold tracking-[-0.05em] text-foreground">
          {section.title}
        </h1>
        <p className="mt-2 text-[18px] leading-[1.65] text-muted-foreground">{section.summary}</p>
      </div>
      <Button
        type="button"
        variant="default"
        onClick={onPrimaryAction}
      >
        {section.primaryActionLabel}
      </Button>
    </header>
  );
}

type SectionPreviewProps = {
  section: SectionDefinition;
  homeSnapshot: HomeSnapshotContract | null;
  onSelectSection: (section: AppSectionId) => void;
  taskCreateActionCounter: number;
  focusAreaCreateActionCounter: number;
  pomodoroCreateActionCounter: number;
  journalCreateActionCounter: number;
  docsCreateActionCounter: number;
  myDuckCreateActionCounter: number;
  settingsCreateActionCounter: number;
  health: AppHealthContract | null;
  diagnostics: DiagnosticsSnapshotContract | null;
  diagnosticsError: string | null;
  actionInFlight: DiagnosticsAction;
  onRefreshShellState: () => Promise<void>;
  onRunDiagnosticsAction: (action: DiagnosticsAction) => Promise<void>;
};

function SectionPreview({
  section,
  homeSnapshot,
  onSelectSection,
  taskCreateActionCounter,
  focusAreaCreateActionCounter,
  pomodoroCreateActionCounter,
  journalCreateActionCounter,
  docsCreateActionCounter,
  myDuckCreateActionCounter,
  settingsCreateActionCounter,
  health,
  diagnostics,
  diagnosticsError,
  actionInFlight,
  onRefreshShellState,
  onRunDiagnosticsAction
}: SectionPreviewProps) {
  switch (section.id) {
    case 'home':
      return (
        <HomePreview
          snapshot={homeSnapshot}
          onSelectSection={onSelectSection}
        />
      );
    case 'tasks':
      return (
        <TasksView
          createActionCounter={taskCreateActionCounter}
          onOpenPomodoro={() => {
            onSelectSection('pomodoro');
          }}
        />
      );
    case 'focusAreas':
      return (
        <FocusAreasPreview
          createActionCounter={focusAreaCreateActionCounter}
          onOpenTasks={() => {
            onSelectSection('tasks');
          }}
        />
      );
    case 'pomodoro':
      return (
        <PomodoroView
          createActionCounter={pomodoroCreateActionCounter}
          onOpenTasks={() => {
            onSelectSection('tasks');
          }}
        />
      );
    case 'journal':
      return <JournalView createActionCounter={journalCreateActionCounter} />;
    case 'docs':
      return <DocsView createActionCounter={docsCreateActionCounter} />;
    case 'myDuck':
      return (
        <MyDuckView
          createActionCounter={myDuckCreateActionCounter}
          onDataChanged={() => {
            void onRefreshShellState();
          }}
          onSelectSection={onSelectSection}
          onOpenSettings={() => {
            onSelectSection('settings');
          }}
        />
      );
    case 'settings':
      return (
        <SettingsView
          createActionCounter={settingsCreateActionCounter}
          appHealth={health}
          diagnostics={diagnostics}
          diagnosticsError={diagnosticsError}
          diagnosticsActionInFlight={actionInFlight}
          onRefreshDiagnostics={onRefreshShellState}
          onRunDiagnosticsAction={onRunDiagnosticsAction}
        />
      );
    default:
      return null;
  }
}

function HomePreview({
  snapshot,
  onSelectSection
}: {
  snapshot: HomeSnapshotContract | null;
  onSelectSection: (section: AppSectionId) => void;
}) {
  return (
    <HomeView
      snapshot={snapshot}
      onSelectSection={onSelectSection}
    />
  );
}

function FocusAreasPreview({
  createActionCounter,
  onOpenTasks
}: {
  createActionCounter: number;
  onOpenTasks: () => void;
}) {
  return (
    <FocusAreasView
      createActionCounter={createActionCounter}
      onOpenTasks={onOpenTasks}
    />
  );
}

export default App;
