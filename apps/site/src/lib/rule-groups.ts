import { getRuleItems, type RuleGroup, type RuleItem, type RuleSeverity } from '@/data/rules';
import type { Locale } from '@/i18n/locales';
import { toDocsPath } from '@/i18n/urls';

export interface RuleGroupSummary {
  readonly id: RuleGroup;
  readonly title: string;
  readonly severity: RuleSeverity;
  readonly description: string;
  readonly docsUrl: string;
  readonly rules: readonly RuleItem[];
}

interface RuleGroupMetadata {
  readonly id: RuleGroup;
  readonly severity: RuleSeverity;
  readonly title: Readonly<Record<Locale, string>>;
  readonly description: Readonly<Record<Locale, string>>;
}

const GROUP_METADATA: readonly RuleGroupMetadata[] = [
  {
    id: 'hard-defects',
    severity: 'veto',
    title: { en: 'Hard Defects', 'zh-cn': '硬性缺陷' },
    description: {
      en: 'Blocking layout and hit-testing failures that break usability immediately.',
      'zh-cn': '直接破坏页面可用性的阻断级布局与命中测试故障。',
    },
  },
  {
    id: 'visual-order',
    severity: 'warn',
    title: { en: 'Visual Order', 'zh-cn': '视觉秩序' },
    description: {
      en: 'Contrast, proportion, spacing rhythm, alignment, and hierarchy checks.',
      'zh-cn': '对比度、比例、间距节奏、对齐与视觉层级检查。',
    },
  },
  {
    id: 'interaction-craft',
    severity: 'warn',
    title: { en: 'Interaction Craft', 'zh-cn': '交互工艺' },
    description: {
      en: 'Target size, stacking contexts, state feedback, and accessible form labeling.',
      'zh-cn': '点击目标尺寸、层叠上下文、状态反馈与表单无障碍标签检查。',
    },
  },
  {
    id: 'design-drift',
    severity: 'warn',
    title: { en: 'Design Drift', 'zh-cn': '设计漂移' },
    description: {
      en: 'Color token, typography, radius scale, and forbidden pattern contract checks.',
      'zh-cn': '颜色 Token、字体排印、圆角阶梯与禁用视觉模式契约检查。',
    },
  },
  {
    id: 'slop',
    severity: 'warn',
    title: { en: 'Anti-Slop', 'zh-cn': '低质模板信号' },
    description: {
      en: 'Catches dead affordances, fake telemetry, eyebrow pill spam, and heavy decoration.',
      'zh-cn': '捕获无效交互、伪造遥测、眉标胶囊泛滥与过度装饰信号。',
    },
  },
];

export function getRuleGroups(locale: Locale = 'en'): readonly RuleGroupSummary[] {
  const items = getRuleItems(locale);

  return GROUP_METADATA.map((group) => ({
    id: group.id,
    severity: group.severity,
    title: group.title[locale],
    description: group.description[locale],
    docsUrl: toDocsPath(`rules/${group.id}`, locale),
    rules: items.filter((rule) => rule.group === group.id),
  }));
}
