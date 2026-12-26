import { getRuleItems } from '@/data/rules';
import type { Locale } from '@/i18n/locales';
import {
  MCP_LOOP_STEPS,
  PROBE_TARGETS,
  SHOWCASE_DEFECTS,
  THEME_PRESETS,
  type ShowcaseDefect,
  type ShowcaseModeId,
} from './fixtures';

const RULE_COUNT = getRuleItems('en').length;

interface ShowcaseUiCopy {
  readonly tabsAria: string;
  readonly modes: readonly { readonly id: ShowcaseModeId; readonly label: string }[];
  readonly desktop: string;
  readonly responsive: string;
  readonly inquest: {
    readonly panelAria: string;
    readonly verdictHeading: string;
    readonly msAndRules: string;
    readonly scanning: string;
    readonly vetoLabel: string;
    readonly warnLabel: string;
    readonly vetoBadge: string;
    readonly warnBadge: string;
    readonly verdictSummary: string;
    readonly cleared: string;
    readonly runButton: string;
    readonly clearButton: string;
    readonly emptyHint: string;
    readonly externalHint: string;
  };
  readonly probe: {
    readonly panelAria: string;
    readonly pinnedElement: string;
    readonly hoverPreview: string;
    readonly boxModel: string;
    readonly size: string;
    readonly padding: string;
    readonly margin: string;
    readonly border: string;
    readonly spacing: string;
    readonly gap: string;
    readonly next: string;
    readonly grid: string;
    readonly typography: string;
    readonly family: string;
    readonly fontSize: string;
    readonly line: string;
    readonly contrast: string;
    readonly onWord: string;
  };
  readonly theme: {
    readonly panelAria: string;
    readonly presetsHeading: string;
    readonly compareOriginal: string;
    readonly contrastGuards: string;
    readonly rootCss: string;
    readonly copyCss: string;
    readonly copied: string;
  };
  readonly mcp: {
    readonly panelAria: string;
    readonly heading: string;
    readonly activeBadge: string;
    readonly stepBadge: string;
    readonly scanning: string;
  };
}

interface MockCheckoutCopy {
  readonly stepsLine: string;
  readonly checkoutHeading: string;
  readonly workspaceSubtitle: string;
  readonly billingEmail: string;
  readonly appliedCoupon: string;
  readonly vatNotice: string;
  readonly ctaText: string;
  readonly supportOnline: string;
  readonly orderSummary: string;
  readonly seatCount: string;
  readonly seatLine: string;
  readonly estimatedTax: string;
  readonly total: string;
  readonly inspectFindingPrefix: string;
  readonly pinTargetPrefix: string;
  readonly probeLabels: Readonly<Record<string, string>>;
}

