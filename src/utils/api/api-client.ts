// AI Generated Code by Deloitte + Cursor (BEGIN)
import { request, type APIRequestContext, type APIResponse } from '@playwright/test';

import { config } from '@config/index';
import { createLogger } from '@utils/logger';

const log = createLogger({ module: 'api-client' });

export interface ApiClientOptions {
  baseURL?: string;
  token?: string;
  extraHeaders?: Record<string, string>;
}

export class ApiClient {
  private context: APIRequestContext | null = null;
  private readonly baseURL: string;
  private readonly headers: Record<string, string>;

  constructor(opts: ApiClientOptions = {}) {
    this.baseURL = opts.baseURL ?? config.apiBaseUrl;
    this.headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      ...(opts.extraHeaders ?? {}),
    };
  }

  async init(): Promise<void> {
    this.context = await request.newContext({
      baseURL: this.baseURL,
      extraHTTPHeaders: this.headers,
      timeout: config.timeouts.default,
    });
    log.info('API client initialized', { baseURL: this.baseURL });
  }

  async dispose(): Promise<void> {
    await this.context?.dispose();
    this.context = null;
  }

  private ensure(): APIRequestContext {
    if (!this.context) {
      throw new Error('ApiClient not initialized. Call init() first.');
    }
    return this.context;
  }

  async get(url: string, params?: Record<string, string | number>): Promise<APIResponse> {
    log.http(`GET ${url}`, { params });
    return this.ensure().get(url, { params });
  }

  async post<T>(url: string, body?: T): Promise<APIResponse> {
    log.http(`POST ${url}`);
    return this.ensure().post(url, { data: body });
  }

  async put<T>(url: string, body?: T): Promise<APIResponse> {
    log.http(`PUT ${url}`);
    return this.ensure().put(url, { data: body });
  }

  async patch<T>(url: string, body?: T): Promise<APIResponse> {
    log.http(`PATCH ${url}`);
    return this.ensure().patch(url, { data: body });
  }

  async delete(url: string): Promise<APIResponse> {
    log.http(`DELETE ${url}`);
    return this.ensure().delete(url);
  }
}
// AI Generated Code by Deloitte + Cursor (END)
