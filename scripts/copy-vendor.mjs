import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const vendor = path.join(root, 'renderer', 'vendor');
const monacoSrc = path.join(root, 'node_modules', 'monaco-editor', 'min');
const featherSrc = path.join(root, 'node_modules', 'feather-icons', 'dist', 'feather.min.js');

// Pre-flight: don't wipe the existing vendor dir if sources are missing.
// This happens on a fresh clone before `npm install`, or when someone uses
// `--omit=dev`. In `postinstall` context we exit 0 quietly so the install
// doesn't fail; when invoked directly via `npm run vendor` we fail loud.
const isPostinstall = process.env.npm_lifecycle_event === 'postinstall';
const missing = [];
if (!fs.existsSync(monacoSrc)) missing.push('monaco-editor');
if (!fs.existsSync(featherSrc)) missing.push('feather-icons');
if (missing.length > 0) {
  const msg = `copy-vendor: missing dependencies (${missing.join(', ')}). Run 'npm install' first.`;
  if (isPostinstall) {
    console.warn(msg);
    process.exit(0);
  }
  console.error(msg);
  process.exit(1);
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

// Stage into a sibling temp dir, then atomic-rename. This avoids leaving the
// app in a half-copied broken state if the copy throws partway through.
const staging = `${vendor}.tmp`;
fs.rmSync(staging, { recursive: true, force: true });
try {
  copyDir(monacoSrc, path.join(staging, 'monaco'));
  fs.mkdirSync(path.join(staging, 'feather'), { recursive: true });
  fs.copyFileSync(featherSrc, path.join(staging, 'feather', 'feather.min.js'));

  fs.rmSync(vendor, { recursive: true, force: true });
  fs.renameSync(staging, vendor);
} catch (err) {
  fs.rmSync(staging, { recursive: true, force: true });
  throw err;
}
console.log('vendor copied to renderer/vendor/');
