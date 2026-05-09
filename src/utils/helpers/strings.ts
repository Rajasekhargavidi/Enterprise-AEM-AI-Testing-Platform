// AI Generated Code by Deloitte + Cursor (BEGIN)
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function truncate(input: string, max = 80, suffix = '...'): string {
  if (input.length <= max) return input;
  return `${input.slice(0, Math.max(0, max - suffix.length))}${suffix}`;
}

export function maskSecret(input: string, visible = 4): string {
  if (!input) return '';
  if (input.length <= visible) return '*'.repeat(input.length);
  return `${'*'.repeat(input.length - visible)}${input.slice(-visible)}`;
}

export function randomString(length = 10, prefix = ''): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = prefix;
  for (let i = 0; i < length; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}
// AI Generated Code by Deloitte + Cursor (END)
