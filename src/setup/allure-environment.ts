// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import { config } from '@config/index';
import { ensureDir, writeText } from '@utils/helpers';

export function writeAllureEnvironment(): void {
  const dir = path.resolve(process.cwd(), 'reports/allure-results');
  ensureDir(dir);

  const lines = [
    `Environment=${config.name}`,
    `BaseURL=${config.baseUrl}`,
    `ApiBaseURL=${config.apiBaseUrl}`,
    `Headless=${config.execution.headless}`,
    `Workers=${config.execution.workers}`,
    `NodeVersion=${process.version}`,
    `OS=${process.platform}`,
    `AIHealing=${config.ai.enabled}`,
    `AnalyticsCapture=${config.analytics.enabled}`,
  ];

  writeText(path.join(dir, 'environment.properties'), lines.join('\n'));

  const categories = [
    {
      name: 'Selector / Element not found',
      messageRegex: '.*(locator|selector|element).*(not found|timeout).*',
      matchedStatuses: ['failed', 'broken'],
    },
    {
      name: 'Network / API failures',
      messageRegex: '.*(NetworkError|ECONNREFUSED|ETIMEDOUT|fetch failed).*',
      matchedStatuses: ['failed', 'broken'],
    },
    {
      name: 'Assertion failures',
      messageRegex: '.*expect\\(.*',
      matchedStatuses: ['failed'],
    },
    {
      name: 'Timeouts',
      messageRegex: '.*Timeout.*exceeded.*',
      matchedStatuses: ['failed', 'broken'],
    },
    {
      name: 'Accessibility violations',
      messageRegex: '.*accessibility violation.*',
      matchedStatuses: ['failed'],
    },
  ];
  writeText(path.join(dir, 'categories.json'), JSON.stringify(categories, null, 2));
}
// AI Generated Code by Deloitte + Cursor (END)
