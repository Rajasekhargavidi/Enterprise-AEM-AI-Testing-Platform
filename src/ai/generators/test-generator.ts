// AI Generated Code by Deloitte + Cursor (BEGIN)
import { createLogger } from '@utils/logger';

import { testGenerationPrompt } from '../../prompts/test-generation/test-generation.prompt';
import { aiClient } from '../clients';

const log = createLogger({ module: 'test-generator' });

export interface GeneratedTest {
  filename: string;
  content: string;
}

export interface TestGenerationInput {
  feature: string;
  acceptanceCriteria: string[];
  pageObjectName?: string;
  framework?: 'playwright';
}

export class TestGenerator {
  static async generate(input: TestGenerationInput): Promise<GeneratedTest> {
    if (!aiClient.isEnabled()) {
      throw new Error('AI client is disabled. Configure OPENAI_API_KEY and AI_HEALING_ENABLED.');
    }

    const prompt = testGenerationPrompt(input);
    log.info('Generating test via AI', { feature: input.feature });

    const content = await aiClient.chat(
      [
        {
          role: 'system',
          content:
            'You are an expert Playwright + TypeScript test author. Output only valid TypeScript code.',
        },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.2, maxTokens: 1500 },
    );

    const cleaned = content
      .replace(/^```typescript\s*/i, '')
      .replace(/^```ts\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    const filename = `${input.feature
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}.generated.spec.ts`;

    return { filename, content: cleaned };
  }
}
// AI Generated Code by Deloitte + Cursor (END)
