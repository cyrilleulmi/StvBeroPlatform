import { clockTime, parts, weekday } from '@stv/core/time';

export const two = (n: number) => String(n).padStart(2, '0');

/** «Mo 16.11.2026, 04:30» */
export function dateTime(iso: string): string {
  const t = parts(iso);
  return `${weekday(t)} ${two(t.day)}.${two(t.month)}.${t.year}, ${clockTime(iso)}`;
}
