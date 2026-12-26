import type { BridgeTransport } from './election.ts';
import { createRelayMcpServer } from './relay-server.ts';

export function createInquestMcpServer(
  transport: Pick<BridgeTransport, 'listTools' | 'callTool' | 'onToolsListChanged'>,
  options?: { toolTimeoutMs?: number },
) {
  return createRelayMcpServer(transport, options);
}
