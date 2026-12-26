import { SITE_CONFIG } from '@/config/site';
import { RULE_ITEMS } from '@/data/rules';
import type { Locale } from '@/i18n/locales';

const ruleCount = RULE_ITEMS.length;

export interface InquestDictionary {
  readonly metaTitle: string;
  readonly metaDescription: string;
  readonly hero: {
    readonly heading: string;
    readonly leadBeforeCode: string;
    readonly leadCode: string;
    readonly leadAfterCode: string;
    readonly installCta: string;
    readonly mcpCta: string;
    readonly metaLine: string;
  };
  readonly showcase: {
    readonly heading: string;
    readonly caption: string;
  };
  readonly philosophy: {
    readonly heading: string;
    readonly pillars: readonly [
      { readonly index: string; readonly title: string; readonly body: string },
      { readonly index: string; readonly title: string; readonly body: string },
      { readonly index: string; readonly title: string; readonly body: string },
    ];
  };
  readonly rules: {
    readonly heading: string;
    readonly leadBeforeLoopback: string;
    readonly loopbackCode: string;
    readonly leadBetween: string;
    readonly stdioCode: string;
    readonly leadAfterStdio: string;
    readonly docsLinkLabel: string;
    readonly vetoLabel: string;
    readonly warnLabel: string;
    readonly inspectGroupPrefix: string;
    readonly inspectGroupSuffix: string;
    readonly listAriaSuffix: string;
  };
  readonly mcpSection: {
    readonly heading: string;
    readonly leadBeforeLink: string;
    readonly leadAfterLink: string;
    readonly repoCode: string;
    readonly leadSuffix: string;
  };
  readonly installer: {
    readonly universalTitle: string;
    readonly universalDescription: string;
    readonly copyPrompt: string;
    readonly copyCommand: string;
    readonly copyFallback: string;
    readonly copyJson: string;
    readonly tabsAria: string;
    readonly installCommandPrefix: string;
    readonly commandRegionSuffix: string;
    readonly secondaryRegionSuffix: string;
    readonly configRegionSuffix: string;
    readonly footerBeforeLoopback: string;
    readonly footerAfterLoopback: string;
    readonly footerAfterBridge: string;
    readonly preReleaseAria: string;
    readonly preReleaseLabel: string;
    readonly preReleaseBeforeLink: string;
    readonly preReleaseAfterLink: string;
    readonly tabs: {
      readonly antigravity: { readonly label: string };
      readonly 'claude-code': { readonly label: string; readonly note: string };
      readonly codex: { readonly label: string };
      readonly dsh: { readonly label: string };
      readonly other: {
        readonly label: string;
        readonly note: string;
        readonly secondaryLabel: string;
        readonly configLabel: string;
      };
    };
  };
  readonly install: {
    readonly heading: string;
    readonly lead: string;
    readonly storeCardTitle: string;
    readonly storeCardSubtitle: string;
    readonly liveBadge: string;
    readonly pendingBadge: string;
    readonly addToChrome: string;
    readonly viewMcpOnGithub: string;
    readonly docsLink: string;
    readonly githubLink: string;
    readonly privacyLink: string;
    readonly trajectoryHeading: string;
    readonly trajectoryLead: string;
    readonly tiers: readonly [
      {
        readonly status: string;
        readonly title: string;
        readonly body: string;
        readonly footnote: string;
      },
      {
        readonly status: string;
        readonly title: string;
        readonly body: string;
        readonly footnote: string;
      },
      {
        readonly status: string;
        readonly title: string;
        readonly body: string;
        readonly footnote: string;
      },
    ];
  };
}

const chromeStore = SITE_CONFIG.stores.chrome;

const enLiveBadge =
  chromeStore.liveVersion && chromeStore.liveVersion !== SITE_CONFIG.version
    ? `${chromeStore.liveVersion} · Available on Chrome Web Store (latest ${SITE_CONFIG.version})`
    : `${chromeStore.liveVersion ?? SITE_CONFIG.version} · Available on Chrome Web Store`;

const zhLiveBadge =
  chromeStore.liveVersion && chromeStore.liveVersion !== SITE_CONFIG.version
    ? `${chromeStore.liveVersion} · Chrome Web Store 已上线（最新 ${SITE_CONFIG.version}）`
    : `${chromeStore.liveVersion ?? SITE_CONFIG.version} · Chrome Web Store 已上线`;

