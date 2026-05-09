// AI Generated Code by Deloitte + Cursor (BEGIN)

export * from './chart-generator';

export * from './constants';

export type {
  AiRootCauseBlock,
  CoverageSlice,
  DashboardLinks,
  DomainScoresBundle,
  DurationStats,
  ExecutionSummaryEmailInput,
  ExecutionSummaryRow,
  FailureAlertEmailInput,
  FailureRow,
  KpiChip,
  ScreenshotAttachmentSpec,
  SentEmailResult,
} from './types';

export {
  ExecutionSummaryTemplate,
  type ExecutionSummaryTemplateViewModel,
} from './execution-summary-template';

export { FailureAlertTemplate, type FailureAlertTemplateProps } from './failure-alert-template';

export { HtmlEmailTemplate, type ExecutiveEmailShellProps } from './html-email-template';

export { EmailKpiCardRow, type KpiCardItem } from './kpi-card-component';

export {
  renderExecutionSummaryPreview,
  sendExecutionSummaryNotification,
  sendFailureAlertNotification,
} from './notification-service';

// AI Generated Code by Deloitte + Cursor (END)
