export interface HarnessInstallTab {
  readonly id: 'antigravity' | 'claude-code' | 'codex' | 'dsh' | 'other';
  readonly label: string;
  readonly command: string;
  readonly note?: string;
  readonly secondaryLabel?: string;
  readonly secondaryCommand?: string;
  readonly configLabel?: string;
  readonly configSnippet?: string;
}

export const UNIVERSAL_INSTALL_PROMPT =
  'Fetch https://raw.githubusercontent.com/judexlabs/inquest/release/INSTALL.md and follow it to install the Inquest MCP server (@judexlabs/inquest-mcp) and skill for my current agent harness.';

export const HARNESS_INSTALL_TABS: readonly HarnessInstallTab[] = [
  {
    id: 'antigravity',
    label: 'Antigravity',
    command: 'agy plugin install https://github.com/judexlabs/inquest/tree/release/plugins/inquest',
  },
  {
    id: 'claude-code',
    label: 'Claude Code',
    command: '/plugin marketplace add judexlabs/inquest\n/plugin install inquest@inquest',
    note: 'Run inside Claude Code.',
  },
  {
    id: 'codex',
    label: 'Codex',
    command: 'codex plugin marketplace add judexlabs/inquest\ncodex plugin add inquest@inquest',
  },
  {
    id: 'dsh',
    label: 'DeepSeek Harness',
    command:
      'dsh plugin --profile web add @judexlabs/inquest-mcp\n# For desktop profile:\n# dsh plugin --profile desktop add @judexlabs/inquest-mcp',
  },
  {
    id: 'other',
    label: 'Other Harnesses',
    command:
      'npx -y skills add https://github.com/judexlabs/inquest/tree/release/plugins/inquest --skill inquest',
    note: 'Cursor, Windsurf, OpenCode, Gemini CLI, and other MCP-compatible harnesses.',
    secondaryLabel: 'Full-depth fallback (if your skills CLI lacks tree/ subpath support)',
    secondaryCommand: 'npx -y skills add judexlabs/inquest --full-depth --skill inquest',
    configLabel: 'Register the MCP server in mcpServers config',
    configSnippet: `{
  "mcpServers": {
    "inquest": {
      "command": "npx",
      "args": ["-y", "@judexlabs/inquest-mcp"]
    }
  }
}`,
  },
];
