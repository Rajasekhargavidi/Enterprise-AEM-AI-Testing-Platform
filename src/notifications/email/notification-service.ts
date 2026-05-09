import { render } from '@react-email/render';
import nodemailer from 'nodemailer';
// eslint-disable-next-line @typescript-eslint/no-require-imports -- typings use CommonJS export=
import SMTPTransportCtor = require('nodemailer/lib/smtp-transport');
import { createElement } from 'react';

import { renderCoveragePiePng, renderDurationBarPng } from './chart-generator';
import { EMAIL_CHART_CIDS } from './constants';
import { ExecutionSummaryTemplate } from './execution-summary-template';
import { FailureAlertTemplate } from './failure-alert-template';

import type { ExecutionSummaryTemplateViewModel } from './execution-summary-template';
import type { ExecutionSummaryEmailInput, FailureAlertEmailInput, SentEmailResult } from './types';

// AI Generated Code by Deloitte + Cursor (BEGIN)

/** Standard MIME correlation header — Enterprise AEM AI Testing Platform SMTP plane. */

const PLATFORM_X_HEADER_ENTITY = 'enterprise-aem-ai-testing-platform';

interface MailPayload {
  readonly to: readonly string[];
  readonly cc?: readonly string[];
  readonly subject: string;
  readonly html: string;
  readonly text?: string;
  readonly attachments?: nodemailer.SendMailOptions['attachments'];
}

function coerceRecipients(value: string | readonly string[]): readonly string[] {
  return typeof value === 'string' ? [value] : [...value];
}

function mimeHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'X-Entity-ID': PLATFORM_X_HEADER_ENTITY };
  const unsub = process.env.LIST_UNSUBSCRIBE_MAILTO?.trim();
  if (unsub) {
    headers['List-Unsubscribe'] = `<mailto:${unsub}>`;
  }
  return headers;
}

function mapAddressList(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => String(entry));
}

function createTransportSafe(): nodemailer.Transporter {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) {
    throw new Error(
      '[notification-service] Set SMTP_HOST (and EMAIL_FROM) before invoking send helpers.',
    );
  }
  const port = Number.parseInt(process.env.SMTP_PORT ?? '587', 10);
  const secure = process.env.SMTP_SECURE === 'true';
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  const options: SMTPTransportCtor.Options = {
    host,
    port,
    secure,
    connectionTimeout: Number.parseInt(process.env.SMTP_CONNECTION_TIMEOUT_MS ?? '20000', 10),
    auth: user && pass ? { user, pass } : undefined,
    tls:
      process.env.SMTP_TLS_REJECT_UNAUTHORIZED === 'false'
        ? { rejectUnauthorized: false }
        : undefined,
  };

  return nodemailer.createTransport(options);
}

function fromAddress(): string {
  const from = process.env.EMAIL_FROM?.trim();
  if (!from) throw new Error('[notification-service] EMAIL_FROM missing.');
  return from;
}

function truncateRun(runId: string, maxLen: number): string {
  if (runId.length <= maxLen) return runId;
  return `${runId.slice(0, maxLen - 1)}…`;
}

async function deliver(payload: MailPayload): Promise<SentEmailResult> {
  const transporter = createTransportSafe();
  const attachments =
    payload.attachments && payload.attachments.length ? payload.attachments : undefined;
  const info = (await transporter.sendMail({
    from: fromAddress(),
    to: [...payload.to],
    cc: payload.cc && payload.cc.length ? [...payload.cc] : undefined,
    subject: payload.subject,
    html: payload.html,
    text: payload.text,
    attachments,
    headers: mimeHeaders(),
  })) as SMTPTransportCtor.SentMessageInfo;

  return {
    messageId: info.messageId,
    accepted: mapAddressList(info.accepted),
    rejected: mapAddressList(info.rejected),
  };
}

async function assembleExecutionCharts(input: ExecutionSummaryEmailInput): Promise<{
  pie: Buffer | null;
  bar: Buffer | null;
}> {
  const pie = await renderCoveragePiePng(input.coverage ?? []);
  const executions = [...input.executions].slice(0, 12);
  const labels = executions.map((e) => truncateRun(e.runId, 10));
  const valuesMinutes = executions.map((e) =>
    typeof e.durationMs === 'number' ? e.durationMs / 60000 : 0,
  );
  const bar =
    labels.length === 0
      ? null
      : await renderDurationBarPng({
          labels,
          valuesMinutes,
        });
  return { pie, bar };
}

