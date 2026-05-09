// AI Generated Code by Deloitte + Cursor (BEGIN)
import { createLogger } from '@utils/logger';

import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';

const log = createLogger({ module: 'reporter' });

export default class CustomReporter implements Reporter {
  private startTime = 0;
  private passed = 0;
  private failed = 0;
  private skipped = 0;
  private flaky = 0;

  onBegin(_config: FullConfig, suite: Suite): void {
    this.startTime = Date.now();
    log.info(`Test run started`, { totalTests: suite.allTests().length });
  }

  onTestBegin(test: TestCase): void {
    log.info(`▶ ${test.titlePath().join(' > ')}`);
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    switch (result.status) {
      case 'passed':
        this.passed++;
        log.info(`✔ ${test.title}`, { durationMs: result.duration });
        break;
      case 'failed':
      case 'timedOut':
        this.failed++;
        log.error(`✘ ${test.title}`, {
          status: result.status,
          error: result.error?.message,
          durationMs: result.duration,
        });
        break;
      case 'skipped':
        this.skipped++;
        log.warn(`⊘ ${test.title} (skipped)`);
        break;
      case 'interrupted':
        log.warn(`⏸ ${test.title} (interrupted)`);
        break;
      default:
        log.warn(`? ${test.title} (${result.status})`);
    }
    if (result.retry > 0 && result.status === 'passed') {
      this.flaky++;
    }
  }

  async onEnd(result: FullResult): Promise<void> {
    const duration = Date.now() - this.startTime;
    log.info('═════════════════════════════════════════════');
    log.info('Test run finished', {
      status: result.status,
      passed: this.passed,
      failed: this.failed,
      skipped: this.skipped,
      flaky: this.flaky,
      durationSec: (duration / 1000).toFixed(2),
    });
    log.info('═════════════════════════════════════════════');
  }
}
// AI Generated Code by Deloitte + Cursor (END)
