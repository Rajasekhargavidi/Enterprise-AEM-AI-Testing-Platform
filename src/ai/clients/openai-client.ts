// AI Generated Code by Deloitte + Cursor (BEGIN)
import { config } from '@config/index';
import { createLogger } from '@utils/logger';

const log = createLogger({ module: 'ai-client' });

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export interface AIClient {
  chat: (messages: ChatMessage[], opts?: ChatOptions) => Promise<string>;
  isEnabled: () => boolean;
}

class OpenAIClient implements AIClient {
  private client: unknown = null;

  isEnabled(): boolean {
    return config.ai.enabled && Boolean(config.ai.apiKey);
  }

  private async getClient(): Promise<{
    chat: {
      completions: {
        create: (args: Record<string, unknown>) => Promise<{
          choices: Array<{ message: { content: string | null } }>;
        }>;
      };
    };
  }> {
    if (this.client) {
      return this.client as never;
    }
    const mod = await import('openai');
    const OpenAI = mod.default;
    this.client = new OpenAI({ apiKey: config.ai.apiKey });
    return this.client as never;
  }

  async chat(messages: ChatMessage[], opts: ChatOptions = {}): Promise<string> {
    if (!this.isEnabled()) {
      throw new Error('AI client disabled. Set OPENAI_API_KEY and AI_HEALING_ENABLED=true.');
    }
    const client = await this.getClient();
    const model = opts.model ?? config.ai.model;
    log.debug('AI chat request', {
      model,
      messageCount: messages.length,
      jsonMode: opts.jsonMode,
    });

    const response = await client.chat.completions.create({
      model,
      messages,
      temperature: opts.temperature ?? 0.2,
      max_tokens: opts.maxTokens ?? 800,
      ...(opts.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    });

    const content = response.choices[0]?.message?.content ?? '';
    log.debug('AI chat response', { length: content.length });
    return content;
  }
}

export const aiClient: AIClient = new OpenAIClient();
// AI Generated Code by Deloitte + Cursor (END)