function attachmentsForExecutionDigest(
  input: ExecutionSummaryEmailInput,
  pie: Buffer | null,
  bar: Buffer | null,
): NonNullable<nodemailer.SendMailOptions['attachments']> {
  const bucket: NonNullable<nodemailer.SendMailOptions['attachments']> = [];

  if (pie) {
    bucket.push({
      filename: 'coverage-pie.png',
      content: pie,
      cid: EMAIL_CHART_CIDS.coveragePie,
      contentDisposition: 'inline',
      contentType: 'image/png',
    });
  }

  if (bar) {
    bucket.push({
      filename: 'duration-bar.png',
      content: bar,
      cid: EMAIL_CHART_CIDS.durationBar,
      contentDisposition: 'inline',
      contentType: 'image/png',
    });
  }

  for (const shot of input.screenshots ?? []) {
    bucket.push({
      filename: shot.filename ?? 'evidence.png',
      content: shot.buffer,
      cid: shot.cid,
      contentDisposition: 'inline',
      contentType: 'image/png',
    });
  }

  return bucket;
}

/** Executive digest combining KPI widgets, Chart.js CID assets, dossier summaries, screenshots, dashboard CTAs. */

export async function sendExecutionSummaryNotification(
  input: ExecutionSummaryEmailInput,
): Promise<SentEmailResult> {
  const { pie, bar } = await assembleExecutionCharts(input);
  const includeCoverageChart = Boolean(pie);
  const includeDurationChart = Boolean(bar);

  const vm: ExecutionSummaryTemplateViewModel = {
    previewText:
      input.previewText ??
      'AEM QA digest · KPI rollup, validations, dashboards, Chart.js payloads, attribution Rajasekhar Gavidi',
    eyebrow: 'Executive intelligence',
    heroTitle: 'Unified execution & quality dossier',
    heroSubtitle: 'Responsive HTML routed through React Email with inline Chart.js canvases.',
    kpis: input.kpis,
    executions: input.executions,
    failures: input.failures,
    aiBlocks: input.aiBlocks,
    domains: input.domains,
    durationStats: input.durationStats,
    links: input.links,
    includeCoverageChart,
    includeDurationChart,
  };

  const tree = createElement(ExecutionSummaryTemplate, vm);
  const html = await render(tree);
  const text = await render(tree, { plainText: true });
  const attachments = attachmentsForExecutionDigest(input, pie, bar);

  const failureAttachmentCids =
    input.failures?.map((f) => f.screenshotCid).filter((cid): cid is string => Boolean(cid)) ?? [];
  /** Caller supplies buffers matching `ScreenshotAttachmentSpec`. Set `EMAIL_VALIDATE_FAILURE_CID=true` to hard fail. */

  for (const cid of new Set(failureAttachmentCids)) {
    const present = attachments.some((a) => a.cid === cid);
    if (!present && process.env.EMAIL_VALIDATE_FAILURE_CID === 'true') {
      throw new Error(
        `[notification-service] Failure row references CID ${cid} without buffer attachment`,
      );
    }
  }

  return await deliver({
    to: coerceRecipients(input.to),
    cc: input.cc,
    subject: input.subject,
    html,
    text,
    attachments: attachments.length ? attachments : undefined,
  });
}

/** Lightweight escalation email for flaky/priority gates with AI remediation voice. */

export async function sendFailureAlertNotification(
  input: FailureAlertEmailInput,
): Promise<SentEmailResult> {
  const tree = createElement(FailureAlertTemplate, {
    previewText: input.previewText ?? `Run ${input.runId} failed · AEM AI testing platform`,
    runId: input.runId,
    environment: input.environment,
    failedTests: input.failedTests,
    aiBlocks: input.aiBlocks,
    links: input.links,
  });

  const html = await render(tree);
  const text = await render(tree, { plainText: true });

  const buckets: NonNullable<nodemailer.SendMailOptions['attachments']> = [];

  for (const shot of input.evidenceAttachments ?? []) {
    buckets.push({
      filename: shot.filename ?? 'failure-evidence.png',
      content: shot.buffer,
      cid: shot.cid,
      contentDisposition: 'inline',
      contentType: 'image/png',
    });
  }

  return await deliver({
    to: coerceRecipients(input.to),
    cc: input.cc,
    subject: input.subject,
    html,
    text,
    attachments: buckets.length ? buckets : undefined,
  });
}

/** Non-prod helper to verify HTML without SMTP (returns rendered markup). */

export async function renderExecutionSummaryPreview(
  input: ExecutionSummaryEmailInput,
): Promise<{ readonly html: string; readonly text: string }> {
  const { pie, bar } = await assembleExecutionCharts(input);
  const vm: ExecutionSummaryTemplateViewModel = {
    previewText: input.previewText ?? 'Preview',
    heroTitle: 'Unified execution & quality dossier',
    kpis: input.kpis,
    executions: input.executions,
    failures: input.failures,
    aiBlocks: input.aiBlocks,
    domains: input.domains,
    durationStats: input.durationStats,
    links: input.links,
    includeCoverageChart: Boolean(pie),
    includeDurationChart: Boolean(bar),
  };
  const tree = createElement(ExecutionSummaryTemplate, vm);
  return {
    html: await render(tree),
    text: await render(tree, { plainText: true }),
  };
}

// AI Generated Code by Deloitte + Cursor (END)
