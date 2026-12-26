import { INQUEST_SITE_DATA } from './site-data.ts';
import type { Locale } from '../i18n/locales.ts';

export type RuleGroup =
  | 'hard-defects'
  | 'visual-order'
  | 'interaction-craft'
  | 'design-drift'
  | 'slop';

export type RuleSeverity = 'veto' | 'warn';

type RuleScope = 'inquest-and-probe' | 'inquest-only' | 'probe-only';

interface RuleStandardRef {
  readonly source: 'W3C' | 'WCAG' | 'MDN' | 'WAI-ARIA';
  readonly code?: string;
  readonly title: string;
  readonly url: string;
}

export interface RuleItem {
  readonly id: string;
  readonly group: RuleGroup;
  readonly severity: RuleSeverity;
  readonly scope: RuleScope;
  readonly title: string;
  readonly summary: string;
  readonly standards: readonly RuleStandardRef[];
}

export const RULE_COPY: Readonly<
  Record<string, { readonly title: string; readonly summary: string }>
> = {
  'layout/horizontal-overflow': {
    title: 'Horizontal Overflow',
    summary: 'Flags content that extends past the viewport width and forces horizontal scrolling.',
  },
  'layout/silent-text-clipping': {
    title: 'Silent Text Clipping',
    summary: 'Catches text cut off inside clipping boxes without ellipsis or clamping cues.',
  },
  'layout/hit-test-occlusion': {
    title: 'Hit-Test Occlusion',
    summary:
      'Detects interactive controls covered by another layer that intercepts pointer clicks.',
  },
  'layout/element-collision': {
    title: 'Element Collision',
    summary:
      'Reports unintended overlap between sibling layout boxes and readable foreground content.',
  },
  'style/low-contrast': {
    title: 'Low Contrast',
    summary:
      'Measures foreground text against rendered backgrounds using WCAG contrast thresholds.',
  },
  'layout/distorted-image': {
    title: 'Distorted Image',
    summary: 'Spots rendered images whose box dimensions warp their natural aspect ratio.',
  },
  'style/palette-disorder': {
    title: 'Palette Disorder',
    summary: 'Surfaces fragmented near-duplicate colors that drift from a cohesive OKLCH palette.',
  },
  'layout/spacing-rhythm': {
    title: 'Spacing Rhythm',
    summary: 'Highlights inconsistent gaps and padding increments across sibling layout sections.',
  },
  'layout/micro-misalignment': {
    title: 'Micro Misalignment',
    summary: 'Flags subtle edge or baseline offsets between elements meant to share an axis.',
  },
  'style/weak-hierarchy': {
    title: 'Weak Hierarchy',
    summary: 'Warns when heading levels and body copy lack clear visual or semantic separation.',
  },
  'layout/small-touch-target': {
    title: 'Small Touch Target',
    summary: 'Identifies interactive controls smaller than WCAG minimum pointer target dimensions.',
  },
  'layout/stacking-z-index': {
    title: 'Stacking & z-index',
    summary:
      'Flags fragile stacking contexts and arbitrary z-index escalations that cause layering bugs.',
  },
  'interaction/missing-state-feedback': {
    title: 'Missing State Feedback',
    summary: 'Checks interactive elements for visible focus and hover feedback cues.',
  },
  'interaction/form-usability': {
    title: 'Form Usability',
    summary: 'Verifies form inputs carry programmatic labels and clear accessible names.',
  },
  'design-drift/color-token-bypass': {
    title: 'Color Token Bypass',
    summary:
      'Detects hard-coded colors that diverge from the bound DesignSpec or :root OKLCH tokens.',
  },
  'design-drift/typography-drift': {
    title: 'Typography Drift',
    summary: 'Flags font families that stray from the declared design token typography stack.',
  },
  'design-drift/radius-scale-drift': {
    title: 'Radius Scale Drift',
    summary: 'Catches border-radius values that fall outside the contracted corner-radius scale.',
  },
  'design-drift/forbidden-pattern': {
    title: 'Forbidden Pattern',
    summary: 'Reports visual effects explicitly disallowed by the bound DesignSpec contract.',
  },
  'slop/placeholder-or-dead-affordance': {
    title: 'Placeholder or Dead Affordance',
    summary: 'Flags empty anchors, stubbed click targets, and non-functional placeholder controls.',
  },
  'slop/fake-live-telemetry': {
    title: 'Fake Live Telemetry',
    summary:
      'Detects decorative pulsing dots and static status badges disguised as live telemetry.',
  },
  'slop/eyebrow-pill-spam': {
    title: 'Eyebrow Pill Spam',
    summary: 'Warns on repetitive uppercase pill labels stacked unnecessarily above headings.',
  },
  'slop/heavy-ai-decoration': {
    title: 'Heavy AI Decoration',
    summary:
      'Surfaces gratuitous backdrop blurs, glowing shadows, and broad transition-all animations.',
  },
};

