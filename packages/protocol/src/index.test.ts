import { describe, expect, it } from 'vite-plus/test';
import {
  AI_CRITIQUE_SCHEMA_VERSION,
  ALL_AI_PROVIDERS,
  ALL_PALETTE_ROLES,
  ALL_RULE_GROUPS,
  DEFAULT_MCP_BRIDGE_PORT,
  DESIGN_SPEC_SCHEMA_VERSION,
  DOSSIER_SCHEMA_VERSION,
  FORBIDDEN_PATTERN_IDS,
  INQUEST_OVERLAY_ATTR,
  INQUEST_THEME_PREVIEW_ATTR,
  KNOWN_RULE_IDS,
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_CAPABILITIES,
  MCP_ERROR_CODES,
  MCP_WS_CLOSE_AUTH_FAILED,
  MCP_WS_CLOSE_PAIRING_LOCKED,
  MCP_WS_CLOSE_PROTOCOL_MISMATCH,
  PROBE_SCHEMA_VERSION,
  REVIEW_NOTES_SCHEMA_VERSION,
  RULE_CATALOG,
  THEME_PATCH_SCHEMA_VERSION,
  VERDICT_SCHEMA_VERSION,
  createDisabledMcpBridgeStatus,
  createEmptyReviewNotesSummary,
  createEmptyVerdictSummary,
  createIdleAiCritiqueStatus,
  createIdlePageJudgeState,
  createIdleProbeState,
  createIdleThemePreviewState,
  createIdleToolbarState,
  formatDesignSpecForAgent,
  formatDossierForAgent,
  formatProbeForAgent,
  formatReviewNotesForAgent,
  getRuleCatalogEntry,
  isLocale,
  isRuleGroup,
} from './index.ts';
import type {
  AiConfigSummary,
  AiConnectionTestResult,
  AiCritiqueErrorCode,
  AiCritiqueResult,
  AiCritiqueStatus,
  AiProviderKind,
  ComponentFramework,
  ComponentSourceHint,
  ComputeBackend,
  CritiqueDimension,
  CritiqueImpact,
  CritiqueItem,
  DesignSpec,
  DesignSpecEntry,
  DesignSpecRef,
  DesignSpecRpcResult,
  DesignSpecSummary,
  DimensionAssessment,
  DimensionCritiqueSection,
  DossierCaptureFinding,
  DossierCapturePayload,
  ElementDistance,
  ElementProbe,
  ElementProbeRpcResult,
  ForbiddenPatternId,
  KnownRuleId,
  McpBridgeConnectionState,
  McpBridgeStatusSummary,
  McpCapability,
  McpCaptureViewportResult,
  McpErrorCode,
  McpPayloadVersion,
  McpResolvedTab,
  McpRpcError,
  McpRpcMethod,
  McpTabSummary,
  McpWireFrame,
  PageDossier,
  PageJudgeState,
  PaletteRole,
  PartialAiCritique,
  PartialThemePatchInput,
  ProbeState,
  ReviewNote,
  ReviewNoteStatus,
  ReviewNotesRpcResult,
  ReviewNotesSummary,
  RuleCatalogEntry,
  RuleGroup,
  RuleId,
  RuleScope,
  RuleStandardRef,
  RuleStandardSource,
  ThemePatch,
  ThemePatchSource,
  ThemePreviewRpcResult,
  ThemePreviewState,
  ThemeTrackSummary,
  ToolbarState,
  Verdict,
  VerdictDiff,
  VerdictDiffEntry,
} from './index.ts';

