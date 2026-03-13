import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { launchDucktivity } from './app';

test.describe('Ducktivity home', () => {
  test('renders analytics panels, supports section routing, and stays within the startup smoke threshold', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-home-'));
    const launchStartedAt = Date.now();

    try {
      const { electronApp, page } = await launchDucktivity({ userDataPath });
      const launchDurationMs = Date.now() - launchStartedAt;
      const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        expect(launchDurationMs).toBeLessThan(5000);

        await expect(page.getByRole('heading', { name: 'Today', exact: true, level: 1 })).toBeVisible();
        await sectionNav.getByRole('button', { name: 'Settings', exact: true }).click();
        await page.getByRole('button', { name: 'Seed populated data', exact: true }).click();
        await sectionNav.getByRole('button', { name: 'Home', exact: true }).click();

        await expect(page.locator('.home-pulse-panel').getByRole('heading', { name: 'How you are doing', exact: true, level: 2 })).toBeVisible();
        await expect(page.locator('.home-pulse-panel')).toContainText(
          /The system is stable enough\.|Your attention is spread thin\.|Your rhythm looks steady\.|The surface is clear\.|A few tasks are dragging behind\.|You have work queued but no recent focus blocks\./
        );
        await expect(page.locator('.home-next-up-panel').getByText('Refine the planner shell')).toBeVisible();
        await expect(page.locator('.home-focus-panel').getByText('Health')).toBeVisible();
        await expect(page.locator('.home-signals-panel').getByText('Reflection is present')).toBeVisible();

        await page.locator('.section-recommendation-card').getByRole('button', { name: 'Open tasks', exact: true }).click();
        await expect(page.getByRole('heading', { name: /[0-9]+ open • [0-9]+ done/, level: 1 })).toBeVisible();

        await sectionNav.getByRole('button', { name: 'Home', exact: true }).click();
        await page.locator('.home-focus-panel').getByRole('button', { name: 'Open focus areas', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Focus areas', exact: true, level: 1 })).toBeVisible();
      } finally {
        await electronApp.close();
      }
    } finally {
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });
});
