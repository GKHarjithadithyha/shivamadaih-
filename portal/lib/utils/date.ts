import { formatISO } from "date-fns";

export function nowIso(): string {
  return new Date().toISOString();
}

export function toIsoTimestamp(date: Date | number): string {
  return formatISO(date);
}