const RULE_COPY_ZH: Readonly<Record<string, { readonly title: string; readonly summary: string }>> =
  {
    'layout/horizontal-overflow': {
      title: '横向溢出',
      summary: '标记超出视口宽度并触发横向滚动条的页面内容。',
    },
    'layout/silent-text-clipping': {
      title: '静默文本裁切',
      summary: '捕获在裁切容器内被无省略号、无折叠提示直接截断的文本。',
    },
    'layout/hit-test-occlusion': {
      title: '命中测试遮挡',
      summary: '检测被其他图层覆盖、导致指针点击被拦截的交互控件。',
    },
    'layout/element-collision': {
      title: '元素碰撞重叠',
      summary: '报告兄弟布局盒与可读前景内容之间的非预期重叠。',
    },
    'style/low-contrast': {
      title: '对比度不足',
      summary: '依据 WCAG 对比度阈值测量前景文本与实际渲染背景的对比度。',
    },
    'layout/distorted-image': {
      title: '图像比例失真',
      summary: '发现渲染尺寸扭曲原始宽高比的图像元素。',
    },
    'style/palette-disorder': {
      title: '色板失序',
      summary: '暴露偏离统一 OKLCH 色板、碎片化且近似重复的颜色。',
    },
    'layout/spacing-rhythm': {
      title: '间距节奏紊乱',
      summary: '指出兄弟布局区块间不一致的间距与内边距增量。',
    },
    'layout/micro-misalignment': {
      title: '细微未对齐',
      summary: '标记本应共享同一轴线元素之间的细微边缘或基线偏移。',
    },
    'style/weak-hierarchy': {
      title: '视觉层级薄弱',
      summary: '在标题级别与正文缺乏清晰视觉或语义区分时发出警告。',
    },
    'layout/small-touch-target': {
      title: '触控目标过小',
      summary: '识别小于 WCAG 最小指针目标尺寸的交互控件。',
    },
    'layout/stacking-z-index': {
      title: '层叠与 z-index',
      summary: '标记脆弱的层叠上下文以及引发遮挡隐患的随意 z-index 堆叠。',
    },
    'interaction/missing-state-feedback': {
      title: '缺少状态反馈',
      summary: '检查交互元素是否提供可见的焦点与悬停反馈提示。',
    },
    'interaction/form-usability': {
      title: '表单可用性',
      summary: '验证表单输入具备程序化标签关联与清晰的可访问名称。',
    },
    'design-drift/color-token-bypass': {
      title: '颜色 Token 绕过',
      summary: '检测偏离绑定 DesignSpec 或 :root OKLCH Token 的硬编码颜色。',
    },
    'design-drift/typography-drift': {
      title: '字体排印漂移',
      summary: '标记偏离设计 Token 声明字体栈的 font-family 配置。',
    },
    'design-drift/radius-scale-drift': {
      title: '圆角阶梯漂移',
      summary: '捕获超出约定圆角比例阶梯的 border-radius 取值。',
    },
    'design-drift/forbidden-pattern': {
      title: '禁用视觉模式',
      summary: '报告绑定 DesignSpec 契约明确禁止的视觉效果。',
    },
    'slop/placeholder-or-dead-affordance': {
      title: '占位或无效交互',
      summary: '标记空链接、桩点击目标与无实际功能的占位控件。',
    },
    'slop/fake-live-telemetry': {
      title: '伪造实时遥测',
      summary: '检测伪装成实时遥测状态的装饰性脉冲圆点与静态状态徽标。',
    },
    'slop/eyebrow-pill-spam': {
      title: '眉标胶囊泛滥',
      summary: '在标题上方堆叠不必要的大写胶囊标签时发出警告。',
    },
    'slop/heavy-ai-decoration': {
      title: '过度 AI 装饰',
      summary: '暴露滥用背景模糊、发光阴影与宽泛 transition-all 动画的元素。',
    },
  };

function buildRuleItems(
  copyMap: Readonly<Record<string, { readonly title: string; readonly summary: string }>>,
  mapLabel: string,
): readonly RuleItem[] {
  return INQUEST_SITE_DATA.rules.map((rule) => {
    const copy = copyMap[rule.id];

    if (!copy) {
      throw new Error(`Missing ${mapLabel} entry for rule "${rule.id}"`);
    }

    return {
      id: rule.id,
      group: rule.group as RuleGroup,
      severity: rule.defaultSeverity as RuleSeverity,
      scope: rule.scope as RuleScope,
      title: copy.title,
      summary: copy.summary,
      standards: rule.standards as readonly RuleStandardRef[],
    };
  });
}

export const RULE_ITEMS: readonly RuleItem[] = buildRuleItems(RULE_COPY, 'RULE_COPY');

const RULE_ITEMS_ZH: readonly RuleItem[] = buildRuleItems(RULE_COPY_ZH, 'RULE_COPY_ZH');

export function getRuleItems(locale: Locale = 'en'): readonly RuleItem[] {
  return locale === 'zh-cn' ? RULE_ITEMS_ZH : RULE_ITEMS;
}
