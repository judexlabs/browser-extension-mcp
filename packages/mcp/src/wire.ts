import type { BridgeControlFrame } from './wire-control.ts';
import type {
  JsonRpcErrorFrame,
  JsonRpcNotificationFrame,
  JsonRpcRequestFrame,
  JsonRpcSuccessFrame,
} from './wire-jsonrpc.ts';

export * from './wire-constants.ts';

export * from './wire-control.ts';

export * from './wire-jsonrpc.ts';

export interface McpToolDescriptor {
  name: string;
  description?: string;
  inputSchema: Record<string, unknown>;
}

export type BridgeWireFrame =
  | BridgeControlFrame
  | JsonRpcRequestFrame
  | JsonRpcNotificationFrame
  | JsonRpcSuccessFrame
  | JsonRpcErrorFrame;
