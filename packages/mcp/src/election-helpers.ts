import WebSocket from 'ws';

export function randomDelayMs(range: [number, number]) {
  const [minMs, maxMs] = range;
  const low = Math.max(0, Math.min(minMs, maxMs));
  const high = Math.max(low, Math.max(minMs, maxMs));

  return low + Math.floor(Math.random() * (high - low + 1));
}

export function isAddrInUse(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as NodeJS.ErrnoException).code === 'EADDRINUSE'
  );
}

export function closeSocketGracefully(ws: WebSocket, closeGraceMs: number) {
  return new Promise<void>((resolve) => {
    const forceTimer = setTimeout(() => {
      ws.terminate();

      resolve();
    }, closeGraceMs);

    forceTimer.unref();

    ws.once('close', () => {
      clearTimeout(forceTimer);

      resolve();
    });

    ws.close(1000, 'Transport closing');
  });
}
