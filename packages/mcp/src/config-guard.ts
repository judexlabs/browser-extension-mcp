function getSanitizedErrorReason(error: unknown) {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;

    if (typeof code === 'string' && /^[A-Za-z0-9_]+$/.test(code)) {
      return code;
    }
  }

  if (error instanceof Error && /^[A-Za-z0-9_]+$/.test(error.name)) {
    return error.name;
  }

  return 'UnknownError';
}

export function runConfigStoreOp<T>(operation: string, fn: () => T) {
  try {
    return fn();
  } catch (error: unknown) {
    process.stderr.write(
      `[inquest-mcp] Bridge config ${operation} failed (${getSanitizedErrorReason(error)}).\n`,
    );

    return null;
  }
}