describe('@judexlabs/inquest-protocol', () => {
  it('exposes stable overlay attribute and schema version constants', () => {
    expect(INQUEST_OVERLAY_ATTR).toBe('data-inquest-overlay');
    expect(VERDICT_SCHEMA_VERSION).toBe(1);
  });

  it('validates supported locales and rejects unknown values', () => {
    expect(isLocale('en')).toBe(true);
    expect(isLocale('zh-CN')).toBe(true);
    expect(isLocale('fr')).toBe(false);
    expect(isLocale(null)).toBe(false);
  });

  it('creates zeroed verdict summaries', () => {
    expect(createEmptyVerdictSummary()).toEqual({ total: 0, vetoCount: 0, warnCount: 0 });
  });

  it('exposes probe schema version and idle probe state helper', () => {
    expect(PROBE_SCHEMA_VERSION).toBe(1);

    const idle: ProbeState = createIdleProbeState();

    expect(idle).toEqual({
      active: false,
      pinned: false,
      targetSelector: null,
    });
  });

  it('round-trips ElementProbe and ElementDistance via JSON', () => {
    const sampleColor = {
      raw: 'rgb(17, 24, 39)',
      hex: '#111827',
      oklch: 'oklch(0.21 0.034 264.66)',
      alpha: 1,
      transparent: false,
    };

    const sampleBg = {
      raw: 'rgb(255, 255, 255)',
      hex: '#ffffff',
      oklch: 'oklch(1 0 0)',
      alpha: 1,
      transparent: false,
    };

    const sampleRect = {
      top: 100,
      left: 40,
      width: 120,
      height: 36,
      right: 160,
      bottom: 136,
    };

    const probe: ElementProbe = {
      schemaVersion: PROBE_SCHEMA_VERSION,
      detail: 'full',
      timestamp: 1700000000000,
      durationMs: 4.2,
      identity: {
        tag: 'button',
        id: 'submit-btn',
        classes: ['btn', 'btn-primary'],
        selector: '#submit-btn',
        role: 'button',
        accessibleName: 'Submit',
        textPreview: 'Submit',
      },
      boxModel: {
        rect: sampleRect,
        contentRect: { top: 108, left: 52, width: 96, height: 20, right: 148, bottom: 128 },
        paddingRect: { top: 100, left: 40, width: 120, height: 36, right: 160, bottom: 136 },
        marginRect: { top: 96, left: 40, width: 120, height: 44, right: 160, bottom: 140 },
        margin: { top: 4, right: 0, bottom: 4, left: 0 },
        border: { top: 0, right: 0, bottom: 0, left: 0 },
        padding: { top: 8, right: 12, bottom: 8, left: 12 },
        boxSizing: 'border-box',
        scrollWidth: 120,
        scrollHeight: 36,
        clientWidth: 120,
        clientHeight: 36,
      },
      layout: {
        display: 'inline-flex',
        position: 'relative',
        zIndex: '2',
        createsStackingContext: true,
        stackingReason: 'position: relative with z-index: 2',
        overflowX: 'visible',
        overflowY: 'visible',
        flex: {
          direction: 'row',
          wrap: 'nowrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '8px',
        },
        flexItem: {
          flexGrow: '0',
          flexShrink: '1',
          flexBasis: 'auto',
          alignSelf: 'auto',
        },
      },
      typography: {
        fontFamily: 'Inter, sans-serif',
        activeFont: 'Inter',
        fontSize: '14px',
        fontSizePx: 14,
        lineHeight: '20px',
        lineHeightPx: 20,
        fontWeight: '600',
        letterSpacing: '0px',
        textAlign: 'center',
        color: sampleColor,
        hasVisibleText: true,
        contrast: {
          ratio: 17.7,
          foreground: sampleColor,
          effectiveBackground: sampleBg,
          isLargeText: false,
          aaPass: true,
          aaaPass: true,
          uncertainBackground: false,
        },
      },
      surface: {
        backgroundColor: sampleBg,
        backgroundImage: 'none',
        border: '0px none rgb(17, 24, 39)',
        borderRadius: '6px',
        boxShadow: 'none',
        opacity: 1,
        backdropFilter: 'none',
        transform: 'none',
        cursor: 'pointer',
      },
      diagnostics: [
        {
          id: 'diag-1',
          ruleId: 'layout/small-touch-target',
          category: 'layout',
          severity: 'warn',
          selector: '#submit-btn',
          elementTag: 'button',
          message: 'Interactive target is smaller than 44x44 CSS px.',
          evidence: { width: 120, height: 36 },
          rect: sampleRect,
        },
      ],
      ancestors: [
        {
          label: 'form#checkout',
          tag: 'form',
          id: 'checkout',
          classes: [],
          selector: 'form#checkout',
        },
      ],
      children: [
        {
          label: 'span.label',
          tag: 'span',
          id: null,
          classes: ['label'],
          selector: '#submit-btn > span.label',
        },
      ],
      authored: {
        rules: [
          {
            selector: 'inline',
            source: 'inline',
            declarations: [{ property: 'color', value: 'var(--fg)', important: false }],
          },
          {
            selector: '.btn',
            source: 'same-origin-sheet',
            media: '(min-width: 640px)',
            declarations: [{ property: 'padding', value: '8px 12px', important: true }],
          },
        ],
        customPropertiesUsed: ['--fg'],
        skippedCrossOriginSheets: 1,
      },
    };

    const distance: ElementDistance = {
      fromSelector: '#submit-btn',
      toSelector: '#cancel-btn',
      fromRect: sampleRect,
      toRect: { top: 100, left: 184, width: 100, height: 36, right: 284, bottom: 136 },
      relation: 'disjoint',
      guides: [
        {
          axis: 'x',
          x1: 160,
          y1: 118,
          x2: 184,
          y2: 118,
          distancePx: 24,
          label: '24px',
          kind: 'gap',
        },
      ],
      extensions: [{ x1: 160, y1: 100, x2: 184, y2: 100 }],
    };

    expect(JSON.parse(JSON.stringify(probe))).toEqual(probe);
    expect(JSON.parse(JSON.stringify(distance))).toEqual(distance);
  });

  it('supports new single-element rule IDs', () => {
    const newRules = [
      'style/low-contrast',
      'layout/small-touch-target',
      'layout/distorted-image',
      'layout/stacking-z-index',
    ] as const satisfies readonly RuleId[];

    expect(newRules).toHaveLength(4);
  });

  it('exposes RULE_CATALOG covering all 22 KNOWN_RULE_IDS across 5 groups with valid scopes, standards, and lookup helper', () => {
    const validGroups: readonly RuleGroup[] = [
      'hard-defects',
      'visual-order',
      'interaction-craft',
      'design-drift',
      'slop',
    ];

    const validScopes: readonly RuleScope[] = ['inquest-and-probe', 'inquest-only', 'probe-only'];
    const validSources: readonly RuleStandardSource[] = ['W3C', 'WCAG', 'MDN', 'WAI-ARIA'];

    expect(ALL_RULE_GROUPS).toEqual(validGroups);
    expect(KNOWN_RULE_IDS).toHaveLength(22);
    expect(RULE_CATALOG).toHaveLength(22);
    expect(RULE_CATALOG.map((entry: RuleCatalogEntry) => entry.id)).toEqual([...KNOWN_RULE_IDS]);

    expect(
      RULE_CATALOG.every(
        (entry) =>
          validGroups.includes(entry.group) &&
          validScopes.includes(entry.scope) &&
          entry.standards.length > 0 &&
          entry.standards.every(
            (ref: RuleStandardRef) =>
              validSources.includes(ref.source) &&
              ref.title.length > 0 &&
              ref.url.startsWith('https://'),
          ),
      ),
    ).toBe(true);

    const expectedSpecMatrix: Record<
      KnownRuleId,
      { group: RuleGroup; defaultSeverity: 'veto' | 'warn'; scope: RuleScope }
    > = {
      'layout/horizontal-overflow': {
        group: 'hard-defects',
        defaultSeverity: 'veto',
        scope: 'inquest-and-probe',
      },
      'layout/silent-text-clipping': {
        group: 'hard-defects',
        defaultSeverity: 'veto',
        scope: 'inquest-and-probe',
      },
      'layout/hit-test-occlusion': {
        group: 'hard-defects',
        defaultSeverity: 'veto',
        scope: 'inquest-and-probe',
      },
      'layout/element-collision': {
        group: 'hard-defects',
        defaultSeverity: 'veto',
        scope: 'inquest-and-probe',
      },
      'style/low-contrast': {
        group: 'visual-order',
        defaultSeverity: 'warn',
        scope: 'inquest-and-probe',
      },
      'layout/distorted-image': {
        group: 'visual-order',
        defaultSeverity: 'warn',
        scope: 'inquest-and-probe',
      },
      'style/palette-disorder': {
        group: 'visual-order',
        defaultSeverity: 'warn',
        scope: 'inquest-only',
      },
      'layout/spacing-rhythm': {
        group: 'visual-order',
        defaultSeverity: 'warn',
        scope: 'inquest-only',
      },
      'layout/micro-misalignment': {
        group: 'visual-order',
        defaultSeverity: 'warn',
        scope: 'inquest-only',
      },
      'style/weak-hierarchy': {
        group: 'visual-order',
        defaultSeverity: 'warn',
        scope: 'inquest-only',
      },
      'layout/small-touch-target': {
        group: 'interaction-craft',
        defaultSeverity: 'warn',
        scope: 'inquest-and-probe',
      },
      'layout/stacking-z-index': {
        group: 'interaction-craft',
        defaultSeverity: 'warn',
        scope: 'inquest-and-probe',
      },
      'interaction/missing-state-feedback': {
        group: 'interaction-craft',
        defaultSeverity: 'warn',
        scope: 'inquest-and-probe',
      },
      'interaction/form-usability': {
        group: 'interaction-craft',
        defaultSeverity: 'warn',
        scope: 'inquest-and-probe',
      },
      'design-drift/color-token-bypass': {
        group: 'design-drift',
        defaultSeverity: 'warn',
        scope: 'inquest-and-probe',
      },
      'design-drift/typography-drift': {
        group: 'design-drift',
        defaultSeverity: 'warn',
        scope: 'inquest-and-probe',
      },
      'design-drift/radius-scale-drift': {
        group: 'design-drift',
        defaultSeverity: 'warn',
        scope: 'inquest-only',
      },
      'design-drift/forbidden-pattern': {
        group: 'design-drift',
        defaultSeverity: 'warn',
        scope: 'inquest-only',
      },
      'slop/placeholder-or-dead-affordance': {
        group: 'slop',
        defaultSeverity: 'warn',
        scope: 'inquest-and-probe',
      },
      'slop/fake-live-telemetry': {
        group: 'slop',
        defaultSeverity: 'warn',
        scope: 'inquest-and-probe',
      },
      'slop/eyebrow-pill-spam': {
        group: 'slop',
        defaultSeverity: 'warn',
        scope: 'inquest-only',
      },
      'slop/heavy-ai-decoration': {
        group: 'slop',
        defaultSeverity: 'warn',
        scope: 'inquest-and-probe',
      },
    };

    for (const ruleId of KNOWN_RULE_IDS) {
      const entry = getRuleCatalogEntry(ruleId);

      expect(entry).toBeDefined();
      expect(entry?.group).toBe(expectedSpecMatrix[ruleId].group);
      expect(entry?.defaultSeverity).toBe(expectedSpecMatrix[ruleId].defaultSeverity);
      expect(entry?.scope).toBe(expectedSpecMatrix[ruleId].scope);
    }

    const contrastEntry = getRuleCatalogEntry('style/low-contrast');

    expect(
      contrastEntry?.standards.some((ref) =>
        ref.url.startsWith('https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html'),
      ),
    ).toBe(true);

    expect(getRuleCatalogEntry('unknown')).toBeUndefined();
  });

  it('validates RuleGroup values via isRuleGroup', () => {
    expect(isRuleGroup('hard-defects')).toBe(true);
    expect(isRuleGroup('visual-order')).toBe(true);
    expect(isRuleGroup('interaction-craft')).toBe(true);
    expect(isRuleGroup('design-drift')).toBe(true);
    expect(isRuleGroup('slop')).toBe(true);
    expect(isRuleGroup('other')).toBe(false);
    expect(isRuleGroup(null)).toBe(false);
    expect(isRuleGroup(42)).toBe(false);
  });

  it('exposes DOSSIER_SCHEMA_VERSION, initializes idle dossier to null, and round-trips PageDossier and FOCUS_SELECTOR messages', () => {
    expect(DOSSIER_SCHEMA_VERSION).toBe(1);
    expect(createIdlePageJudgeState().dossier).toBeNull();

    const sampleDossier: PageDossier = {
      schemaVersion: DOSSIER_SCHEMA_VERSION,
      timestamp: 1700000000000,
      durationMs: 12.5,
      meta: {
        url: 'https://example.com/dashboard',
        title: 'Dashboard',
        lang: 'en',
        viewport: {
          width: 1280,
          height: 800,
          scrollX: 0,
          scrollY: 0,
          devicePixelRatio: 2,
        },
        documentHeight: 1600,
        techStack: [
          {
            id: 'react',
            name: 'React',
            category: 'framework',
            evidence: ['__REACT_DEVTOOLS_GLOBAL_HOOK__'],
          },
        ],
      },
      contentCues: {
        h1Text: 'Overview',
        navItems: ['Overview', 'Billing'],
        primaryHeadings: ['Overview', 'Recent Activity'],
        textExcerpt: 'Account overview and billing summary.',
      },
      palette: {
        mode: 'light',
        roles: [
          {
            role: 'canvas',
            hex: '#ffffff',
            oklch: 'oklch(1 0 0)',
            areaRatio: 0.72,
            sampleCount: 12,
          },
        ],
        rootColorTokens: [
          {
            name: '--background',
            rawValue: '#ffffff',
            resolvedHex: '#ffffff',
            inferredRole: 'canvas',
          },
        ],
        distinctNeutralCount: 2,
        distinctAccentCount: 1,
      },
      typography: {
        bodyFont: 'Inter',
        bodySizePx: 14,
        headingFont: 'Inter',
        levels: [{ tag: 'h1', sizePx: 28, weight: 700, lineHeightPx: 36, count: 1 }],
      },
      regions: [
        {
          refId: 'region-1',
          selector: 'main',
          landmark: 'main',
          rect: { top: 64, left: 0, width: 1280, height: 736, right: 1280, bottom: 800 },
          areaRatio: 0.92,
          visualWeight: 0.85,
          headingText: 'Overview',
          interactiveCount: 4,
        },
      ],
      interactionPatterns: {
        forms: [
          {
            refId: 'form-1',
            selector: 'form#create-item',
            placement: 'inline-main',
            fieldCount: 3,
            fieldTypes: ['text', 'select'],
            submitLabel: 'Save',
            inferredIntent: 'create-or-edit',
            hasSurroundingListOrTable: true,
            areaRatio: 0.18,
          },
        ],
        tables: [
          {
            refId: 'table-1',
            selector: 'table.invoices',
            columnCount: 4,
            rowCount: 10,
            headerLabels: ['ID', 'Amount', 'Status', 'Actions'],
            avgCellChars: 12,
            hasRichMediaCell: false,
            hasActionColumn: true,
            hasSortOrFilterCue: true,
          },
        ],
        lists: [
          {
            refId: 'list-1',
            selector: 'ul.cards',
            layout: 'card-grid',
            itemCount: 4,
            avgFieldsPerItem: 3,
            hasMedia: false,
            hasNumericColumns: false,
          },
        ],
        dialogCount: 1,
        openDialogCount: 0,
        primaryCtas: [
          {
            refId: 'cta-1',
            selector: 'button#new-invoice',
            label: 'New Invoice',
            visualStyle: 'solid-accent',
            aboveFold: true,
            regionRefId: 'region-1',
          },
        ],
      },
      deterministicSummary: {
        vetoCount: 0,
        warnCount: 1,
        countsByRule: { 'style/low-contrast': 1 },
      },
    };

    expect(JSON.parse(JSON.stringify(sampleDossier))).toEqual(sampleDossier);
  });

  it('creates idle toolbar and page judge state defaults', () => {
    const idleToolbar: ToolbarState = createIdleToolbarState();
    const idlePage: PageJudgeState = createIdlePageJudgeState();

    expect(idleToolbar).toEqual({ visible: false, collapsed: false });

    expect(idlePage).toEqual({
      probe: createIdleProbeState(),
      verdict: null,
      dossier: null,
      overlayActive: false,
      toolbar: { visible: false, collapsed: false },
      themePreview: createIdleThemePreviewState(),
      aiCritique: null,
      aiStatus: createIdleAiCritiqueStatus(),
      designSpecSummary: null,
      reviewNotesSummary: createEmptyReviewNotesSummary(),
      seoGeoSummary: null,
    });
  });

  it('exposes theme preview constants, palette roles, idle state, and round-trips ThemePatch and ThemePreviewState', () => {
    expect(INQUEST_THEME_PREVIEW_ATTR).toBe('data-inquest-theme-preview');
    expect(THEME_PATCH_SCHEMA_VERSION).toBe(1);

    expect(ALL_PALETTE_ROLES).toEqual([
      'canvas',
      'surface',
      'surfaceSubtle',
      'textPrimary',
      'textMuted',
      'border',
      'accent',
      'accentText',
    ]);

    const idlePreview = createIdleThemePreviewState();

    expect(idlePreview).toEqual({
      active: false,
      comparingOriginal: false,
      activePatch: null,
      availablePatches: [],
    });

    expect(createIdlePageJudgeState().themePreview).toEqual(idlePreview);

    const source: ThemePatchSource = 'local-fix';

    const roles: Record<PaletteRole, string> = {
      canvas: '#0f172a',
      surface: '#1e293b',
      surfaceSubtle: '#334155',
      textPrimary: '#f8fafc',
      textMuted: '#cbd5e1',
      border: '#475569',
      accent: '#38bdf8',
      accentText: '#0f172a',
    };

    const samplePatch: ThemePatch = {
      schemaVersion: THEME_PATCH_SCHEMA_VERSION,
      id: 'patch-high-contrast-dark',
      name: 'High Contrast Dark',
      source,
      targetMode: 'dark',
      rationale: 'Improves muted text and accent button contrast on dark surfaces.',
      roles,
      tokenOverrides: {
        '--background': '#0f172a',
        '--foreground': '#f8fafc',
      },
      wcagAdjusted: true,
      wcagNotes: ['Adjusted textMuted to meet 4.5:1 AA contrast against surface.'],
    };

    const trackSummary: ThemeTrackSummary = {
      matchedRootTokens: 2,
      mappedFallbackElements: 14,
    };

    const samplePreviewState: ThemePreviewState = {
      active: true,
      comparingOriginal: false,
      activePatch: samplePatch,
      availablePatches: [samplePatch],
      trackSummary,
    };

    expect(JSON.parse(JSON.stringify(samplePatch))).toEqual(samplePatch);
    expect(JSON.parse(JSON.stringify(samplePreviewState))).toEqual(samplePreviewState);
  });

  it('initializes idle themePreview.active to false', () => {
    const idlePage = createIdlePageJudgeState();

    expect(idlePage.themePreview.active).toBe(false);
  });

  it('exposes Stage 3 AI critique constants, idle helpers, and round-trips AiCritiqueResult', () => {
    expect(AI_CRITIQUE_SCHEMA_VERSION).toBe(1);
    expect(ALL_AI_PROVIDERS).toEqual(['openai-compatible']);

    const provider: AiProviderKind = 'openai-compatible';
    const idleStatus: AiCritiqueStatus = createIdleAiCritiqueStatus();

    expect(idleStatus).toEqual({ state: 'idle' });

    const idlePage = createIdlePageJudgeState();

    expect(idlePage.aiCritique).toBeNull();
    expect(idlePage.aiStatus).toEqual({ state: 'idle' });

    const dimension: CritiqueDimension = 'hierarchy';
    const assessment: DimensionAssessment = 'needs-improvement';
    const impact: CritiqueImpact = 'high';
    const errorCode: AiCritiqueErrorCode = 'NETWORK_ERROR';

    const item: CritiqueItem = {
      id: 'critique-1',
      dimension,
      impact,
      pattern: 'dense-table-with-inline-form',
      title: 'Separate creation form from dense table',
      rationale: 'Inline form above the fold pushes primary table rows down.',
      suggestion: 'Move the form into a slide-over drawer triggered by the primary CTA.',
      anchorSelector: '#create-order-form',
      anchorValid: true,
      evidenceRefs: ['form-1', 'table-1'],
    };

    const layoutSection: DimensionCritiqueSection = {
      assessment,
      summary: 'Primary table competes with inline form.',
      items: [item],
    };

    const recommendedTheme: ThemePatch = {
      schemaVersion: THEME_PATCH_SCHEMA_VERSION,
      id: 'ai-crisp-slate',
      name: 'Crisp Slate',
      source: 'ai-recommended',
      targetMode: 'light',
      rationale: 'Increases table header contrast and calms secondary borders.',
      roles: {
        canvas: '#f8fafc',
        surface: '#ffffff',
        surfaceSubtle: '#f1f5f9',
        textPrimary: '#0f172a',
        textMuted: '#475569',
        border: '#cbd5e1',
        accent: '#1d4ed8',
        accentText: '#ffffff',
      },
      wcagAdjusted: true,
      wcagNotes: ['Darkened textMuted for AA contrast.'],
    };

    const sampleCritique: AiCritiqueResult = {
      schemaVersion: AI_CRITIQUE_SCHEMA_VERSION,
      timestamp: 1700000000000,
      durationMs: 1450,
      locale: 'en',
      provider,
      model: 'gpt-4o-mini',
      usedScreenshot: true,
      scenario: {
        pageType: 'Orders Admin Dashboard',
        inferredAudience: 'Operations staff managing fulfillment',
        visualTone: 'Utilitarian light enterprise UI',
      },
      color: {
        assessment: 'good',
        summary: 'Consistent neutral canvas with clear primary accent.',
        items: [],
        recommendedThemes: [recommendedTheme],
      },
      layout: layoutSection,
      interaction: {
        assessment: 'needs-improvement',
        summary: 'Row actions lack clear visual grouping.',
        items: [
          {
            id: 'critique-2',
            dimension: 'interaction',
            impact: 'medium',
            title: 'Consolidate row actions',
            rationale: 'Standalone Edit buttons repeat across every row.',
            suggestion: 'Use a compact action menu or hover-revealed icon button.',
            anchorSelector: '#orders-table',
            anchorValid: false,
          },
        ],
      },
    };

    const partial: PartialAiCritique = {
      scenario: { pageType: 'Orders Admin Dashboard' },
      color: { assessment: 'good', recommendedThemes: [recommendedTheme] },
    };

    const runningStatus: AiCritiqueStatus = {
      state: 'running',
      startedAt: 1700000000000,
      model: 'gpt-4o-mini',
      provider,
    };

    const streamingStatus: AiCritiqueStatus = {
      state: 'streaming',
      startedAt: 1700000000000,
      model: 'gpt-4o-mini',
      provider,
      partial,
    };

    const errorStatus: AiCritiqueStatus = {
      state: 'error',
      code: errorCode,
      message: 'Request failed.',
    };

    const configSummary: AiConfigSummary = {
      configured: true,
      enabled: true,
      provider,
      model: 'gpt-4o-mini',
      endpointHost: 'api.openai.com',
      includeScreenshot: true,
    };

    const captureFinding: DossierCaptureFinding = {
      ruleId: 'style/low-contrast',
      severity: 'warn',
      selector: '#orders-table',
      message: 'Low contrast.',
    };

    const minimalDossier: PageDossier = {
      schemaVersion: DOSSIER_SCHEMA_VERSION,
      timestamp: 1700000000000,
      durationMs: 5,
      meta: {
        url: 'https://example.com/orders',
        title: 'Orders',
        lang: 'en',
        viewport: {
          width: 1280,
          height: 800,
          scrollX: 0,
          scrollY: 0,
          devicePixelRatio: 1,
        },
        documentHeight: 800,
      },
      contentCues: {
        navItems: [],
        primaryHeadings: [],
        textExcerpt: '',
      },
      palette: {
        mode: 'light',
        roles: [],
        rootColorTokens: [],
        distinctNeutralCount: 1,
        distinctAccentCount: 1,
      },
      typography: {
        bodyFont: 'Inter',
        bodySizePx: 14,
        headingFont: 'Inter',
        levels: [],
      },
      regions: [],
      interactionPatterns: {
        forms: [],
        tables: [],
        lists: [],
        dialogCount: 0,
        openDialogCount: 0,
        primaryCtas: [],
      },
    };

    const capturePayload: DossierCapturePayload = {
      routeKey: 'https://example.com/orders',
      url: 'https://example.com/orders',
      dossier: minimalDossier,
      findings: [captureFinding],
    };

    const connectionResult: AiConnectionTestResult = {
      latencyMs: 120,
      provider,
      model: 'gpt-4o-mini',
    };

    expect(JSON.parse(JSON.stringify(sampleCritique))).toEqual(sampleCritique);
    expect(JSON.parse(JSON.stringify(runningStatus))).toEqual(runningStatus);
    expect(JSON.parse(JSON.stringify(streamingStatus))).toEqual(streamingStatus);
    expect(JSON.parse(JSON.stringify(errorStatus))).toEqual(errorStatus);
    expect(JSON.parse(JSON.stringify(configSummary))).toEqual(configSummary);
    expect(JSON.parse(JSON.stringify(capturePayload))).toEqual(capturePayload);
    expect(JSON.parse(JSON.stringify(connectionResult))).toEqual(connectionResult);
  });

  it('exposes MCP bridge constants, status helper, wire frames, payload types, and mcp-agent theme source', () => {
    expect(MCP_BRIDGE_PROTOCOL_VERSION).toBe(2);
    expect(DEFAULT_MCP_BRIDGE_PORT).toBe(17395);
    expect(MCP_WS_CLOSE_AUTH_FAILED).toBe(4001);
    expect(MCP_WS_CLOSE_PAIRING_LOCKED).toBe(4002);
    expect(MCP_WS_CLOSE_PROTOCOL_MISMATCH).toBe(4003);

    const disabledStatus: McpBridgeStatusSummary = createDisabledMcpBridgeStatus();
    const expectedState: McpBridgeConnectionState = 'disabled';

    expect(disabledStatus).toEqual({
      enabled: false,
      state: expectedState,
      port: 17395,
      paired: false,
      allowedOrigins: [],
    });

    expect('hasToken' in disabledStatus).toBe(false);
    expect('token' in disabledStatus).toBe(false);
    expect(createDisabledMcpBridgeStatus(18400).port).toBe(18400);

    const states: McpBridgeConnectionState[] = [
      'disabled',
      'disconnected',
      'connecting',
      'pairing',
      'connected',
      'auth_error',
      'pairing_locked',
    ];

    expect(states).toHaveLength(7);

    const mcpSource: ThemePatchSource = 'mcp-agent';

    expect(mcpSource).toBe('mcp-agent');

    const errorCode: McpErrorCode = 'ORIGIN_NOT_ALLOWED';
    const lockedError: McpErrorCode = 'PAIRING_LOCKED';

    expect(lockedError).toBe('PAIRING_LOCKED');

    const method: McpRpcMethod = 'preview_theme';

    const rpcError: McpRpcError = {
      code: errorCode,
      message: 'Origin is not allowlisted.',
      details: { origin: 'https://example.com' },
    };

    const authFrame: McpWireFrame = {
      type: 'auth',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: 'secret-token',
      role: 'extension',
      clientVersion: '0.1.0',
    };

    const authOkFrame: McpWireFrame = {
      type: 'auth_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      hubId: 'hub-1',
      extensionConnected: true,
    };

    const authErrorFrame: McpWireFrame = {
      type: 'auth_error',
      code: 'AUTH_FAILED',
      message: 'Invalid token',
    };

    const pairFrame: McpWireFrame = {
      type: 'pair',
      protocolVersion: 2,
      clientVersion: '0.2.0',
    };

    const pairOkFrame: McpWireFrame = {
      type: 'pair_ok',
      protocolVersion: 2,
      token: 'tok',
      hubId: 'hub-1',
      extensionConnected: true,
    };

    const pairErrorFrame: McpWireFrame = {
      type: 'pair_error',
      code: 'PAIRING_LOCKED',
      message: 'Locked',
    };

    const unpairFrame: McpWireFrame = { type: 'unpair' };
    const unpairOkFrame: McpWireFrame = { type: 'unpair_ok' };

    const pingFrame: McpWireFrame = {
      type: 'ping',
      ts: 1700000000000,
    };

    const pongFrame: McpWireFrame = {
      type: 'pong',
      ts: 1700000000000,
    };

    const requestFrame: McpWireFrame = {
      type: 'request',
      requestId: 'req-1',
      method,
      params: { tabId: 42 },
      timeoutMs: 15000,
    };

    const okResponseFrame: McpWireFrame = {
      type: 'response',
      requestId: 'req-1',
      ok: true,
      data: { active: true },
    };

    const errorResponseFrame: McpWireFrame = {
      type: 'response',
      requestId: 'req-1',
      ok: false,
      error: rpcError,
    };

    expect(JSON.parse(JSON.stringify(authFrame))).toEqual(authFrame);
    expect(JSON.parse(JSON.stringify(authOkFrame))).toEqual(authOkFrame);
    expect(JSON.parse(JSON.stringify(authErrorFrame))).toEqual(authErrorFrame);
    expect(JSON.parse(JSON.stringify(pairFrame))).toEqual(pairFrame);
    expect(JSON.parse(JSON.stringify(pairOkFrame))).toEqual(pairOkFrame);
    expect(JSON.parse(JSON.stringify(pairErrorFrame))).toEqual(pairErrorFrame);
    expect(JSON.parse(JSON.stringify(unpairFrame))).toEqual(unpairFrame);
    expect(JSON.parse(JSON.stringify(unpairOkFrame))).toEqual(unpairOkFrame);
    expect(JSON.parse(JSON.stringify(pingFrame))).toEqual(pingFrame);
    expect(JSON.parse(JSON.stringify(pongFrame))).toEqual(pongFrame);
    expect(JSON.parse(JSON.stringify(requestFrame))).toEqual(requestFrame);
    expect(JSON.parse(JSON.stringify(okResponseFrame))).toEqual(okResponseFrame);
    expect(JSON.parse(JSON.stringify(errorResponseFrame))).toEqual(errorResponseFrame);

    const payloadVersion: McpPayloadVersion = 1;
    const computeBackend: ComputeBackend = 'ts';
    const designSpecRef: DesignSpecRef = { source: 'design-md', path: 'DESIGN.md', tokenCount: 8 };

    expect(payloadVersion).toBe(1);
    expect(computeBackend).toBe('ts');
    expect(designSpecRef.source).toBe('design-md');

    const tabSummary: McpTabSummary = {
      tabId: 42,
      windowId: 1,
      url: 'http://localhost:5173/',
      title: 'Local App',
      active: true,
      origin: 'http://localhost:5173',
      source: 'localhost',
    };

    const resolvedTab: McpResolvedTab = {
      tabId: 42,
      url: 'http://localhost:5173/',
      title: 'Local App',
      active: true,
    };

    const partialThemeInput: PartialThemePatchInput = {
      name: 'Agent Contrast Tune',
      targetMode: 'dark',
      rationale: 'Improves surface separation.',
      roles: {
        canvas: '#0b1020',
        accent: '#60a5fa',
      },
      tokenOverrides: {
        '--bg': '#0b1020',
      },
    };

    const themePreviewResult: ThemePreviewRpcResult = {
      state: createIdleThemePreviewState(),
      css: ':root { --bg: #0b1020; }',
    };

    const captureResult: McpCaptureViewportResult = {
      imageBase64: 'ZmFrZS1qcGVn',
      mimeType: 'image/jpeg',
      viewport: {
        width: 1280,
        height: 800,
        scrollX: 0,
        scrollY: 0,
        devicePixelRatio: 1,
      },
      includeOverlays: false,
      resolvedTab,
    };

    const probeRpcCheck: ElementProbeRpcResult | null = null;

    expect(probeRpcCheck).toBeNull();
    expect(JSON.parse(JSON.stringify(tabSummary))).toEqual(tabSummary);
    expect(JSON.parse(JSON.stringify(partialThemeInput))).toEqual(partialThemeInput);
    expect(JSON.parse(JSON.stringify(themePreviewResult))).toEqual(themePreviewResult);
    expect(JSON.parse(JSON.stringify(captureResult))).toEqual(captureResult);
  });

  it('exposes design-spec, review-notes, source-hint, verdict-diff, capabilities, and formatter contracts', () => {
    expect(MCP_BRIDGE_PROTOCOL_VERSION).toBe(2);

    expect(MCP_CAPABILITIES).toEqual([
      'design-spec',
      'review-notes',
      'verdict-diff',
      'shadow-dom',
      'seo-geo',
    ]);

    expect(DESIGN_SPEC_SCHEMA_VERSION).toBe(1);
    expect(REVIEW_NOTES_SCHEMA_VERSION).toBe(1);

    expect(FORBIDDEN_PATTERN_IDS).toEqual([
      'gradient-text',
      'heavy-backdrop-blur',
      'native-select',
      'three-col-icon-cards',
      'inline-hardcoded-style',
      'drop-shadow-glow',
    ]);

    const cap: McpCapability = 'design-spec';
    const forbiddenId: ForbiddenPatternId = 'native-select';
    const framework: ComponentFramework = 'react';
    const noteStatus: ReviewNoteStatus = 'open';

    const rpcMethods: readonly McpRpcMethod[] = [
      'get_design_spec',
      'set_design_spec',
      'get_review_notes',
      'resolve_review_notes',
    ];

    expect(cap).toBe('design-spec');
    expect(forbiddenId).toBe('native-select');
    expect(rpcMethods).toHaveLength(4);

    const authWithCaps: McpWireFrame = {
      type: 'auth',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: 'tok',
      role: 'extension',
      capabilities: [...MCP_CAPABILITIES],
    };

    const authOkWithCaps: McpWireFrame = {
      type: 'auth_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      hubId: 'hub-1',
      extensionConnected: true,
      capabilities: [...MCP_CAPABILITIES],
    };

    const pairWithCaps: McpWireFrame = {
      type: 'pair',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      capabilities: [...MCP_CAPABILITIES],
    };

    const pairOkWithCaps: McpWireFrame = {
      type: 'pair_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: 'tok',
      hubId: 'hub-1',
      extensionConnected: true,
      capabilities: [...MCP_CAPABILITIES],
    };

    expect(authWithCaps.capabilities).toEqual([...MCP_CAPABILITIES]);
    expect(authOkWithCaps.capabilities).toEqual([...MCP_CAPABILITIES]);
    expect(pairWithCaps.capabilities).toEqual([...MCP_CAPABILITIES]);
    expect(pairOkWithCaps.capabilities).toEqual([...MCP_CAPABILITIES]);

    const sourceHint: ComponentSourceHint = {
      framework,
      componentName: 'PricingCard',
      componentChain: ['PricingCard', 'PricingSection'],
      filePath: 'src/components/PricingCard.tsx',
      line: 42,
      column: 6,
      sourceConfidence: 'exact',
    };

    const spec: DesignSpec = {
      schemaVersion: DESIGN_SPEC_SCHEMA_VERSION,
      name: 'Inquest Docs',
      source: 'design-md',
      path: 'DESIGN.md',
      colors: {
        allowed: ['#faf9f6', '#0f1013'],
        light: ['#faf9f6'],
        dark: ['#0f1013'],
        oklchTolerance: 0.045,
      },
      typography: {
        allowedFonts: ['inter', 'jetbrains mono'],
        allowedSizesPx: [14, 16, 24],
        bodySizeRangePx: { min: 14, max: 16 },
      },
      radii: {
        allowedPx: [4, 8],
      },
      forbidden: ['gradient-text', 'native-select'],
      notes: ['Keep neutral surfaces calm.'],
    };

    const baselineRef: DesignSpecRef = { source: 'page-baseline', tokenCount: 6 };
    const manualRef: DesignSpecRef = { source: 'manual-json', tokenCount: 4 };

    expect(baselineRef.source).toBe('page-baseline');
    expect(manualRef.source).toBe('manual-json');

    const specSummary: DesignSpecSummary = {
      origin: 'http://localhost:4321',
      name: 'Inquest Docs',
      source: 'design-md',
      path: 'DESIGN.md',
      tokenCount: 6,
      forbiddenCount: 2,
      updatedAt: 1700000000000,
    };

    const specEntry: DesignSpecEntry = {
      origin: 'http://localhost:4321',
      spec,
      summary: specSummary,
      updatedAt: 1700000000000,
    };

    const specRpcResult: DesignSpecRpcResult = {
      origin: 'http://localhost:4321',
      spec,
      summary: specSummary,
      warnings: [],
    };

    expect(specEntry.origin).toBe('http://localhost:4321');
    expect(specRpcResult.spec?.name).toBe('Inquest Docs');

    const emptyNotesSummary: ReviewNotesSummary = createEmptyReviewNotesSummary();

    expect(emptyNotesSummary).toEqual({ total: 0, openCount: 0, resolvedCount: 0 });

    const noteRect = { top: 10, left: 20, width: 120, height: 36, right: 140, bottom: 46 };

    const reviewNote: ReviewNote = {
      id: 'rn-1',
      index: 1,
      status: noteStatus,
      routeKey: 'http://localhost:4321/pricing',
      selector: 'section.pricing >>> button.cta',
      elementTag: 'button',
      textPreview: 'Upgrade',
      note: 'Increase vertical padding to match sibling buttons.',
      rect: noteRect,
      detached: false,
      createdAt: 1700000000000,
      sourceHint,
    };

    const notesRpcResult: ReviewNotesRpcResult = {
      routeKey: 'http://localhost:4321/pricing',
      notes: [reviewNote],
      summary: { total: 1, openCount: 1, resolvedCount: 0 },
    };

    expect(notesRpcResult.notes).toHaveLength(1);

    const diffEntry: VerdictDiffEntry = {
      fingerprint: '0123456789abcdef',
      ruleId: 'design-drift/color-token-bypass',
      selector: '.card',
      severity: 'warn',
      message: 'Bypassed declared color token.',
      findingId: 'f-1',
    };

    const diff: VerdictDiff = {
      baselineTimestamp: 1700000000000,
      comparedRuleCount: 20,
      skippedRuleCount: 2,
      viewportChanged: false,
      designSpecChanged: true,
      fixedCount: 1,
      persistedCount: 0,
      regressedCount: 1,
      fixed: [
        {
          fingerprint: 'fedcba9876543210',
          ruleId: 'slop/fake-live-telemetry',
          selector: '.dot',
          severity: 'warn',
          message: 'Decorative pulsing dot removed.',
        },
      ],
      persisted: [],
      regressed: [diffEntry],
    };

    const verdict: Verdict = {
      schemaVersion: VERDICT_SCHEMA_VERSION,
      url: 'http://localhost:4321/pricing',
      title: 'Pricing',
      timestamp: 1700000001000,
      durationMs: 14,
      viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0, devicePixelRatio: 2 },
      summary: { total: 1, vetoCount: 0, warnCount: 1 },
      rulesExecuted: ['design-drift/color-token-bypass'],
      designSpecRef: baselineRef,
      diff,
      findings: [
        {
          id: 'f-1',
          ruleId: 'design-drift/color-token-bypass',
          category: 'design-drift',
          severity: 'warn',
          selector: '.card',
          elementTag: 'div',
          message: 'Bypassed declared color token.',
          evidence: { offendingHex: '#ff00aa' },
          rect: noteRect,
          sourceHint,
        },
      ],
    };

    const dossier: PageDossier = {
      schemaVersion: DOSSIER_SCHEMA_VERSION,
      timestamp: 1700000001000,
      durationMs: 9,
      meta: {
        url: 'http://localhost:4321/pricing',
        title: 'Pricing',
        lang: 'en',
        viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0, devicePixelRatio: 2 },
        documentHeight: 1400,
      },
      contentCues: { navItems: [], primaryHeadings: [], textExcerpt: '' },
      palette: {
        mode: 'light',
        roles: [],
        rootColorTokens: [],
        distinctNeutralCount: 2,
        distinctAccentCount: 1,
      },
      typography: { bodyFont: 'Inter', bodySizePx: 14, headingFont: 'Inter', levels: [] },
      regions: [],
      interactionPatterns: {
        forms: [],
        tables: [],
        lists: [],
        dialogCount: 0,
        openDialogCount: 0,
        primaryCtas: [],
      },
      rootTypographyTokens: [{ name: '--font-sans', rawValue: 'Inter, sans-serif' }],
      rootRadiusTokens: [{ name: '--radius-md', rawValue: '8px' }],
      designSpecRef: baselineRef,
    };

    const color = {
      raw: 'rgb(17, 24, 39)',
      hex: '#111827',
      oklch: 'oklch(0.21 0.03 264)',
      alpha: 1,
      transparent: false,
    };

    const probe: ElementProbe = {
      schemaVersion: PROBE_SCHEMA_VERSION,
      detail: 'summary',
      timestamp: 1700000001000,
      durationMs: 2,
      identity: {
        tag: 'button',
        id: 'buy',
        classes: ['cta'],
        selector: '#buy',
        role: 'button',
        accessibleName: 'Buy',
        textPreview: 'Buy',
      },
      boxModel: {
        rect: noteRect,
        contentRect: noteRect,
        paddingRect: noteRect,
        marginRect: noteRect,
        margin: { top: 0, right: 0, bottom: 0, left: 0 },
        border: { top: 0, right: 0, bottom: 0, left: 0 },
        padding: { top: 8, right: 12, bottom: 8, left: 12 },
        boxSizing: 'border-box',
        scrollWidth: 120,
        scrollHeight: 36,
        clientWidth: 120,
        clientHeight: 36,
      },
      layout: {
        display: 'inline-flex',
        position: 'static',
        zIndex: 'auto',
        createsStackingContext: false,
        overflowX: 'visible',
        overflowY: 'visible',
      },
      typography: {
        fontFamily: 'Inter, sans-serif',
        activeFont: 'Inter',
        fontSize: '14px',
        fontSizePx: 14,
        fontWeight: '600',
        lineHeight: '20px',
        lineHeightPx: 20,
        hasVisibleText: true,
        letterSpacing: '0px',
        textAlign: 'center',
        color,
        contrast: null,
      },
      surface: {
        backgroundColor: color,
        backgroundImage: 'none',
        borderRadius: '8px',
        border: 'none',
        boxShadow: 'none',
        opacity: 1,
        backdropFilter: 'none',
        transform: 'none',
        cursor: 'pointer',
      },
      diagnostics: [],
      sourceHint,
    };

    const emptySpecMd = formatDesignSpecForAgent(null);
    const specMd = formatDesignSpecForAgent(spec, specSummary);
    const emptyNotesMd = formatReviewNotesForAgent([]);
    const notesMd = formatReviewNotesForAgent([reviewNote]);
    const probeMd = formatProbeForAgent(probe);
    const dossierMd = formatDossierForAgent(dossier, verdict);

    expect(emptySpecMd).toContain('Design Spec');
    expect(specMd).toContain('Inquest Docs');
    expect(specMd).toContain('DESIGN.md');
    expect(specMd).toContain('#faf9f6');
    expect(specMd).toContain('gradient-text');
    expect(emptyNotesMd).toContain('Review Notes (0)');
    expect(notesMd).toContain('#1');
    expect(notesMd).toContain('src/components/PricingCard.tsx:42');
    expect(notesMd).toContain('Increase vertical padding');
    expect(probeMd).toContain('src/components/PricingCard.tsx:42');
    expect(probeMd).toContain('PricingCard');
    expect(dossierMd).toContain('fixed: 1');
    expect(dossierMd).toContain('persisted: 0');
    expect(dossierMd).toContain('regressed: 1');
    expect(dossierMd).toContain('design spec changed');
    expect(dossierMd).toContain('--font-sans');
    expect(dossierMd).toContain('--radius-md');
    expect(dossierMd).toContain('src/components/PricingCard.tsx:42');
  });

  it('exports MCP_ERROR_CODES with all 16 unique error codes including PRO_REQUIRED', () => {
    expect(MCP_ERROR_CODES).toHaveLength(16);
    expect(MCP_ERROR_CODES).toContain('PRO_REQUIRED');
    expect(new Set(MCP_ERROR_CODES).size).toBe(MCP_ERROR_CODES.length);

    const typedCodes: readonly McpErrorCode[] = MCP_ERROR_CODES;

    expect(typedCodes).toEqual(MCP_ERROR_CODES);
  });
});
