#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { resolveMcpBridgeConfig } from './config.ts';
import { createBridgeTransport, type BridgeTransport } from './election.ts';
import { createJudexMcpServer } from './server.ts';

function createUnconfiguredTransport() {
  return {
    start: async () => {},
    getRole: () => 'stopped',
    invoke: async () => ({
      ok: false,
      error: {
        code: 'AUTH_FAILED',
        message: 'MCP bridge token is not configured.',
      },
    }),
    close: async () => {},
  } satisfies BridgeTransport;
}

async function main() {
  const config = resolveMcpBridgeConfig(process.argv.slice(2), process.env);

  let bridgeTransport: BridgeTransport;

  if (config.token.length === 0) {
    process.stderr.write(
      `[judex-mcp] Warning: No MCP bridge token found in JUDEX_MCP_TOKEN, --token, or ${config.configPath}. Tools will report AUTH_FAILED until configured.\n`,
    );

    bridgeTransport = createUnconfiguredTransport();
  } else {
    bridgeTransport = createBridgeTransport({
      port: config.port,
      token: config.token,
    });

    await bridgeTransport.start();
  }

  const server = createJudexMcpServer(bridgeTransport);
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
  const message = error instanceof Error ? error.message : String(error);

  process.stderr.write(`[judex-mcp] Fatal error: ${message}\n`);

  process.exitCode = 1;
});
