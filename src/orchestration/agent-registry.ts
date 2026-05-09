// AI Generated Code by Deloitte + Cursor (BEGIN)
/**
 * Central catalogue of orchestratable agents — supports dynamic registration/extension.
 */

import type { ExecutionContext } from './execution-context';

export type AgentRunInput = Record<string, unknown>;

export interface AgentCapability {
  id: string;
  displayName: string;
  version: string;
  tags?: readonly string[];
}

export interface RegisteredAgent<TResult = unknown> extends AgentCapability {
  run(ctx: ExecutionContext, input: AgentRunInput): Promise<TResult>;
}

export class AgentResolutionError extends Error {
  readonly agentId: string;

  constructor(agentId: string) {
    super(`Agent '${agentId}' is not registered`);
    this.agentId = agentId;
    this.name = 'AgentResolutionError';
  }
}

export class DuplicateAgentRegistrationError extends Error {
  readonly agentId: string;

  constructor(agentId: string) {
    super(`Agent '${agentId}' was already registered`);
    this.agentId = agentId;
    this.name = 'DuplicateAgentRegistrationError';
  }
}

export class AgentRegistry {
  private readonly catalog = new Map<string, RegisteredAgent>();

  /** Enterprise-friendly façade for bulk registration inside CI harnesses */
  bulkRegister(entries: Iterable<RegisteredAgent>): void {
    for (const entry of entries) {
      this.register(entry);
    }
  }

  register(agent: RegisteredAgent, options?: { replace?: boolean }): void {
    if (this.catalog.has(agent.id) && !options?.replace)
      throw new DuplicateAgentRegistrationError(agent.id);
    this.catalog.set(agent.id, agent);
  }

  unregister(agentId: string): void {
    this.catalog.delete(agentId);
  }

  resolve<TResult = unknown>(agentId: string): RegisteredAgent<TResult> {
    const hit = this.catalog.get(agentId) as RegisteredAgent<TResult> | undefined;
    if (!hit) throw new AgentResolutionError(agentId);
    return hit;
  }

  has(agentId: string): boolean {
    return this.catalog.has(agentId);
  }

  list(): AgentCapability[] {
    return [...this.catalog.values()].map((entry) => ({
      id: entry.id,
      displayName: entry.displayName,
      version: entry.version,
      tags: entry.tags,
    }));
  }
}

/** Well-known AEM validation agents — map them to registrations at bootstrap time. */
export const BuiltInAgentCatalog = Object.freeze({
  login: 'aem-login-agent',
  authoring: 'aem-authoring-agent',
  publish: 'aem-publish-agent',
  seo: 'seo-validation-agent',
  analytics: 'analytics-validation-agent',
  accessibility: 'accessibility-validation-agent',
  visual: 'visual-validation-agent',
  selfHealing: 'self-healing-agent',
} satisfies Record<string, string>);

// AI Generated Code by Deloitte + Cursor (END)
