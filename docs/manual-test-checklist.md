# Ducktivity Manual Test Checklist

## Launch Options

Recommended: run the packaged Electron app bundle that was already built:

```bash
open /Users/enesyesil/Documents/GitHub/ducktivity/release/mac-arm64/Ducktivity.app
```

Alternative: run the development shell:

```bash
cd /Users/enesyesil/Documents/GitHub/ducktivity
pnpm dev
```

If macOS warns that the app is unsigned, use Finder and choose `Open`, or run:

```bash
xattr -dr com.apple.quarantine /Users/enesyesil/Documents/GitHub/ducktivity/release/mac-arm64/Ducktivity.app
```

## Reset Or Seed Data

The app always shows a `Diagnostics` panel at the bottom of the main content area.

Use it to choose your starting state:

- `Reset database`: wipes local Ducktivity data
- `Seed empty fixture`: creates an empty deterministic database
- `Seed populated data`: creates a deterministic populated database for feature walkthroughs
- `Refresh counts`: confirms persistence and current entity totals

The diagnostics panel also shows the exact SQLite path and Electron `userData` path being used for the current run.

## Recommended Test Order

### 1. Home
- Start with `Seed populated data`.
- Confirm the top summary cards show non-zero counts.
- Check that the recommendation card appears.
- Use Home actions to navigate into `Tasks` and `Focus Areas`.

### 2. Tasks
- Create a task from the quick-capture row.
- Switch between `Day`, `Week`, and `Month`.
- Switch between `All`, `Open`, and `Completed`.
- Edit a task title, notes, due date, priority, and linked focus area.
- Mark a task complete, switch to `Completed`, then reopen it.
- Create one task without a due date and confirm it appears in the unscheduled section.
- Delete a task and launch `Open pomodoro` from the editor modal footer.

### 3. Focus Areas
- Create a new focus area.
- Edit its role, status, aim, patterns, rhythm, and adaptability notes.
- Raise and lower its priority.
- Confirm linked task counts update when tasks are assigned.
- Delete a focus area and confirm selection falls back cleanly.

### 4. Pomodoro
- Create a session linked to a task or focus area.
- Start, pause, resume, and complete a session.
- Verify the countdown updates live.
- Confirm completed sessions appear in history.
- Quit and relaunch the app during a running or paused session to verify recovery.

### 5. Journal
- Create a manual journal entry with mood and energy.
- Edit the entry and confirm relation links persist.
- Generate a daily reflection.
- Generate a weekly reflection.
- Search and filter the list.

### 6. Docs
- Create a manual document.
- Generate a `Daily Summary`, `Weekly Review`, and `Focus Brief`.
- Search and filter generated versus manual docs.
- Edit and delete a doc.

### 7. MyDuck
- First test without any provider configured.
- Open `MyDuck` and use a preset prompt.
- Confirm the response is proposal-based and nothing mutates until `Apply`.
- Apply a `createTask` proposal and verify navigation to `Tasks`.
- Send another prompt and dismiss the proposal.
- Confirm the transcript shows `Applied` and `Dismissed` states plus system messages.

## Optional Provider Test

If you want to test provider-backed recommendation upgrades:

- Open `MyDuck`
- Add a provider configuration
- Save a secret
- Run validation
- Go back to `Home` and confirm the recommendation card copy changes from local fallback copy to provider-aware text

## Persistence Check

After any mutations:

1. Close the app completely.
2. Relaunch it.
3. Use `Refresh counts` in Diagnostics.
4. Confirm the latest counts and edited records are still present.

## Fast Smoke Pass

If you only want a 5-minute pass:

1. Launch the packaged app.
2. Click `Seed populated data`.
3. Visit `Home`, `Tasks`, `Focus Areas`, `Pomodoro`, `Journal`, `Docs`, and `MyDuck`.
4. In `Tasks`, create one task and complete it.
5. In `Pomodoro`, start and pause a session.
6. In `MyDuck`, apply one proposal.
7. Relaunch the app and confirm data persisted.
