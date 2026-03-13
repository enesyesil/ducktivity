import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { launchDucktivity } from './app';

test.describe('Ducktivity MyDuck', () => {
  test('manages provider configs in Settings, validates local runtime state, and uses MyDuck presets', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-myduck-'));

    try {
      const { electronApp, page } = await launchDucktivity({ userDataPath });
      const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        await sectionNav.getByRole('button', { name: 'Settings', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Settings', exact: true, level: 1 })).toBeVisible();
        await expect(page.getByText('AI keys and provider profiles')).toBeVisible();

        await page.locator('.section-header').getByRole('button', { name: 'Add provider', exact: true }).click();
        await page.getByLabel('Display name', { exact: true }).fill('Draft OpenAI');
        await page.getByRole('button', { name: 'Save provider', exact: true }).click();

        const draftRow = page.getByTestId(/provider-row-/).filter({ hasText: 'Draft OpenAI' });
        await expect(draftRow).toBeVisible();
        await draftRow.getByRole('button', { name: 'Validate', exact: true }).click();
        await expect(page.locator('.myduck-validation-card').getByText('Store an API key in Keychain before validating this provider.')).toBeVisible();

        await draftRow.getByRole('button', { name: 'Edit', exact: true }).click();
        await page.getByLabel('Display name', { exact: true }).fill('Local Ollama');
        await page.getByLabel('Provider type', { exact: true }).selectOption('Ollama');
        await page.getByLabel('Model name', { exact: true }).fill('qwen2.5:latest');
        await page.getByLabel('Clear stored secret', { exact: true }).check();
        await page.getByRole('button', { name: 'Save provider', exact: true }).click();

        const ollamaRow = page.getByTestId(/provider-row-/).filter({ hasText: 'Local Ollama' });
        await expect(ollamaRow).toBeVisible();
        await ollamaRow.getByRole('button', { name: 'Validate', exact: true }).click();
        await expect(page.getByText('Endpoint, model, and secret checks are passing.')).toBeVisible();

        await ollamaRow.getByRole('button', { name: 'Disable', exact: true }).click();
        await expect(
          page
            .getByText('1 provider profile stored locally. Enable one to validate it in context, or keep using fallback mode.')
            .first()
        ).toBeVisible();

        await ollamaRow.getByRole('button', { name: 'Enable', exact: true }).click();
        await expect(page.getByText('Assistant runtime')).toBeVisible();

        await sectionNav.getByRole('button', { name: 'MyDuck', exact: true }).click();
        await expect(page.getByText('Using Local Ollama for recommendation upgrades and prompt responses when it is available.')).toBeVisible();
        await page.getByRole('button', { name: 'Use Tasks context', exact: true }).click();
        await expect(page.getByText('Tasks summary.')).toBeVisible();

        await page.getByRole('button', { name: 'Use Generate weekly doc preset', exact: true }).click();
        await expect(page.locator('.myduck-message-list')).toContainText(
          'Generate a weekly review doc from the current planner state.'
        );

        await sectionNav.getByRole('button', { name: 'Settings', exact: true }).click();
        await ollamaRow.getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(page.getByText('No providers configured')).toBeVisible();
      } finally {
        await electronApp.close();
      }
    } finally {
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });

  test('sends prompts, applies proposals, dismisses drafts, and upgrades section recommendations when a provider is enabled', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-myduck-chat-'));

    try {
      const { electronApp, page } = await launchDucktivity({ userDataPath });
      const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        await page.evaluate(async () => {
          await window.ducktivity.diagnostics.seedPopulated();
          await window.ducktivity.providers.create({
            displayName: 'Local Ollama',
            providerType: 'Ollama',
            baseUrl: '',
            modelName: 'qwen2.5:latest',
            apiKey: '',
            headerLines: '',
            enabled: true,
            apiKeyReference: '',
            clearStoredSecret: false
          });
        });

        await sectionNav.getByRole('button', { name: 'MyDuck', exact: true }).click();
        await sectionNav.getByRole('button', { name: 'Home', exact: true }).click();
        await expect(page.locator('.section-recommendation-card').getByText('MyDuck:', { exact: true }).first()).toBeVisible();
        await expect(page.locator('.section-recommendation-card')).toContainText(
          'Provider context: Local Ollama.'
        );

        await sectionNav.getByRole('button', { name: 'MyDuck', exact: true }).click();
        await expect(page.getByText('Using Local Ollama for recommendation upgrades and prompt responses when it is available.')).toBeVisible();

        await page.getByRole('button', { name: 'Use Create tasks preset', exact: true }).click();
        const transcript = page.locator('.myduck-message-list');
        await expect(transcript.getByText('Create tasks')).toHaveCount(0);
        await expect(transcript.getByText('Create task "for my next smallest useful step." and link it to Health.')).toBeVisible();

        const pendingProposal = transcript
          .locator('.myduck-message-row')
          .filter({ hasText: 'Create task "for my next smallest useful step."' })
          .first();
        await pendingProposal.getByRole('button', { name: 'Apply', exact: true }).click();

        await expect(page.getByRole('heading', { name: /[0-9]+ open • [0-9]+ done/, level: 1 })).toBeVisible();
        await expect(page.getByText('for my next smallest useful step.')).toBeVisible();

        await sectionNav.getByRole('button', { name: 'MyDuck', exact: true }).click();
        await expect(page.locator('.myduck-message-list')).toContainText('Applied task proposal: for my next smallest useful step..');
        await expect(page.locator('.myduck-message-list')).toContainText('Applied');

        await page.getByLabel('Prompt draft', { exact: true }).fill(
          'Generate a weekly review doc from the current state.'
        );
        await page.getByRole('button', { name: 'Send', exact: true }).click();

        const docProposal = page
          .locator('.myduck-message-row')
          .filter({ hasText: 'Generate a weekly review doc from the current planner state.' })
          .first();
        await expect(docProposal).toBeVisible();
        await docProposal.getByRole('button', { name: 'Dismiss', exact: true }).click();

        await expect(page.locator('.myduck-message-list')).toContainText('Dismissed proposal: Generate a weekly review doc from the current planner state.');
        await expect(page.locator('.myduck-message-list')).toContainText('Dismissed');
      } finally {
        await electronApp.close();
      }
    } finally {
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });
});
