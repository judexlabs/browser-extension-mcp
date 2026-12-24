import { createHash } from 'node:crypto';

function normalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => {
      const normalized = normalizeValue(item);

      return normalized === undefined ? null : normalized;
    });
  }

  if (typeof value === 'object' && value !== null) {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    const keys = Object.keys(record).sort();

    for (const key of keys) {
      const normalized = normalizeValue(record[key]);

      if (normalized !== undefined) {
        sorted[key] = normalized;
      }
    }

    return sorted;
  }

  return value;
}

export function canonicalizeJson(value: unknown) {
  const normalized = normalizeValue(value);
  const serialized = JSON.stringify(normalized, null, 2) ?? 'null';

  return `${serialized}\n`;
}

export function sha256Hex(content: string) {
  return createHash('sha256').update(content, 'utf8').digest('hex');
}