const UI_COPY: Readonly<Record<Locale, ShowcaseUiCopy>> = {
  en: {
    tabsAria: 'Inquest extension modes',
    modes: [
      { id: 'inquest', label: '01 Inquest' },
      { id: 'probe', label: '02 Probe' },
      { id: 'theme', label: '03 Theme' },
      { id: 'mcp', label: '04 MCP Loop' },
    ],
    desktop: 'desktop',
    responsive: 'responsive',
    inquest: {
      panelAria: 'Inquest findings panel',
      verdictHeading: 'Verdict',
      msAndRules: `11ms · ${RULE_COUNT} rules`,
      scanning: `Scanning ${RULE_COUNT} rules…`,
      vetoLabel: '3 VETO',
      warnLabel: '1 WARN',
      vetoBadge: 'veto',
      warnBadge: 'warn',
      verdictSummary: '3 VETO · 1 WARN',
      cleared: 'Overlays cleared',
      runButton: 'Run Inquest',
      clearButton: 'Clear',
      emptyHint:
        'Select any finding or marker badge to inspect the rule evidence and standard citation.',
      externalHint: '(opens in a new tab)',
    },
    probe: {
      panelAria: 'Probe diagnostics panel',
      pinnedElement: 'Pinned element',
      hoverPreview: 'Hover preview',
      boxModel: 'Box model',
      size: 'Size',
      padding: 'Padding',
      margin: 'Margin',
      border: 'Border',
      spacing: 'Spacing',
      gap: 'Gap',
      next: 'Next',
      grid: 'Grid',
      typography: 'Typography',
      family: 'Family',
      fontSize: 'Size',
      line: 'Line',
      contrast: 'Contrast',
      onWord: 'on',
    },
    theme: {
      panelAria: 'Theme studio controls',
      presetsHeading: 'Presets',
      compareOriginal: 'Compare Original',
      contrastGuards: 'WCAG contrast guards',
      rootCss: ':root CSS',
      copyCss: 'Copy CSS',
      copied: 'Copied',
    },
    mcp: {
      panelAria: 'MCP agent loop controls',
      heading: 'Inspect → Patch → Verify',
      activeBadge: 'active',
      stepBadge: 'step',
      scanning: `Scanning ${RULE_COUNT} rules…`,
    },
  },
  'zh-cn': {
    tabsAria: 'Inquest 扩展模式',
    modes: [
      { id: 'inquest', label: '01 审计' },
      { id: 'probe', label: '02 探针' },
      { id: 'theme', label: '03 主题' },
      { id: 'mcp', label: '04 MCP 闭环' },
    ],
    desktop: '桌面端',
    responsive: '响应式',
    inquest: {
      panelAria: 'Inquest 审查结果面板',
      verdictHeading: '裁决',
      msAndRules: `11ms · ${RULE_COUNT} 条规则`,
      scanning: `正在扫描 ${RULE_COUNT} 条规则…`,
      vetoLabel: '3 个阻断',
      warnLabel: '1 个警告',
      vetoBadge: '阻断',
      warnBadge: '警告',
      verdictSummary: '3 个阻断 · 1 个警告',
      cleared: '覆盖层已清除',
      runButton: '运行 Inquest',
      clearButton: '清除',
      emptyHint: '点击任意问题行或标号徽标，查看规则证据与标准引用。',
      externalHint: '（在新标签页中打开）',
    },
    probe: {
      panelAria: '探针诊断面板',
      pinnedElement: '已固定元素',
      hoverPreview: '悬停预览',
      boxModel: '盒模型',
      size: '尺寸',
      padding: '内边距',
      margin: '外边距',
      border: '边框',
      spacing: '间距',
      gap: '间隔',
      next: '距下项',
      grid: '网格',
      typography: '排版',
      family: '字体',
      fontSize: '字号',
      line: '行高',
      contrast: '对比度',
      onWord: '背景',
    },
    theme: {
      panelAria: '主题工作室控件',
      presetsHeading: '预设',
      compareOriginal: '对比原始样式',
      contrastGuards: 'WCAG 对比度护栏',
      rootCss: ':root CSS',
      copyCss: '复制 CSS',
      copied: '已复制',
    },
    mcp: {
      panelAria: 'MCP Agent 闭环控件',
      heading: '检查 → 修复 → 验证',
      activeBadge: '当前',
      stepBadge: '步骤',
      scanning: `正在扫描 ${RULE_COUNT} 条规则…`,
    },
  },
};

const ZH_DEFECT_OVERRIDES: Readonly<
  Record<string, { readonly measurement: string; readonly summary: string }>
> = {
  'layout/horizontal-overflow': {
    measurement: '超出容器右边缘 +28px',
    summary: '过宽的 SKU 标签突破订单摘要卡片边界。',
  },
  'layout/hit-test-occlusion': {
    measurement: '34% 点击区域被拦截',
    summary: '悬浮客服提示遮挡了主按钮的右下角。',
  },
  'layout/silent-text-clipping': {
    measurement: '84px 被裁切且无省略号',
    summary: '定宽优惠券容器在未换行情况下静默截断了活动码。',
  },
  'style/low-contrast': {
    measurement: '2.85:1，低于 4.5:1 AA 下限',
    summary: '次要增值税提示在深色底板上的对比度不足。',
  },
};

