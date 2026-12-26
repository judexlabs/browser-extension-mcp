/** Standard MCP JSON-RPC 2.0 frames exchanged after authentication. */
export type JsonRpcId = string | number;

export interface JsonRpcRequestFrame {
  jsonrpc: '2.0';
  id: JsonRpcId;
  method: 'tools/list' | 'tools/call';
  params?: Record<string, unknown>;
}

export interface JsonRpcNotificationFrame {
  jsonrpc: '2.0';
  method: 'notifications/tools/list_changed';
  params?: Record<string, unknown>;
}

export interface JsonRpcSuccessFrame {
  jsonrpc: '2.0';
  id: JsonRpcId;
  result: unknown;
}

export interface JsonRpcErrorFrame {
  jsonrpc: '2.0';
  id: JsonRpcId | null;
  error: {
    code: number;
    message: string;
    data?: unknown;
  };
}
