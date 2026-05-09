// AI Generated Code by Deloitte + Cursor (BEGIN)
export type Maybe<T> = T | null | undefined;

export type Awaitable<T> = T | Promise<T>;

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export interface TestTag {
  name: string;
  description?: string;
}

export const TEST_TAGS = {
  smoke: '@smoke',
  regression: '@regression',
  api: '@api',
  a11y: '@a11y',
  visual: '@visual',
  analytics: '@analytics',
  ai: '@ai',
  generated: '@generated',
} as const;

export type TestTagName = keyof typeof TEST_TAGS;
// AI Generated Code by Deloitte + Cursor (END)
