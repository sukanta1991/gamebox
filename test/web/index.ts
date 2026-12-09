import 'mocha/mocha';

// Runs the integration suites inside the vscode.dev extension host.
export function run(): Promise<void> {
  mocha.setup({ ui: 'bdd', reporter: 'spec', timeout: 20000 });
  return Promise.all([
    import('../integration/activation.test'),
    import('../integration/commands.test'),
    import('../integration/scores.test'),
  ]).then(
    () =>
      new Promise<void>((resolve, reject) => {
        mocha.run((failures) => (failures > 0 ? reject(new Error(`${failures} tests failed.`)) : resolve()));
      }),
  );
}