export const INQUEST_DICTIONARY: Readonly<Record<Locale, InquestDictionary>> = {
  en: {
    metaTitle: 'Inquest — Deterministic Live-DOM Judge | Judex Labs',
    metaDescription:
      'Deterministic live-DOM inspection, visual craft auditing, WCAG-guarded theme previews, and loopback MCP verification for Google Chrome and AI coding agents.',
    hero: {
      heading: 'Deterministic live-DOM verification for Chrome and coding agents.',
      leadBeforeCode:
        'Inquest inspects rendered DOM, visual craft, and contrast directly in your tab — before broken UI ever leaves ',
      leadCode: 'localhost',
      leadAfterCode: '.',
      installCta: 'Install Extension',
      mcpCta: 'Connect Coding Agent',
      metaLine: `0 tokens · <20ms local audit · ${ruleCount} W3C/WCAG & craft rules · 127.0.0.1 loopback`,
    },
    showcase: {
      heading: 'Inquest Live Instrument',
      caption: 'Interactive simulation · no extension required',
    },
    philosophy: {
      heading: 'Evidence first. Opinion second.',
      pillars: [
        {
          index: '01',
          title: 'Deterministic before Probabilistic',
          body: 'Catch layout overflow, clipped copy, occlusion, and WCAG contrast mathematically in milliseconds with zero token burn, before asking a model for aesthetic judgment.',
        },
        {
          index: '02',
          title: 'Built for localhost, Not Cloud Scrapers',
          body: 'Dev UI lives behind local servers and auth. Inquest runs natively inside your browser tab and communicates over 127.0.0.1 loopback.',
        },
        {
          index: '03',
          title: 'Open Bridge, Private Craft',
          body: 'The Protocol v3 transparent relay, inquest-mcp server, and agent skill are MIT-licensed and auditable on GitHub; the core rule engine and extension remain focused, zero-telemetry tools.',
        },
      ],
    },
    rules: {
      heading: `${ruleCount} deterministic rules. One loopback MCP bridge.`,
      leadBeforeLoopback:
        'Every finding maps to published W3C, WCAG, WAI-ARIA, or MDN specifications and flows over a local ',
      loopbackCode: '127.0.0.1',
      leadBetween: ' loopback WebSocket to the ',
      stdioCode: 'stdio',
      leadAfterStdio: ' MCP server in your coding agent.',
      docsLinkLabel: 'Read full rule reference',
      vetoLabel: 'Veto',
      warnLabel: 'Warn',
      inspectGroupPrefix: 'Inspect ',
      inspectGroupSuffix: ' in docs',
      listAriaSuffix: ' rules',
    },
    mcpSection: {
      heading: 'Connect Your Coding Agent',
      leadBeforeLink: 'Commands match ',
      leadAfterLink: ' in ',
      repoCode: 'judexlabs/inquest',
      leadSuffix: ' (MIT).',
    },
    installer: {
      universalTitle: 'Universal Agent Prompt',
      universalDescription:
        'Paste into any coding agent to read INSTALL.md and wire the MCP bridge automatically.',
      copyPrompt: 'Copy prompt',
      copyCommand: 'Copy command',
      copyFallback: 'Copy fallback',
      copyJson: 'Copy JSON',
      tabsAria: 'Agent harness installers',
      installCommandPrefix: 'Install command · ',
      commandRegionSuffix: ' install command',
      secondaryRegionSuffix: ' secondary install command',
      configRegionSuffix: ' MCP configuration',
      footerBeforeLoopback: 'Strict ',
      footerAfterLoopback: ' loopback · auto-paired via ',
      footerAfterBridge: ' · zero secrets in config',
      preReleaseAria: 'Pre-release npm status',
      preReleaseLabel: 'Pre-release',
      preReleaseBeforeLink: ' is awaiting npm publication — use the local checkout fallback in ',
      preReleaseAfterLink: '.',
      tabs: {
        antigravity: { label: 'Antigravity' },
        'claude-code': { label: 'Claude Code', note: 'Run inside Claude Code.' },
        codex: { label: 'Codex' },
        dsh: { label: 'DeepSeek Harness' },
        other: {
          label: 'Other Harnesses',
          note: 'Cursor, Windsurf, OpenCode, Gemini CLI, and other MCP-compatible harnesses.',
          secondaryLabel: 'Full-depth fallback (if your skills CLI lacks tree/ subpath support)',
          configLabel: 'Register the MCP server in mcpServers config',
        },
      },
    },
    install: {
      heading: 'Install Inquest for Google Chrome.',
      lead: 'Core audits, Element Probe, and Theme Sandbox run 100% locally with zero Inquest telemetry.',
      storeCardTitle: 'Google Chrome',
      storeCardSubtitle: 'Chrome Web Store · MV3',
      liveBadge: enLiveBadge,
      pendingBadge: `${SITE_CONFIG.version} · Store Review Pending`,
      addToChrome: 'Add to Chrome',
      viewMcpOnGithub: 'View Inquest on GitHub',
      docsLink: 'Read Inquest Docs',
      githubLink: 'View Inquest on GitHub',
      privacyLink: 'Privacy & Permissions',
      trajectoryHeading: 'Product Trajectory',
      trajectoryLead:
        'Core local audits stay free forever with no account required; Inquest Pro unlocks via an optional Judex Labs account with a 7-day card-free trial.',
      tiers: [
        {
          status: 'Available Now',
          title: 'Inquest Free',
          body: 'Core deterministic DOM, visual craft, and anti-slop rules, Element Probe, Page Dossier, Theme Sandbox, and MIT loopback MCP bridge & Agent Skill.',
          footnote: 'Free forever · no account required · runs locally in your browser.',
        },
        {
          status: 'Available Now',
          title: 'Inquest Pro ($19 One-Time)',
          body: 'SEO & GEO audit (19 deterministic checks + diff), DESIGN.md tokens & drift guard, anchored in-page Review Notes, BYOK AI critiques & SEO advice, and full Pro MCP tools — with a 7-day card-free trial.',
          footnote: 'One-time purchase · lifetime local access · account-bound across browsers.',
        },
        {
          status: 'Upcoming',
          title: 'Optional Cloud Judge',
          body: 'Hosted adversarial judge compatible with localhost uploads, live external SEO/GEO verification, and team CI/PR gates.',
          footnote: 'Strictly optional · core local engine stays offline.',
        },
      ],
    },
  },
  'zh-cn': {
    metaTitle: 'Inquest — 确定性实时 DOM 裁判 | Judex Labs',
    metaDescription:
      '面向 Google Chrome 与 AI 编程 Agent 的确定性实时 DOM 检查、视觉工艺审计、WCAG 护栏主题预览与 127.0.0.1 本地回环 MCP 验证。',
    hero: {
      heading: '面向 Chrome 与编程 Agent 的确定性实时 DOM 验证。',
      leadBeforeCode:
        'Inquest 直接在浏览器标签页中检查真实渲染 DOM、视觉工艺与对比度，在破损界面离开 ',
      leadCode: 'localhost',
      leadAfterCode: ' 之前完成拦截。',
      installCta: '安装浏览器扩展',
      mcpCta: '连接编程 Agent',
      metaLine: `0 Token · <20ms 本地审计 · ${ruleCount} 条 W3C/WCAG 与工艺规则 · 127.0.0.1 本地回环`,
    },
    showcase: {
      heading: 'Inquest 实时交互演示',
      caption: '交互式模拟 · 无需安装扩展',
    },
    philosophy: {
      heading: '证据优先，观点在后。',
      pillars: [
        {
          index: '01',
          title: '确定性先于概率性',
          body: '在请求模型做审美判断前，先以毫秒级、零 Token 消耗的数学计算捕获布局溢出、文本裁切、遮挡与 WCAG 对比度缺陷。',
        },
        {
          index: '02',
          title: '为 localhost 而生，而非云端爬虫',
          body: '开发环境 UI 运行在本地服务与登录态背后。Inquest 原生运行在浏览器标签页中，并通过 127.0.0.1 本地回环通信。',
        },
        {
          index: '03',
          title: '开放桥接，专注内核',
          body: '协议规范、inquest-mcp 服务与 Agent Skill 以 MIT 协议开源在 GitHub；核心规则引擎与扩展保持专注且零遥测。',
        },
      ],
    },
    rules: {
      heading: `${ruleCount} 条确定性规则，一座本地回环 MCP 桥梁。`,
      leadBeforeLoopback: '每条问题均映射到公开的 W3C、WCAG、WAI-ARIA 或 MDN 规范，并通过本地 ',
      loopbackCode: '127.0.0.1',
      leadBetween: ' 回环 WebSocket 传输至编程 Agent 中的 ',
      stdioCode: 'stdio',
      leadAfterStdio: ' MCP 服务。',
      docsLinkLabel: '阅读完整规则参考',
      vetoLabel: '阻断',
      warnLabel: '警告',
      inspectGroupPrefix: '查看',
      inspectGroupSuffix: '文档',
      listAriaSuffix: '规则列表',
    },
    mcpSection: {
      heading: '连接你的编程 Agent',
      leadBeforeLink: '以下命令与 ',
      leadAfterLink: ' 保持一致，来自 ',
      repoCode: 'judexlabs/inquest',
      leadSuffix: '（MIT）。',
    },
    installer: {
      universalTitle: '通用 Agent 提示词',
      universalDescription: '粘贴至任意编程 Agent，自动读取 INSTALL.md 并配置 MCP 桥接。',
      copyPrompt: '复制提示词',
      copyCommand: '复制命令',
      copyFallback: '复制回退命令',
      copyJson: '复制 JSON',
      tabsAria: 'Agent 客户端安装方式',
      installCommandPrefix: '安装命令 · ',
      commandRegionSuffix: ' 安装命令',
      secondaryRegionSuffix: ' 回退安装命令',
      configRegionSuffix: ' MCP 配置',
      footerBeforeLoopback: '严格 ',
      footerAfterLoopback: ' 本地回环 · 通过 ',
      footerAfterBridge: ' 自动配对 · 配置零密钥',
      preReleaseAria: 'npm 预发布状态',
      preReleaseLabel: '预发布',
      preReleaseBeforeLink: ' 正在等待 npm 发布，请先使用 ',
      preReleaseAfterLink: ' 中的本地源码回退步骤。',
      tabs: {
        antigravity: { label: 'Antigravity' },
        'claude-code': { label: 'Claude Code', note: '请在 Claude Code 会话内运行。' },
        codex: { label: 'Codex' },
        dsh: { label: 'DeepSeek Harness' },
        other: {
          label: '其他客户端',
          note: '适用于 Cursor、Windsurf、OpenCode、Gemini CLI 及其他兼容 MCP 的客户端。',
          secondaryLabel: '完整克隆回退（当 skills CLI 不支持 tree/ 子路径时）',
          configLabel: '在 mcpServers 配置中注册 MCP 服务',
        },
      },
    },
    install: {
      heading: '为 Google Chrome 安装 Inquest。',
      lead: '核心审计、Element Probe 与 Theme Sandbox 100% 本地运行，零 Judex Labs 遥测。',
      storeCardTitle: 'Google Chrome',
      storeCardSubtitle: 'Chrome Web Store · MV3',
      liveBadge: zhLiveBadge,
      pendingBadge: `${SITE_CONFIG.version} · 商店审核中`,
      addToChrome: '添加至 Chrome',
      viewMcpOnGithub: '在 GitHub 查看 Inquest',
      docsLink: '阅读 Inquest 文档',
      githubLink: '在 GitHub 查看 Inquest',
      privacyLink: '隐私与权限说明',
      trajectoryHeading: '产品演进',
      trajectoryLead:
        '核心本地审计永久免费且无需账号；Inquest Pro 可通过可选的 Judex Labs 账号解锁，提供 7 天免绑卡试用。',
      tiers: [
        {
          status: '已可用',
          title: 'Inquest 免费版',
          body: '核心确定性 DOM、视觉工艺与低质模板信号规则、Element Probe、Page Dossier、Theme Sandbox，以及 MIT 本地回环 MCP 桥接与 Agent Skill。',
          footnote: '永久免费 · 无需账号 · 浏览器本地运行。',
        },
        {
          status: '现已可用',
          title: 'Inquest Pro（$19 一次买断）',
          body: 'SEO 与 GEO 审计（19 项确定性检查与 diff）、DESIGN.md Token 与漂移守卫、页面内锚定批注、BYOK AI 评审与 SEO 建议，以及完整 Pro MCP 工具——提供 7 天免绑卡试用。',
          footnote: '一次购买 · 终身本地使用 · 跨浏览器账号绑定。',
        },
        {
          status: '即将推出',
          title: '可选云端裁判',
          body: '兼容 localhost 上传的托管式对抗裁判、线上外部 SEO/GEO 验证与团队 CI/PR 门禁。',
          footnote: '完全可选 · 核心本地引擎始终离线可用。',
        },
      ],
    },
  },
};

export function getInquestDictionary(locale: Locale): InquestDictionary {
  return INQUEST_DICTIONARY[locale];
}
