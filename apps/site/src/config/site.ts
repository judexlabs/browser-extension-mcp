import { INQUEST_SITE_DATA } from '../data/site-data.ts';

export type StoreStatus = 'review-pending' | 'live' | 'unlisted';

export interface StoreLinkConfig {
  readonly status: StoreStatus;
  readonly url: string | null;
  readonly liveVersion: string | null;
}

const SITE_URL = 'https://inquest.judexlabs.com';
const ORG_HOME_URL = 'https://judexlabs.com';
const DOCS_URL = `${SITE_URL}/docs`;
const DOCS_RULES_URL = `${DOCS_URL}/rules`;
const REPO_URL = 'https://github.com/judexlabs/inquest';

const chromeStore = INQUEST_SITE_DATA.chromeStore;

function resolveStoreStatus(raw: string): StoreStatus {
  if (raw === 'live' || raw === 'review-pending' || raw === 'unlisted') {
    return raw;
  }

  throw new Error(`Unsupported Chrome Web Store status "${raw}".`);
}

export const SITE_CONFIG = {
  siteUrl: SITE_URL,
  orgHomeUrl: ORG_HOME_URL,
  remandUrl: 'https://remand.judexlabs.com',
  docketUrl: 'https://docket.judexlabs.com',
  rubricUrl: 'https://rubric.judexlabs.com',
  privacyUrl: `${ORG_HOME_URL}/privacy`,
  privacyExtensionUrl: `${ORG_HOME_URL}/privacy/inquest`,
  docsUrl: DOCS_URL,
  docsLlmsUrl: `${SITE_URL}/llms.txt`,
  docsRulesUrl: DOCS_RULES_URL,
  docsRuleGroupUrls: {
    'hard-defects': `${DOCS_RULES_URL}/hard-defects`,
    'visual-order': `${DOCS_RULES_URL}/visual-order`,
    'interaction-craft': `${DOCS_RULES_URL}/interaction-craft`,
    'design-drift': `${DOCS_RULES_URL}/design-drift`,
    slop: `${DOCS_RULES_URL}/slop`,
  },
  repoUrl: REPO_URL,
  githubOrgUrl: 'https://github.com/judexlabs',
  mcpInstallUrl: `${REPO_URL}/blob/release/INSTALL.md`,
  mcpInstallFallbackUrl: INQUEST_SITE_DATA.fallbackInstallUrl,
  charterUrl: 'https://github.com/judexlabs/.github/blob/release/CHARTER.md',
  charterZhUrl: 'https://github.com/judexlabs/.github/blob/release/CHARTER.zh-CN.md',
  emails: {
    privacy: 'privacy@judexlabs.com',
    support: 'support@judexlabs.com',
    social: 'social@judexlabs.com',
  },
  version: INQUEST_SITE_DATA.extensionVersion,
  mcpVersion: INQUEST_SITE_DATA.mcpVersion,
  liveChromeVersion: INQUEST_SITE_DATA.liveChromeVersion,
  stores: {
    chrome: {
      status: resolveStoreStatus(chromeStore.status),
      url: chromeStore.url,
      liveVersion: chromeStore.liveVersion,
    } satisfies StoreLinkConfig,
  },
} as const;
