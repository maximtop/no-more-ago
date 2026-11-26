/**
 * @file Command-line entry of the Mac App Store release preparation, run by its deploy workflow.
 */

import { prepareMacAppStore } from './mac-app-store';

try {
    prepareMacAppStore();
} catch (error) {
    const message = error instanceof Error ? error.message : 'Release preparation failed';
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
}
