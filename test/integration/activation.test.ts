import * as vscode from 'vscode';
import { EXTENSION_ID } from './helpers';

describe('extension activation', () => {
  it('activates', async () => {
    const extension = vscode.extensions.getExtension(EXTENSION_ID);
    if (!extension) {
      throw new Error(`${EXTENSION_ID} is not installed`);
    }
    await extension.activate();
    if (!extension.isActive) {
      throw new Error(`${EXTENSION_ID} did not activate`);
    }
  });
});
