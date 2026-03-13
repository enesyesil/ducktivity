import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { launchDucktivity } from './app';

test.describe('Ducktivity diagnostics', () => {
  test('seeds data through typed IPC and persists counts across relaunch', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-e2e-'));

    try {
      const firstRun = await launchDucktivity({ userDataPath });
      const sectionNav = firstRun.page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        await sectionNav.getByRole('button', { name: 'Settings', exact: true }).click();
        await expect(firstRun.page.getByRole('heading', { name: 'Local store', exact: true, level: 2 })).toBeVisible();
        await expect(firstRun.page.getByTestId('diagnostics-count-focusAreas')).toContainText('0');
        await expect(firstRun.page.getByTestId('diagnostics-count-tasks')).toContainText('0');

        await firstRun.page.getByRole('button', { name: 'Seed populated data', exact: true }).click();

        await expect(firstRun.page.getByTestId('diagnostics-count-focusAreas')).toContainText('2');
        await expect(firstRun.page.getByTestId('diagnostics-count-tasks')).toContainText('2');
        await expect(firstRun.page.getByTestId('diagnostics-count-documentPages')).toContainText('1');

        const runtimeState = await firstRun.page.evaluate(async () => ({
          health: await window.ducktivity.app.getHealth(),
          home: await window.ducktivity.home.getSnapshot(),
          taskCount: await window.ducktivity.tasks.count(),
          providerCount: await window.ducktivity.providers.count()
        }));

        expect(runtimeState.health.ready).toBe(true);
        expect(runtimeState.health.userDataPath).toBe(userDataPath);
        expect(runtimeState.home.counts.focusAreas).toBe(2);
        expect(runtimeState.home.counts.documentPages).toBe(1);
        expect(runtimeState.taskCount).toBe(2);
        expect(runtimeState.providerCount).toBe(1);
      } finally {
        await firstRun.electronApp.close();
      }

      const secondRun = await launchDucktivity({ userDataPath });
      const secondRunNav = secondRun.page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        await secondRunNav.getByRole('button', { name: 'Settings', exact: true }).click();
        await expect(secondRun.page.getByTestId('diagnostics-count-focusAreas')).toContainText('2');
        await expect(secondRun.page.getByTestId('diagnostics-count-tasks')).toContainText('2');
        await expect(secondRun.page.getByText('The local database contains persisted planner data and will survive relaunches.')).toBeVisible();

        await secondRun.page.getByRole('button', { name: 'Reset database', exact: true }).click();

        await expect(secondRun.page.getByTestId('diagnostics-count-focusAreas')).toContainText('0');
        await expect(secondRun.page.getByTestId('diagnostics-count-tasks')).toContainText('0');
        await expect(secondRun.page.getByText('The local database is empty and ready for deterministic seeding.')).toBeVisible();
      } finally {
        await secondRun.electronApp.close();
      }
    } finally {
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });
});
