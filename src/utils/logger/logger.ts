// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import winston, { type Logger as WinstonLogger } from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';

import { config } from '@config/index';

const LOG_DIR = path.resolve(process.cwd(), 'reports/logs');

const consoleFormat = winston.format.combine(
  winston.format.colorize({ all: true }),
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `[${timestamp}] [${level}] ${message}${metaStr}`;
  }),
);

const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
);

const transports: winston.transport[] = [
  new winston.transports.Console({
    level: config.logging.level,
    format: consoleFormat,
    handleExceptions: true,
  }),
];

if (config.logging.toFile) {
  transports.push(
    new DailyRotateFile({
      filename: path.join(LOG_DIR, 'app-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '14d',
      level: config.logging.level,
      format: fileFormat,
      handleExceptions: true,
    }),
    new DailyRotateFile({
      filename: path.join(LOG_DIR, 'error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '30d',
      level: 'error',
      format: fileFormat,
      handleExceptions: true,
    }),
  );
}

const baseLogger: WinstonLogger = winston.createLogger({
  level: config.logging.level,
  defaultMeta: {
    service: 'playwright-enterprise-framework',
    env: config.name,
  },
  transports,
  exitOnError: false,
});

export interface Logger {
  error: (message: string, meta?: Record<string, unknown>) => void;
  warn: (message: string, meta?: Record<string, unknown>) => void;
  info: (message: string, meta?: Record<string, unknown>) => void;
  debug: (message: string, meta?: Record<string, unknown>) => void;
  http: (message: string, meta?: Record<string, unknown>) => void;
  child: (context: Record<string, unknown>) => Logger;
}

function wrap(logger: WinstonLogger): Logger {
  return {
    error: (message, meta) => logger.error(message, meta),
    warn: (message, meta) => logger.warn(message, meta),
    info: (message, meta) => logger.info(message, meta),
    debug: (message, meta) => logger.debug(message, meta),
    http: (message, meta) => logger.http(message, meta),
    child: (context) => wrap(logger.child(context)),
  };
}

export const logger: Logger = wrap(baseLogger);

export function createLogger(context: Record<string, unknown>): Logger {
  return logger.child(context);
}
// AI Generated Code by Deloitte + Cursor (END)