const ZH_PROBE_OVERRIDES: Readonly<
  Record<
    string,
    {
      readonly label: string;
      readonly role: string;
      readonly toNext: string;
      readonly rhythm: string;
      readonly diagnostic: string;
    }
  >
> = {
  'probe-heading': {
    label: '结账页标题',
    role: '标题',
    toNext: '距账单邮箱 16px',
    rhythm: '对齐 4px 网格',
    diagnostic: '标题字号层级清晰，前景色对比度达 AAA 级。',
  },
  'probe-email': {
    label: '账单邮箱输入框',
    role: '文本框',
    toNext: '距优惠码行 12px',
    rhythm: '满足 44px 触控高度',
    diagnostic: '已通过 for/id 绑定程序化标签，等宽输入清晰可读。',
  },
  'probe-tax-note': {
    label: '增值税账单提示',
    role: '提示文本',
    toNext: '距操作按钮 16px',
    rhythm: '对齐 4px 网格',
    diagnostic: '未达 WCAG 2.1 SC 1.4.3（正文 4.5:1 AA 最小对比度）。',
  },
  'probe-cta': {
    label: '完成购买主按钮',
    role: '按钮',
    toNext: '0px（边角被遮挡）',
    rhythm: '满足 44px 高度',
    diagnostic: '检测到悬浮客服提示造成 34% 命中区域重叠。',
  },
  'probe-summary': {
    label: '订单摘要卡片',
    role: '区域',
    toNext: '0px 外侧栏',
    rhythm: 'SKU 标签溢出 +28px',
    diagnostic: '内部 SKU 标签突破卡片右侧容器边缘。',
  },
};

const ZH_THEME_OVERRIDES: Readonly<
  Record<
    string,
    {
      readonly name: string;
      readonly description: string;
      readonly badgeLabels: readonly string[];
    }
  >
> = {
  'obsidian-meridian': {
    name: '黑曜子午',
    description: '高对比度深色制图表面，搭配朱红主操作强调色。',
    badgeLabels: ['正文文本', '次要文本', '主按钮'],
  },
  'editorial-paper': {
    name: '纸本编校',
    description: '温润的档案浅色纸面，适合长时间日间审阅。',
    badgeLabels: ['正文文本', '次要文本', '主按钮'],
  },
  'slate-studio': {
    name: '石板工坊',
    description: '冷静的石墨灰工作台色板，搭配柔和钢蓝控件。',
    badgeLabels: ['正文文本', '次要文本', '主按钮'],
  },
};

const ZH_MCP_OVERRIDES: Readonly<
  Record<
    string,
    { readonly label: string; readonly summary: string; readonly verdictLabel: string }
  >
> = {
  inspect: {
    label: '检查',
    summary: `Agent 列出当前 Chrome 标签页并执行 ${RULE_COUNT} 条确定性布局审计。`,
    verdictLabel: `3 个阻断 · 1 个警告 · 11ms · ${RULE_COUNT} 条规则`,
  },
  patch: {
    label: '修复',
    summary: 'Agent 移除静默裁切、停靠遮挡提示、对齐 SKU 侧栏并提升对比度。',
    verdictLabel: '已修复 4 条规则 · 等待重新验证',
  },
  verify: {
    label: '验证',
    summary: '无头重新验证确认零阻断级布局缺陷，并清除页面覆盖层。',
    verdictLabel: '0 阻断 · 0 警告 · 已验证',
  },
};

