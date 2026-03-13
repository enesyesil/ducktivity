import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { launchDucktivity } from './app';

test.describe('Ducktivity focus areas', () => {
  test('supports create, edit, reprioritize, status changes, and delete fallback', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-focus-'));

    try {
      const { electronApp, page } = await launchDucktivity({ userDataPath });
      const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        await sectionNav.getByRole('button', { name: 'Focus areas', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Focus areas', exact: true, level: 1 })).toBeVisible();
        await expect(page.getByText('Bring one life area into focus.')).toBeVisible();
        await expect(page.getByText('No focus areas yet')).toBeVisible();

        await page.getByRole('button', { name: 'Create your first area', exact: true }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
        await page.getByLabel('Title', { exact: true }).fill('Health');
        await page.getByLabel('Subtitle', { exact: true }).fill('Protect energy first.');
        await page.getByRole('button', { name: 'Save', exact: true }).click();

        await expect(page.getByTestId('focus-detail-title')).toHaveText('Health');
        await expect(page.getByText('Finish one active area’s scaffolding.')).toBeVisible();
        await page.getByRole('button', { name: 'Open tasks', exact: true }).first().click();
        await expect(page.getByRole('heading', { name: /[0-9]+ open • [0-9]+ done/, level: 1 })).toBeVisible();

        await sectionNav.getByRole('button', { name: 'Focus areas', exact: true }).click();
        await page.getByRole('button', { name: 'Edit', exact: true }).click();
        await page.getByLabel('Long-term aim', { exact: true }).fill(
          'Keep routines light enough to repeat.'
        );
        await page.getByLabel('Weekly rhythm', { exact: true }).fill('Check in twice a week.');
        await page.getByRole('button', { name: 'Save', exact: true }).click();

        await page.getByRole('button', { name: 'New area', exact: true }).nth(1).click();
        await page.getByLabel('Title', { exact: true }).fill('Deep work');
        await page.getByLabel('Subtitle', { exact: true }).fill('Protect strategic time.');
        await page.getByLabel('Priority weight', { exact: true }).fill('80');
        await page.getByLabel('Role', { exact: true }).selectOption('Secondary');
        await page.getByRole('button', { name: 'Save', exact: true }).click();

        await expect(page.getByTestId('focus-detail-title')).toHaveText('Deep work');
        await expect(page.getByTestId('focus-detail-priority')).toContainText('80');

        await page.getByRole('button', { name: /Health/ }).click();
        await page.getByLabel('Focus area role').selectOption('Secondary');
        await page.getByLabel('Focus area state').selectOption('Paused');
        await expect(page.getByLabel('Focus area role')).toHaveValue('Secondary');
        await expect(page.getByLabel('Focus area state')).toHaveValue('Paused');

        await page.getByRole('button', { name: /Deep work/ }).click();
        await page.getByRole('button', { name: 'Raise priority', exact: true }).click();
        await expect(page.getByTestId('focus-detail-priority')).toContainText('85');

        await page.getByRole('button', { name: /Health/ }).click();
        await page.getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(page.getByTestId('focus-detail-title')).toHaveText('Deep work');
        await expect(page.getByRole('button', { name: /Health/ })).toHaveCount(0);
      } finally {
        await electronApp.close();
      }
    } finally {
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });
});
