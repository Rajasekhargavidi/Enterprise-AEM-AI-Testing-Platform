// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import { fileExists, readJson, writeJson } from '@utils/helpers';
import { createLogger } from '@utils/logger';

import type { FullConfig } from '@playwright/test';

const log = createLogger({ module: 'global-teardown' });

async function globalTeardown(_config: FullConfig): Promise<void> {
  log.info('═════════════════════════════════════════════');
  log.info('Global teardown starting');

  const metadataPath = path.resolve(process.cwd(), 'reports/run-metadata.json');
  if (fileExists(metadataPath)) {
    const meta = readJson<Record<string, unknown>>(metadataPath);
    writeJson(metadataPath, {
      ...meta,
      finishedAt: new Date().toISOString(),
    });
    log.info('Run metadata updated', { path: metadataPath });
  }

  log.info('Global teardown complete');
  log.info('═════════════════════════════════════════════');
}

export default globalTeardown;
// AI Generated Code by Deloitte + Cursor (END)
