// Generates the screenshots embedded in README.md by launching the packaged
// renderer inside a headed Electron, scripting realistic scenarios via the
// E2E test hooks (window.setEditorContent), and capturing PNGs.
//
// Run with:  npm run screenshots
// Output:    docs/screenshots/*.png

import { _electron as electron } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const outDir = path.join(projectRoot, 'docs', 'screenshots');

await fs.mkdir(outDir, { recursive: true });

const LOG_WITH_EMBEDDED_JSON =
  `2026-05-26 14:32:01 INFO  api.request  user_id=42 path=/orders payload={"items":[{"sku":"A-100","qty":2,"price":1999},{"sku":"B-200","qty":1,"price":4999}],"shipping":{"method":"express","cost":799},"total":9796} status=200 latency_ms=87`;

const MULTI_BLOCK = [
  '# Three structured events in the same buffer',
  '',
  '{"event":"user.signup","user":{"id":1,"email":"alice@example.com","name":"Alice","role":"admin"},"ts":"2026-05-26T10:00:00Z"}',
  '',
  '{"event":"order.placed","order":{"id":"ord_42","items":3,"total":12500,"currency":"USD"},"user_id":1,"ts":"2026-05-26T10:05:12Z"}',
  '',
  '{"event":"payment.succeeded","payment":{"id":"pi_99","amount":12500,"currency":"USD","method":"card"},"order_id":"ord_42","ts":"2026-05-26T10:05:14Z"}',
].join('\n');

const PRETTY_NESTED = JSON.stringify({
  service: 'logjson',
  version: '1.0.5',
  features: ['scanner', 'tree-view', 'monaco-editor', 'drag-drop', 'multi-window'],
  stats: { tests: 35, electron: 42, monaco: '0.45.0' },
  maintainer: { name: 'LogJSON Contributors', github: 'greceanii/logjson' },
  license: 'MIT',
}, null, 2);

const DARK_VARS = `
  :root {
    --bg-primary: #1e1e1e !important;
    --bg-secondary: #252526 !important;
    --bg-toolbar: #2d2d2d !important;
    --text-primary: #ffffff !important;
    --text-secondary: #98989d !important;
    --border-color: #424245 !important;
    --accent: #0a84ff !important;
    --success: #30d158 !important;
    --error: #ff453a !important;
  }
  #tree-content { background: var(--bg-primary) !important; }
`;

const LIGHT_VARS = `
  :root {
    --bg-primary: #ffffff !important;
    --bg-secondary: #f5f5f7 !important;
    --bg-toolbar: #ececec !important;
    --text-primary: #1d1d1f !important;
    --text-secondary: #6e6e73 !important;
    --border-color: #d2d2d7 !important;
    --accent: #007aff !important;
    --success: #34c759 !important;
    --error: #ff3b30 !important;
  }
  #tree-content { background: var(--bg-primary) !important; }
`;

const scenarios = [
  { name: 'hero-dark',           theme: 'dark',  content: LOG_WITH_EMBEDDED_JSON,  expand: true },
  { name: 'hero-light',          theme: 'light', content: LOG_WITH_EMBEDDED_JSON,  expand: true },
  { name: 'multi-block-dark',    theme: 'dark',  content: MULTI_BLOCK,             expand: true },
  { name: 'pretty-nested-dark',  theme: 'dark',  content: PRETTY_NESTED,           expand: true },
];

const app = await electron.launch({
  args: [projectRoot],
  cwd: projectRoot,
  env: { ...process.env, E2E_TEST: '1' },
});

const win = await app.firstWindow();
await win.waitForFunction(
  () => typeof window.setEditorContent === 'function' &&
        typeof window.getEditorContent === 'function'
);

// Resize the BrowserWindow from the main process so the screenshot has room
// for both the editor and the tree side-by-side.
await app.evaluate(({ BrowserWindow }) => {
  const w = BrowserWindow.getAllWindows()[0];
  if (w) w.setSize(1280, 800);
});
// Give the renderer a tick to relayout after the resize.
await win.waitForTimeout(150);

let lastStyleHandle = null;
async function applyTheme(page, mode) {
  // Sync Monaco's syntax-highlight theme.
  await page.evaluate((m) => {
    if (typeof monaco !== 'undefined') {
      monaco.editor.setTheme(m === 'dark' ? 'vs-dark' : 'vs');
    }
  }, mode);
  // Force CSS custom properties for the rest of the chrome — emulateMedia
  // alone does not reliably retrigger @media (prefers-color-scheme) inside
  // Electron, so we inject the overrides directly.
  if (lastStyleHandle) {
    await lastStyleHandle.evaluate((el) => el.remove());
    lastStyleHandle = null;
  }
  lastStyleHandle = await page.addStyleTag({
    content: mode === 'dark' ? DARK_VARS : LIGHT_VARS,
  });
  await page.emulateMedia({ colorScheme: mode });
}

async function waitForTree(page) {
  await page.waitForFunction(() => {
    const tree = document.getElementById('tree-content');
    return tree && tree.innerText.trim().length > 0;
  });
}

for (const s of scenarios) {
  await applyTheme(win, s.theme);
  await win.evaluate((c) => window.setEditorContent(c), s.content);
  await waitForTree(win);
  // Wait out the 500ms tree debounce before expanding — otherwise the next
  // render would re-apply the depth>1 collapsed defaults.
  await win.waitForTimeout(700);
  if (s.expand) {
    // Force-expand every nested node directly in the DOM. The toolbar
    // expand-all button only operates one level, and re-renders triggered by
    // editor activity can re-collapse depth>1 nodes.
    await win.evaluate(() => {
      document.querySelectorAll('.tree-children.collapsed').forEach((el) => {
        el.classList.remove('collapsed');
      });
      document.querySelectorAll('.tree-toggle:not(.leaf)').forEach((t) => {
        t.classList.add('expanded');
      });
    });
  }
  await win.waitForTimeout(200);
  const outPath = path.join(outDir, `${s.name}.png`);
  await win.screenshot({ path: outPath });
  console.log(`✓ ${path.relative(projectRoot, outPath)}`);
}

await win.evaluate(() => window.electron.setModified(false));
await app.close();
console.log('\nDone.');
