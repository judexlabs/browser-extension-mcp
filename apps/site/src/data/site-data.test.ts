import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import bootstrapToolsJson from '../../../../packages/mcp/src/bootstrap-tools.json' with { type: 'json' };
import mcpPackageJson from '../../../../packages/mcp/package.json' with { type: 'json' };
import extensionSnapshot from './inquest-extension.json' with { type: 'json' };
import { INQUEST_SITE_DATA } from './site-data.ts';

function readRepoFile(relativePath: string): string {
  const filePath = path.resolve(import.meta.dirname, '../../../..', relativePath);
  return fs.readFileSync(filePath, 'utf8');
}

function readNumericConst(source: string, name: string): number {
  const match = source.match(new RegExp(`export const ${name} = ([\\d_]+)(?: as const)?;`));
  if (match?.[1] === undefined) {
    throw new Error(`Missing numeric constant ${name}.`);
  }
  return Number(match[1].replaceAll('_', ''));
}

describe('INQUEST_SITE_DATA', () => {
  it('wires mcpVersion and all 16 mcpTools directly from packages/mcp', () => {
    expect(INQUEST_SITE_DATA.mcpVersion).toBe(mcpPackageJson.version);
    expect(INQUEST_SITE_DATA.mcpTools).toHaveLength(16);

    const actualNames = INQUEST_SITE_DATA.mcpTools.map((tool) => tool.name).toSorted();
    const expectedNames = bootstrapToolsJson.map((tool) => tool.name).toSorted();
    expect(actualNames).toEqual(expectedNames);

    for (const sourceTool of bootstrapToolsJson) {
      const wiredTool = INQUEST_SITE_DATA.mcpTools.find((entry) => entry.name === sourceTool.name);
      expect(wiredTool?.description).toBe(sourceTool.description);
      expect(wiredTool?.inputKeys).toEqual(
        Object.keys(sourceTool.inputSchema.properties).toSorted(),
      );
    }
  });

  it('wires public extension metadata counts and Chrome Web Store status from inquest-extension.json', () => {
    expect(INQUEST_SITE_DATA.rules).toHaveLength(22);
    expect(INQUEST_SITE_DATA.ruleGroups).toEqual(extensionSnapshot.ruleGroups);
    expect(INQUEST_SITE_DATA.seoGeoChecks).toHaveLength(19);
    expect(INQUEST_SITE_DATA.errorCodes).toHaveLength(16);
    expect(INQUEST_SITE_DATA.themePresets).toHaveLength(5);
    expect(INQUEST_SITE_DATA.extensionVersion).toBe(extensionSnapshot.version);
    expect(INQUEST_SITE_DATA.liveChromeVersion).toBe(extensionSnapshot.stores.chrome.liveVersion);
    expect(INQUEST_SITE_DATA.chromeStore).toEqual(extensionSnapshot.stores.chrome);
    expect(INQUEST_SITE_DATA.permissions).toEqual(extensionSnapshot.permissions);
    expect(INQUEST_SITE_DATA.dataDisclosures).toEqual(extensionSnapshot.dataDisclosures);
    expect(INQUEST_SITE_DATA.chromeDataUseCertifications).toEqual(
      extensionSnapshot.chromeDataUseCertifications,
    );
  });

  it('matches relay constants from packages/mcp wire-constants and tools-cache', () => {
    const wireConstantsSource = readRepoFile('packages/mcp/src/wire-constants.ts');
    const toolsCacheSource = readRepoFile('packages/mcp/src/tools-cache.ts');

    expect(INQUEST_SITE_DATA.bridgeProtocolVersion).toBe(
      readNumericConst(wireConstantsSource, 'MCP_BRIDGE_PROTOCOL_VERSION'),
    );
    expect(INQUEST_SITE_DATA.defaultBridgePort).toBe(
      readNumericConst(wireConstantsSource, 'DEFAULT_MCP_BRIDGE_PORT'),
    );
    expect(INQUEST_SITE_DATA.toolsCacheMaxBytes).toBe(
      readNumericConst(toolsCacheSource, 'TOOLS_CACHE_MAX_BYTES'),
    );
    expect(INQUEST_SITE_DATA.transport).toBe('jsonrpc-2.0');
    expect(INQUEST_SITE_DATA.wsCloseCodes).toEqual({
      authFailed: readNumericConst(wireConstantsSource, 'MCP_WS_CLOSE_AUTH_FAILED'),
      pairingLocked: readNumericConst(wireConstantsSource, 'MCP_WS_CLOSE_PAIRING_LOCKED'),
      protocolMismatch: readNumericConst(wireConstantsSource, 'MCP_WS_CLOSE_PROTOCOL_MISMATCH'),
    });
    expect(INQUEST_SITE_DATA.universalInstallUrl).toBe(
      'https://raw.githubusercontent.com/judexlabs/inquest/release/INSTALL.md',
    );
    expect(INQUEST_SITE_DATA.fallbackInstallUrl).toBe(
      'https://github.com/judexlabs/inquest/blob/release/INSTALL.md#4-pre-release--local-checkout-fallback-contributors',
    );
  });

  it('does not keep a redundant inquest-mcp.json snapshot under apps/site/src/data', () => {
    const legacySnapshotPath = path.resolve(import.meta.dirname, 'inquest-mcp.json');
    expect(fs.existsSync(legacySnapshotPath)).toBe(false);
  });
});
