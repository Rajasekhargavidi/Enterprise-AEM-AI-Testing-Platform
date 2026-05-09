// AI Generated Code by Deloitte + Cursor (BEGIN)
export function nowIso(): string {
  return new Date().toISOString();
}

export function timestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

export function formatDate(date: Date, locale = 'en-US'): string {
  return date.toLocaleDateString(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function diffInMs(a: Date, b: Date): number {
  return Math.abs(a.getTime() - b.getTime());
}
// AI Generated Code by Deloitte + Cursor (END)