const MOCK_CHECKOUT_COPY: Readonly<Record<Locale, MockCheckoutCopy>> = {
  en: {
    stepsLine: 'Shipping · Payment · Review',
    checkoutHeading: 'Complete your order',
    workspaceSubtitle: 'Workspace seat renewal for Studio Team',
    billingEmail: 'Billing email',
    appliedCoupon: 'Applied coupon',
    vatNotice: 'Billed annually · VAT calculated from billing address',
    ctaText: 'Complete Purchase · $240',
    supportOnline: 'Support online',
    orderSummary: 'Order summary',
    seatCount: '2 seats',
    seatLine: 'Seat × 2',
    estimatedTax: 'Estimated tax',
    total: 'Total',
    inspectFindingPrefix: 'Inspect finding',
    pinTargetPrefix: 'Pin probe target',
    probeLabels: {
      'probe-heading': 'Checkout heading',
      'probe-email': 'Billing email field',
      'probe-tax-note': 'VAT billing notice',
      'probe-cta': 'Complete Purchase CTA',
      'probe-summary': 'Order summary card',
    },
  },
  'zh-cn': {
    stepsLine: '配送 · 支付 · 确认',
    checkoutHeading: '完成订单',
    workspaceSubtitle: 'Studio 团队工作区席位续费',
    billingEmail: '账单邮箱',
    appliedCoupon: '已用优惠码',
    vatNotice: '按年计费 · 增值税将根据账单地址计算',
    ctaText: '完成购买 · $240',
    supportOnline: '客服在线',
    orderSummary: '订单摘要',
    seatCount: '2 席位',
    seatLine: '席位 × 2',
    estimatedTax: '预估税费',
    total: '总计',
    inspectFindingPrefix: '查看问题',
    pinTargetPrefix: '固定探针目标',
    probeLabels: {
      'probe-heading': '结账页标题',
      'probe-email': '账单邮箱输入框',
      'probe-tax-note': '增值税账单提示',
      'probe-cta': '完成购买主按钮',
      'probe-summary': '订单摘要卡片',
    },
  },
};

export function getShowcaseUiCopy(locale: Locale): ShowcaseUiCopy {
  return UI_COPY[locale];
}

export function getShowcaseDefects(locale: Locale): readonly ShowcaseDefect[] {
  if (locale === 'en') {
    return SHOWCASE_DEFECTS;
  }

  const zhRules = new Map(getRuleItems('zh-cn').map((rule) => [rule.id, rule]));

  return SHOWCASE_DEFECTS.map((defect) => {
    const zhRule = zhRules.get(defect.id);
    const override = ZH_DEFECT_OVERRIDES[defect.id];

    return {
      ...defect,
      title: zhRule?.title ?? defect.title,
      measurement: override?.measurement ?? defect.measurement,
      summary: override?.summary ?? defect.summary,
    };
  });
}

export function getProbeTargets(locale: Locale) {
  if (locale === 'en') {
    return PROBE_TARGETS;
  }

  return PROBE_TARGETS.map((target) => {
    const override = ZH_PROBE_OVERRIDES[target.id];

    if (!override) {
      return target;
    }

    return {
      ...target,
      label: override.label,
      role: override.role,
      spacing: {
        ...target.spacing,
        toNext: override.toNext,
        rhythm: override.rhythm,
      },
      diagnostic: override.diagnostic,
    };
  });
}

export function getThemePresets(locale: Locale) {
  if (locale === 'en') {
    return THEME_PRESETS;
  }

  return THEME_PRESETS.map((preset) => {
    const override = ZH_THEME_OVERRIDES[preset.id];

    if (!override) {
      return preset;
    }

    return {
      ...preset,
      name: override.name,
      description: override.description,
      contrastBadges: preset.contrastBadges.map((badge, index) => ({
        ...badge,
        label: override.badgeLabels[index] ?? badge.label,
      })),
    };
  });
}

export function getMcpLoopSteps(locale: Locale) {
  if (locale === 'en') {
    return MCP_LOOP_STEPS;
  }

  return MCP_LOOP_STEPS.map((step) => {
    const override = ZH_MCP_OVERRIDES[step.id];

    if (!override) {
      return step;
    }

    return {
      ...step,
      label: override.label,
      summary: override.summary,
      verdictLabel: override.verdictLabel,
    };
  });
}

export function getMockCheckoutCopy(locale: Locale): MockCheckoutCopy {
  return MOCK_CHECKOUT_COPY[locale];
}
