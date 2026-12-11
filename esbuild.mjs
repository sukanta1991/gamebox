// Bundles: desktop host (node), web host (browser), per-game webviews; `--tests` bundles test suites into out/.
import * as esbuild from 'esbuild';
import { globSync, statSync } from 'node:fs';
import path from 'node:path';

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');
const tests = process.argv.includes('--tests');
const WEBVIEW_BUDGET_BYTES = 150 * 1024;
// One bundle per game folder, named after the folder (= game id).
const gameEntries = Object.fromEntries(
  globSync('src/webview/games/*/index.ts').map((file) => [path.basename(path.dirname(file)), file]),
);

// Emits the markers and "file:line:col: severity: msg" lines read by the npm: watch problem matcher.
let pendingBuilds = 0;
const watchReporterPlugin = {
  name: 'watch-reporter',
  setup(build) {
    build.onStart(() => {
      if (pendingBuilds++ === 0) console.log('[watch] build started');
    });
    build.onEnd((result) => {
      const report = (severity) => ({ text, location }) => {
        const where = location ? `${location.file}:${location.line}:${location.column + 1}` : 'esbuild.mjs:1:1';
        console.error(`${where}: ${severity}: ${text}`);
      };
      result.errors.forEach(report('error'));
      result.warnings.forEach(report('warning'));
      if (--pendingBuilds === 0) console.log('[watch] build finished');
    });
  },
};

const common = {
  bundle: true,
  sourcemap: !production,
  minify: production,
  logLevel: watch ? 'silent' : 'info',
  plugins: watch ? [watchReporterPlugin] : [],
};

const appBuilds = [
  {
    ...common,
    entryPoints: ['src/extension/extension.ts'],
    outfile: 'dist/extension.js',
    format: 'cjs',
    platform: 'node',
    target: 'node20',
    external: ['vscode'],
  },
  {
    ...common,
    entryPoints: ['src/extension/extension.ts'],
    outfile: 'dist/web/extension.js',
    format: 'cjs',
    platform: 'browser',
    target: 'es2022',
    mainFields: ['browser', 'module', 'main'],
    external: ['vscode'],
  },
  {
    ...common,
    entryPoints: gameEntries,
    outdir: 'dist/webview',
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
  },
];

const testBuilds = [
  {
    ...common,
    entryPoints: globSync('test/integration/**/*.test.ts'),
    outdir: 'out/test/integration',
    format: 'cjs',
    platform: 'node',
    target: 'node20',
    external: ['vscode', 'mocha'],
  },
  {
    ...common,
    entryPoints: ['test/web/index.ts'],
    outfile: 'out/test/web/index.js',
    format: 'cjs',
    platform: 'browser',
    target: 'es2022',
    external: ['vscode'],
    // mocha.js is a UMD file in an ESM package; hide CommonJS so it registers globally instead of replacing our exports.
    define: { module: 'undefined', exports: 'undefined' },
  },
];

async function main() {
  const contexts = await Promise.all((tests ? testBuilds : appBuilds).map((options) => esbuild.context(options)));
  if (watch) {
    await Promise.all(contexts.map((ctx) => ctx.watch()));
    return;
  }
  await Promise.all(contexts.map((ctx) => ctx.rebuild()));
  await Promise.all(contexts.map((ctx) => ctx.dispose()));
  if (production) {
    checkWebviewBudget();
  }
}

function checkWebviewBudget() {
  const oversized = globSync('dist/webview/*.js')
    .map((file) => ({ file, size: statSync(file).size }))
    .filter(({ size }) => size > WEBVIEW_BUDGET_BYTES);
  for (const { file, size } of oversized) {
    console.error(`${file}: ${(size / 1024).toFixed(1)} KB exceeds the ${WEBVIEW_BUDGET_BYTES / 1024} KB webview budget`);
  }
  if (oversized.length > 0) {
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
