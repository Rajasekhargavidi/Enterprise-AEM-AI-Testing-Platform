import { Button, Heading, Hr, Img, Link, Section, Text } from '@react-email/components';

// AI Generated Code by Deloitte + Cursor (BEGIN)

import { EMAIL_COLOR } from './constants';
import { HtmlEmailTemplate } from './html-email-template';

import type { AiRootCauseBlock, DashboardLinks, FailureRow } from './types';
import type { CSSProperties } from 'react';

const ctaWrap: CSSProperties = {
  display: 'inline-block',
  padding: '10px 18px',
  borderRadius: 999,
  fontSize: 13,
  fontWeight: 600,
  textDecoration: 'none',
};

function severityAccent(sev: AiRootCauseBlock['severity'] | undefined): string {
  if (sev === 'critical') return '#b91c1c';
  if (sev === 'high') return '#c2410c';
  return '#7c3aed';
}

export interface FailureAlertTemplateProps {
  readonly previewText: string;
  readonly runId: string;
  readonly environment?: string;
  readonly failedTests: readonly FailureRow[];
  readonly aiBlocks?: readonly AiRootCauseBlock[];
  readonly links: DashboardLinks;
}

export function FailureAlertTemplate({
  previewText,
  runId,
  environment,
  failedTests,
  aiBlocks,
  links,
}: FailureAlertTemplateProps) {
  return (
    <HtmlEmailTemplate
      previewText={previewText}
      eyebrow="Action required · gate regression"
      heroTitle={`Run ${runId} failed`}
      heroSubtitle={`Environment · ${environment ?? 'unspecified'} · Automated triage package attached below.`}
    >
      <Text
        style={{ margin: '10px 0 16px', fontSize: 14, color: EMAIL_COLOR.text, lineHeight: 1.6 }}
      >
        The AEM autonomous validation orchestrator surfaced blocking failures. Drill into executions
        and artifacts from the dashboard while engineering applies the summarized remediations.
      </Text>

      <Section
        style={{ border: `1px solid ${EMAIL_COLOR.border}`, borderRadius: 10, overflow: 'hidden' }}
      >
        <Section style={{ padding: '10px 14px', backgroundColor: '#fef2f2' }}>
          <Text
            style={{ margin: 0, fontSize: 12, color: EMAIL_COLOR.destructive, fontWeight: 700 }}
          >
            {failedTests.length} assertion{failedTests.length === 1 ? '' : 's'} breached quality
            gates
          </Text>
        </Section>
        {failedTests.map((row, idx) => (
          <Section
            key={`fail-${idx}`}
            style={{
              padding: '14px 16px',
              borderTop: `1px solid ${EMAIL_COLOR.border}`,
              backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fafafa',
            }}
          >
            <Text
              style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700, color: EMAIL_COLOR.text }}
            >
              {row.testName}
            </Text>
            {row.errorSnippet ? (
              <Text
                style={{
                  margin: '0 0 10px',
                  fontSize: 12,
                  lineHeight: 1.55,
                  color: EMAIL_COLOR.destructive,
                }}
              >
                {row.errorSnippet.length > 500
                  ? `${row.errorSnippet.slice(0, 500)}…`
                  : row.errorSnippet}
              </Text>
            ) : null}
            {row.screenshotCid ? (
              <Img
                src={`cid:${row.screenshotCid}`}
                alt={`Screenshot · ${row.testName}`}
                width="100%"
                style={{
                  marginTop: 6,
                  borderRadius: 8,
                  border: `1px solid ${EMAIL_COLOR.border}`,
                }}
              />
            ) : (
              <Text style={{ margin: 0, fontSize: 11, color: EMAIL_COLOR.muted }}>
                Screenshot not attached.
              </Text>
            )}
          </Section>
        ))}
      </Section>

      {aiBlocks?.length ? (
        <>
          <Hr style={{ margin: '22px 0', borderColor: EMAIL_COLOR.border }} />
          <Heading as="h3" style={{ margin: '0 0 10px', fontSize: 15, color: EMAIL_COLOR.text }}>
            AI root-cause synopsis
          </Heading>
          {aiBlocks.map((block, idx) => (
            <Section
              key={`ai-${idx}`}
              style={{
                padding: '12px 14px',
                marginBottom: 10,
                borderLeft: `4px solid ${severityAccent(block.severity)}`,
                backgroundColor: '#f8fafc',
                borderRadius: 8,
              }}
            >
              {block.severity ? (
                <Text
                  style={{
                    margin: '0 0 4px',
                    fontSize: 11,
                    fontWeight: 700,
                    color: severityAccent(block.severity),
                  }}
                >
                  {(block.severity ?? '').toUpperCase()}
                </Text>
              ) : null}
              <Text style={{ margin: '0 0 6px', fontSize: 13, color: EMAIL_COLOR.text }}>
                {block.hypothesis}
              </Text>
              {block.remediation ? (
                <Text style={{ margin: 0, fontSize: 12, color: EMAIL_COLOR.muted }}>
                  {block.remediation}
                </Text>
              ) : null}
            </Section>
          ))}
        </>
      ) : null}

      <Hr style={{ margin: '26px 0 16px', borderColor: EMAIL_COLOR.border }} />

      <Button
        href={links.executions ?? links.overview}
        style={{
          ...ctaWrap,
          backgroundColor: EMAIL_COLOR.headerAccent,
          color: EMAIL_COLOR.headerBg,
        }}
      >
        Open failure dossier
      </Button>

      <Text style={{ margin: '14px 0 0', fontSize: 12, color: EMAIL_COLOR.muted }}>
        Traceability hub:{' '}
        <Link
          href={links.traceability ?? links.overview}
          style={{ color: EMAIL_COLOR.headerAccent }}
        >
          {links.traceability ?? links.overview}
        </Link>
      </Text>
    </HtmlEmailTemplate>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
