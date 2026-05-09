// AI Generated Code by Deloitte + Cursor (BEGIN)

import { Column, Heading, Hr, Row, Section, Text } from '@react-email/components';

import { EMAIL_COLOR } from './constants';

import type { CSSProperties, ReactNode } from 'react';

export interface KpiCardItem {
  readonly label: string;
  readonly value: string;
  readonly deltaHint?: string;
  readonly positiveTrend?: boolean;
}

const cardShell: CSSProperties = {
  margin: 0,
  border: `1px solid ${EMAIL_COLOR.border}`,
  borderRadius: 10,
  padding: '14px 14px 12px',
  backgroundColor: EMAIL_COLOR.cardBg,
  minHeight: 88,
};

/** Executive KPI strip — four-up on desktop, stacks on narrow clients. */

export function EmailKpiCardRow({ items }: { readonly items: readonly KpiCardItem[] }): ReactNode {
  if (!items.length) {
    return null;
  }

  return (
    <>
      <Hr style={{ margin: '0 0 16px', borderColor: EMAIL_COLOR.border }} />
      <Heading
        as="h2"
        style={{
          margin: '0 0 12px',
          fontSize: 16,
          letterSpacing: '-0.02em',
          color: EMAIL_COLOR.text,
        }}
      >
        KPI summary
      </Heading>
      <Row>
        {items.map((chip) => (
          <Column
            key={chip.label}
            style={{ width: '24%', verticalAlign: 'top', padding: '6px 4px' }}
          >
            <Section style={{ ...cardShell }}>
              <Text
                style={{
                  margin: 0,
                  fontSize: 11,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: EMAIL_COLOR.muted,
                }}
              >
                {chip.label}
              </Text>
              <Text
                style={{
                  margin: '8px 0 6px',
                  fontSize: 22,
                  fontWeight: 600,
                  lineHeight: 1.05,
                  color: EMAIL_COLOR.text,
                }}
              >
                {chip.value}
              </Text>
              {chip.deltaHint ? (
                <Text
                  style={{
                    margin: 0,
                    fontSize: 12,
                    color:
                      chip.positiveTrend === false ? EMAIL_COLOR.destructive : EMAIL_COLOR.success,
                  }}
                >
                  {chip.deltaHint}
                </Text>
              ) : (
                <Text style={{ margin: 0, fontSize: 12, color: EMAIL_COLOR.muted }}>–</Text>
              )}
            </Section>
          </Column>
        ))}
      </Row>
    </>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
