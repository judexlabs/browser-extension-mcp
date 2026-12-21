import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import packageJson from '../package.json' with { type: 'json' };
import type { BridgeTransport } from './election.ts';
import { registerInquestTools } from './tools.ts';

const INQUEST_APP_ICON_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">',
  '<rect x="4" y="4" width="120" height="120" rx="28" fill="#2E313D"/>',
  '<rect x="6" y="6" width="116" height="116" rx="26" fill="#141517"/>',
  '<g transform="translate(16, 16) scale(0.96)">',
  '<path d="M 50 10 A 40 40 0 1 1 10 50 H 30 A 20 20 0 0 0 50 70 Z" fill="#F3F2EE"/>',
  '<path d="M 10.62 43 A 40 40 0 0 1 43 10.62 V 43 Z" fill="#EA5444"/>',
  '</g>',
  '</svg>',
].join('');

const INQUEST_APP_ICON_DATA_URI = `data:image/svg+xml;base64,${Buffer.from(INQUEST_APP_ICON_SVG, 'utf8').toString('base64')}`;

const SERVER_INSTRUCTIONS =
  'Inquest inspects live Chrome tabs (not headless). Start with inquest_list_tabs or inquest_run before edits. Re-verify UI edits with inquest_run({ showOverlay: false }). Omit selector in inquest_probe_element for pinned Probe elements. inquest_capture_viewport never steals focus (on TAB_NOT_ACTIVE, ask the user to activate the tab). Clear temporary overlays with inquest_clear_overlay. Never read, print, or commit ~/.inquest/mcp-bridge.json tokens.';

export function createInquestMcpServer(transport: Pick<BridgeTransport, 'invoke'>) {
  const server = new McpServer(
    {
      name: 'inquest',
      title: 'Inquest',
      version: packageJson.version,
      websiteUrl: 'https://github.com/judexlabs/inquest-mcp',
      icons: [
        {
          src: INQUEST_APP_ICON_DATA_URI,
          mimeType: 'image/svg+xml',
          sizes: ['any'],
        },
      ],
    },
    {
      instructions: SERVER_INSTRUCTIONS,
    },
  );

  registerInquestTools(server, transport);

  return server;
}
