// AI Generated Code by Deloitte + Cursor (BEGIN)
import { createLogger } from '@utils/logger';

const log = createLogger({ module: 'wait' });

export interface RetryOptions {
  maxAttempts?: number;
  delayMs?: number;
  backoffFactor?: number;
  description?: string;
}

export async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function retry<T>(
  fn: (attempt: number) => Promise<T>,
  opts: RetryOptions = {},
): Promise<T> {
  const { maxAttempts = 3, delayMs = 1000, backoffFactor = 2, description = 'operation' } = opts;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;
      log.warn(`Attempt ${attempt}/${maxAttempts} failed for "${description}"`, {
        error: error instanceof Error ? error.message : String(error),
      });
      if (attempt < maxAttempts) {
        const wait = delayMs * Math.pow(backoffFactor, attempt - 1);
        await sleep(wait);
      }
    }
  }
  throw new Error(
    `Failed "${description}" after ${maxAttempts} attempts: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`,
  );
}

export async function waitFor(
  predicate: () => boolean | Promise<boolean>,
  opts: { timeoutMs?: number; pollMs?: number; description?: string } = {},
): Promise<void> {
  const { timeoutMs = 30_000, pollMs = 250, description = 'condition' } = opts;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await sleep(pollMs);
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${description}`);
}
// AI Generated Code by Deloitte + Cursor (END)
