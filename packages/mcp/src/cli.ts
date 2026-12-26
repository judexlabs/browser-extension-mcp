#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  createFileBridgeConfigStore,
  parseResetPairingFlag,
  resetBridgePairing,
} from './config.ts';
import { createBridgeTransport, type BridgeTransport } from './election.ts';
import { createRelayMcpServer } from './relay-server.ts';
import { loadBootstrapTools } from './tools-cache.ts';

function formatSafeErrorReason(error: unknown) {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const { code } = error as { code?: unknown };

    if (typeof code === 'string' && code.trim().length > 0) {
      return code;
    }
  }

  return error instanceof Error && error.name.length > 0 ? error.name : 'unknown error';
}

function createInitFailedTransport() {
  return {
    start: async () => {},
    getRole: () => 'stopped',
    listTools: async () => loadBootstrapTools(),
    callTool: async () => ({
      ok: false,
      error: {
        code: 'EXECUTION_FAILED',
        message: 'Failed to initialize ~/.inquest/mcp-bridge.json.',
      },
    }),
    onToolsListChanged: () => () => {},
    close: async () => {},
  } satisfies BridgeTransport;
}

async function main() {
  const argv = process.argv.slice(2);

  if (parseResetPairingFlag(argv)) {
    const result = resetBridgePairing({ argv, env: process.env });

    process.stderr.write(
      `[inquest-mcp] Pairing reset for 127.0.0.1:${result.data.port}. Enable MCP Bridge (or click Re-pair) in the Inquest Chrome extension to pair.\n`,
    );

    return;
  }

  let bridgeTransport: BridgeTransport;

  try {
    const configStore = createFileBridgeConfigStore({ argv, env: process.env });

    bridgeTransport = createBridgeTransport({ configStore });
  } catch (error: unknown) {
    process.stderr.write(
      `[inquest-mcp] Warning: Failed to initialize ~/.inquest/mcp-bridge.json (${formatSafeErrorReason(error)}). Tools will report EXECUTION_FAILED until resolved.\n`,
    );

    bridgeTransport = createInitFailedTransport();
  }

  await bridgeTransport.start();

  const server = createRelayMcpServer(bridgeTransport);
  const stdioTransport = new StdioServerTransport();

  let shuttingDown = false;

  const shutdown = (exitCode = 0) => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;

    void Promise.allSettled([server.close(), bridgeTransport.close()]).finally(() => {
      process.exitCode = exitCode;
    });
  };

  process.stdin.once('end', () => shutdown(0));

  process.stdin.once('close', () => shutdown(0));

  process.once('SIGINT', () => shutdown(0));

  process.once('SIGTERM', () => shutdown(0));

  await server.connect(stdioTransport);
}

main().catch((error: unknown) => {
  process.stderr.write(`[inquest-mcp] Fatal error: ${formatSafeErrorReason(error)}\n`);

  process.exitCode = 1;
});
