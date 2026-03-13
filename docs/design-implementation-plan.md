# Ducktivity Design Implementation Plan

## Current Status

Ducktivity is now an Electron desktop app with a consistent renderer shell, SQLite-backed planner data, and in-process MyDuck flows. The main design goal is to keep each section calm, spacious, and immediately actionable without turning the product into a dashboard of dense controls.

## Implemented In This Pass

- Unified the primary screens around a quieter content width and shared surface language.
- Refined `Focus areas` so selection, prioritization, and detail review happen without extra navigation.
- Rebuilt `Tasks` around temporal planning:
  - `Day`, `Week`, and `Month` are the only visible planning modes
  - status filtering is reduced to `All`, `Open`, and `Completed`
  - quick capture stays inline with the planning surface
  - editing, delete, and pomodoro launch actions move into the modal instead of crowding the list
- Kept the remaining sections on the same visual system so future polish lands without layout drift.

## Remaining Design Work

### Priority 1

- Tighten `Home` so the recommendation, summary chips, and supporting panels feel more intentional and less report-like.
- Bring `Docs`, `Journal`, and `MyDuck` onto the same level of spacing, typography hierarchy, and button treatment as `Tasks`.
- Add clearer first-run and empty-state guidance across all major sections.

### Priority 2

- Improve narrow-width behavior so the planner still feels deliberate on smaller windows.
- Add keyboard-forward actions where they reduce friction:
  - task capture
  - section switching
  - completion toggles
  - modal submission
- Audit recurring controls so pills, segmented controls, and secondary buttons behave consistently across sections.

### Priority 3

- Tighten design fidelity against the latest references once final source assets are available.
- Normalize motion, hover, and pressed states so the app feels cohesive rather than screen-by-screen.
- Review typography and color token usage to keep the calmer visual direction intact as more UI is added.
