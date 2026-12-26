import mcpPackageJson from '../../../../packages/mcp/package.json' with { type: 'json' };
import bootstrapToolsJson from '../../../../packages/mcp/src/bootstrap-tools.json' with { type: 'json' };
import extensionSnapshot from './inquest-extension.json' with { type: 'json' };

function compareCodeUnits(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

const mcpTools = bootstrapToolsJson.map((tool) => ({
  name: tool.name,
  description: tool.description,
  inputKeys: Object.keys(tool.inputSchema.properties).toSorted(compareCodeUnits),
  inputSchema: tool.inputSchema,
}));

export const INQUEST_SITE_DATA = {
  bridgeProtocolVersion: 3,
  defaultBridgePort: 17395,
  toolsCacheMaxBytes: 262144,
  transport: 'jsonrpc-2.0',
  wsCloseCodes: {
    authFailed: 4001,
    pairingLocked: 4002,
    protocolMismatch: 4003,
  },
  universalInstallUrl: 'https://raw.githubusercontent.com/judexlabs/inquest/release/INSTALL.md',
  fallbackInstallUrl:
    'https://github.com/judexlabs/inquest/blob/release/INSTALL.md#4-pre-release--local-checkout-fallback-contributors',
  mcpVersion: mcpPackageJson.version,
  mcpTools,
  extensionVersion: extensionSnapshot.version,
  liveChromeVersion: extensionSnapshot.stores.chrome.liveVersion,
  chromeStore: extensionSnapshot.stores.chrome,
  rules: extensionSnapshot.rules,
  ruleGroups: extensionSnapshot.ruleGroups,
  seoGeoChecks: extensionSnapshot.seoGeoChecks,
  themePresets: extensionSnapshot.themePresets,
  errorCodes: extensionSnapshot.errorCodes,
  permissions: extensionSnapshot.permissions,
  dataDisclosures: extensionSnapshot.dataDisclosures,
  chromeDataUseCertifications: extensionSnapshot.chromeDataUseCertifications,
} as const;
