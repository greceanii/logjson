import { test as base, expect, _electron as electron } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../..');

// Playwright fixture: launches the Electron app, exposes { app, win } to each
// test, and ALWAYS tears down — even on assertion failure or hang — so no
// orphaned Electron processes accumulate across the suite.
const test = base.extend({
  electronApp: async ({}, use) => {
    const app = await electron.launch({
      args: [projectRoot],
      cwd: projectRoot,
      env: { ...process.env, E2E_TEST: '1' },
    });
    const win = await app.firstWindow();
    // window.setEditorContent / getEditorContent are gated behind E2E_TEST=1
    // in app.mjs. Wait for them to appear before any test runs.
    await win.waitForFunction(
      () => typeof window.setEditorContent === 'function' && typeof window.getEditorContent === 'function'
    );

    try {
      await use({ app, win });
    } finally {
      // On macOS, 'window-all-closed' does NOT call app.quit(); also the close
      // handler shows an unsaved-changes dialog when isModified=true that would
      // block app.close() for the full timeout. Clear the modified flag via the
      // official IPC bridge first.
      try {
        await win.evaluate(() => window.electron.setModified(false));
      } catch (err) {
        // Renderer may already be gone if window crashed mid-test.
        console.warn('teardown: setModified failed:', err?.message);
      }
      await app.close();
    }
  },
});

// Poll for a DOM condition instead of fixed sleeps — robust against CI load
// where timer callbacks fire late.
async function waitForTreeText(win, substring) {
  await win.waitForFunction(
    (s) => document.getElementById('tree-content')?.innerText.includes(s),
    substring,
    { timeout: 5000 }
  );
}

async function waitForStatusText(win, substring) {
  await win.waitForFunction(
    (s) => document.getElementById('status-text')?.innerText.includes(s),
    substring,
    { timeout: 5000 }
  );
}

async function waitForEditorContent(win, predicate) {
  await win.waitForFunction(predicate, null, { timeout: 5000 });
}

test('app boots and shows main window titled LogJSON', async ({ electronApp }) => {
  await expect(electronApp.win).toHaveTitle(/LogJSON/);
});

test('pastes JSON and renders tree', async ({ electronApp }) => {
  const { win } = electronApp;
  await win.evaluate(() => window.setEditorContent('{"hello":"world"}'));
  await waitForTreeText(win, 'hello');
  const treeText = await win.locator('#tree-content').innerText();
  expect(treeText).toContain('hello');
  expect(treeText).toContain('world');
});

test('prettify formats compact JSON', async ({ electronApp }) => {
  const { win } = electronApp;
  await win.evaluate(() => window.setEditorContent('{"a":1,"b":2}'));
  await waitForStatusText(win, 'Valid');
  await win.locator('#btn-prettify').click();
  await waitForEditorContent(win, () => window.getEditorContent().includes('\n'));
  const content = await win.evaluate(() => window.getEditorContent());
  expect(content).toContain('\n');
  expect(content).toMatch(/"a":\s*1/);
});

test('minify compacts pretty JSON', async ({ electronApp }) => {
  const { win } = electronApp;
  await win.evaluate(() => window.setEditorContent('{\n  "a": 1,\n  "b": 2\n}'));
  await waitForStatusText(win, 'Valid');
  await win.locator('#btn-minify').click();
  await waitForEditorContent(win, () => window.getEditorContent() === '{"a":1,"b":2}');
  const content = await win.evaluate(() => window.getEditorContent());
  expect(content).toBe('{"a":1,"b":2}');
});

test('status bar shows valid for good JSON', async ({ electronApp }) => {
  const { win } = electronApp;
  await win.evaluate(() => window.setEditorContent('{"x":1}'));
  await waitForStatusText(win, 'Valid');
});

test('prettify works on a single embedded JSON block in a log line', async ({ electronApp }) => {
  // Regression test for Phase 7 code review finding.
  const { win } = electronApp;
  const log = '2026-01-01 12:00:00 INFO request {"user":"alice","status":200}';
  await win.evaluate((s) => window.setEditorContent(s), log);
  await waitForStatusText(win, 'Valid');
  await win.locator('#btn-prettify').click();
  await waitForEditorContent(win, () => window.getEditorContent().includes('"user": "alice"'));
  const content = await win.evaluate(() => window.getEditorContent());
  expect(content).toMatch(/^2026-01-01 12:00:00 INFO request /);
  expect(content).toMatch(/"user": "alice"/);
  expect(content).toMatch(/"status": 200/);
  expect(content).toContain('\n');
});
